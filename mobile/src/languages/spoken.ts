import { capital } from "../core/wrong-words";
import { danish } from "./danish";
import { english } from "./english";
import { french } from "./french";
import { german } from "./german";
import { hungarian } from "./hungarian";
import { italian } from "./italian";
import { spanish } from "./spanish";
import type { Spoken } from "./types";

/** Loaded only when it is picked. */
const spoken = (
  name: string,
  ownName: string,
  locale: string,
  load: () => Record<string, string>,
): Spoken => ({
  name,
  ownName,
  locale,
  get menus() {
    return load();
  },
});

/** Every language the menus can be in. To add one: its texts in `menus/`, with the
 * keys the others have, and an entry here. */
export const spokenLanguages: Spoken[] = [
  english,
  hungarian,
  danish,
  french,
  german,
  italian,
  spanish,
  spoken("Polish", "Polski", "pl-PL", () => require("./menus/pl-PL.json")),
  spoken("Portuguese (Brazil)", "Português (Brasil)", "pt-BR", () => require("./menus/pt-BR.json")),
  spoken("Russian", "Русский", "ru-RU", () => require("./menus/ru-RU.json")),
  spoken("Dutch", "Nederlands", "nl-NL", () => require("./menus/nl-NL.json")),
  spoken("Turkish", "Türkçe", "tr-TR", () => require("./menus/tr-TR.json")),
  spoken("Indonesian", "Bahasa Indonesia", "id-ID", () => require("./menus/id-ID.json")),
  spoken("Ukrainian", "Українська", "uk-UA", () => require("./menus/uk-UA.json")),
  spoken("Chinese (Simplified)", "简体中文", "zh-CN", () => require("./menus/zh-CN.json")),
  spoken("Chinese (Traditional)", "繁體中文", "zh-TW", () => require("./menus/zh-TW.json")),
  spoken("Swedish", "Svenska", "sv-SE", () => require("./menus/sv-SE.json")),
  spoken("Norwegian", "Norsk", "nb-NO", () => require("./menus/nb-NO.json")),
  spoken("Japanese", "日本語", "ja-JP", () => require("./menus/ja-JP.json")),
];

export const ownName = (language: Spoken) =>
  language.ownName ?? capital(language.menus?.[language.name] ?? language.name);

export const languageCode = ({ locale }: Pick<Spoken, "locale">) => locale.split("-")[0];

/** The one of the phone, if the app has it. */
export function phoneLanguage(
  locale = Intl.DateTimeFormat().resolvedOptions().locale,
): Spoken | undefined {
  const code = languageCode({ locale });
  // Chinese is written in two ways, and phones say which in several.
  const wanted = code === "zh" ? (/Hant|TW|HK|MO/.test(locale) ? "zh-TW" : "zh-CN") : locale;
  return (
    spokenLanguages.find((l) => l.locale === wanted) ??
    spokenLanguages.find((l) => languageCode(l) === code)
  );
}
