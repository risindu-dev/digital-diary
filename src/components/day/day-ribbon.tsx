"use client";

import { useState } from "react";
import { formatDuration } from "@/lib/time";
import { cx } from "../ui";

export type RibbonEntry = { id: number; title: string; minutes: number; color: string; categoryName: string };

/**
 * The day as one strip of ink: each entry is a block sized by its duration,
 * laid against the daily target. The strip grows past the target mark on
 * long days. The entry list below is the table view of the same data.
 */
export function DayRibbon({ entries, targetMinutes }: { entries: RibbonEntry[]; targetMinutes: number }) {
  const [active, setActive] = useState<number | null>(null);
  const total = entries.reduce((s, e) => s + e.minutes, 0);
  const scale = Math.max(targetMinutes, total, 1);
  const targetPct = (targetMinutes / scale) * 100;
  const hovered = entries.find((e) => e.id === active);

  return (
    <div>
      <div className="relative h-14">
        {/* Track */}
        <div className="absolute inset-0 rounded-[10px] bg-paper-deep" />
        {/* Blocks */}
        <div className="absolute inset-0 flex gap-[2px] overflow-hidden rounded-[10px]">
          {entries.map((e) => (
            <button
              key={e.id}
              type="button"
              aria-label={`${e.title}, ${e.categoryName}, ${formatDuration(e.minutes)}`}
              onMouseEnter={() => setActive(e.id)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(e.id)}
              onBlur={() => setActive(null)}
              className={cx(
                "h-full min-w-[3px] transition-opacity focus-visible:outline-offset-[-3px]",
                active !== null && active !== e.id && "opacity-40",
              )}
              style={{ width: `${(e.minutes / scale) * 100}%`, backgroundColor: e.color }}
            />
          ))}
        </div>
        {/* Target marker */}
        {targetMinutes > 0 ? (
          <div
            aria-hidden
            className="pointer-events-none absolute -top-2 -bottom-2 w-0 border-l-2 border-dashed border-ink"
            style={{ left: `calc(${Math.min(targetPct, 100)}% - 1px)` }}
          />
        ) : null}
      </div>

      <div className="mt-3 flex min-h-6 items-baseline justify-between gap-4 text-sm">
        <p className="text-ink-soft truncate" aria-live="polite">
          {hovered ? (
            <>
              <span className="font-semibold text-ink">{hovered.title}</span> in {hovered.categoryName},{" "}
              <span className="num">{formatDuration(hovered.minutes)}</span>
            </>
          ) : entries.length > 0 ? (
            "Point at a block to see what it was."
          ) : (
            "Nothing logged yet."
          )}
        </p>
        <p className="shrink-0 text-ink-soft">
          Target <span className="num font-semibold text-ink">{formatDuration(targetMinutes)}</span>
        </p>
      </div>
    </div>
  );
}
