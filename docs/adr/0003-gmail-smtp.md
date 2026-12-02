# ADR 0003: Send invoices through the owner's Gmail over SMTP

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Invoices must be emailed from the freelancer's own Gmail address, with the PDF attached, and should appear in their Sent folder.

## Decision

Use **Nodemailer** with Gmail's SMTP server (`smtp.gmail.com:465`, TLS), authenticated either with:

- an **App Password** (`GMAIL_APP_PASSWORD`), simplest for a personal Google account with 2-Step Verification, or
- **OAuth2** (`GMAIL_OAUTH_CLIENT_ID`, `_SECRET`, `_REFRESH_TOKEN`) where App Passwords aren't allowed.

`MAIL_DRY_RUN=true` swaps in a transport that builds the message without sending, for development and preview deploys.

## Alternatives considered

- **Gmail API** (`users.messages.send`): same OAuth setup plus a Google API client dependency and raw MIME building; SMTP already does this.
- **A transactional provider** (Resend, Postmark, SES): needs a verified custom domain, and mail would not come from the Gmail address or appear in Gmail's Sent folder.
- **"Sign in with Google" inside the app**: more moving parts (consent flow, token storage and refresh) for one user who configures it once.

## Consequences

- Gmail's sending limits apply (hundreds per day), far above one invoice a month.
- For OAuth2, the consent screen must be published, or Google expires the refresh token after 7 days. This is documented in [DEPLOYMENT.md](../DEPLOYMENT.md#option-b-oauth2).
- Common SMTP failures are translated into plain messages, saved on the invoice, and shown in the UI.
