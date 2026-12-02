# Architecture

Digital Diary is a single-user Next.js app. Pages are React Server Components that read Postgres directly; every write is a Server Action. There is no separate API server and no client-side data store.

```mermaid
flowchart LR
    browser[Browser] -->|request| proxy["proxy.ts<br/>(redirect if signed out)"]
    proxy --> pages["Server Components<br/>src/app/(app)/*"]
    browser -->|form submit| actions["Server Actions<br/>src/app/actions/*"]
    pages --> data["src/lib/data.ts<br/>(reads)"]
    actions --> db[(Postgres<br/>Drizzle ORM)]
    data --> db
    actions --> pdf["@react-pdf/renderer<br/>src/lib/invoice/pdf.tsx"]
    actions --> mail["Gmail SMTP<br/>src/lib/mail/gmail.ts"]
    browser -->|GET| pdfroute["/api/invoices/:id/pdf"] --> pdf
```

## Layers

| Layer             | Where                                                  | Rules                                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routes and pages  | `src/app/(app)/**/page.tsx`                            | Server Components. Fetch through `lib/data.ts`, pass plain data to client components. The `(app)` layout is `force-dynamic` and checks the session.                                                                        |
| Client components | `src/components/**`                                    | Interactivity only: forms, timer tick, chart hover, the invoice editor. They call Server Actions; they never touch the database.                                                                                           |
| Server Actions    | `src/app/actions/*.ts`                                 | Every mutation. Each one calls `requireSession()`, validates input with zod, writes, then `revalidatePath`. They return an `ActionResult` (`ok` + message, or error + field errors) instead of throwing for user mistakes. |
| Data access       | `src/lib/data.ts`                                      | All reads. Each function calls `requireSession()` itself, so a page can't accidentally expose data.                                                                                                                        |
| Domain logic      | `src/lib/invoice/*`, `time.ts`, `dates.ts`, `money.ts` | Pure functions with unit tests: duration parsing, invoice totals, grouping entries into lines, template placeholders, date math in the user's time zone.                                                                   |
| Infrastructure    | `src/lib/db/*`, `mail/`, `auth/`, `env.ts`             | Database pool, Gmail transport, session signing, validated environment.                                                                                                                                                    |

## Data model

```mermaid
erDiagram
    categories ||--o{ entries : "has"
    categories {
        serial id PK
        text name "unique, case-insensitive"
        text color "from the validated palette"
        int hourly_rate_cents
        int sort_order
        bool archived
    }
    entries {
        serial id PK
        date date "the diary day"
        int category_id FK "on delete restrict"
        text title
        text notes "private"
        int minutes "0..1440"
        bool billable
        timestamptz started_at "set for timer entries"
        timestamptz ended_at "null while the timer runs"
    }
    settings {
        int id PK "always 1"
        jsonb business
        jsonb bill_to
        text currency
        text time_zone
        int next_invoice_sequence
        text email_subject
        text email_body
    }
    invoices {
        serial id PK
        text number "unique"
        text period_month "YYYY-MM"
        enum status "draft | approved | sent"
        jsonb items "snapshot of work lines"
        jsonb extras "additional costs"
        int discount_cents
        int tax_rate_bps
        int total_cents "denormalised for the list"
        timestamptz sent_at
    }
```

Conventions:

- **Money** is integer hundredths ("cents"), never floats. Rates are cents per hour; a line's amount is `round(minutes × rate / 60)`.
- **Durations** are integer minutes.
- **Diary dates** are `date` values (`YYYY-MM-DD`) with no time zone. "Today" is computed from the time zone in Settings, never from the server clock: Vercel runs in UTC.
- **One running timer at most**, enforced by a partial unique index (`started_at is not null and ended_at is null`), not just by application code.
- **Settings** is a single row created with defaults on first read.

## Invoice lifecycle

```mermaid
stateDiagram-v2
    [*] --> draft: Create draft for a month
    draft --> draft: Edit, save, refresh from diary
    draft --> approved: Approve (validates, locks)
    approved --> draft: Reopen
    approved --> sent: Send (PDF + Gmail)
    sent --> sent: Send again
    sent --> draft: Reopen to correct
    draft --> [*]: Delete
    approved --> [*]: Delete
```

- **Invoices are snapshots.** Creating a draft copies the month's billable entries (grouped by category), the rates, and the current Settings into the invoice row. Editing the diary or Settings later never changes an existing invoice. _Refresh from diary_ rebuilds the work lines on purpose.
- **Numbers** are claimed atomically: the settings sequence is incremented in the same transaction that inserts the invoice, and numbers already taken are skipped.
- **Totals**: `subtotal = work lines + extras`; the discount is taken off the subtotal (never below zero); tax applies to what's left. The same `computeTotals` runs in the browser preview, the PDF and the stored `total_cents`.
- **Sending** renders the PDF on the server, sends it through Gmail, then marks the invoice sent. If Gmail rejects it, the invoice stays approved and the reason is saved on it (`last_send_error`) and shown on its page.
- **Sent invoices can't be deleted**, so the record of what was billed is kept.

## Rendering and caching

Cache Components is off (see [ADR 0002](adr/0002-rendering-and-caching.md)). Every signed-in route is rendered per request, and after a write the action calls `revalidatePath("/", "layout")` so the next render shows it. The build never touches the database.

## Security

| Concern          | How it's handled                                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who can sign in  | One password (`APP_PASSWORD`), compared in constant time. A failed attempt waits 800 ms.                                                                                                                                  |
| Sessions         | HS256-signed JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production), valid 14 days. Signed with `AUTH_SECRET`; rotating it signs everyone out.                                                              |
| Route protection | `proxy.ts` redirects signed-out page requests and returns 401 for the API. That's only the first lock: every Server Action, data read and route handler checks the session again, because actions can be POSTed directly. |
| Input            | All action input is validated with zod; lengths are capped. Email bodies are built from plain text and HTML-escaped.                                                                                                      |
| Open redirects   | The post-login `next` parameter only accepts same-site paths.                                                                                                                                                             |
| Headers          | `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a restrictive permissions policy on every response. Pages are `noindex`.                                                                                 |
| Secrets          | Only in environment variables. `.env*` files are git-ignored except `.env.example`.                                                                                                                                       |
| Email            | Sent as the owner's own Gmail account through Google's SMTP over TLS; nothing is relayed through a third party.                                                                                                           |

Not built (single user, by design): accounts, roles, password reset, a login rate-limit table. Use a long `APP_PASSWORD`, and turn on Vercel Deployment Protection for previews.

## Testing

| Level      | What                                                                                                                                                | Where                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Unit       | Duration parsing, date math across time zones, money formatting and parsing, invoice totals and grouping, template placeholders, DB error detection | `src/**/*.test.ts`, run by `npm test` |
| Migrations | The schema has no un-generated changes; every migration applies to an empty Postgres                                                                | CI `database` job                     |
| Smoke      | The production build starts, connects to Postgres, and the auth gate redirects and refuses correctly                                                | CI `build` job                        |

The full flow (sign in → settings → categories → entries → timer → create, edit, approve and send an invoice → download the PDF) was also walked through in a real browser with `MAIL_DRY_RUN=true`, in desktop and mobile sizes.
