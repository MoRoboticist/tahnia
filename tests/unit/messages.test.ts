import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import ar from "@/messages/ar.json";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("message files", () => {
  it("have the same keys in English and Arabic", () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });

  it("have Arabic text (not English placeholders) in ar.json", () => {
    const flat = (o: object): string[] =>
      Object.values(o).flatMap((v) => (typeof v === "object" ? flat(v) : [String(v)]));
    const values = flat(ar);
    const arabic = values.filter((v) => /[؀-ۿ]/.test(v));
    // Allowed non-Arabic values: the language switch label, brand names and example email.
    expect(values.length - arabic.length).toBeLessThanOrEqual(2);
  });
});
