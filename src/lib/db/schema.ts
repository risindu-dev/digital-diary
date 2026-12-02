import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { ExtraCost, InvoiceItem } from "../invoice/calc";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/** A kind of work, e.g. "Development". Carries the hourly rate used on invoices. */
export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    color: text("color").notNull(),
    hourlyRateCents: integer("hourly_rate_cents").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    archived: boolean("archived").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("categories_name_unique").on(sql`lower(${t.name})`),
    check("categories_rate_non_negative", sql`${t.hourlyRateCents} >= 0`),
  ],
);

/**
 * One block of work on one day. A running timer is an entry with
 * `startedAt` set and `endedAt` still null; at most one can exist.
 */
export const entries = pgTable(
  "entries",
  {
    id: serial("id").primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    minutes: integer("minutes").notNull().default(0),
    billable: boolean("billable").notNull().default(true),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("entries_date_idx").on(t.date),
    index("entries_category_idx").on(t.categoryId),
    uniqueIndex("entries_one_running_timer")
      .on(sql`(true)`)
      .where(sql`${t.startedAt} is not null and ${t.endedAt} is null`),
    check("entries_minutes_range", sql`${t.minutes} >= 0 and ${t.minutes} <= 1440`),
  ],
);

export type BusinessProfile = {
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
};

export type BillTo = {
  name: string;
  contact: string;
  address: string;
};

/** Single-row table (id = 1) with the freelancer's profile and invoice defaults. */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  business: jsonb("business").$type<BusinessProfile>().notNull(),
  billTo: jsonb("bill_to").$type<BillTo>().notNull(),
  recipientEmail: text("recipient_email").notNull().default(""),
  ccEmail: text("cc_email").notNull().default(""),
  currency: text("currency").notNull().default("USD"),
  timeZone: text("time_zone").notNull().default("UTC"),
  dailyTargetMinutes: integer("daily_target_minutes").notNull().default(480),
  invoicePrefix: text("invoice_prefix").notNull().default("INV-"),
  nextInvoiceSequence: integer("next_invoice_sequence").notNull().default(1),
  paymentTermsDays: integer("payment_terms_days").notNull().default(14),
  taxRateBps: integer("tax_rate_bps").notNull().default(0),
  taxLabel: text("tax_label").notNull().default("Tax"),
  invoiceTitle: text("invoice_title").notNull().default("Invoice"),
  notes: text("notes").notNull().default(""),
  paymentInstructions: text("payment_instructions").notNull().default(""),
  footer: text("footer").notNull().default(""),
  emailSubject: text("email_subject").notNull().default(""),
  emailBody: text("email_body").notNull().default(""),
  ...timestamps,
});

export const invoiceStatus = pgEnum("invoice_status", ["draft", "approved", "sent"]);

/**
 * An invoice is a snapshot: line items are copied from diary entries when it
 * is created (or regenerated), so later diary edits never change an invoice
 * that has already been approved or sent.
 */
export const invoices = pgTable(
  "invoices",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull(),
    periodMonth: text("period_month").notNull(), // YYYY-MM
    status: invoiceStatus("status").notNull().default("draft"),
    title: text("title").notNull(),
    issueDate: date("issue_date", { mode: "string" }).notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    currency: text("currency").notNull(),
    business: jsonb("business").$type<BusinessProfile>().notNull(),
    billTo: jsonb("bill_to").$type<BillTo>().notNull(),
    recipientEmail: text("recipient_email").notNull().default(""),
    ccEmail: text("cc_email").notNull().default(""),
    items: jsonb("items").$type<InvoiceItem[]>().notNull().default([]),
    extras: jsonb("extras").$type<ExtraCost[]>().notNull().default([]),
    taxRateBps: integer("tax_rate_bps").notNull().default(0),
    taxLabel: text("tax_label").notNull().default("Tax"),
    discountCents: integer("discount_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    notes: text("notes").notNull().default(""),
    paymentInstructions: text("payment_instructions").notNull().default(""),
    footer: text("footer").notNull().default(""),
    emailSubject: text("email_subject").notNull().default(""),
    emailBody: text("email_body").notNull().default(""),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    sentTo: text("sent_to"),
    lastSendError: text("last_send_error"),
    ...timestamps,
  },
  (t) => [uniqueIndex("invoices_number_unique").on(t.number), index("invoices_period_idx").on(t.periodMonth)],
);

export type Category = typeof categories.$inferSelect;
export type Entry = typeof entries.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;
export type InvoiceStatus = (typeof invoiceStatus.enumValues)[number];
