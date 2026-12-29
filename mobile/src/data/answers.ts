import type { SQLiteDatabase } from "expo-sqlite";
import { topics, type Answer, type Skill } from "../core/answers";
import { mistakeWindow } from "../core/days";
import { directionOf } from "../core/srs";
import type { WordBook } from "../core/word-book";

/** Older answers stay in the database but no longer shape the lessons. */
const day = 24 * 60 * 60_000;
const window = 180 * day;

type Row = {
  skill: Skill;
  topic: string;
  item: string;
  question: string;
  given: string;
  correct: string;
  note: string;
  is_right: number;
  first_try: number;
  answered_at: number;
  fixed_at: number | null;
};

/** Home and the weekly plan only need the last month. Keep the two queries on
 * opposite sides of the same instant, even if the course stays open overnight. */
export function answerHistory(db: SQLiteDatabase, book: WordBook, now = Date.now()) {
  const split = now - mistakeWindow;
  let older: Answer[] | undefined;
  return {
    answers: readAnswers(db, book, split),
    earlier: () => (older ??= readAnswers(db, book, now - window, split)),
  };
}

/** Every recent answer given anywhere in the app, oldest first. */
export const recentAnswers = (db: SQLiteDatabase, book: WordBook, now = Date.now()) =>
  readAnswers(db, book, now - window);

function readAnswers(
  db: SQLiteDatabase,
  book: WordBook,
  from: number,
  before = Number.MAX_SAFE_INTEGER,
): Answer[] {
  return db
    .getAllSync<Row>(
      `SELECT skill, topic, item, question, given, correct, note, is_right, first_try, answered_at, fixed_at
       FROM answer_log WHERE answered_at >= ? AND answered_at < ? ORDER BY answered_at, id`,
      [from, before],
    )
    .map(({ skill, topic, item, question, given, correct, note, ...r }) =>
      named(
        {
          skill,
          topic,
          item,
          question,
          given,
          correct,
          note,
          right: r.is_right === 1,
          firstTry: r.first_try === 1,
          at: r.answered_at,
          ...(r.fixed_at !== null && { fixedAt: r.fixed_at }),
        },
        book,
      ),
    )
    .filter((a) => a !== null);
}

/** How many were right on the first try since then. */
export const rightSince = (db: SQLiteDatabase, since: number): number =>
  db.getFirstSync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM answer_log WHERE is_right AND first_try AND answered_at >= ?",
    [since],
  )!.count;

/** A pending lesson can resume from the answers already logged, without
 * writing an extra checkpoint on every question. */
export const lastAnswerId = (db: SQLiteDatabase) =>
  db.getFirstSync<{ id: number }>("SELECT IFNULL(MAX(id), 0) AS id FROM answer_log")!.id;

export const answersAfter = (db: SQLiteDatabase, id: number, limit: number) =>
  db.getAllSync<{ skill: Skill; topic: string; item: string; is_right: number }>(
    "SELECT skill, topic, item, is_right FROM answer_log WHERE id > ? ORDER BY id LIMIT ?",
    [id, limit],
  );

/** 0 without any. */
export const lastAnswerAt = (db: SQLiteDatabase): number =>
  db.getFirstSync<{ at: number }>("SELECT IFNULL(MAX(answered_at), 0) AS at FROM answer_log")!.at;

/** Reviews from before this log existed only know their card, so their texts
 * come from the word list. Null when the word is gone. */
function named(a: Answer, book: WordBook): Answer | null {
  if (a.question || !a.topic.startsWith(topics.word)) return a;
  const [id, code] = a.topic.slice(topics.word.length).split(":");
  const word = book.byId(Number(id));
  if (!word) return null;
  const known = word.known.join(", ");
  return directionOf(code) === "toKnown"
    ? { ...a, question: word.target, correct: known }
    : { ...a, question: word.known[0], correct: word.target };
}

export function saveAnswer(db: SQLiteDatabase, a: Answer) {
  db.runSync(
    `INSERT INTO answer_log (skill, topic, item, question, given, correct, note,
       is_right, first_try, answered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      a.skill,
      a.topic,
      a.item,
      a.question,
      a.given,
      a.correct,
      a.note,
      a.right ? 1 : 0,
      a.firstTry ? 1 : 0,
      a.at,
    ],
  );
}

export const saveFixed = (db: SQLiteDatabase, a: Answer, now: number) =>
  db.runSync(
    `UPDATE answer_log SET fixed_at = ?
     WHERE is_right = 0 AND answered_at = ? AND topic = ? AND item = ? AND question = ?
       AND correct = ?`,
    [now, a.at, a.topic, a.item, a.question, a.correct],
  );
