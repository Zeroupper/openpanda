import { readdirSync } from "node:fs";
import { hungarian } from "../src/languages";
import { isRightToLeft, ownName, phoneLanguage, spokenLanguages } from "../src/languages/spoken";

const keys = Object.keys(hungarian.menus!);
const marks = (text: string) => [...new Set(text.match(/\{\d\}|\n/g))].sort();
const translated = spokenLanguages.filter((l) => l.name !== "English");

test.each(translated.map((l) => [l.name, l] as const))("%s has every text of the menus", (_, l) => {
  expect(Object.keys(l.menus!).sort()).toEqual([...keys].sort());
  expect(keys.filter((key) => !l.menus![key].trim())).toEqual([]);
  expect(keys.filter((key) => marks(l.menus![key]).join() !== marks(key).join())).toEqual([]);
});

test("every language can be found once", () => {
  for (const of of [(l) => l.name, ownName, (l) => l.locale] as ((l: (typeof translated)[0]) => string)[]) {
    expect(new Set(spokenLanguages.map(of)).size).toBe(spokenLanguages.length);
  }
  const files = readdirSync("src/languages/menus").map((f) => f.replace(".json", ""));
  expect(spokenLanguages.map((l) => l.locale)).toEqual(expect.arrayContaining(files));
});

test("the language of the phone is found, also from another country", () => {
  expect(phoneLanguage("pl-PL")?.name).toBe("Polish");
  expect(phoneLanguage("de-AT")?.name).toBe("German");
  expect(phoneLanguage("zh-Hans-SG")?.locale).toBe("zh-CN");
  expect(phoneLanguage("zh-Hant-HK")?.locale).toBe("zh-TW");
  expect(phoneLanguage("tlh")).toBeUndefined();
});

test("the languages read from right to left are the ones in such a script", () => {
  const isRightToLeftScript = (l: (typeof translated)[0]) => /[\u0590-\u07ff]/.test(l.menus!["Home"]);
  expect(translated.filter(isRightToLeft)).toEqual(translated.filter(isRightToLeftScript));
});
