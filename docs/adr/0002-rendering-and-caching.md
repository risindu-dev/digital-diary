# ADR 0002: Render every signed-in page per request (Cache Components off)

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Next.js 16 can enable _Cache Components_, which prerenders a static shell and streams anything request-specific behind `<Suspense>`. Reading cookies outside a boundary becomes a build error.

In this app every page reads the session cookie and live diary rows for the one user. Nothing is shared between visitors and nothing is static except the sign-in page.

## Decision

Leave `cacheComponents` off. The `(app)` layout exports `dynamic = "force-dynamic"` and checks the session. Server Actions call `revalidatePath("/", "layout")` after writes.

## Consequences

- Simpler code: no Suspense boundary around every session read, no `use cache` tagging to keep correct.
- Each navigation does a few small queries. That's negligible for one user and a nearby database.
- `next build` never connects to the database, so CI and Vercel builds don't need database credentials.
- If the app ever grows a public or shared part, Cache Components can be turned on for it then.
