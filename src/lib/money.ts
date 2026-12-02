/**
 * Money is stored as integer hundredths of the currency unit ("cents")
 * to avoid floating-point drift. Display goes through Intl.
 */

export const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "AUD",
  "CAD",
  "NZD",
  "SGD",
  "INR",
  "LKR",
  "AED",
  "JPY",
  "CHF",
  "SEK",
  "NOK",
  "DKK",
  "ZAR",
] as const;

export function isCurrencyCode(value: string): boolean {
  try {
    new Intl.NumberFormat("en-US", { style: "currency", currency: value });
    return /^[A-Z]{3}$/.test(value);
  } catch {
    return false;
  }
}

/**
 * Format cents as money. `display: "code"` renders "USD 1,200.00", which is
 * what the PDF uses because its built-in font has no glyphs for symbols like ₹.
 */
export function formatMoney(cents: number, currency: string, display: "symbol" | "code" = "symbol"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      currencyDisplay: display === "code" ? "code" : "narrowSymbol",
    })
      .format(cents / 100)
      .replace(/ /g, " ");
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`;
  }
}

/** "1,200.50" → 120050. Returns null for anything that is not a money amount. */
export function parseMoney(input: string): number | null {
  const cleaned = input.trim().replace(/[\s,]/g, "");
  if (!/^-?\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** 120050 → "1200.50" for prefilling inputs. */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
