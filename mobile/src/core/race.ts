import type { Challenge } from "../data/friends-server";

/** How long the whole way takes at a jog. */
const jogMs = 90_000;
/** What every right answer adds to the speed, for the rest of the way. */
const boost = 0.24;

/** How many times as fast as a jog. */
export const speed = (right: number) => 1 + boost * right;

/** How far someone is after so many ms, from 0 to 1. `run` is when their right
 * answers were, in ms from the start. */
export const distance = (run: number[], ms: number) =>
  Math.min(
    1,
    Math.max(0, ms + boost * run.reduce((sum, at) => sum + Math.max(0, ms - at), 0)) / jogMs,
  );

/** When someone gets to the finish. */
export function finishMs(run: number[]): number {
  let sum = 0;
  for (let n = 0; ; n++) {
    const ms = (jogMs + boost * sum) / speed(n);
    if (n === run.length || run[n] >= ms) return ms;
    sum += run[n];
  }
}

export const readRun = (text: string) => text.split(",").filter(Boolean).map(Number);

export const seconds = (ms: number) => (ms / 1000).toFixed(1);

/** Whether the times say who won. Not in the ones from before there were races. */
export const isByTime = (c: Challenge) => !c.byRight && c.myStart > 0 && c.friendStart > 0;

/** Above zero when I won. */
export const leadOf = (c: Challenge) =>
  isByTime(c)
    ? finishMs(readRun(c.friendRun)) - finishMs(readRun(c.myRun))
    : c.myRight - c.friendRight;
