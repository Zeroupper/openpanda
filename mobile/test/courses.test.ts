import { wordBook } from "../src/core/word-book";
import { grammarLevels, levels } from "../src/core/level";
import { grammarRoundSize, sentenceTiles } from "../src/core/task";
import { usableWrong, wrongByEar } from "../src/core/wrong-words";
import { courses } from "../src/courses";

describe.each(courses.map((c) => [c.id, c] as const))("%s course", (_, course) => {
  const { vocabulary, grammar, speakingSentences } = course.content();

  test("its language can be taught", () => expect(course.target.teaching).toBeDefined());

  test("words are complete, and their ids unique", () => {
    expect(new Set(vocabulary.map((w) => w.id)).size).toBe(vocabulary.length);
    expect(
      vocabulary.filter((w) => !w.target || !w.known[0] || !grammarLevels.includes(w.level)),
    ).toEqual([]);
  });

  test("every level has words, sentences and grammar", () => {
    for (const items of [vocabulary, speakingSentences, grammar]) {
      expect([...new Set(items.map((i) => i.level))]).toEqual(expect.arrayContaining([...levels]));
    }
    expect(grammar.filter((l) => !grammarLevels.includes(l.level))).toEqual([]);
  });

  test("every grammar lesson fills a round", () =>
    expect(grammar.filter((l) => l.exercises.length < grammarRoundSize).map((l) => l.id)).toEqual([]));

  test("a sentence said out loud is built from more words than it needs", () => {
    const source = { book: wordBook(vocabulary, course), language: course.target };
    const all = speakingSentences.map((s) => s.text);
    for (const text of all) {
      const wrong = wrongByEar(text, all, source);
      expect(wrong).toHaveLength(4);
      expect(usableWrong(wrong, sentenceTiles(text))).toEqual(wrong);
    }
  });

  test("grammar exercises have four distinct options and a valid solution", () => {
    expect(new Set(grammar.map((l) => l.id)).size).toBe(grammar.length);
    const broken = grammar.flatMap((l) =>
      l.exercises
        .filter((e) => !e.options[e.correct_index] || e.options.length !== 4 || new Set(e.options).size !== 4)
        .map((e) => `${l.id}: ${e.prompt}`),
    );
    expect(broken).toEqual([]);
  });
});

test("a word that is spelled in two ways is not offered as a wrong one", () =>
  expect(usableWrong(["travelled", "travels", "Travels"], ["She", "traveled"])).toEqual(["travels"]));

test("words asked by the same meaning are accepted for each other", () => {
  const word = (id: number, target: string, known: string[]) =>
    ({ id, target, known, level: "a1" }) as const;
  const hot = word(1, "hot", ["forró", "meleg"]);
  const warm = word(2, "warm", ["meleg"]);
  const book = wordBook([hot, warm], courses[0]);
  expect(book.synonyms(hot)).toEqual(["hot"]);
  expect(book.synonyms(warm)).toEqual(["warm", "hot"]);
});

test("a word shows the others that are asked in the same way", () => {
  const danish = courses.find((c) => c.id === "danish")!;
  const book = wordBook(danish.content().vocabulary, danish);
  expect(book.askedAlike(book.byTarget("den")!)).toEqual(["den", "det"]);
  expect(book.askedAlike(book.byTarget("en hund")!)).toEqual(["en hund"]);
});
