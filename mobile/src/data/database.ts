import {
  backupDatabaseSync,
  defaultDatabaseDirectory,
  deleteDatabaseSync,
  deserializeDatabaseSync,
  openDatabaseSync,
  type SQLiteDatabase,
} from "expo-sqlite";
import { Platform } from "react-native";
import type { Course } from "../courses";

/** Android's own database folder, where the progress has always been: another
 * one would lose it. */
const directory: string =
  Platform.OS === "android"
    ? defaultDatabaseDirectory.replace(/files\/SQLite$/, "databases")
    : defaultDatabaseDirectory;

const version = 5;
const opened = new Map<string, SQLiteDatabase>();

/** The progress in a course. Every course has its own file. */
export function database(course: Course): SQLiteDatabase {
  let db = opened.get(course.id);
  if (!db) {
    db = openDatabaseSync(`${course.id}.db`, {}, directory);
    migrate(db);
    opened.set(course.id, db);
  }
  return db;
}

export const backup = (course: Course): Uint8Array => database(course).serializeSync();

/** Throws if it is not a backup, or one from a newer version. */
function openBackup(file: Uint8Array): SQLiteDatabase {
  const incoming = deserializeDatabaseSync(file);
  try {
    for (const table of ["review_state", "review_log", "settings"]) {
      incoming.getFirstSync(`SELECT * FROM ${table}`);
    }
    if (versionOf(incoming) > version) throw new Error("From a newer version of the app");
    migrate(incoming);
    return incoming;
  } catch (e) {
    incoming.closeSync();
    throw e;
  }
}

export const checkBackup = (file: Uint8Array) => openBackup(file).closeSync();

/** Replaces all progress in a course with a backup, also one from an older
 * version. Throws, leaving the progress as it was, if the file is not one. */
export function restore(course: Course, file: Uint8Array) {
  const incoming = openBackup(file);
  try {
    backupDatabaseSync({ sourceDatabase: incoming, destDatabase: database(course) });
  } finally {
    incoming.closeSync();
  }
}

/** For tests. */
export function deleteAll() {
  for (const [id, db] of opened) {
    db.closeSync();
    deleteDatabaseSync(`${id}.db`, directory);
  }
  opened.clear();
}

const versionOf = (db: SQLiteDatabase) =>
  db.getFirstSync<{ user_version: number }>("PRAGMA user_version")!.user_version;

export function migrate(db: SQLiteDatabase) {
  const from = versionOf(db);
  if (from >= version) return;
  db.withTransactionSync(() => {
    if (from === 0) db.execSync(tables + answerLog);
    if (from === 1) db.execSync(answerLog + answersFromReviews);
    if (from === 1 || from === 2) db.execSync(renameExamKeys);
    if (from < 4) db.execSync(fixedMistakes);
    db.execSync(misheardNumbers + askBothWays);
    db.execSync(`PRAGMA user_version = ${version}`);
  });
}

const tables = `
  CREATE TABLE review_state (
    word_id INTEGER NOT NULL,
    direction TEXT NOT NULL,
    repetitions INTEGER NOT NULL DEFAULT 0,
    ease_factor REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    due_at INTEGER,
    lapses INTEGER NOT NULL DEFAULT 0,
    last_reviewed_at INTEGER,
    PRIMARY KEY (word_id, direction)
  );
  CREATE INDEX idx_review_state_due ON review_state(due_at);
  CREATE TABLE review_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word_id INTEGER NOT NULL,
    direction TEXT NOT NULL,
    reviewed_at INTEGER NOT NULL,
    quality INTEGER NOT NULL
  );
  CREATE INDEX idx_review_log_at ON review_log(reviewed_at);
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
`;

const answerLog = `
  CREATE TABLE answer_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill TEXT NOT NULL,
    topic TEXT NOT NULL,
    item TEXT NOT NULL,
    question TEXT NOT NULL,
    given TEXT NOT NULL,
    correct TEXT NOT NULL,
    note TEXT NOT NULL,
    is_right INTEGER NOT NULL,
    first_try INTEGER NOT NULL,
    answered_at INTEGER NOT NULL
  );
  CREATE INDEX idx_answer_log_at ON answer_log(answered_at);
`;

/** Version 1 kept one row per card and session; quality 3 was wrong first, then
 * right on the repeat, and was scheduled as if it were known. */
const answersFromReviews = `
  INSERT INTO answer_log (skill, topic, item, question, given, correct,
                          note, is_right, first_try, answered_at)
  SELECT 'words', 'word:' || word_id || ':' || direction, '', '', '', '',
         '', quality > 3, 1, reviewed_at
  FROM review_log ORDER BY id;
  UPDATE review_state
  SET repetitions = 0, interval_days = 0, due_at = last_reviewed_at
  WHERE 3 = (SELECT quality FROM review_log l
             WHERE l.word_id = review_state.word_id
               AND l.direction = review_state.direction
             ORDER BY l.id DESC LIMIT 1);
`;

/** Saved exams lost the "_hu" in their keys when a second course came. */
const renameExamKeys = `
  UPDATE settings SET value = replace(value, '_hu":', '":')
  WHERE key LIKE 'exam_attempt:%';
`;

const fixedMistakes = "ALTER TABLE answer_log ADD COLUMN fixed_at INTEGER";

/** Numbers were once heard as digits, which made a right sentence wrong. */
const misheardNumbers = `
  UPDATE answer_log SET fixed_at = answered_at
  WHERE is_right = 0 AND fixed_at IS NULL AND topic LIKE 'say:%' AND given GLOB '*[0-9]*';
`;

/** The old default, also stored by picking a level. */
const askBothWays = `
  DELETE FROM settings WHERE key = 'card_direction' AND value = 'toKnown';
`;
