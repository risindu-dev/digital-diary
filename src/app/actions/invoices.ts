"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { done, fail, fieldErrorsFrom, type ActionResult } from "@/lib/action-result";
import { requireSession } from "@/lib/auth/session";
import { entriesBetween, getInvoice, getSettings } from "@/lib/data";
import { addDays, isISOMonth, monthRange, todayInZone } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { invoices, settings, type Invoice } from "@/lib/db/schema";
import { mailMode } from "@/lib/env";
import { buildItemsFromEntries, formatInvoiceNumber } from "@/lib/invoice/calc";
import { renderInvoicePdf } from "@/lib/invoice/pdf";
import { invoiceDraftSchema } from "@/lib/invoice/schema";
import { renderTemplate, textToHtml } from "@/lib/invoice/template";
import { draftOf, pdfFileName, templateValuesOf, totalsOf, type InvoiceDraft } from "@/lib/invoice/view";
import { describeMailError, sendMail } from "@/lib/mail/gmail";

async function billableItemsFor(month: string) {
  const { start, end } = monthRange(month);
  const rows = await entriesBetween(start, end);
  return buildItemsFromEntries(
    rows
      .filter((r) => r.billable)
      .map((r) => ({
        categoryId: r.categoryId,
        categoryName: r.categoryName,
        rateCents: r.categoryRateCents,
        sortOrder: r.categorySortOrder,
        minutes: r.minutes,
        title: r.title,
      })),
  );
}

/** Create a draft invoice for a month from its billable diary entries. */
export async function createInvoice(formData: FormData): Promise<void> {
  await requireSession();
  const month = String(formData.get("month") ?? "");
  if (!isISOMonth(month)) redirect("/invoices?error=month");

  const s = await getSettings();
  const items = await billableItemsFor(month);
  const issueDate = todayInZone(s.timeZone);
  const db = getDb();

  const id = await db.transaction(async (tx) => {
    // Claim the next number atomically so two tabs can't take the same one.
    const [claimed] = await tx
      .update(settings)
      .set({ nextInvoiceSequence: sql`${settings.nextInvoiceSequence} + 1` })
      .where(eq(settings.id, 1))
      .returning({ sequence: sql<number>`${settings.nextInvoiceSequence} - 1` });

    let sequence = claimed.sequence;
    let number = formatInvoiceNumber(s.invoicePrefix, Number(issueDate.slice(0, 4)), sequence);
    // Skip numbers already used (e.g. after the sequence was edited by hand).
    while ((await tx.select({ id: invoices.id }).from(invoices).where(eq(invoices.number, number))).length > 0) {
      sequence += 1;
      number = formatInvoiceNumber(s.invoicePrefix, Number(issueDate.slice(0, 4)), sequence);
    }
    if (sequence !== claimed.sequence) {
      await tx
        .update(settings)
        .set({ nextInvoiceSequence: sequence + 1 })
        .where(eq(settings.id, 1));
    }

    const draft: InvoiceDraft = {
      number,
      title: s.invoiceTitle,
      periodMonth: month,
      issueDate,
      dueDate: addDays(issueDate, s.paymentTermsDays),
      currency: s.currency,
      business: s.business,
      billTo: s.billTo,
      recipientEmail: s.recipientEmail,
      ccEmail: s.ccEmail,
      items,
      extras: [],
      taxRateBps: s.taxRateBps,
      taxLabel: s.taxLabel,
      discountCents: 0,
      notes: s.notes,
      paymentInstructions: s.paymentInstructions,
      footer: s.footer,
      emailSubject: s.emailSubject,
      emailBody: s.emailBody,
    };
    const [row] = await tx
      .insert(invoices)
      .values({ ...draft, totalCents: totalsOf(draft).totalCents })
      .returning({ id: invoices.id });
    return row.id;
  });

  revalidatePath("/invoices");
  redirect(`/invoices/${id}`);
}

async function loadDraftInvoice(id: number): Promise<Invoice | ActionResult> {
  const invoice = await getInvoice(id);
  if (!invoice) return fail("This invoice no longer exists.");
  if (invoice.status !== "draft") return fail("Approved invoices are locked. Reopen it as a draft to edit.");
  return invoice;
}

