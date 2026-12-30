import { currentCourse } from "../courses";
import type { Spoken } from "./types";

/** What the app itself says, and in which language. */
const fixed = new Map<unknown, Spoken>();

/** Whether the app itself says `text`, and not an exercise or the tutor. */
export const isFixed = (text: unknown) => fixed.has(text);

let spoken: Spoken = currentCourse().known;
let inTarget = false;

/** What the learner speaks, and whether the menus are in the language being learnt
 * instead. Only the app state sets them. */
export function setMenus(language: Spoken, areInTarget: boolean) {
  spoken = language;
  inTarget = areInTarget;
}

/** The language the learner picked, which the course need not be explained in. */
export const spokenLanguage = () => spoken;

/** Whether the app says it in the language the learner speaks. */
export const isFixedInKnown = (text: unknown) => fixed.get(text) === spoken;

type Values = (string | number)[];

/** `english` in the menus of `language`. */
export const menuText = (language: Spoken, english: string) =>
  language.menus?.[english] ?? english;

function say(language: Spoken, english: string, values: Values): string {
  const text = menuText(language, english).replace(/\{(\d)\}/g, (_, i) =>
    String(values[Number(i)]),
  );
  fixed.set(text, language);
  return text;
}

/** `english` in the language of the menus, with `{0}`, `{1}`… replaced. */
export const tr = (english: string, ...values: Values) =>
  say(inTarget ? currentCourse().target : spoken, english, values);

/** Always in the language the learner speaks: for what the learner agrees to. */
export const trKnown = (english: string, ...values: Values) =>
  say(spoken, english, values);

/** Always in the language being learnt: for what is said out loud. */
export const trTarget = (english: string, ...values: Values) =>
  say(currentCourse().target, english, values);
