import { toCardinal, toOrdinal } from "n2words/it-IT";
import menus from "./italian.menus.json";
import { teaching } from "./italian.teaching";
import type { Language } from "./types";

export const italian: Language = {
  name: "Italian",
  flag: "🇮🇹",
  locale: "it-IT",
  answers: {
    // Phone keyboards write another apostrophe, often with a space after it.
    simplify: (text) => text.replace(/[’'] ?/g, "'"),
    article: /^(?:(il|lo|la|i|gli|le|un|uno|una) |(l|un)')/,
  },
  numbers: {
    cardinal: toCardinal,
    ordinal: toOrdinal,
    alsoHeardAs: { 1: ["un", "uno", "una"] },
  },
  menus,
  teaching,
};
