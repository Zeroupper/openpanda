import { wordCount } from "../src/core/word-count";

test.each([
  ["", 0],
  ["  \n ", 0],
  ["Hello, world!", 2],
  ["I don't know – really.", 4],
  ["Jeg har købt 2,5 kg æbler.", 6],
  ["a well-known city", 3],
  ["Hello,world.Bye", 3],
])("%j has %i words", (text, count) => expect(wordCount(text)).toBe(count));
