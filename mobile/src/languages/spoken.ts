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
  spoken("Korean", "한국어", "ko-KR", () => require("./menus/ko-KR.json")),
  spoken("Hindi", "हिन्दी", "hi-IN", () => require("./menus/hi-IN.json")),
  spoken("Arabic", "العربية", "ar-EG", () => require("./menus/ar-EG.json")),
  spoken("Bangla", "বাংলা", "bn-BD", () => require("./menus/bn-BD.json")),
  spoken("European Portuguese", "Português europeu", "pt-PT", () => require("./menus/pt-PT.json")),
  spoken("Urdu", "اردو", "ur-PK", () => require("./menus/ur-PK.json")),
  spoken("Vietnamese", "Tiếng Việt", "vi-VN", () => require("./menus/vi-VN.json")),
  spoken("Persian", "فارسی", "fa-IR", () => require("./menus/fa-IR.json")),
  spoken("Romanian", "Română", "ro-RO", () => require("./menus/ro-RO.json")),
  spoken("Greek", "Ελληνικά", "el-GR", () => require("./menus/el-GR.json")),
  spoken("Czech", "Čeština", "cs-CZ", () => require("./menus/cs-CZ.json")),
  spoken("Slovak", "Slovenčina", "sk-SK", () => require("./menus/sk-SK.json")),
  spoken("Bulgarian", "Български", "bg-BG", () => require("./menus/bg-BG.json")),
  spoken("Croatian", "Hrvatski", "hr-HR", () => require("./menus/hr-HR.json")),
  spoken("Serbian", "Српски", "sr-RS", () => require("./menus/sr-RS.json")),
  spoken("Slovenian", "Slovenščina", "sl-SI", () => require("./menus/sl-SI.json")),
  spoken("Bosnian", "Bosanski", "bs-BA", () => require("./menus/bs-BA.json")),
  spoken("Macedonian", "Македонски", "mk-MK", () => require("./menus/mk-MK.json")),
  spoken("Albanian", "Shqip", "sq-AL", () => require("./menus/sq-AL.json")),
  spoken("Lithuanian", "Lietuvių", "lt-LT", () => require("./menus/lt-LT.json")),
  spoken("Latvian", "Latviešu", "lv-LV", () => require("./menus/lv-LV.json")),
  spoken("Estonian", "Eesti", "et-EE", () => require("./menus/et-EE.json")),
  spoken("Hebrew", "עברית", "he-IL", () => require("./menus/he-IL.json")),
  spoken("Thai", "ไทย", "th-TH", () => require("./menus/th-TH.json")),
  spoken("Malay", "Melayu", "ms-MY", () => require("./menus/ms-MY.json")),
  spoken("Filipino", "Filipino", "fil-PH", () => require("./menus/fil-PH.json")),
  spoken("Swahili", "Kiswahili", "sw-KE", () => require("./menus/sw-KE.json")),
  spoken("Tamil", "தமிழ்", "ta-IN", () => require("./menus/ta-IN.json")),
  spoken("Telugu", "తెలుగు", "te-IN", () => require("./menus/te-IN.json")),
  spoken("Marathi", "मराठी", "mr-IN", () => require("./menus/mr-IN.json")),
  spoken("Gujarati", "ગુજરાતી", "gu-IN", () => require("./menus/gu-IN.json")),
  spoken("Kannada", "ಕನ್ನಡ", "kn-IN", () => require("./menus/kn-IN.json")),
  spoken("Malayalam", "മലയാളം", "ml-IN", () => require("./menus/ml-IN.json")),
  spoken("Punjabi", "ਪੰਜਾਬੀ", "pa-IN", () => require("./menus/pa-IN.json")),
  spoken("Nepali", "नेपाली", "ne-NP", () => require("./menus/ne-NP.json")),
  spoken("Sinhala", "සිංහල", "si-LK", () => require("./menus/si-LK.json")),
  spoken("Burmese", "မြန်မာ", "my-MM", () => require("./menus/my-MM.json")),
  spoken("Khmer", "ខ្មែរ", "km-KH", () => require("./menus/km-KH.json")),
  spoken("Lao", "ລາວ", "lo-LA", () => require("./menus/lo-LA.json")),
  spoken("Mongolian", "Монгол", "mn-MN", () => require("./menus/mn-MN.json")),
  spoken("Kazakh", "Қазақ тілі", "kk-KZ", () => require("./menus/kk-KZ.json")),
  spoken("Uzbek", "O‘zbekcha", "uz-UZ", () => require("./menus/uz-UZ.json")),
  spoken("Azerbaijani", "Azərbaycan", "az-AZ", () => require("./menus/az-AZ.json")),
  spoken("Georgian", "ქართული", "ka-GE", () => require("./menus/ka-GE.json")),
  spoken("Armenian", "Հայերեն", "hy-AM", () => require("./menus/hy-AM.json")),
  spoken("Afrikaans", "Afrikaans", "af-ZA", () => require("./menus/af-ZA.json")),
  spoken("Zulu", "isiZulu", "zu-ZA", () => require("./menus/zu-ZA.json")),
  spoken("Amharic", "አማርኛ", "am-ET", () => require("./menus/am-ET.json")),
  spoken("Hausa", "Hausa", "ha-NG", () => require("./menus/ha-NG.json")),
  spoken("Yoruba", "Èdè Yorùbá", "yo-NG", () => require("./menus/yo-NG.json")),
  spoken("Somali", "Soomaali", "so-SO", () => require("./menus/so-SO.json")),
  spoken("Icelandic", "Íslenska", "is-IS", () => require("./menus/is-IS.json")),
  spoken("Irish", "Gaeilge", "ga-IE", () => require("./menus/ga-IE.json")),
  spoken("Catalan", "Català", "ca-ES", () => require("./menus/ca-ES.json")),
  spoken("Basque", "Euskara", "eu-ES", () => require("./menus/eu-ES.json")),
  spoken("Galician", "Galego", "gl-ES", () => require("./menus/gl-ES.json")),
  spoken("Belarusian", "Беларуская", "be-BY", () => require("./menus/be-BY.json")),
  spoken("Welsh", "Cymraeg", "cy-GB", () => require("./menus/cy-GB.json")),
  spoken("Kyrgyz", "Кыргызча", "ky-KG", () => require("./menus/ky-KG.json")),
  spoken("Pashto", "پښتو", "ps-AF", () => require("./menus/ps-AF.json")),
  spoken("Kurdish", "Kurdî (kurmancî)", "ku-TR", () => require("./menus/ku-TR.json")),
  spoken("Finnish", "Suomi", "fi-FI", () => require("./menus/fi-FI.json")),
  spoken("Tajik", "Тоҷикӣ", "tg-TJ", () => require("./menus/tg-TJ.json")),
];

export const ownName = (language: Spoken) =>
  language.ownName ?? capital(language.menus?.[language.name] ?? language.name);

export const languageCode = ({ locale }: Pick<Spoken, "locale">) => locale.split("-")[0];

export const isRightToLeft = (language: Pick<Spoken, "locale">) =>
  ["ar", "fa", "he", "ps", "ur"].includes(languageCode(language));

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
