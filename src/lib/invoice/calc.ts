/**
 * Invoice math. Pure functions only — the same code computes the live
 * preview in the browser, the PDF, and the stored totals.
 */

export type InvoiceItem = {
  id: string;
  categoryId: number | null;
  name: string;
  description: string;
  minutes: number;
  rateCents: number;
};

export type ExtraCost = {
  id: string;
  description: string;
  amountCents: number;
};

export type InvoiceTotals = {
  minutes: number;
  laborCents: number;
  extrasCents: number;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
};

export function itemAmountCents(item: Pick<InvoiceItem, "minutes" | "rateCents">): number {
  return Math.round((item.minutes * item.rateCents) / 60);
}

export function computeTotals(input: {
  items: InvoiceItem[];
  extras: ExtraCost[];
  taxRateBps: number;
  discountCents: number;
}): InvoiceTotals {
  const minutes = input.items.reduce((sum, i) => sum + i.minutes, 0);
  const laborCents = input.items.reduce((sum, i) => sum + itemAmountCents(i), 0);
  const extrasCents = input.extras.reduce((sum, e) => sum + e.amountCents, 0);
  const subtotalCents = laborCents + extrasCents;
  const discountCents = Math.min(Math.max(0, input.discountCents), Math.max(0, subtotalCents));
  const taxable = subtotalCents - discountCents;
  const taxCents = Math.round((taxable * Math.max(0, input.taxRateBps)) / 10000);
  return {
    minutes,
    laborCents,
    extrasCents,
    subtotalCents,
    discountCents,
    taxCents,
    totalCents: taxable + taxCents,
  };
}

export type EntryForInvoice = {
  categoryId: number;
  categoryName: string;
  rateCents: number;
  sortOrder: number;
  minutes: number;
  title: string;
};

const MAX_TASKS_IN_DESCRIPTION = 5;

/**
 * Group a month's billable entries into one invoice line per category.
 * The description lists the tasks that took the most time, so the client
 * sees what the hours went into without one line per diary entry.
 */
export function buildItemsFromEntries(entries: EntryForInvoice[]): InvoiceItem[] {
  type Task = { label: string; minutes: number };
  const byCategory = new Map<
    number,
    { name: string; rateCents: number; sortOrder: number; minutes: number; tasks: Map<string, Task> }
  >();

  for (const entry of entries) {
    let group = byCategory.get(entry.categoryId);
    if (!group) {
      group = {
        name: entry.categoryName,
        rateCents: entry.rateCents,
        sortOrder: entry.sortOrder,
        minutes: 0,
        tasks: new Map(),
      };
      byCategory.set(entry.categoryId, group);
    }
    group.minutes += entry.minutes;

    const label = entry.title.trim();
    if (!label) continue;
    // Same task typed with different casing counts as one task; first casing wins.
    const key = label.toLowerCase();
    const task = group.tasks.get(key);
    if (task) task.minutes += entry.minutes;
    else group.tasks.set(key, { label, minutes: entry.minutes });
  }

  return [...byCategory.entries()]
    .sort(([, a], [, b]) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map(([categoryId, group]) => {
      const tasks = [...group.tasks.values()].sort((a, b) => b.minutes - a.minutes).map((t) => t.label);
      const shown = tasks.slice(0, MAX_TASKS_IN_DESCRIPTION);
      const rest = tasks.length - shown.length;
      const description = shown.join("; ") + (rest > 0 ? `; and ${rest} more` : "");
      return {
        id: `cat-${categoryId}`,
        categoryId,
        name: group.name,
        description,
        minutes: group.minutes,
        rateCents: group.rateCents,
      };
    });
}

/** "INV-" + 2026 + 7 → "INV-2026-0007" */
export function formatInvoiceNumber(prefix: string, year: number, sequence: number): string {
  return `${prefix}${year}-${String(sequence).padStart(4, "0")}`;
}
