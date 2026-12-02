"use client";

import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { deleteCategory, moveCategory, saveCategory, setCategoryArchived } from "@/app/actions/categories";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/db/schema";
import { centsToInput, formatMoney } from "@/lib/money";
import { CATEGORY_COLORS } from "@/lib/palette";
import { FormStatus } from "../form-status";
import { InlineConfirm } from "../inline-confirm";
import { useFormAction } from "../use-form-action";
import { Button, cx, describedBy, Field, Panel } from "../ui";

function ColorPicker({ name, value, onChange }: { name: string; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold mb-1.5">Color</legend>
      <div className="flex flex-wrap gap-2">
        {CATEGORY_COLORS.map((c) => (
          <label key={c.hex} className="relative cursor-pointer">
            <input
              type="radio"
              name={name}
              value={c.hex}
              checked={value === c.hex}
              onChange={() => onChange(c.hex)}
              className="peer sr-only"
            />
            <span
              className="block size-8 rounded-full ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink"
              style={{ backgroundColor: c.hex }}
            />
            <span className="sr-only">{c.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CategoryForm({
  category,
  currency,
  defaultColor,
  onDone,
}: {
  category?: Category;
  currency: string;
  defaultColor: string;
  onDone?: () => void;
}) {
  const [result, onSubmit, pending] = useFormAction(saveCategory);
  const [color, setColor] = useState(category?.color ?? defaultColor);
  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const p = category ? `c${category.id}-` : "new-";

  const [name, setName] = useState(category?.name ?? "");
  const [rate, setRate] = useState(category ? centsToInput(category.hourlyRateCents) : "");

  // After adding, clear the fields (state, not form.reset(): a DOM reset
  // would snap the color radios back out of sync with React).
  const [handledAt, setHandledAt] = useState<number | undefined>(undefined);
  if (result?.ok && result.at !== handledAt) {
    setHandledAt(result.at);
    if (!category) {
      setName("");
      setRate("");
    }
  }

  useEffect(() => {
    if (result?.ok && category) onDone?.();
  }, [result, category, onDone]);

  // When a category is added, the next unused color becomes the default.
  const [lastDefault, setLastDefault] = useState(defaultColor);
  if (!category && defaultColor !== lastDefault) {
    setLastDefault(defaultColor);
    setColor(defaultColor);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Field label="Name" htmlFor={`${p}name`} error={errors.name}>
          <input
            {...describedBy(`${p}name`, errors.name)}
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Development"
            required
            maxLength={60}
            className="field-input"
          />
        </Field>
        <Field label={`Hourly rate (${currency})`} htmlFor={`${p}rate`} error={errors.rate}>
          <input
            {...describedBy(`${p}rate`, errors.rate)}
            name="rate"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            placeholder="0.00"
            inputMode="decimal"
            className="field-input num"
          />
        </Field>
      </div>
      <ColorPicker name="color" value={color} onChange={setColor} />
      <div className="flex items-center gap-2">
        <Button type="submit" variant={category ? "ink" : "primary"} disabled={pending}>
          {category ? "Save category" : "Add category"}
        </Button>
        {category ? (
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        ) : null}
      </div>
      <FormStatus result={result} />
    </form>
  );
}

export function CategoryManager({
  categories,
  usage,
  currency,
}: {
  categories: Category[];
  usage: Record<number, number>;
  currency: string;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const run = (fn: () => Promise<ActionResult>) => startTransition(async () => setResult(await fn()));

  const active = categories.filter((c) => !c.archived);
  const archived = categories.filter((c) => c.archived);
  const usedColors = new Set(active.map((c) => c.color));
  const defaultColor = CATEGORY_COLORS.find((c) => !usedColors.has(c.hex))?.hex ?? CATEGORY_COLORS[0].hex;

  const row = (c: Category, index: number, list: Category[]) => (
    <li key={c.id} className="py-4">
      {editing === c.id ? (
        <div className="rounded-[var(--radius-control)] bg-paper p-4">
          <CategoryForm category={c} currency={currency} defaultColor={c.color} onDone={() => setEditing(null)} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <span aria-hidden className="size-4 rounded-full" style={{ backgroundColor: c.color }} />
          <div className="min-w-0 flex-1">
            <p className={cx("font-semibold", c.archived && "text-ink-soft")}>{c.name}</p>
            <p className="text-sm text-ink-soft">
              {usage[c.id] ? `${usage[c.id]} ${usage[c.id] === 1 ? "entry" : "entries"}` : "Not used yet"}
            </p>
          </div>
          <p className="num font-semibold">
            {formatMoney(c.hourlyRateCents, currency)}
            <span className="font-normal text-ink-soft"> / hour</span>
          </p>
          <div className="flex gap-1">
            {!c.archived ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Move ${c.name} up`}
                  disabled={pending || index === 0}
                  onClick={() => run(() => moveCategory(c.id, -1))}
                >
                  <ArrowUp className="size-4" aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Move ${c.name} down`}
                  disabled={pending || index === list.length - 1}
                  onClick={() => run(() => moveCategory(c.id, 1))}
                >
                  <ArrowDown className="size-4" aria-hidden />
                </Button>
                <Button variant="ghost" size="sm" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c.id)}>
                  <Pencil className="size-4" aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Archive ${c.name}`}
                  disabled={pending}
                  onClick={() => run(() => setCategoryArchived(c.id, true))}
                >
                  <Archive className="size-4" aria-hidden />
                </Button>
              </>
            ) : (
              <Button
                variant="quiet"
                size="sm"
                disabled={pending}
                onClick={() => run(() => setCategoryArchived(c.id, false))}
              >
                <ArchiveRestore className="size-4" aria-hidden />
                Restore
              </Button>
            )}
            {!usage[c.id] ? (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Delete ${c.name}`}
                disabled={pending}
                onClick={() => setConfirming(c.id)}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            ) : null}
          </div>
        </div>
      )}
      {confirming === c.id && editing !== c.id ? (
        <InlineConfirm
          className="mt-3"
          message={
            <>
              Delete the <span className="font-semibold">{c.name}</span> category?
            </>
          }
          confirmLabel="Delete category"
          pending={pending}
          onCancel={() => setConfirming(null)}
          onConfirm={() =>
            startTransition(async () => {
              setResult(await deleteCategory(c.id));
              setConfirming(null);
            })
          }
        />
      ) : null}
    </li>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px] items-start">
      <section aria-labelledby="cat-list">
        <h2 id="cat-list" className="text-lg font-bold">
          Your categories
        </h2>
        {active.length === 0 ? (
          <p className="mt-2 text-ink-soft">
            No categories yet. Add the kinds of work you do, like Development or Meetings.
          </p>
        ) : (
          <ol className="divide-y divide-rule">{active.map(row)}</ol>
        )}
        <FormStatus result={result} />
        {archived.length > 0 ? (
          <details className="mt-6">
            <summary className="cursor-pointer text-sm font-semibold text-ink-soft hover:text-ink">
              Archived ({archived.length})
            </summary>
            <p className="mt-2 text-sm text-ink-soft">
              Archived categories keep their past entries but can&apos;t be picked for new ones.
            </p>
            <ul className="divide-y divide-rule">{archived.map(row)}</ul>
          </details>
        ) : null}
      </section>

      <Panel className="p-5 sm:p-6" aria-labelledby="cat-add">
        <h2 id="cat-add" className="text-lg font-bold mb-4">
          Add a category
        </h2>
        <CategoryForm currency={currency} defaultColor={defaultColor} />
      </Panel>
    </div>
  );
}
