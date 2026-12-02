/**
 * Duration helpers. All durations are stored as whole minutes.
 */

const MAX_MINUTES = 24 * 60;

/**
 * Parse a human-typed duration into minutes.
 *
 * Accepted forms:
 *   "1h 30m", "1h30", "2h", "45m", "90 min", "1.5h"  → explicit units
 *   "1:30"                                           → hours:minutes
 *   "1.5", "2"                                       → bare number = hours
 *
 * Returns null for anything unparseable, zero, negative, or longer than
 * `maxMinutes` (a day by default; invoice lines allow a whole month).
 */
export function parseDuration(input: string, maxMinutes: number = MAX_MINUTES): number | null {
  const raw = input.trim().toLowerCase().replace(",", ".");
  if (!raw) return null;

  let minutes: number | null = null;

  const bare = raw.match(/^\d+(\.\d+)?$/);

  const colon = raw.match(/^(\d{1,3}):([0-5]\d)$/);
  if (colon) {
    minutes = Number(colon[1]) * 60 + Number(colon[2]);
  } else if (bare) {
    minutes = Math.round(Number(raw) * 60);
  } else {
    const unitPattern = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)/g;
    let total = 0;
    let consumed = "";
    let match: RegExpExecArray | null;
    while ((match = unitPattern.exec(raw)) !== null) {
      const value = Number(match[1]);
      total += match[2].startsWith("h") ? value * 60 : value;
      consumed += match[0];
    }
    // "1h30" — trailing bare minutes after an hour unit
    const trailing = raw.match(/h\s*(\d{1,2})$/);
    if (trailing && !/m/.test(raw)) {
      total += Number(trailing[1]);
      consumed += trailing[1];
    }
    const leftover = raw.replace(/\s+/g, "").length - consumed.replace(/\s+/g, "").length;
    if (consumed && leftover === 0) minutes = Math.round(total);
  }

  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0 || minutes > maxMinutes) {
    return null;
  }
  return minutes;
}

/** 0 → "0m", 45 → "45m", 60 → "1h", 125 → "2h 05m" */
export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** 90 → "1.50" — used on invoices where hours are billed decimally. */
export function formatHoursDecimal(minutes: number): string {
  return (Math.max(0, minutes) / 60).toFixed(2);
}

/** Parse "HH:MM" (24h) into minutes after midnight. */
export function parseClock(value: string): number | null {
  const match = value.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Minutes between two "HH:MM" clock times. An end before the start is read
 * as crossing midnight (22:00 → 01:00 = 180 minutes).
 */
export function minutesBetween(start: string, end: string): number | null {
  const s = parseClock(start);
  const e = parseClock(end);
  if (s === null || e === null || s === e) return null;
  return e > s ? e - s : MAX_MINUTES - s + e;
}

/** Elapsed whole minutes between two instants, never less than 1. */
export function elapsedMinutes(from: Date, to: Date): number {
  return Math.max(1, Math.round((to.getTime() - from.getTime()) / 60000));
}
