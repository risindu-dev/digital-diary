import { describe, expect, it } from "vitest";
import { centsToInput, formatMoney, isCurrencyCode, parseMoney } from "./money";

describe("money", () => {
  it("formats with a symbol for the UI", () => {
    expect(formatMoney(120050, "USD")).toBe("$1,200.50");
    expect(formatMoney(0, "EUR")).toBe("€0.00");
  });

  it("formats with the ISO code for the PDF", () => {
    expect(formatMoney(120050, "USD", "code")).toBe("USD 1,200.50");
    expect(formatMoney(5000000, "LKR", "code")).toBe("LKR 50,000.00");
  });

  it("parses typed amounts into cents", () => {
    expect(parseMoney("1,200.50")).toBe(120050);
    expect(parseMoney("45")).toBe(4500);
    expect(parseMoney("0.1")).toBe(10);
    expect(parseMoney("-20")).toBe(-2000);
    expect(parseMoney("12.345")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("")).toBeNull();
  });

  it("round-trips through the input format", () => {
    expect(centsToInput(120050)).toBe("1200.50");
    expect(parseMoney(centsToInput(99))).toBe(99);
  });

  it("validates currency codes", () => {
    expect(isCurrencyCode("USD")).toBe(true);
    expect(isCurrencyCode("usd")).toBe(false);
    expect(isCurrencyCode("XX")).toBe(false);
  });
});
