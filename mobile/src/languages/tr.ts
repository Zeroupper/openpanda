import { currentCourse } from "../courses";

const fixed = new Set<unknown>();

/** Whether the app itself says `text`, and not an exercise or the tutor. */
export const isFixed = (text: unknown) => fixed.has(text);

/** `english` in the language of the menus, with `{0}`, `{1}`… replaced. */
export function tr(english: string, ...values: (string | number)[]): string {
  const text = (currentCourse().target.menus?.[english] ?? english).replace(
    /\{(\d)\}/g,
    (_, i) => String(values[Number(i)]),
  );
  fixed.add(text);
  return text;
}
