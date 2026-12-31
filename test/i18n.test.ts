import { expect, test } from "bun:test";
import { LANGS, pickLang, rows, translate, type Key } from "../public/i18n.ts";

test("every text exists in every language with the same placeholders", () => {
  const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(rows) as Key[])
    for (const lang of LANGS) {
      const text = translate(lang, key);
      expect(text.trim(), `${key} ${lang}`).not.toBe("");
      expect(holes(text), `${key} ${lang}`).toEqual(holes(rows[key][0]));
    }
});

test("new-alphabet Uzbek is spelled from the old one", () => {
  expect(translate("uz", "search")).toBe("Ilova qidirish");
  expect(translate("uz_new", "search")).toBe("Ilova qidiriş");
  expect(translate("uz_new", "retry")).toBe("Qayta uriniş");
});

test("the language is the saved one, else the browser's, else English", () => {
  expect(pickLang("uz_new", "ru-RU")).toBe("uz_new");
  expect(pickLang(null, "tg-TJ", "ru")).toBe("tg");
  expect(pickLang("xx", "de-DE")).toBe("en");
});
