# Digital Diary

A private work diary for a freelancer. Log what you work on each day, sorted into categories with their own hourly rates. At the end of the month the invoice is already written. Check it, add any extra costs, approve it, and send it from your own Gmail with the PDF attached.

![The day view: date, hours logged, and the day drawn as a strip of colored blocks](docs/images/day.png)

## What it does

|                              |                                                                                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Daily log**                | Add entries with a duration (`1h 30m`, `1.5`, `90m`) or start and end times. Mark entries billable or not. Add private notes.                                                                     |
| **Timer**                    | Start a timer when you begin a task and stop it to log the time. It keeps running if you close the tab.                                                                                           |
| **Categories**               | Development, Design, Meetings… each with an hourly rate and a color. Archive old ones without losing history.                                                                                     |
| **Month view and overview**  | A calendar of hours per day, a chart against your daily target, and what each category earned.                                                                                                    |
| **Monthly invoice**          | One click builds a draft from the month's billable entries, one line per category, with the main tasks listed under it.                                                                           |
| **Editable before approval** | Change any line, hours or rate. Add extra costs (software, hosting, travel), a discount or tax. Edit the notes, payment details and the email. A live preview shows exactly what the client gets. |
| **Approve, then send**       | Approving locks the invoice. Sending emails it from your Gmail to the address you choose, with the PDF attached.                                                                                  |
| **Templates**                | Defaults for every new invoice (your details, client, payment details, email wording) live in Settings, with placeholders like `{{period}}` and `{{total}}`.                                      |

| Month                                    | Overview                                    | Invoice                                                             |
| ---------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------- |
| ![Month calendar](docs/images/month.png) | ![Overview chart](docs/images/overview.png) | ![Invoice editor with live preview](docs/images/invoice-editor.png) |

## Quick start (local)

Requirements: Node.js 22+, Docker.

```bash
npm install
cp .env.example .env.local      # then set APP_PASSWORD and AUTH_SECRET
npm run db:up                   # Postgres in Docker on port 5433
npm run db:migrate
npm run dev                     # http://localhost:3000
```

Set `MAIL_DRY_RUN=true` in `.env.local` to try the whole invoice flow without sending real email. Full instructions are in [docs/SETUP.md](docs/SETUP.md).

## Deploying

The app runs on **Vercel** with a **Neon Postgres** database. GitHub Actions tests every change, deploys pull requests as previews, and on `main` runs the database migrations before deploying to production. Step by step: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation

| Document                             | For                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------- |
| [User guide](docs/USER_GUIDE.md)     | Using the diary day to day and sending the monthly invoice                 |
| [Local setup](docs/SETUP.md)         | Running and developing it on your machine                                  |
| [Deployment](docs/DEPLOYMENT.md)     | Vercel, Neon, Gmail, GitHub secrets, CI/CD, rollback                       |
| [Architecture](docs/ARCHITECTURE.md) | How the code is organised, the data model, the invoice lifecycle, security |
| [Decision records](docs/adr/)        | Why the main technical choices were made                                   |

## Tech stack

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL with Drizzle ORM · Nodemailer over Gmail SMTP · `@react-pdf/renderer` · Vitest · GitHub Actions · Vercel

## Scripts

| Command               | Does                                                     |
| --------------------- | -------------------------------------------------------- |
| `npm run dev`         | Development server                                       |
| `npm run verify`      | Lint, type check and unit tests (what CI runs first)     |
| `npm test`            | Unit tests                                               |
| `npm run db:generate` | Create a migration after changing `src/lib/db/schema.ts` |
| `npm run db:migrate`  | Apply migrations to `DATABASE_URL`                       |
| `npm run db:studio`   | Browse the database                                      |
| `npm run format`      | Format with Prettier                                     |
