"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { deleteEntry } from "@/app/actions/entries";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/db/schema";
import { formatDuration } from "@/lib/time";
import { FormStatus } from "../form-status";
import { InlineConfirm } from "../inline-confirm";
import { Button, Swatch } from "../ui";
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
  const [confirming, setConfirming] = useState<number | null>(null);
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
              <>
                <div className="flex items-start gap-4">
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
                    {entry.notes ? (
                      <p className="mt-2 text-sm text-ink-soft whitespace-pre-line">{entry.notes}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <p className="num font-display text-lg font-bold leading-tight">{formatDuration(entry.minutes)}</p>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit ${entry.title}`}
                        onClick={() => {
                          setConfirming(null);
                          setEditing(entry.id);
                        }}
                      >
                        <Pencil className="size-3.5" aria-hidden />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${entry.title}`}
                        className="hover:text-danger"
                        disabled={pending}
                        onClick={() => setConfirming(entry.id)}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
                {confirming === entry.id ? (
                  <InlineConfirm
                    className="mt-3"
                    message={
                      <>
                        Delete <span className="font-semibold">{entry.title}</span> ({formatDuration(entry.minutes)})?
                        This can&apos;t be undone.
                      </>
                    }
                    confirmLabel="Delete entry"
                    pending={pending}
                    onCancel={() => setConfirming(null)}
                    onConfirm={() =>
                      startTransition(async () => {
                        setResult(await deleteEntry(entry.id));
                        setConfirming(null);
                      })
                    }
                  />
                ) : null}
              </>
            )}
          </li>
        ))}
      </ol>
      <FormStatus result={result} className="mt-2" />
    </div>
  );
}
