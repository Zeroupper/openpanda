import type { Word } from "../courses";
import { directionCode, type Direction, type ReviewState } from "./srs";

export type Card = { wordId: number; direction: Direction };

/** As in the topic of its answers. */
export const cardKey = (c: Card) => `${c.wordId}:${directionCode[c.direction]}`;

type SessionOptions = {
  /** Of the chosen levels, most frequent first. */
  words: Word[];
  directions: Direction[];
  /** Every stored state, due or not. */
  states: ReviewState[];
  size: number;
  now: number;
};

/** Due cards first, oldest first, then new ones, up to `size` in total.
 * Directions take turns, so that a backlog in one does not keep out the other,
 * and a word is asked in one of them only: the other would give it away. */
export function buildSession({ words, directions, states, size, now }: SessionOptions): Card[] {
  const ids = new Set(words.map((w) => w.id));
  const started = new Set(states.map(cardKey));
  const [first] = directions;
  const queues = directions.map((direction) => {
    const due = states
      .filter(
        (s) =>
          s.dueAt !== null && s.dueAt <= now && s.direction === direction && ids.has(s.wordId),
      )
      .sort((a, b) => a.dueAt! - b.dueAt!)
      .map(({ wordId }) => ({ wordId, direction }));
    const fresh = words
      .map((w) => ({ wordId: w.id, direction }))
      .filter((c) => !started.has(cardKey(c)))
      // A new word is met one way before it is asked the other way round.
      .filter((c) => direction === first || started.has(cardKey({ ...c, direction: first })));
    return [...due, ...fresh];
  });
  const cards: Card[] = [];
  const asked = new Set<number>();
  for (let turn = 0, passed = 0; cards.length < size && passed < queues.length; turn++) {
    const next = queues[turn % queues.length].find((c) => !asked.has(c.wordId));
    if (next) {
      cards.push(next);
      asked.add(next.wordId);
      passed = 0;
    } else passed++;
  }
  return cards;
}
