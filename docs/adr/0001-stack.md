# ADR 0001: Next.js on Vercel with Postgres and Drizzle

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

A single freelancer needs a private web app, hosted on Vercel, to log daily work and produce a monthly invoice. Data is small (a few thousand entries a year) but must not be lost, and invoice amounts must be exact.

## Decision

- **Next.js 16 App Router** with Server Components for reads and Server Actions for writes. One codebase, no separate API, and Vercel's native target.
- **PostgreSQL on Neon**, added through the Vercel Marketplace. Relational data with constraints (unique category names, one running timer, foreign keys), point-in-time restore, and a free tier that fits one user.
- **Drizzle ORM** with SQL migrations committed in `drizzle/`. Typed queries, plain SQL migrations a reviewer can read, and no generated client or binary engine to ship.
- **postgres.js v3** as the driver with `prepare: false`, which works with Neon's pooled (PgBouncer) endpoint. v4 changes how parameter types are inferred and Drizzle's adapter targets v3.
- **Tailwind CSS 4** for styling, **zod** for validation, **Vitest** for unit tests.

## Alternatives considered

- **Prisma**: heavier on serverless (engine binary, generate step); Drizzle is enough here.
- **SQLite or Turso**: simpler, but Vercel's filesystem is ephemeral and Postgres comes in one click on Vercel.
- **A spreadsheet or Notion**: no timer, no locked invoice snapshots, no PDF or email flow.

## Consequences

- Local development needs Docker for Postgres (`docker-compose.yml`).
- Migrations must be run before deploys; the deploy pipeline does it (see [DEPLOYMENT.md](../DEPLOYMENT.md)).
