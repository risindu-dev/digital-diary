# Deployment

Production runs on **Vercel** (the Next.js app) with a **Neon Postgres** database, and emails go out through **your Gmail account**. GitHub Actions is the only path to production: it tests each change, runs database migrations, deploys, and checks that the new version is healthy.

```mermaid
flowchart LR
    dev[Push or pull request] --> ci[CI: format, lint, types, tests,<br/>migration checks, build, smoke test]
    ci -- "green, pull request" --> preview[Preview deploy<br/>URL in run summary]
    ci -- "green, main" --> migrate[Migrate production DB]
    migrate --> prod[Deploy to production]
    prod --> health["Health check /api/health"]
```

Setup takes about 30 minutes, once.

## 1. Vercel project and database

1. Push this repository to GitHub.
2. In Vercel, **Add New → Project**, import the repository and create it. (The first automatic build may fail before the variables below exist. That's fine.)
3. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it to the project for all environments. Vercel adds `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) for you.
   - The app uses the pooled `DATABASE_URL`.
   - Migrations need the **direct** URL. You'll put it in GitHub in step 4.
   - Optional: create a second Neon branch for previews so test deploys never touch real data, and set the Preview environment's `DATABASE_URL` to it.
4. Under **Settings → Functions**, set the function region to the same region as the database.

## 2. Environment variables in Vercel

**Settings → Environment Variables**, for Production (and Preview if you use previews):

| Variable                                              | Value                                                                                                                                          |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                        | Added by the Neon integration (pooled)                                                                                                         |
| `APP_PASSWORD`                                        | A long passphrase. It's the only thing protecting your diary.                                                                                  |
| `AUTH_SECRET`                                         | 32+ random characters: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Changing it signs you out everywhere. |
| `GMAIL_USER`                                          | The Gmail address invoices are sent from                                                                                                       |
| `GMAIL_APP_PASSWORD` **or** the three `GMAIL_OAUTH_*` | See step 3                                                                                                                                     |
| `MAIL_DRY_RUN`                                        | `true` on **Preview** only, so preview deploys never email a client                                                                            |

## 3. Gmail

Invoices are sent through Gmail's SMTP server as you, so they appear in your **Sent** folder. Pick one option.

### Option A: App Password (simplest)

1. Turn on 2-Step Verification for the Google account.
2. Go to https://myaccount.google.com/apppasswords, create one named "Digital Diary".
3. Set `GMAIL_USER` to the address and `GMAIL_APP_PASSWORD` to the 16-character password (spaces are fine).

Google Workspace accounts may have App Passwords disabled by an admin. Use option B then.

### Option B: OAuth2

1. In Google Cloud Console create a project. Under **APIs & Services → OAuth consent screen**, choose _External_ and add yourself as a test user.
2. **Publish the app** (set it to _In production_). In _Testing_ mode Google expires refresh tokens after 7 days, and sending would stop working a week later. An unverified personal app is fine; you just click through a warning once.
3. **Credentials → Create credentials → OAuth client ID**, type _Web application_, authorised redirect URI `https://developers.google.com/oauthplayground`.
4. Open https://developers.google.com/oauthplayground, click the gear icon, tick _Use your own OAuth credentials_, paste the client ID and secret.
5. In step 1, enter the scope `https://mail.google.com/`, authorise with the Gmail account, then in step 2 click **Exchange authorization code for tokens**.
6. Set `GMAIL_USER`, `GMAIL_OAUTH_CLIENT_ID`, `GMAIL_OAUTH_CLIENT_SECRET`, and `GMAIL_OAUTH_REFRESH_TOKEN` (from step 5).

### Check it

After deploying, open **Settings** in the app. The Gmail panel shows which method is active. **Send a test email to myself** sends to `GMAIL_USER` and shows Google's error in plain words if it fails.

## 4. GitHub Actions secrets

Turn off Vercel's own Git deploys so GitHub Actions is the single pipeline. `vercel.json` already sets `"git": { "deploymentEnabled": false }`.

Install the Vercel CLI and link the folder once to find your IDs:

```bash
npm i -g vercel
vercel link            # creates .vercel/project.json (git-ignored)
cat .vercel/project.json
```

In GitHub: **Settings → Secrets and variables → Actions**.

| Secret                    | Value                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| `VERCEL_TOKEN`            | Create at https://vercel.com/account/tokens                                               |
| `VERCEL_ORG_ID`           | `orgId` from `.vercel/project.json`                                                       |
| `VERCEL_PROJECT_ID`       | `projectId` from `.vercel/project.json`                                                   |
| `PRODUCTION_DATABASE_URL` | The **direct** (unpooled) production connection string, `DATABASE_URL_UNPOOLED` in Vercel |
| `PREVIEW_DATABASE_URL`    | Optional. Direct URL of the preview database branch; previews migrate it when set.        |

| Variable (Variables tab) | Value                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `PRODUCTION_URL`         | Optional. Your production domain, e.g. `https://diary.example.com`, used for the health check |

Optional but recommended: **Settings → Environments → production → Required reviewers** (add yourself). Every production deploy then waits for your click.

## 5. First deploy

Merge or push to `main`. In the **Actions** tab you'll see:

1. **CI**: format, lint, type check, unit tests; migration checks against a throwaway Postgres; production build; and a smoke test that starts the built app and checks `/api/health` and the sign-in redirect.
2. **Deploy → Production**, once CI is green: migrations, `vercel build --prod`, `vercel deploy --prebuilt --prod`, then a health check that retries for a minute.

Open the production URL, sign in, and fill in **Settings** (especially your time zone) and **Categories**.

## Pipelines

| Workflow                       | Runs on                             | Jobs                                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`     | Every push and pull request         | `quality` → format, lint, typecheck, tests · `database` → `drizzle-kit check`, fails if the schema changed without a migration, applies all migrations to an empty DB · `build` → build, migrate, start, smoke test |
| `.github/workflows/deploy.yml` | CI finishing green (or run by hand) | `preview` for pull requests · `production` for `main`, serialised so two deploys never overlap                                                                                                                      |
| `.github/dependabot.yml`       | Weekly / monthly                    | Dependency and Actions update PRs, which go through the same CI                                                                                                                                                     |

## Database migrations

- Migrations live in `drizzle/` and are applied by `drizzle-kit migrate`, which records what ran in the `drizzle.__drizzle_migrations` table, so each runs once.
- Production migrations run **before** the new code is deployed. For a moment the old code runs against the new schema, so make changes backward compatible:
  - Adding a table, or a column that is nullable or has a default: safe in one release.
  - Renaming or dropping: add the new column, ship code using it, then drop the old one in a later release.
- Migrations are forward-only. To undo one, write a new migration.

## Rollback

| Problem                          | Do                                                                                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bad release, schema fine         | Vercel dashboard → Deployments → previous production deployment → **Instant Rollback**. Or `vercel rollback` from the CLI.                                       |
| Bad data or bad migration        | Neon keeps point-in-time history. Restore a branch to a moment before the problem from the Neon console, then point `DATABASE_URL` at it or restore over main.   |
| Health check failed after deploy | The deploy job fails and says so. Check the function logs in Vercel (usually a missing env variable or the database being unreachable), then roll back as above. |

## Operations

- **Health**: `GET /api/health` is public and returns `{"status":"ok","database":"ok"}`. Point an uptime monitor at it.
- **Logs**: Vercel → Project → Logs. Failed sends are also saved on the invoice and shown on its page.
- **Backups**: Neon's point-in-time restore covers the database. For an extra copy, run `pg_dump "$PRODUCTION_DATABASE_URL" > backup.sql` now and then.
- **Rotating secrets**: change the value in Vercel and redeploy (Actions → Deploy → Run workflow). Changing `AUTH_SECRET` signs out every session.
- **Known advisory**: `npm audit` reports a moderate esbuild issue inside `drizzle-kit`. It only affects drizzle-kit's local dev tooling, which never ships to production.
