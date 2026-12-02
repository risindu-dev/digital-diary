import { describe, expect, it } from "vitest";
import { elapsedMinutes, formatDuration, formatHoursDecimal, minutesBetween, parseDuration } from "./time";

describe("parseDuration", () => {
  it.each([
    ["1h 30m", 90],
    ["1h30m", 90],
    ["1h30", 90],
    ["2h", 120],
    ["45m", 45],
    ["90 min", 90],
    ["90 minutes", 90],
    ["1.5h", 90],
    ["1.5", 90],
    ["2", 120],
    ["0.25", 15],
    ["1,5", 90],
    ["1:30", 90],
    ["0:45", 45],
    ["2 hours 15 mins", 135],
    ["  3H  ", 180],
  ])("parses %j as %i minutes", (input, expected) => {
    expect(parseDuration(input)).toBe(expected);
  });

  it.each(["", "abc", "0", "0m", "-1", "25h", "1:75", "1h abc", "h"])("rejects %j", (input) => {
    expect(parseDuration(input)).toBeNull();
  });
});

describe("parseDuration with a larger limit", () => {
  it("accepts month-sized totals for invoice lines", () => {
    expect(parseDuration("120.5", 744 * 60)).toBe(7230);
    expect(parseDuration("150h 15m", 744 * 60)).toBe(9015);
    expect(parseDuration("100:30", 744 * 60)).toBe(6030);
    expect(parseDuration("800", 744 * 60)).toBeNull();
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "0m"],
    [45, "45m"],
    [60, "1h"],
    [125, "2h 05m"],
    [600, "10h"],
  ])("formats %i as %s", (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});

describe("formatHoursDecimal", () => {
  it("renders two decimals", () => {
    expect(formatHoursDecimal(90)).toBe("1.50");
    expect(formatHoursDecimal(20)).toBe("0.33");
  });
});

describe("minutesBetween", () => {
  it("measures a normal span", () => {
    expect(minutesBetween("09:00", "12:30")).toBe(210);
  });
  it("wraps across midnight", () => {
    expect(minutesBetween("22:00", "01:00")).toBe(180);
  });
  it("rejects identical or invalid times", () => {
    expect(minutesBetween("09:00", "09:00")).toBeNull();
    expect(minutesBetween("9am", "10:00")).toBeNull();
  });
});

describe("elapsedMinutes", () => {
  it("rounds to the nearest minute and never returns 0", () => {
    const start = new Date("2026-11-03T09:00:00Z");
    expect(elapsedMinutes(start, new Date("2026-11-03T09:00:10Z"))).toBe(1);
    expect(elapsedMinutes(start, new Date("2026-11-03T10:29:40Z"))).toBe(90);
  });
});
