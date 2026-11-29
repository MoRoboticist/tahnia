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
    // Values that are meant to be non-Arabic: the switch to English, the English
    // language name and an example email address.
    const allowed = new Set(["common.languageSwitch.switchTo", "boardForm.en", "composer.en", "composer.gifs.poweredBy", "signin.emailPlaceholder"]);
    const flat = (o: object, prefix = ""): [string, string][] =>
      Object.entries(o).flatMap(([k, v]) =>
        typeof v === "object" ? flat(v, `${prefix}${k}.`) : [[`${prefix}${k}`, String(v)] as [string, string]],
      );
    const notArabic = flat(ar)
      .filter(([key, value]) => !allowed.has(key) && !/[\u0600-\u06FF]/.test(value))
      .map(([key]) => key);
    expect(notArabic).toEqual([]);
  });
});
