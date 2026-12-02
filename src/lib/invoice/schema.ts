import { z } from "zod";
import { isISODate, isISOMonth } from "../dates";
import { isCurrencyCode } from "../money";

const text = (max: number) => z.string().max(max, `Keep this under ${max} characters`);
const cents = z.number().int().min(0).max(100_000_000_00);

export const invoiceDraftSchema = z.object({
  number: z.string().trim().min(1, "Give the invoice a number").max(40),
  title: text(60),
  periodMonth: z.string().refine(isISOMonth, "Pick a month"),
  issueDate: z.string().refine(isISODate, "Pick an issue date"),
  dueDate: z.string().refine(isISODate, "Pick a due date"),
  currency: z.string().refine(isCurrencyCode, "Use a 3-letter currency code like USD"),
  business: z.object({
    name: text(120),
    ownerName: text(120),
    email: text(200),
    phone: text(60),
    address: text(500),
    taxId: text(60),
  }),
  billTo: z.object({ name: text(120), contact: text(120), address: text(500) }),
  recipientEmail: z.union([z.literal(""), z.email("Enter a valid email address")]),
  ccEmail: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || isEmailListValid(v), "Separate CC addresses with commas"),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        categoryId: z.number().int().nullable(),
        name: z.string().trim().min(1, "Every line needs a name").max(120),
        description: text(1000),
        minutes: z
          .number()
          .int()
          .min(0)
          .max(31 * 24 * 60),
        rateCents: cents,
      }),
    )
    .max(50),
  extras: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        description: z.string().trim().min(1, "Describe each extra cost").max(300),
        amountCents: cents,
      }),
    )
    .max(50),
  taxRateBps: z.number().int().min(0).max(10000),
  taxLabel: text(30),
  discountCents: cents,
  notes: text(2000),
  paymentInstructions: text(2000),
  footer: text(300),
  emailSubject: text(200),
  emailBody: text(5000),
});

export function isEmailListValid(value: string): boolean {
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
    .every((v) => z.email().safeParse(v).success);
}
