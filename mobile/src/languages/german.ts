import { toCardinal, toOrdinal } from "n2words/de-DE";
import menus from "./german.menus.json";
import { teaching } from "./german.teaching";
import type { Language } from "./types";

export const german: Language = {
  name: "German",
  flag: "🇩🇪",
  locale: "de-DE",
  answers: {
    simplify: (text) => text.replace(/ß/g, "ss"),
    article: /^(der|die|das|ein|eine) /,
    // Without umlauts on the keyboard people write ae, oe and ue.
    alsoRight: (answer, simplified) =>
      answer === simplified.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue"),
  },
  numbers: {
    cardinal: toCardinal,
    ordinal: toOrdinal,
    alsoHeardAs: {
      1: ["ein", "eine", "einen", "einem", "einer"],
      2: ["zwo"],
      100: ["hundert"],
      1000: ["tausend"],
    },
  },
  menus,
  teaching,
};
