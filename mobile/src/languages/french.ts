import { toCardinal, toOrdinal } from "n2words/fr-FR";
import menus from "./french.menus.json";
import { teaching } from "./french.teaching";
import type { Language } from "./types";

export const french: Language = {
  name: "French",
  flag: "🇫🇷",
  locale: "fr-FR",
  answers: {
    // Phone keyboards write another apostrophe, often with a space after it, and
    // many have no œ.
    simplify: (text) => text.replace(/[’'] ?/g, "'").replace(/œ/g, "oe"),
    article: /^(?:(le|la|les|un|une|des) |l')/,
  },
  numbers: {
    cardinal: toCardinal,
    ordinal: toOrdinal,
    alsoHeardAs: { 1: ["une", "première"], 21: ["vingt et une"] },
    hour: (n) => (n < 2 ? "heure" : "heures"),
  },
  menus,
  teaching,
};
