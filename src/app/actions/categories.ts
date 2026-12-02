"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, fieldErrorsFrom, type ActionResult } from "@/lib/action-result";
import { requireSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { categories, entries } from "@/lib/db/schema";
import { parseMoney } from "@/lib/money";
import { CATEGORY_COLORS } from "@/lib/palette";

const categorySchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, "Name the category").max(60),
  color: z.enum(CATEGORY_COLORS.map((c) => c.hex) as [string, ...string[]], { error: "Pick a color" }),
  rate: z.string(),
});

export async function saveCategory(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const parsed = categorySchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    color: formData.get("color"),
    rate: formData.get("rate") ?? "",
  });
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrorsFrom(parsed.error.issues));

  const rateCents = parsed.data.rate.trim() === "" ? 0 : parseMoney(parsed.data.rate);
  if (rateCents === null || rateCents < 0) return fail("Check the rate.", { rate: "Enter an amount like 45 or 45.50" });

  const db = getDb();
  try {
    if (parsed.data.id) {
      await db
        .update(categories)
        .set({ name: parsed.data.name, color: parsed.data.color, hourlyRateCents: rateCents })
        .where(eq(categories.id, parsed.data.id));
    } else {
      const [{ next }] = await db
        .select({ next: sql<number>`coalesce(max(${categories.sortOrder}), -1)::int + 1` })
        .from(categories);
      await db
        .insert(categories)
        .values({ name: parsed.data.name, color: parsed.data.color, hourlyRateCents: rateCents, sortOrder: next });
    }
  } catch (error) {
    if (isUniqueViolation(error, "categories_name_unique")) {
      return fail("That name is taken.", { name: "You already have a category with this name" });
    }
    throw error;
  }

  revalidatePath("/", "layout");
  return done(parsed.data.id ? "Category saved." : `Added ${parsed.data.name}.`);
}

export async function setCategoryArchived(id: number, archived: boolean): Promise<ActionResult> {
  await requireSession();
  await getDb().update(categories).set({ archived }).where(eq(categories.id, id));
  revalidatePath("/", "layout");
  return done(archived ? "Category archived." : "Category restored.");
}

export async function deleteCategory(id: number): Promise<ActionResult> {
  await requireSession();
  const db = getDb();
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(entries)
    .where(eq(entries.categoryId, id));
  if (count > 0) return fail(`This category has ${count} diary entries. Archive it instead to keep them.`);
  await db.delete(categories).where(eq(categories.id, id));
  revalidatePath("/", "layout");
  return done("Category deleted.");
}

export async function moveCategory(id: number, direction: -1 | 1): Promise<ActionResult> {
  await requireSession();
  const db = getDb();
  const all = await db.select({ id: categories.id }).from(categories).orderBy(categories.sortOrder, categories.id);
  const index = all.findIndex((c) => c.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= all.length) return done();
  [all[index], all[target]] = [all[target], all[index]];
  await db.transaction(async (tx) => {
    for (const [order, row] of all.entries()) {
      await tx.update(categories).set({ sortOrder: order }).where(eq(categories.id, row.id));
    }
  });
  revalidatePath("/", "layout");
  return done();
}
