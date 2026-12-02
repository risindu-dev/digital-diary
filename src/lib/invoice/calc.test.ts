import { describe, expect, it } from "vitest";
import {
  buildItemsFromEntries,
  computeTotals,
  formatInvoiceNumber,
  itemAmountCents,
  type EntryForInvoice,
} from "./calc";

const dev = { categoryId: 1, categoryName: "Development", rateCents: 5000, sortOrder: 0 };
const design = { categoryId: 2, categoryName: "Design", rateCents: 4000, sortOrder: 1 };

describe("itemAmountCents", () => {
  it("bills by the minute", () => {
    expect(itemAmountCents({ minutes: 90, rateCents: 5000 })).toBe(7500);
    expect(itemAmountCents({ minutes: 20, rateCents: 5000 })).toBe(1667); // 16.666… rounds
  });
});

describe("computeTotals", () => {
  const items = [
    { id: "a", categoryId: 1, name: "Dev", description: "", minutes: 600, rateCents: 5000 },
    { id: "b", categoryId: 2, name: "Design", description: "", minutes: 90, rateCents: 4000 },
  ];
  const extras = [{ id: "x", description: "Hosting", amountCents: 2500 }];

  it("adds labour and extras", () => {
    const t = computeTotals({ items, extras, taxRateBps: 0, discountCents: 0 });
    expect(t.minutes).toBe(690);
    expect(t.laborCents).toBe(50000 + 6000);
    expect(t.extrasCents).toBe(2500);
    expect(t.subtotalCents).toBe(58500);
    expect(t.totalCents).toBe(58500);
  });

  it("applies discount before tax", () => {
    const t = computeTotals({ items, extras, taxRateBps: 1000, discountCents: 8500 });
    expect(t.discountCents).toBe(8500);
    expect(t.taxCents).toBe(5000); // 10% of 50,000
    expect(t.totalCents).toBe(55000);
  });

  it("never discounts below zero", () => {
    const t = computeTotals({ items: [], extras, taxRateBps: 0, discountCents: 999999 });
    expect(t.discountCents).toBe(2500);
    expect(t.totalCents).toBe(0);
  });

  it("handles an empty invoice", () => {
    const t = computeTotals({ items: [], extras: [], taxRateBps: 1500, discountCents: 0 });
    expect(t.totalCents).toBe(0);
  });
});

describe("buildItemsFromEntries", () => {
  const entries: EntryForInvoice[] = [
    { ...design, minutes: 60, title: "Logo concepts" },
    { ...dev, minutes: 120, title: "API endpoints" },
    { ...dev, minutes: 30, title: "Code review" },
    { ...dev, minutes: 90, title: "api endpoints" },
    { ...dev, minutes: 15, title: "" },
  ];

  it("groups one line per category in category order", () => {
    const items = buildItemsFromEntries(entries);
    expect(items.map((i) => i.name)).toEqual(["Development", "Design"]);
    expect(items[0]).toMatchObject({ categoryId: 1, minutes: 255, rateCents: 5000 });
    expect(items[1]).toMatchObject({ categoryId: 2, minutes: 60, rateCents: 4000 });
  });

  it("lists tasks by time spent, merging different casing", () => {
    const [devItem] = buildItemsFromEntries(entries);
    expect(devItem.description).toBe("API endpoints; Code review");
  });

  it("summarises long task lists", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ ...dev, minutes: 60 - i, title: `Task ${i + 1}` }));
    const [item] = buildItemsFromEntries(many);
    expect(item.description).toBe("Task 1; Task 2; Task 3; Task 4; Task 5; and 3 more");
  });

  it("returns nothing for an empty month", () => {
    expect(buildItemsFromEntries([])).toEqual([]);
  });
});

describe("formatInvoiceNumber", () => {
  it("pads the sequence", () => {
    expect(formatInvoiceNumber("INV-", 2026, 7)).toBe("INV-2026-0007");
  });
});
