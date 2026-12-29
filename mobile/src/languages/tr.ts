import { currentCourse } from "../courses";
import type { Language } from "./types";

/** What the app itself says, and in which language. */
const fixed = new Map<unknown, Language>();

/** Whether the app itself says `text`, and not an exercise or the tutor. */
export const isFixed = (text: unknown) => fixed.has(text);

/** Whether the app says it in the language already known. */
export const isFixedInKnown = (text: unknown) => fixed.get(text) === currentCourse().known;

let inTarget = false;

/** Whether the menus are in the language being learnt. Only the app state sets it. */
export const setMenusInTarget = (yes: boolean) => (inTarget = yes);

type Values = (string | number)[];

/** `english` in the menus of `language`. */
export const menuText = (language: Language, english: string) =>
  language.menus?.[english] ?? english;

function say(language: Language, english: string, values: Values): string {
  const text = menuText(language, english).replace(/\{(\d)\}/g, (_, i) =>
    String(values[Number(i)]),
  );
  fixed.set(text, language);
  return text;
}

/** `english` in the language of the menus, with `{0}`, `{1}`… replaced. */
export const tr = (english: string, ...values: Values) =>
  say(inTarget ? currentCourse().target : currentCourse().known, english, values);

/** Always in the language already known: for what the learner agrees to. */
export const trKnown = (english: string, ...values: Values) =>
  say(currentCourse().known, english, values);

/** Always in the language being learnt: for what is said out loud. */
export const trTarget = (english: string, ...values: Values) =>
  say(currentCourse().target, english, values);
