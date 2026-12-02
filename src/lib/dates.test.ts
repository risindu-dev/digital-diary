import { describe, expect, it } from "vitest";
import {
  addDays,
  datesOfMonth,
  daysInMonth,
  isISODate,
  isISOMonth,
  monthRange,
  shiftMonth,
  todayInZone,
  weekdayMondayFirst,
} from "./dates";

describe("dates", () => {
  it("validates ISO dates including impossible days", () => {
    expect(isISODate("2026-02-28")).toBe(true);
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("2026-13-01")).toBe(false);
    expect(isISODate("26-01-01")).toBe(false);
  });

  it("validates months", () => {
    expect(isISOMonth("2026-11")).toBe(true);
    expect(isISOMonth("2026-00")).toBe(false);
  });

  it("knows month lengths", () => {
    expect(daysInMonth("2026-02")).toBe(28);
    expect(daysInMonth("2028-02")).toBe(29);
    expect(daysInMonth("2026-12")).toBe(31);
    expect(monthRange("2026-11")).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(datesOfMonth("2026-02")).toHaveLength(28);
  });

  it("shifts months across year boundaries", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("adds days across month boundaries", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("resolves today in a time zone, not the server's", () => {
    const instant = new Date("2026-11-30T20:00:00Z");
    expect(todayInZone("UTC", instant)).toBe("2026-11-30");
    expect(todayInZone("Asia/Colombo", instant)).toBe("2026-12-01"); // UTC+5:30
    expect(todayInZone("America/New_York", instant)).toBe("2026-11-30");
  });

  it("falls back to UTC for an unknown zone", () => {
    expect(todayInZone("Mars/Olympus", new Date("2026-11-30T20:00:00Z"))).toBe("2026-11-30");
  });

  it("numbers weekdays from Monday", () => {
    expect(weekdayMondayFirst("2026-11-30")).toBe(0); // Monday
    expect(weekdayMondayFirst("2026-11-29")).toBe(6); // Sunday
  });
});
