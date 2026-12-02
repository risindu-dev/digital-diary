"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, fieldErrorsFrom, type ActionResult } from "@/lib/action-result";
import { requireSession } from "@/lib/auth/session";
import { getSettings } from "@/lib/data";
import { isValidTimeZone } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { mailMode, serverEnv } from "@/lib/env";
import { describeMailError, sendMail } from "@/lib/mail/gmail";
import { isCurrencyCode } from "@/lib/money";
import { isEmailListValid } from "@/lib/invoice/schema";
import { textToHtml } from "@/lib/invoice/template";
import { parseDuration } from "@/lib/time";

const str = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);

const settingsSchema = z.object({
  businessName: str(120),
  ownerName: str(120),
  businessEmail: z.union([z.literal(""), z.email("Enter a valid email")]),
  phone: str(60),
  address: str(500),
  taxId: str(60),
  billToName: str(120),
  billToContact: str(120),
  billToAddress: str(500),
  recipientEmail: z.union([z.literal(""), z.email("Enter a valid email")]),
  ccEmail: str(300).refine((v) => v === "" || isEmailListValid(v), "Separate addresses with commas"),
  currency: z.string().trim().toUpperCase().refine(isCurrencyCode, "Use a 3-letter code like USD"),
  timeZone: z.string().trim().refine(isValidTimeZone, "Use a time zone like Asia/Colombo"),
  dailyTarget: z.string(),
  invoicePrefix: str(20),
  nextInvoiceSequence: z.coerce.number().int().min(1, "Must be 1 or more").max(999999),
  paymentTermsDays: z.coerce.number().int().min(0, "Can't be negative").max(365, "Max 365 days"),
  taxRate: z.coerce.number().min(0, "Can't be negative").max(100, "Max 100%"),
  taxLabel: str(30),
  invoiceTitle: str(60).min(1, "Give invoices a title"),
  notes: str(2000),
  paymentInstructions: str(2000),
  footer: str(300),
  emailSubject: str(200).min(1, "Write a subject"),
  emailBody: str(5000).min(1, "Write a message"),
});

export async function saveSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const raw = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string"));
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrorsFrom(parsed.error.issues));
  const s = parsed.data;

  const dailyTargetMinutes = parseDuration(s.dailyTarget);
  if (dailyTargetMinutes === null) return fail("Check the daily target.", { dailyTarget: "Try 8h or 7h 30m" });

  await getSettings(); // ensures the row exists
  await getDb()
    .update(settings)
    .set({
      business: {
        name: s.businessName,
        ownerName: s.ownerName,
        email: s.businessEmail,
        phone: s.phone,
        address: s.address,
        taxId: s.taxId,
      },
      billTo: { name: s.billToName, contact: s.billToContact, address: s.billToAddress },
      recipientEmail: s.recipientEmail,
      ccEmail: s.ccEmail,
      currency: s.currency,
      timeZone: s.timeZone,
      dailyTargetMinutes,
      invoicePrefix: s.invoicePrefix,
      nextInvoiceSequence: s.nextInvoiceSequence,
      paymentTermsDays: s.paymentTermsDays,
      taxRateBps: Math.round(s.taxRate * 100),
      taxLabel: s.taxLabel || "Tax",
      invoiceTitle: s.invoiceTitle,
      notes: s.notes,
      paymentInstructions: s.paymentInstructions,
      footer: s.footer,
      emailSubject: s.emailSubject,
      emailBody: s.emailBody,
    })
    .where(eq(settings.id, 1));

  revalidatePath("/", "layout");
  return done("Settings saved.");
}

export async function sendTestEmail(): Promise<ActionResult> {
  await requireSession();
  const env = serverEnv();
  const mode = mailMode(env);
  if (mode === "none") {
    return fail("Gmail isn't set up yet. Add the Gmail variables described in docs/DEPLOYMENT.md, then redeploy.");
  }
  const s = await getSettings();
  const to = env.GMAIL_USER || s.business.email;
  if (!to) return fail("Add GMAIL_USER so there is an address to send the test to.");

  const text = `This is a test from your Digital Diary.\n\nIf you can read this, invoices will be sent from ${env.GMAIL_USER || "this account"}.`;
  try {
    await sendMail({
      fromName: s.business.name || s.business.ownerName,
      to,
      subject: "Digital Diary test email",
      text,
      html: textToHtml(text),
    });
  } catch (error) {
    return fail(describeMailError(error));
  }
  return done(mode === "dry-run" ? "Dry run: the test email was rendered but not sent." : `Test email sent to ${to}.`);
}
