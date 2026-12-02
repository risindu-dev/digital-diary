/**
 * The editable shape of an invoice and the helpers that turn it into
 * display values. Pure and client-safe: used by the live preview in the
 * editor, by the PDF renderer, and by the email composer.
 */
import type { BillTo, BusinessProfile, Invoice } from "../db/schema";
import { formatDateShort, formatMonthLabel } from "../dates";
import { formatMoney } from "../money";
import { formatHoursDecimal } from "../time";
import { computeTotals, itemAmountCents, type ExtraCost, type InvoiceItem, type InvoiceTotals } from "./calc";
import { renderTemplate, type TemplateValues } from "./template";

export type InvoiceDraft = {
  number: string;
  title: string;
  periodMonth: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  business: BusinessProfile;
  billTo: BillTo;
  recipientEmail: string;
  ccEmail: string;
  items: InvoiceItem[];
  extras: ExtraCost[];
  taxRateBps: number;
  taxLabel: string;
  discountCents: number;
  notes: string;
  paymentInstructions: string;
  footer: string;
  emailSubject: string;
  emailBody: string;
};

export function draftOf(invoice: Invoice): InvoiceDraft {
  return {
    number: invoice.number,
    title: invoice.title,
    periodMonth: invoice.periodMonth,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    currency: invoice.currency,
    business: invoice.business,
    billTo: invoice.billTo,
    recipientEmail: invoice.recipientEmail,
    ccEmail: invoice.ccEmail,
    items: invoice.items,
    extras: invoice.extras,
    taxRateBps: invoice.taxRateBps,
    taxLabel: invoice.taxLabel,
    discountCents: invoice.discountCents,
    notes: invoice.notes,
    paymentInstructions: invoice.paymentInstructions,
    footer: invoice.footer,
    emailSubject: invoice.emailSubject,
    emailBody: invoice.emailBody,
  };
}

export function totalsOf(
  draft: Pick<InvoiceDraft, "items" | "extras" | "taxRateBps" | "discountCents">,
): InvoiceTotals {
  return computeTotals(draft);
}

export function templateValuesOf(draft: InvoiceDraft, totals: InvoiceTotals = totalsOf(draft)): TemplateValues {
  return {
    clientName: draft.billTo.contact || draft.billTo.name || "there",
    invoiceNumber: draft.number,
    period: formatMonthLabel(draft.periodMonth),
    total: formatMoney(totals.totalCents, draft.currency),
    totalHours: formatHoursDecimal(totals.minutes),
    dueDate: formatDateShort(draft.dueDate),
    senderName: draft.business.ownerName || draft.business.name,
    businessName: draft.business.name || draft.business.ownerName,
  };
}

export type InvoiceView = {
  title: string;
  number: string;
  periodLabel: string;
  issueDate: string;
  dueDate: string;
  business: BusinessProfile;
  billTo: BillTo;
  lines: { key: string; name: string; description: string; hours: string; rate: string; amount: string }[];
  extras: { key: string; description: string; amount: string }[];
  totals: { label: string; value: string; emphasis?: boolean }[];
  totalHours: string;
  notes: string;
  paymentInstructions: string;
  footer: string;
};

/**
 * Display-ready invoice. `display: "code"` prints "USD 1,200.00" (the PDF's
 * built-in font has no glyphs for symbols such as ₹ or ₩).
 */
export function invoiceView(draft: InvoiceDraft, display: "symbol" | "code" = "symbol"): InvoiceView {
  const totals = totalsOf(draft);
  const money = (cents: number) => formatMoney(cents, draft.currency, display);
  const values = templateValuesOf(draft, totals);

  const rows: InvoiceView["totals"] = [{ label: "Subtotal", value: money(totals.subtotalCents) }];
  if (totals.discountCents > 0) rows.push({ label: "Discount", value: `-${money(totals.discountCents)}` });
  if (draft.taxRateBps > 0) {
    rows.push({
      label: `${draft.taxLabel || "Tax"} (${(draft.taxRateBps / 100).toFixed(2).replace(/\.?0+$/, "")}%)`,
      value: money(totals.taxCents),
    });
  }
  rows.push({ label: "Total due", value: money(totals.totalCents), emphasis: true });

  return {
    title: draft.title || "Invoice",
    number: draft.number,
    periodLabel: formatMonthLabel(draft.periodMonth),
    issueDate: formatDateShort(draft.issueDate),
    dueDate: formatDateShort(draft.dueDate),
    business: draft.business,
    billTo: draft.billTo,
    lines: draft.items.map((item) => ({
      key: item.id,
      name: item.name,
      description: item.description,
      hours: formatHoursDecimal(item.minutes),
      rate: money(item.rateCents),
      amount: money(itemAmountCents(item)),
    })),
    extras: draft.extras.map((extra) => ({
      key: extra.id,
      description: extra.description,
      amount: money(extra.amountCents),
    })),
    totals: rows,
    totalHours: formatHoursDecimal(totals.minutes),
    notes: renderTemplate(draft.notes, values),
    paymentInstructions: renderTemplate(draft.paymentInstructions, values),
    footer: renderTemplate(draft.footer, values),
  };
}

export function pdfFileName(draft: Pick<InvoiceDraft, "number">): string {
  const safe = draft.number.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "");
  return `${safe || "invoice"}.pdf`;
}