export async function saveInvoice(id: number, draft: InvoiceDraft): Promise<ActionResult> {
  await requireSession();
  const loaded = await loadDraftInvoice(id);
  if ("ok" in loaded) return loaded;

  const parsed = invoiceDraftSchema.safeParse(draft);
  if (!parsed.success) return fail("Some fields need attention.", fieldErrorsFrom(parsed.error.issues));

  try {
    await getDb()
      .update(invoices)
      .set({ ...parsed.data, totalCents: totalsOf(parsed.data).totalCents })
      .where(and(eq(invoices.id, id), eq(invoices.status, "draft")));
  } catch (error) {
    if (isUniqueViolation(error, "invoices_number_unique")) {
      return fail("Another invoice already uses that number.", { number: "Pick a different number" });
    }
    throw error;
  }
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return done("Draft saved.");
}

/** Rebuild the work lines from the diary, keeping extras and every other edit. */
export async function regenerateItems(id: number): Promise<ActionResult & { items?: InvoiceDraft["items"] }> {
  await requireSession();
  const loaded = await loadDraftInvoice(id);
  if ("ok" in loaded) return loaded;
  const items = await billableItemsFor(loaded.periodMonth);
  return {
    ...done(`Pulled ${items.length} ${items.length === 1 ? "line" : "lines"} from the diary. Save to keep them.`),
    items,
  };
}

export async function approveInvoice(id: number, draft: InvoiceDraft): Promise<ActionResult> {
  const saved = await saveInvoice(id, draft);
  if (!saved.ok) return saved;

  if (draft.items.length === 0 && draft.extras.length === 0) return fail("Add at least one line before approving.");
  if (!draft.recipientEmail)
    return fail("Add the email address to send this invoice to.", { recipientEmail: "Required to send" });

  await getDb()
    .update(invoices)
    .set({ status: "approved", approvedAt: new Date() })
    .where(and(eq(invoices.id, id), eq(invoices.status, "draft")));
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return done("Approved. The invoice is locked and ready to send.");
}

export async function reopenInvoice(id: number): Promise<ActionResult> {
  await requireSession();
  await getDb().update(invoices).set({ status: "draft", approvedAt: null }).where(eq(invoices.id, id));
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return done("Reopened as a draft.");
}

export async function sendInvoice(id: number): Promise<ActionResult> {
  await requireSession();
  const invoice = await getInvoice(id);
  if (!invoice) return fail("This invoice no longer exists.");
  if (invoice.status === "draft") return fail("Approve the invoice before sending it.");
  if (!invoice.recipientEmail) return fail("This invoice has no recipient email. Reopen it and add one.");
  if (mailMode() === "none") {
    return fail("Gmail isn't set up yet. Add the Gmail variables described in docs/DEPLOYMENT.md, then redeploy.");
  }

  const draft = draftOf(invoice);
  const values = templateValuesOf(draft);
  const subject = renderTemplate(draft.emailSubject || "Invoice {{invoiceNumber}}", values);
  const text = renderTemplate(draft.emailBody, values);

  try {
    const pdf = await renderInvoicePdf(draft);
    await sendMail({
      fromName: draft.business.name || draft.business.ownerName,
      to: draft.recipientEmail,
      cc: draft.ccEmail,
      replyTo: draft.business.email,
      subject,
      text,
      html: textToHtml(text),
      attachments: [{ filename: pdfFileName(draft), content: pdf, contentType: "application/pdf" }],
    });
  } catch (error) {
    const message = describeMailError(error);
    await getDb().update(invoices).set({ lastSendError: message }).where(eq(invoices.id, id));
    revalidatePath(`/invoices/${id}`);
    return fail(message);
  }

  await getDb()
    .update(invoices)
    .set({ status: "sent", sentAt: new Date(), sentTo: draft.recipientEmail, lastSendError: null })
    .where(eq(invoices.id, id));
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return done(
    mailMode() === "dry-run"
      ? `Dry run: marked as sent to ${draft.recipientEmail} without emailing.`
      : `Sent to ${draft.recipientEmail}.`,
  );
}

export async function deleteInvoice(id: number): Promise<ActionResult> {
  await requireSession();
  const invoice = await getInvoice(id);
  if (!invoice) return done();
  if (invoice.status === "sent") return fail("Sent invoices can't be deleted; they're part of your records.");
  await getDb().delete(invoices).where(eq(invoices.id, id));
  revalidatePath("/invoices");
  redirect("/invoices");
}
