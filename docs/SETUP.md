# Local setup

## Requirements

- Node.js 22 or newer (`.nvmrc` pins 22)
- Docker Desktop, for the local Postgres database

## First run

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local`:

| Variable       | Set it to                                                                                                             |
| -------------- | --------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | Leave as `postgres://diary:diary@localhost:5433/diary` for the Docker database                                        |
| `APP_PASSWORD` | The password you will type on the sign-in screen (8+ characters)                                                      |
| `AUTH_SECRET`  | 32+ random characters. Generate one: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `MAIL_DRY_RUN` | `true` while developing: emails are built and logged, never sent                                                      |
| `GMAIL_*`      | Only needed to send real email. See [DEPLOYMENT.md](DEPLOYMENT.md#3-gmail)                                            |

Start the database, create the tables, and run the app:

```bash
npm run db:up        # docker compose up -d (Postgres 17 on port 5433)
npm run db:migrate
npm run dev
```

Open http://localhost:3000 and sign in with `APP_PASSWORD`. Then:

1. **Settings**: your details, your client, currency and **time zone** (this decides what "today" is).
2. **Categories**: add the kinds of work you do, with hourly rates.
3. **Today**: start logging.

> The database uses port **5433** so it does not clash with another Postgres already on 5432. Change the port in `docker-compose.yml` and `DATABASE_URL` together if you need to.

## Everyday commands

| Command                      | Does                                  |
| ---------------------------- | ------------------------------------- |
| `npm run dev`                | Development server with hot reload    |
| `npm run verify`             | Lint + type check + unit tests        |
| `npm run test:watch`         | Unit tests in watch mode              |
| `npm run build && npm start` | Production build, served locally      |
| `npm run db:studio`          | Browse and edit tables in the browser |
| `npm run format`             | Format everything with Prettier       |

## Changing the database schema

1. Edit `src/lib/db/schema.ts`.
2. `npm run db:generate -- --name short_description` writes a SQL migration to `drizzle/`.
3. Read the generated SQL, then `npm run db:migrate`.
4. Commit the schema change **and** the migration together. CI fails if the schema changed without a migration.

Keep migrations backward compatible (add, don't drop or rename in the same release): production runs migrations a moment before the new code goes live. See [DEPLOYMENT.md](DEPLOYMENT.md#database-migrations).

## Project layout

```
src/
  app/                    Routes (App Router)
    (app)/                Signed-in pages: today, diary, overview, invoices, categories, settings
    actions/              Server Actions: every write goes through here
    api/                  Route handlers: invoice PDF download, health check
    login/                Sign-in page
  components/             UI, grouped by feature (day, invoices, charts, settings…)
  lib/
    db/                   Drizzle schema, connection, error helpers
    invoice/              Invoice math, templates, PDF, validation (mostly pure, unit tested)
    auth/                 Session cookie signing and checks
    mail/                 Gmail sender
    data.ts               Read queries (all session-guarded)
    dates.ts, time.ts, money.ts   Pure helpers (unit tested)
  proxy.ts                Redirects signed-out visitors to /login
drizzle/                  SQL migrations (generated, committed)
docs/                     This documentation
.github/workflows/        CI and deploy pipelines
```

More detail: [ARCHITECTURE.md](ARCHITECTURE.md).

## Troubleshooting

| Symptom                                 | Fix                                                                                                                                                                     |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Invalid environment configuration"     | A variable in `.env.local` is missing or too short; the message names it.                                                                                               |
| Pages show "This page couldn't load"    | Postgres isn't running (`npm run db:up`) or migrations weren't applied (`npm run db:migrate`).                                                                          |
| "Today" shows the wrong date            | Set your time zone in Settings.                                                                                                                                         |
| `port is already allocated` from Docker | Another service uses 5433. Change the port mapping and `DATABASE_URL`.                                                                                                  |
| Buttons show but do nothing (dev only)  | You opened a host the dev server doesn't trust. Use `http://localhost:3000`, or add the host to `allowedDevOrigins` in `next.config.ts` (`127.0.0.1` is already there). |
