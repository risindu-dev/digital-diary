## What changed

## Why

## Checklist

- [ ] `npm run verify` passes locally
- [ ] Schema changed? Ran `npm run db:generate` and committed the migration (backward compatible: no drop/rename in the same release)
- [ ] Touched invoices or email? Tried it with `MAIL_DRY_RUN=true`
- [ ] Docs updated if behaviour or setup changed
