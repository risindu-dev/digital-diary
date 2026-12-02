"use client";

import { useState } from "react";
import { formatDuration } from "@/lib/time";
import { cx } from "../ui";

export type DailyPoint = {
  date: string;
  label: string; // "Mon 3 Nov"
  minutes: number;
  parts: { name: string; color: string; minutes: number }[];
};

const HEIGHT = 200;

function niceMaxHours(maxMinutes: number, targetMinutes: number) {
  const hours = Math.max(maxMinutes, targetMinutes, 60) / 60;
  const step = hours > 10 ? 4 : 2;
  return Math.ceil(hours / step) * step;
}

/**
 * Hours per day for one month: a single series, so one ink color and no
 * legend; the dashed line is the daily target. Hover or focus a column for
 * the day's breakdown. The table below is the same data for screen readers.
 */
export function DailyHoursChart({
  points,
  targetMinutes,
  today,
}: {
  points: DailyPoint[];
  targetMinutes: number;
  today: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const maxHours = niceMaxHours(Math.max(0, ...points.map((p) => p.minutes)), targetMinutes);
  const ticks = Array.from({ length: maxHours / (maxHours > 10 ? 4 : 2) + 1 }, (_, i) => i * (maxHours > 10 ? 4 : 2));
  const y = (minutes: number) => (minutes / 60 / maxHours) * HEIGHT;
  const hovered = active !== null ? points[active] : null;

  return (
    <div>
      <div className="relative flex gap-3" style={{ height: HEIGHT + 24 }}>
        {/* Y axis */}
        <div className="relative w-7 shrink-0 text-right text-xs text-ink-faint num" aria-hidden>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2"
              style={{ bottom: 24 + (t / maxHours) * HEIGHT }}
            >
              {t}h
            </span>
          ))}
        </div>

        <div className="relative flex-1">
          {/* Grid */}
          {ticks.map((t) => (
            <div
              key={t}
              aria-hidden
              className={cx("absolute inset-x-0 border-t", t === 0 ? "border-ink/40" : "border-rule/70")}
              style={{ bottom: 24 + (t / maxHours) * HEIGHT }}
            />
          ))}
          {targetMinutes > 0 ? (
            <div
              aria-hidden
              className="absolute inset-x-0 border-t-2 border-dashed border-ink/50"
              style={{ bottom: 24 + y(targetMinutes) }}
            />
          ) : null}

          {/* Columns */}
          <div className="absolute inset-x-0 top-0 flex" style={{ bottom: 0 }} onMouseLeave={() => setActive(null)}>
            {points.map((p, i) => {
              const isToday = p.date === today;
              const dayNumber = Number(p.date.slice(8));
              return (
                <button
                  key={p.date}
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  aria-label={`${p.label}: ${formatDuration(p.minutes)}`}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end outline-none"
                >
                  <span
                    aria-hidden
                    className={cx(
                      "absolute inset-x-0 top-0 bottom-6 rounded-sm transition-colors",
                      active === i && "bg-ink/5",
                    )}
                  />
                  <span
                    aria-hidden
                    className={cx(
                      "relative w-[62%] max-w-6 rounded-t-[4px] transition-colors group-focus-visible:outline-2 group-focus-visible:outline-ink group-focus-visible:outline-offset-2",
                      isToday ? "bg-highlight ring-1 ring-[#c9a812]" : "bg-ink",
                      active !== null && active !== i && !isToday && "bg-ink/45",
                    )}
                    style={{ height: p.minutes > 0 ? Math.max(2, y(p.minutes)) : 0, marginBottom: 24 }}
                  />
                  <span
                    aria-hidden
                    className={cx(
                      "absolute bottom-0 h-5 text-[0.6875rem] num",
                      dayNumber === 1 || dayNumber % 5 === 0 || isToday ? "text-ink-soft" : "text-transparent",
                      isToday && "font-bold text-ink",
                    )}
                  >
                    {dayNumber}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Tooltip */}
          {hovered && active !== null ? (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-10 w-52 rounded-[10px] bg-ink px-3.5 py-3 text-paper shadow-lg"
              style={{
                left: `clamp(0px, calc(${((active + 0.5) / points.length) * 100}% - 104px), calc(100% - 208px))`,
                bottom: Math.min(HEIGHT - 40, 24 + y(hovered.minutes) + 12),
              }}
            >
              <p className="text-xs text-paper/70">{hovered.label}</p>
              <p className="font-display text-lg font-bold num">{formatDuration(hovered.minutes)}</p>
              {hovered.parts.length > 0 ? (
                <ul className="mt-1.5 space-y-1 text-xs">
                  {hovered.parts.map((part) => (
                    <li key={part.name} className="flex items-center gap-2">
                      <span className="size-2 rounded-full ring-2 ring-ink" style={{ backgroundColor: part.color }} />
                      <span className="flex-1 truncate">{part.name}</span>
                      <span className="num">{formatDuration(part.minutes)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold text-ink-soft hover:text-ink">Show as a table</summary>
        <table className="mt-3 w-full text-left">
          <thead className="text-ink-soft">
            <tr>
              <th className="py-1 font-semibold">Day</th>
              <th className="py-1 font-semibold text-right">Hours</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {points
              .filter((p) => p.minutes > 0)
              .map((p) => (
                <tr key={p.date}>
                  <td className="py-1.5">{p.label}</td>
                  <td className="py-1.5 text-right num">{formatDuration(p.minutes)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
