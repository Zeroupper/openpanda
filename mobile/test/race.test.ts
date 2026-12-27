import { distance, finishMs, readRun } from "../src/core/race";

const every = (ms: number, times: number) => Array.from({ length: times }, (_, i) => ms * (i + 1));

test("who gets to the finish is at the end of the way", () => {
  for (const run of [[], [2000], every(3000, 15), every(8000, 15)]) {
    expect(distance(run, finishMs(run))).toBeCloseTo(1);
    expect(distance(run, finishMs(run) - 500)).toBeLessThan(1);
  }
  expect(distance([1000], -4000)).toBe(0);
});

test("knowing more wins, and so does answering faster, but not guessing", () => {
  expect(finishMs(every(4000, 10))).toBeLessThan(finishMs(every(4000, 6)));
  expect(finishMs(every(3000, 10))).toBeLessThan(finishMs(every(4000, 10)));
  // One in three right, with the wait after each wrong one.
  expect(finishMs(every(5500, 5))).toBeGreaterThan(finishMs(every(4000, 10)));
  // What comes after the finish changes nothing.
  expect(finishMs([...every(3000, 15), 80_000])).toBe(finishMs(every(3000, 15)));
});

test("a run is read as it was sent", () => {
  expect(readRun("")).toEqual([]);
  expect(readRun([900, 1800].join())).toEqual([900, 1800]);
});
