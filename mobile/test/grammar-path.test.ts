import { grammarLevels } from "../src/core/level";
import { topicsLeft } from "../src/core/grammar-path";
import { courses } from "../src/courses";

const grammar = courses.find((c) => c.id === "danish")!.content().grammar;
const a1 = grammar.filter((l) => l.level === "a1").map((l) => l.id);
const next = (finished: string[], own: "a1" | "a2" | "b1") =>
  topicsLeft(grammar, new Set(finished), own)[0];

test("every course has its topics in the order of the levels", () => {
  for (const course of courses) {
    const order = course.content().grammar.map((l) => grammarLevels.indexOf(l.level));
    expect(order).toEqual([...order].sort());
  }
});

test("a level that was started is finished first", () =>
  expect(next(a1.slice(0, 8), "a2").id).toBe(a1[8]));

test("a level below the learner's own can be skipped", () => {
  expect(next([], "a2").level).toBe("a2");
  expect(topicsLeft(grammar, new Set(), "a2")).toHaveLength(grammar.length);
});
