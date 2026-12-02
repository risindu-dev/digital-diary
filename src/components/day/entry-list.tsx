"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { deleteEntry } from "@/app/actions/entries";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/db/schema";
import { formatDuration } from "@/lib/time";
import { FormStatus } from "../form-status";
import { Button, cx, Swatch } from "../ui";
import { EntryForm, type EditableEntry } from "./entry-form";

export type ListEntry = EditableEntry & { categoryName: string; categoryColor: string };

export function EntryList({
  date,
  entries,
  categories,
}: {
  date: string;
  entries: ListEntry[];
  categories: Category[];
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  // Archived categories still need to show up when editing an old entry.
  const optionsFor = (entry: ListEntry) =>
    categories.some((c) => c.id === entry.categoryId)
      ? categories
      : [...categories, { id: entry.categoryId, name: `${entry.categoryName} (archived)` } as Category];

  return (
    <div>
      <ol className="divide-y divide-rule">
        {entries.map((entry) => (
          <li key={entry.id} className="py-4 first:pt-0">
            {editing === entry.id ? (
              <div className="rounded-[var(--radius-control)] bg-paper p-4">
                <EntryForm date={date} categories={optionsFor(entry)} entry={entry} onDone={() => setEditing(null)} />
              </div>
            ) : (
              <div className="group flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{entry.title}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
                    <span className="inline-flex items-center gap-1.5">
                      <Swatch color={entry.categoryColor} />
                      {entry.categoryName}
                    </span>
                    {!entry.billable ? (
                      <span className="rounded-full border border-rule px-2 py-px text-xs font-semibold">
                        Not billable
                      </span>
                    ) : null}
                  </p>
                  {entry.notes ? <p className="mt-2 text-sm text-ink-soft whitespace-pre-line">{entry.notes}</p> : null}
                </div>
                <p className="num font-display text-lg font-bold">{formatDuration(entry.minutes)}</p>
                <div
                  className={cx(
                    "flex gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
                  )}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Edit ${entry.title}`}
                    onClick={() => setEditing(entry.id)}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${entry.title}`}
                    disabled={pending}
                    onClick={() => {
                      if (confirm(`Delete "${entry.title}" (${formatDuration(entry.minutes)})?`)) {
                        startTransition(async () => setResult(await deleteEntry(entry.id)));
                      }
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      <FormStatus result={result} className="mt-2" />
    </div>
  );
}
