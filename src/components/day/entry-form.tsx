"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { saveEntry } from "@/app/actions/entries";
import type { Category } from "@/lib/db/schema";
import { formatDuration, minutesBetween, parseDuration } from "@/lib/time";
import { FormStatus } from "../form-status";
import { useFormAction } from "../use-form-action";
import { Button, cx, describedBy, Field } from "../ui";

export type EditableEntry = {
  id: number;
  title: string;
  notes: string;
  minutes: number;
  billable: boolean;
  categoryId: number;
};

export function EntryForm({
  date,
  categories,
  entry,
  onDone,
}: {
  date: string;
  categories: Category[];
  entry?: EditableEntry;
  onDone?: () => void;
}) {
  const [result, onSubmit, pending] = useFormAction(saveEntry);
  const [mode, setMode] = useState<"duration" | "times">("duration");
  const [duration, setDuration] = useState(entry ? formatDuration(entry.minutes) : "");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [showNotes, setShowNotes] = useState(Boolean(entry?.notes));
  const formRef = useRef<HTMLFormElement>(null);
  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  const prefix = entry ? `e${entry.id}-` : "new-";

  // After a successful add, clear the form for the next entry
  // (state adjusted during render, DOM reset and focus in the effect).
  const [handledAt, setHandledAt] = useState<number | undefined>(undefined);
  if (result?.ok && result.at !== handledAt) {
    setHandledAt(result.at);
    if (!entry) {
      setDuration("");
      setStart("");
      setEnd("");
      setShowNotes(false);
    }
  }

  useEffect(() => {
    if (!result?.ok) return;
    if (entry) {
      onDone?.();
    } else {
      formRef.current?.reset();
      formRef.current?.querySelector<HTMLInputElement>("input[name=title]")?.focus();
    }
  }, [result, entry, onDone]);

  const preview =
    mode === "duration"
      ? duration.trim()
        ? parseDuration(duration)
        : undefined
      : start && end
        ? minutesBetween(start, end)
        : undefined;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="date" value={date} />
      {entry ? <input type="hidden" name="id" value={entry.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
        <Field label="What did you work on?" htmlFor={`${prefix}title`} error={errors.title}>
          <input
            {...describedBy(`${prefix}title`, errors.title)}
            name="title"
            defaultValue={entry?.title}
            placeholder="e.g. Checkout page API"
            className="field-input"
            required
            maxLength={200}
          />
        </Field>
        <Field label="Category" htmlFor={`${prefix}category`} error={errors.categoryId}>
          <select
            {...describedBy(`${prefix}category`, errors.categoryId)}
            name="categoryId"
            defaultValue={entry?.categoryId ?? categories[0]?.id}
            className="field-input"
            required
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        {mode === "duration" ? (
          <Field
            label="Time spent"
            htmlFor={`${prefix}duration`}
            error={errors.duration}
            hint="1h 30m, 1.5 or 90m"
            className="w-44"
          >
            <input
              {...describedBy(`${prefix}duration`, errors.duration, true)}
              name="duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="1h 30m"
              className="field-input num"
              required
              autoComplete="off"
              inputMode="text"
            />
          </Field>
        ) : (
          <>
            <Field label="From" htmlFor={`${prefix}start`} className="w-32">
              <input
                {...describedBy(`${prefix}start`)}
                name="start"
                type="time"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="field-input num"
                required
              />
            </Field>
            <Field label="To" htmlFor={`${prefix}end`} error={errors.end} className="w-32">
              <input
                {...describedBy(`${prefix}end`, errors.end)}
                name="end"
                type="time"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="field-input num"
                required
              />
            </Field>
          </>
        )}

        <div className="pb-2 text-sm">
          <button
            type="button"
            className="font-semibold text-ink-soft underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink"
            onClick={() => setMode(mode === "duration" ? "times" : "duration")}
          >
            {mode === "duration" ? "Enter start and end times instead" : "Enter a duration instead"}
          </button>
          {preview !== undefined ? (
            <p className={cx("mt-1 num", preview === null ? "text-danger" : "text-ink-soft")}>
              {preview === null ? "Can't read that yet" : `= ${formatDuration(preview)}`}
            </p>
          ) : null}
        </div>
      </div>

      {showNotes ? (
        <Field label="Notes" htmlFor={`${prefix}notes`} hint="Only you see these. They don't go on the invoice.">
          <textarea
            {...describedBy(`${prefix}notes`, undefined, true)}
            name="notes"
            defaultValue={entry?.notes}
            rows={3}
            maxLength={2000}
            className="field-input"
          />
        </Field>
      ) : (
        <button
          type="button"
          onClick={() => setShowNotes(true)}
          className="self-start text-sm font-semibold text-ink-soft hover:text-ink"
        >
          + Add notes
        </button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="billable"
            defaultChecked={entry ? entry.billable : true}
            className="size-4 accent-ink"
          />
          Billable
        </label>
        <div className="flex items-center gap-2">
          {entry ? (
            <Button variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" variant={entry ? "ink" : "primary"} disabled={pending}>
            {entry ? (
              "Save entry"
            ) : (
              <>
                <Plus className="size-4" aria-hidden />
                Log entry
              </>
            )}
          </Button>
        </div>
      </div>
      <FormStatus result={result} />
    </form>
  );
}
