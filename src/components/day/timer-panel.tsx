"use client";

import { Play, Square, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { discardTimer, startTimer, stopTimer } from "@/app/actions/entries";
import type { ActionResult } from "@/lib/action-result";
import type { Category } from "@/lib/db/schema";
import { FormStatus } from "../form-status";
import { InlineConfirm } from "../inline-confirm";
import { useFormAction } from "../use-form-action";
import { Button, describedBy, Swatch } from "../ui";

export type RunningTimer = {
  title: string;
  categoryName: string;
  categoryColor: string;
  startedAt: string; // ISO
};

function useElapsed(startedAt: string) {
  // null until mounted: the server's clock must not end up in the HTML,
  // or hydration sees a different time than the browser.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  if (now === null) return "–:––:––";
  const seconds = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function Running({ timer, onResult }: { timer: RunningTimer; onResult: (r: ActionResult) => void }) {
  const elapsed = useElapsed(timer.startedAt);
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);

  return (
    <div className="rounded-[var(--radius-panel)] bg-highlight p-5 sm:p-6 text-ink shadow-[0_1px_0_#c9a812]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden className="live-dot size-2 rounded-full bg-ink" />
            Timer running
          </p>
          <p className="mt-1 font-display text-xl font-bold truncate">{timer.title}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm">
            <Swatch color={timer.categoryColor} className="ring-2 ring-highlight" />
            {timer.categoryName}
          </p>
        </div>
        <p className="font-display num text-[2.75rem] leading-none font-bold" aria-label={`Elapsed ${elapsed}`}>
          {elapsed}
        </p>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="ink"
          disabled={pending}
          onClick={() => startTransition(async () => onResult(await stopTimer()))}
        >
          <Square className="size-4" aria-hidden />
          Stop and log
        </Button>
        <Button
          variant="ghost"
          className="hover:bg-[#f0cc2e]"
          disabled={pending || asking}
          onClick={() => setAsking(true)}
        >
          <Trash2 className="size-4" aria-hidden />
          Discard
        </Button>
      </div>
      {asking ? (
        <InlineConfirm
          className="mt-4"
          message="Discard this timer? The time won't be logged."
          confirmLabel="Discard timer"
          cancelLabel="Keep running"
          pending={pending}
          onCancel={() => setAsking(false)}
          onConfirm={() => startTransition(async () => onResult(await discardTimer()))}
        />
      ) : null}
    </div>
  );
}

function Idle({ categories }: { categories: Category[] }) {
  const [result, onSubmit, pending] = useFormAction(startTimer);
  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};

  return (
    <form onSubmit={onSubmit} className="rounded-[var(--radius-panel)] border border-rule bg-surface p-5 sm:p-6">
      <p className="font-display text-lg font-bold">Start a timer</p>
      <p className="text-sm text-ink-soft">It keeps running if you close the tab.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_200px_auto]">
        <div>
          <label htmlFor="timer-title" className="sr-only">
            What are you working on?
          </label>
          <input
            {...describedBy("timer-title", errors.title)}
            name="title"
            placeholder="What are you working on?"
            className="field-input"
            required
            maxLength={200}
          />
        </div>
        <div>
          <label htmlFor="timer-category" className="sr-only">
            Category
          </label>
          <select
            {...describedBy("timer-category", errors.categoryId)}
            name="categoryId"
            className="field-input"
            required
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="primary" disabled={pending}>
          <Play className="size-4" aria-hidden />
          Start
        </Button>
      </div>
      <FormStatus result={result} className="mt-2" />
    </form>
  );
}

export function TimerPanel({ timer, categories }: { timer: RunningTimer | null; categories: Category[] }) {
  // Held here so "Logged 1h 05m." survives the switch from the running panel back to the start form.
  const [stopResult, setStopResult] = useState<ActionResult | null>(null);
  return (
    <div>
      {timer ? <Running timer={timer} onResult={setStopResult} /> : <Idle categories={categories} />}
      <FormStatus result={stopResult} className="mt-2" />
    </div>
  );
}
