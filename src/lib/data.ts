import "server-only";
import { and, asc, desc, eq, gte, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { requireSession } from "./auth/session";
import { monthRange, type ISODate, type ISOMonth } from "./dates";
import { getDb } from "./db";
import { categories, entries, invoices, settings, type Settings } from "./db/schema";
import {
  DEFAULT_EMAIL_BODY,
  DEFAULT_EMAIL_SUBJECT,
  DEFAULT_NOTES,
  DEFAULT_PAYMENT_INSTRUCTIONS,
} from "./invoice/template";

export const DEFAULT_SETTINGS = {
  id: 1,
  business: { name: "", ownerName: "", email: "", phone: "", address: "", taxId: "" },
  billTo: { name: "", contact: "", address: "" },
  notes: DEFAULT_NOTES,
  paymentInstructions: DEFAULT_PAYMENT_INSTRUCTIONS,
  footer: "",
  emailSubject: DEFAULT_EMAIL_SUBJECT,
  emailBody: DEFAULT_EMAIL_BODY,
} satisfies Partial<typeof settings.$inferInsert>;

/** Settings row, created with defaults on first use. */
export async function getSettings(): Promise<Settings> {
  await requireSession();
  const db = getDb();
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  if (row) return row;
  await db.insert(settings).values(DEFAULT_SETTINGS).onConflictDoNothing();
  const [created] = await db.select().from(settings).where(eq(settings.id, 1));
  return created;
}

export async function listCategories(opts: { includeArchived?: boolean } = {}) {
  await requireSession();
  const db = getDb();
  return db
    .select()
    .from(categories)
    .where(opts.includeArchived ? undefined : eq(categories.archived, false))
    .orderBy(asc(categories.sortOrder), asc(categories.id));
}

export async function categoryUsage(): Promise<Map<number, number>> {
  await requireSession();
  const rows = await getDb()
    .select({ categoryId: entries.categoryId, count: sql<number>`count(*)::int` })
    .from(entries)
    .groupBy(entries.categoryId);
  return new Map(rows.map((r) => [r.categoryId, r.count]));
}

const entryColumns = {
  id: entries.id,
  date: entries.date,
  title: entries.title,
  notes: entries.notes,
  minutes: entries.minutes,
  billable: entries.billable,
  startedAt: entries.startedAt,
  endedAt: entries.endedAt,
  categoryId: entries.categoryId,
  categoryName: categories.name,
  categoryColor: categories.color,
  categoryRateCents: categories.hourlyRateCents,
  categorySortOrder: categories.sortOrder,
};

export type EntryRow = Awaited<ReturnType<typeof entriesBetween>>[number];

/** Finished entries in an inclusive date range (running timers excluded). */
export async function entriesBetween(start: ISODate, end: ISODate) {
  await requireSession();
  return getDb()
    .select(entryColumns)
    .from(entries)
    .innerJoin(categories, eq(entries.categoryId, categories.id))
    .where(
      and(
        gte(entries.date, start),
        lte(entries.date, end),
        sql`not (${entries.startedAt} is not null and ${entries.endedAt} is null)`,
      ),
    )
    .orderBy(asc(entries.date), asc(entries.createdAt));
}

export async function entriesOn(date: ISODate) {
  return entriesBetween(date, date);
}

export async function runningTimer() {
  await requireSession();
  const [row] = await getDb()
    .select(entryColumns)
    .from(entries)
    .innerJoin(categories, eq(entries.categoryId, categories.id))
    .where(and(isNotNull(entries.startedAt), isNull(entries.endedAt)))
    .limit(1);
  return row ?? null;
}

export type DaySummary = { date: ISODate; minutes: number; byCategory: { categoryId: number; minutes: number }[] };

export type MonthSummary = {
  month: ISOMonth;
  days: Map<ISODate, DaySummary>;
  categories: {
    categoryId: number;
    name: string;
    color: string;
    rateCents: number;
    minutes: number;
    billableMinutes: number;
    amountCents: number;
  }[];
  totalMinutes: number;
  billableMinutes: number;
  amountCents: number;
  daysWorked: number;
};

export async function monthSummary(month: ISOMonth): Promise<MonthSummary> {
  const { start, end } = monthRange(month);
  const rows = await entriesBetween(start, end);

  const days = new Map<ISODate, DaySummary>();
  const cats = new Map<number, MonthSummary["categories"][number] & { sortOrder: number }>();

  for (const r of rows) {
    const day = days.get(r.date) ?? { date: r.date, minutes: 0, byCategory: [] };
    day.minutes += r.minutes;
    const slot = day.byCategory.find((c) => c.categoryId === r.categoryId);
    if (slot) slot.minutes += r.minutes;
    else day.byCategory.push({ categoryId: r.categoryId, minutes: r.minutes });
    days.set(r.date, day);

    const cat = cats.get(r.categoryId) ?? {
      categoryId: r.categoryId,
      name: r.categoryName,
      color: r.categoryColor,
      rateCents: r.categoryRateCents,
      sortOrder: r.categorySortOrder,
      minutes: 0,
      billableMinutes: 0,
      amountCents: 0,
    };
    cat.minutes += r.minutes;
    if (r.billable) cat.billableMinutes += r.minutes;
    cats.set(r.categoryId, cat);
  }

  const categoryList = [...cats.values()]
    .map((c) => ({ ...c, amountCents: Math.round((c.billableMinutes * c.rateCents) / 60) }))
    .sort((a, b) => b.minutes - a.minutes || a.sortOrder - b.sortOrder);

  return {
    month,
    days,
    categories: categoryList,
    totalMinutes: categoryList.reduce((s, c) => s + c.minutes, 0),
    billableMinutes: categoryList.reduce((s, c) => s + c.billableMinutes, 0),
    amountCents: categoryList.reduce((s, c) => s + c.amountCents, 0),
    daysWorked: days.size,
  };
}

export async function listInvoices() {
  await requireSession();
  return getDb()
    .select({
      id: invoices.id,
      number: invoices.number,
      periodMonth: invoices.periodMonth,
      status: invoices.status,
      totalCents: invoices.totalCents,
      currency: invoices.currency,
      issueDate: invoices.issueDate,
      dueDate: invoices.dueDate,
      sentAt: invoices.sentAt,
      sentTo: invoices.sentTo,
      billToName: sql<string>`${invoices.billTo}->>'name'`,
    })
    .from(invoices)
    .orderBy(desc(invoices.periodMonth), desc(invoices.id));
}

export async function getInvoice(id: number) {
  await requireSession();
  const [row] = await getDb().select().from(invoices).where(eq(invoices.id, id));
  return row ?? null;
}
