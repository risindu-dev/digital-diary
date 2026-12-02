import { describe, expect, it } from "vitest";
import { isUniqueViolation } from "./errors";

describe("isUniqueViolation", () => {
  const pgError = Object.assign(new Error("duplicate key"), {
    code: "23505",
    constraint_name: "categories_name_unique",
  });

  it("finds the driver error inside Drizzle's wrapper", () => {
    const wrapped = new Error("Failed query: insert into ...", { cause: pgError });
    expect(isUniqueViolation(wrapped, "categories_name_unique")).toBe(true);
  });

  it("ignores other constraints and other errors", () => {
    expect(isUniqueViolation(pgError, "invoices_number_unique")).toBe(false);
    expect(isUniqueViolation(new Error("connection refused"), "categories_name_unique")).toBe(false);
    expect(isUniqueViolation(undefined, "categories_name_unique")).toBe(false);
  });
});
