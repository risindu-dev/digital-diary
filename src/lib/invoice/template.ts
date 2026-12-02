/**
 * Text templates for invoice notes and the email that carries the invoice.
 * Placeholders look like {{clientName}}; unknown ones are left as typed so a
 * typo is visible in the preview instead of silently disappearing.
 */

export const TEMPLATE_VARIABLES = [
  { key: "clientName", label: "Client name" },
  { key: "invoiceNumber", label: "Invoice number" },
  { key: "period", label: "Billing period, e.g. November 2026" },
  { key: "total", label: "Invoice total" },
  { key: "totalHours", label: "Total hours" },
  { key: "dueDate", label: "Due date" },
  { key: "senderName", label: "Your name" },
  { key: "businessName", label: "Your business name" },
] as const;

export type TemplateKey = (typeof TEMPLATE_VARIABLES)[number]["key"];
export type TemplateValues = Partial<Record<TemplateKey, string>>;

export function renderTemplate(template: string, values: TemplateValues): string {
  return template.replace(/\{\{\s*([a-zA-Z]+)\s*\}\}/g, (whole, key: string) => {
    const value = values[key as TemplateKey];
    return value === undefined ? whole : value;
  });
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Plain text with blank-line paragraphs → safe HTML paragraphs. */
export function textToHtml(text: string): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("\n");
}

export const DEFAULT_EMAIL_SUBJECT = "Invoice {{invoiceNumber}} for {{period}}";

export const DEFAULT_EMAIL_BODY = `Hi {{clientName}},

Please find attached invoice {{invoiceNumber}} for work done in {{period}}: {{totalHours}} hours, {{total}} in total.

Payment is due by {{dueDate}}. Let me know if you have any questions.

Thank you,
{{senderName}}`;

export const DEFAULT_NOTES = "Thank you for the work this month.";

export const DEFAULT_PAYMENT_INSTRUCTIONS = `Bank:
Account name:
Account number:
SWIFT/BIC: `;
