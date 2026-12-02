import { describe, expect, it } from "vitest";
import { escapeHtml, renderTemplate, textToHtml } from "./template";

describe("renderTemplate", () => {
  it("fills known placeholders, tolerating spaces", () => {
    expect(renderTemplate("Hi {{clientName}}, total {{ total }}", { clientName: "Acme", total: "$10" })).toBe(
      "Hi Acme, total $10",
    );
  });

  it("leaves unknown placeholders visible", () => {
    expect(renderTemplate("Hi {{clientNmae}}", { clientName: "Acme" })).toBe("Hi {{clientNmae}}");
  });
});

describe("textToHtml", () => {
  it("splits paragraphs and escapes markup", () => {
    expect(textToHtml("Hello <b>you</b>\nline two\n\nBye")).toBe(
      "<p>Hello &lt;b&gt;you&lt;/b&gt;<br>line two</p>\n<p>Bye</p>",
    );
  });

  it("escapes quotes", () => {
    expect(escapeHtml(`"a" & 'b'`)).toBe("&quot;a&quot; &amp; &#39;b&#39;");
  });
});
