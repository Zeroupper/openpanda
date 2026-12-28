import type { GrammarLesson } from "../courses/types";
import { grammarLevels, type Level } from "./level";

/** The topics still to do, the next one first. They go in order, but a level
 * below the learner's own that was never started is left for last. */
export function topicsLeft(
  grammar: GrammarLesson[],
  finished: ReadonlySet<string>,
  own: Level,
): GrammarLesson[] {
  const started = new Set(grammar.filter((l) => finished.has(l.id)).map((l) => l.level));
  const isSkipped = ({ level }: GrammarLesson) =>
    grammarLevels.indexOf(level) < grammarLevels.indexOf(own) && !started.has(level);
  const left = grammar.filter((l) => !finished.has(l.id));
  return [...left.filter((l) => !isSkipped(l)), ...left.filter(isSkipped)];
}
