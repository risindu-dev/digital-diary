/**
 * Calendar helpers that work on plain "YYYY-MM-DD" / "YYYY-MM" strings.
 * Everything is computed in UTC so the server's own time zone never leaks in;
 * "today" is resolved explicitly with the user's configured time zone.
 */

export type ISODate = string; // YYYY-MM-DD
export type ISOMonth = string; // YYYY-MM

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isISODate(value: string): value is ISODate {
  if (!DATE_RE.test(value)) return false;
  return toISODate(fromISODate(value)) === value;
}

export function isISOMonth(value: string): value is ISOMonth {
  return MONTH_RE.test(value);
}

export function fromISODate(value: ISODate): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISODate(date: Date): ISODate {
  return date.toISOString().slice(0, 10);
}

/** Today's date in the given IANA time zone, e.g. "Asia/Colombo". */
export function todayInZone(timeZone: string, now: Date = new Date()): ISODate {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return toISODate(now);
  }
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function monthOf(date: ISODate): ISOMonth {
  return date.slice(0, 7);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = fromISODate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return toISODate(d);
}

export function shiftMonth(month: ISOMonth, delta: number): ISOMonth {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return toISODate(d).slice(0, 7);
}

export function daysInMonth(month: ISOMonth): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** First and last calendar day of a month, inclusive. */
export function monthRange(month: ISOMonth): { start: ISODate; end: ISODate } {
  return {
    start: `${month}-01`,
    end: `${month}-${String(daysInMonth(month)).padStart(2, "0")}`,
  };
}

/** Every date in the month, in order. */
export function datesOfMonth(month: ISOMonth): ISODate[] {
  const total = daysInMonth(month);
  return Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayMondayFirst(date: ISODate): number {
  return (fromISODate(date).getUTCDay() + 6) % 7;
}

export function formatMonthLabel(month: ISOMonth): string {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    fromISODate(`${month}-01`),
  );
}

export function formatDateLong(date: ISODate): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(fromISODate(date));
}

export function formatDateShort(date: ISODate): string {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(fromISODate(date));
}

export function formatWeekday(date: ISODate): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(fromISODate(date));
}
