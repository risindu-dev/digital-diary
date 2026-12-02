# ADR 0004: Invoices are editable snapshots, locked on approval

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The invoice is generated from diary entries, but the freelancer must be able to adjust it (rates, hours, wording, extra costs) before sending, and what was sent must never change afterwards.

## Decision

- Creating an invoice **copies** the month's billable entries (grouped into one line per category), the category rates, and the current Settings (business, client, template text) into the invoice row. Lines and extras are stored as JSON on the invoice.
- A draft is fully editable. _Refresh from diary_ re-copies the work lines when wanted.
- **Approve** validates (at least one line, a recipient) and locks the invoice. **Send** is only possible once approved. **Reopen** unlocks it explicitly.
- Sent invoices can't be deleted.
- Totals are computed by one pure function (`computeTotals`) used by the editor preview, the PDF and the stored `total_cents`, so the three never disagree.
- The PDF uses the built-in Helvetica font and prints amounts with ISO currency codes ("USD 1,200.00"), because the built-in font has no glyphs for symbols such as ₹ or ₩.

## Consequences

- Changing a category rate or Settings never rewrites history.
- Line items are not individually queryable in SQL. Acceptable for a monthly invoice with a handful of lines.
- The editor's HTML preview and the PDF layout are two renderings that must be kept visually in step (`invoice-preview.tsx` and `pdf.tsx`).
