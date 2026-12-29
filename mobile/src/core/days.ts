/** Midnight at the start of the day. */
export function dayOf(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** By the calendar: a day is not 24 hours when the clocks change. */
export function addDays(ms: number, days: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

/** `2026-12-27`, by the calendar of the phone. */
export function dateOf(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** 0 is Monday. */
export const weekday = (ms: number): number => (new Date(ms).getDay() + 6) % 7;

/** Midnight at the start of the Monday before. */
export const weekStart = (ms: number): number => addDays(ms, -weekday(ms));

/** How far back lessons and Home look for what went wrong. */
export const mistakeWindow = 30 * 24 * 60 * 60_000;
