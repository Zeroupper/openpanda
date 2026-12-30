import { readFileSync } from "node:fs";
import type { Answer } from "../src/core/answers";
import { addDays, dayOf } from "../src/core/days";
import { buildLesson } from "../src/core/lesson";
import { newState, type Direction } from "../src/core/srs";
import { computeStats } from "../src/core/stats";
import { wordBook } from "../src/core/word-book";
import { courses } from "../src/courses";
import { mistakeWindow } from "../src/core/days";
import { findWeakSpots } from "../src/core/weak-spots";
import { answerHistory, recentAnswers, saveAnswer, saveFixed } from "../src/data/answers";
import { backup, database, deleteAll, migrate, restore } from "../src/data/database";
import { allLearnedTimes, correctAnswers, reviewState, reviewStates, reviewsSince, saveReview } from "../src/data/reviews";
import {
  allExerciseTimes,
  courseSetting,
  exerciseTimes,
  finishedLessons,
  markExerciseDone,
  parseTime,
  setCourseSetting,
} from "../src/data/settings";

const course = courses[0];
afterEach(deleteAll);

test("a review is stored and read back", () => {
  const db = database(course);
  const state = { ...newState(7, "toTarget"), dueAt: 2, lastReviewedAt: 1, ease: 2.6 };
  saveReview(db, state, 5);
  expect(reviewStates(db)).toEqual([state]);
  expect(reviewState(db, state)).toEqual(state);
  expect(reviewState(db, { ...state, direction: "toKnown" })).toBeNull();
  expect(reviewsSince(db, 1)).toBe(1);
  expect(reviewsSince(db, 2)).toBe(0);
  expect(correctAnswers(db)).toEqual([{ wordId: 7, count: 1, firstAt: 1 }]);
});

test("a finished lesson counts once, a repeat as an exercise", () => {
  const db = database(course);
  markExerciseDone(db, "articles");
  expect(finishedLessons(db)).toEqual(new Set(["articles"]));
  expect(exerciseTimes(db)).toHaveLength(1);
  markExerciseDone(db, "articles");
  expect(exerciseTimes(db)).toHaveLength(2);
});

test("times without a time zone are local", () => {
  expect(parseTime("2026-12-24T22:43:05.056943")).toBe(
    new Date(2026, 11, 24, 22, 43, 5, 56).getTime(),
  );
});

test("a backup brings progress back, and a wrong file changes nothing", () => {
  saveReview(database(course), { ...newState(7, "toKnown"), lastReviewedAt: 1 }, 5);
  const file = backup(course);
  deleteAll();
  restore(course, file);
  expect(reviewStates(database(course))).toHaveLength(1);
  expect(() => restore(course, new TextEncoder().encode("not a database"))).toThrow();
  expect(reviewStates(database(course))).toHaveLength(1);
});

test("Home loads a month; the earlier query runs once with no overlap or gap", () => {
  const db = database(course);
  const book = wordBook(course.content().vocabulary, course);
  const now = Date.now();
  const split = now - mistakeWindow;
  for (const at of [now - 181 * 86400000, split - 1, split, now]) {
    saveAnswer(db, {
      skill: "grammar", topic: "grammar:x", item: "", question: "?", given: "", correct: "x",
      note: "", firstTry: true, right: false, at,
    });
  }
  const read = jest.spyOn(db, "getAllSync");
  const { answers, earlier } = answerHistory(db, book, now);
  expect(answers.map((a) => a.at)).toEqual([split, now]);
  expect(read).toHaveBeenCalledTimes(1);
  expect(earlier().map((a) => a.at)).toEqual([split - 1]);
  const all = earlier().concat(answers);
  expect(read).toHaveBeenCalledTimes(2);
  expect(all).toEqual(recentAnswers(db, book, now));
});

test("answers from before mistakes could be fixed are kept", () => {
  const db = database(course);
  const miss: Answer = {
    skill: "grammar",
    topic: "grammar:x",
    item: "1",
    question: "I want ___ go.",
    given: "for",
    correct: "to",
    note: "",
    right: false,
    firstTry: true,
    at: Date.now(),
  };
  saveAnswer(db, miss);
  db.execSync("ALTER TABLE answer_log DROP COLUMN fixed_at; PRAGMA user_version = 3");
  migrate(db);
  const book = wordBook(course.content().vocabulary, course);
  expect(recentAnswers(db, book)).toEqual([miss]);
  saveFixed(db, miss, 5);
  expect(recentAnswers(db, book)).toEqual([{ ...miss, fixedAt: 5 }]);
});

