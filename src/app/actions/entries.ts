"use server";

import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, fieldErrorsFrom, type ActionResult } from "@/lib/action-result";
import { requireSession } from "@/lib/auth/session";
import { isISODate, todayInZone } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { categories, entries } from "@/lib/db/schema";
import { getSettings } from "@/lib/data";
import { elapsedMinutes, formatDuration, minutesBetween, parseDuration } from "@/lib/time";

const entrySchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  date: z.string().refine(isISODate, "Pick a valid date"),
  categoryId: z.coerce.number({ error: "Pick a category" }).int().positive("Pick a category"),
  title: z.string().trim().min(1, "Say what you worked on").max(200),
  notes: z.string().max(2000).default(""),
  duration: z.string().default(""),
  start: z.string().default(""),
  end: z.string().default(""),
  billable: z.boolean(),
});

function formValues(formData: FormData) {
  const get = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : undefined;
  };
  return {
    id: get("id") || undefined,
    date: get("date"),
    categoryId: get("categoryId"),
    title: get("title"),
    notes: get("notes") ?? "",
    duration: get("duration") ?? "",
    start: get("start") ?? "",
    end: get("end") ?? "",
    billable: formData.get("billable") === "on",
  };
}

async function categoryExists(id: number) {
  const [row] = await getDb().select({ id: categories.id }).from(categories).where(eq(categories.id, id));
  return Boolean(row);
}

export async function saveEntry(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const parsed = entrySchema.safeParse(formValues(formData));
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrorsFrom(parsed.error.issues));
  const input = parsed.data;

  let minutes: number | null;
  if (input.start || input.end) {
    minutes = minutesBetween(input.start, input.end);
    if (minutes === null) return fail("Check the times.", { end: "Use 24-hour times like 09:00 and 12:30" });
  } else {
    minutes = parseDuration(input.duration);
    if (minutes === null) return fail("Check the duration.", { duration: "Try 1h 30m, 1.5 or 90m" });
  }

  if (!(await categoryExists(input.categoryId))) return fail("That category no longer exists.");

  const values = {
    date: input.date,
    categoryId: input.categoryId,
    title: input.title,
    notes: input.notes,
    minutes,
    billable: input.billable,
  };

  const db = getDb();
  if (input.id) {
    const updated = await db.update(entries).set(values).where(eq(entries.id, input.id)).returning({ id: entries.id });
    if (updated.length === 0) return fail("That entry was deleted. Refresh the page.");
  } else {
    await db.insert(entries).values(values);
  }

  revalidatePath("/", "layout");
  return done(input.id ? "Entry updated." : `Logged ${formatDuration(minutes)}.`);
}

export async function deleteEntry(id: number): Promise<ActionResult> {
  await requireSession();
  await getDb().delete(entries).where(eq(entries.id, id));
  revalidatePath("/", "layout");
  return done("Entry deleted.");
}

const timerSchema = z.object({
  categoryId: z.coerce.number({ error: "Pick a category" }).int().positive("Pick a category"),
  title: z.string().trim().min(1, "Say what you're working on").max(200),
});

export async function startTimer(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const parsed = timerSchema.safeParse({ categoryId: formData.get("categoryId"), title: formData.get("title") });
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrorsFrom(parsed.error.issues));
  if (!(await categoryExists(parsed.data.categoryId))) return fail("That category no longer exists.");

  const { timeZone } = await getSettings();
  try {
    await getDb()
      .insert(entries)
      .values({
        date: todayInZone(timeZone),
        categoryId: parsed.data.categoryId,
        title: parsed.data.title,
        minutes: 0,
        startedAt: new Date(),
      });
  } catch (error) {
    // The partial unique index allows only one running timer.
    if (isUniqueViolation(error, "entries_one_running_timer"))
      return fail("A timer is already running. Stop it first.");
    throw error;
  }
  revalidatePath("/", "layout");
  return done("Timer started.");
}

const MAX_TIMER_MINUTES = 12 * 60;

export async function stopTimer(): Promise<ActionResult> {
  await requireSession();
  const db = getDb();
  const running = and(isNotNull(entries.startedAt), isNull(entries.endedAt));
  const [timer] = await db.select().from(entries).where(running);
  if (!timer?.startedAt) return fail("No timer is running.");

  const now = new Date();
  const elapsed = elapsedMinutes(timer.startedAt, now);
  const minutes = Math.min(elapsed, MAX_TIMER_MINUTES);
  await db.update(entries).set({ endedAt: now, minutes }).where(eq(entries.id, timer.id));

  revalidatePath("/", "layout");
  return elapsed > MAX_TIMER_MINUTES
    ? done(`Timer ran over 12 hours, so it was capped at ${formatDuration(minutes)}. Edit the entry if that's wrong.`)
    : done(`Logged ${formatDuration(minutes)}.`);
}

export async function discardTimer(): Promise<ActionResult> {
  await requireSession();
  await getDb()
    .delete(entries)
    .where(and(isNotNull(entries.startedAt), isNull(entries.endedAt)));
  revalidatePath("/", "layout");
  return done("Timer discarded.");
}