test("an older version's digits and one-way default are put right", () => {
  const db = database(course);
  const at = Date.now();
  const miss = { skill: "speaking", item: "", question: "", note: "", right: false } as const;
  const said = (given: string, correct: string) =>
    saveAnswer(db, { ...miss, topic: `say:${correct}`, given, correct, firstTry: true, at });
  said("I am 30", "I am thirty.");
  said("I am dirty", "I am thirsty.");
  setCourseSetting(db, "card_direction", "toKnown");
  setCourseSetting(db, "card_levels", "a1,a2");
  db.execSync("PRAGMA user_version = 4");
  migrate(db);
  const answers = recentAnswers(db, wordBook(course.content().vocabulary, course));
  expect(answers.map((a) => a.fixedAt !== undefined)).toEqual([true, false]);
  expect(courseSetting(db, "card_direction")).toBeNull();
  expect(courseSetting(db, "card_levels")).toBe("a1,a2");
});

test("a missed word is practised both ways, the missed way first", () => {
  const { vocabulary, grammar } = course.content();
  const book = wordBook(vocabulary, course);
  const [{ id }] = vocabulary;
  const db = database(course);
  const miss = { skill: "words", item: "", question: "?", given: "?", correct: "x", note: "" } as const;
  saveAnswer(db, { ...miss, topic: `word:${id}:hu_en`, right: false, firstTry: true, at: Date.now() });
  const spots = findWeakSpots(recentAnswers(db, book), Date.now());
  const source = { spots, ownSentences: [], course, book, grammar };
  const topics = (isBothWays: boolean) =>
    buildLesson({ ...source, isBothWays })[0].tasks.map((t) => t.topic);
  expect(topics(true)).toEqual([`word:${id}:hu_en`, `word:${id}:en_hu`]);
  expect(topics(false)).toEqual([`word:${id}:hu_en`]);
});

test("a word is as strong as its weaker side", () => {
  const { vocabulary: words } = course.content();
  const state = (word: number, direction: Direction, repetitions: number) => ({
    ...newState(words[word].id, direction),
    repetitions,
  });
  const states = [
    state(0, "toKnown", 4),
    state(1, "toKnown", 4),
    state(1, "toTarget", 1),
    state(2, "toKnown", 0),
  ];
  const { levels } = computeStats(
    { words, states, correct: [], reviewsToday: 0, exerciseTimes: [], learnedTimes: [] },
    Date.now(),
  );
  expect(levels[0].strength).toEqual({ strong: 1, growing: 1, weak: 1 });
});

test("the streak goes on in another course, and its words earn hearts", () => {
  const now = Date.now();
  const [first, second] = courses.map(database);
  const doneOn = (db: typeof first, daysAgo: number) =>
    db.runSync("INSERT INTO settings (key, value) VALUES (?, ?)", [
      `session_done:${daysAgo}`,
      new Date(addDays(dayOf(now), -daysAgo)).toISOString(),
    ]);
  [4, 2, 0].forEach((d) => doneOn(first, d));
  [3, 1].forEach((d) => doneOn(second, d));
  for (let id = 0; id < 50; id++) {
    const db = id % 2 ? first : second;
    saveReview(db, { ...newState(id, "toTarget"), lastReviewedAt: now }, 5);
  }
  const stats = computeStats(
    {
      words: [],
      states: [],
      correct: [],
      reviewsToday: 0,
      exerciseTimes: allExerciseTimes(),
      learnedTimes: allLearnedTimes(),
    },
    now,
  );
  expect(stats).toMatchObject({ streak: 5, hearts: 4, exercisesToday: 1, wordsToNextHeart: 50 });
});

/** `PROGRESS_BACKUP=file.db npm test` checks a real backup. */
const real = process.env.PROGRESS_BACKUP;
(real ? test : test.skip)("a real backup keeps its progress", () => {
  restore(course, new Uint8Array(readFileSync(real!)));
  const db = database(course);
  const { vocabulary: words } = course.content();
  const lastExercise = Math.max(...exerciseTimes(db));
  const stats = computeStats(
    {
      words,
      states: reviewStates(db),
      correct: correctAnswers(db),
      reviewsToday: reviewsSince(db, dayOf(lastExercise)),
      exerciseTimes: exerciseTimes(db),
      learnedTimes: correctAnswers(db).map((c) => c.firstAt),
    },
    lastExercise,
  );
  const answers = recentAnswers(db, wordBook(words, course), lastExercise);
  console.log(JSON.stringify({ ...stats, answers: answers.length }));
  expect(stats.learned).toBeGreaterThan(0);
});
