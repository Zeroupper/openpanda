import type { SQLiteDatabase } from "expo-sqlite";
import { PixelRatio } from "react-native";
import { create } from "zustand";
import { topics, type Answer } from "../core/answers";
import { dayOf } from "../core/days";
import type { ReviewState } from "../core/srs";
import { levels, type Level } from "../core/level";
import { plainLook, readLook, scarfLook, writeLook, type Look } from "../core/look";
import { scarfWords } from "../core/mascot";
import { computeStats, type Stats } from "../core/stats";
import { wordBook, type WordBook } from "../core/word-book";
import { courses, setCurrentCourse, type Course, type GrammarLesson } from "../courses";
import { answerHistory, saveAnswer, saveFixed } from "../data/answers";
import { isRightToLeft, spokenLanguages } from "../languages/spoken";
import { setMenus } from "../languages/tr";
import type { Spoken } from "../languages/types";
import { deleteApiKey, loadApiKey, saveApiKey } from "../data/api-key";
import { database, restore } from "../data/database";
import { allLearnedTimes, correctAnswers, reviewStates, reviewsSince } from "../data/reviews";
import {
  allExerciseTimes,
  appSetting,
  courseSetting,
  finishedLessons,
  setAppSetting,
  setCourseSetting,
} from "../data/settings";

export const textScales = { min: 0.9, max: 1.8 };
const defaultTextScale = 1.3;

type App = {
  course: Course;
  db: SQLiteDatabase;
  /** What the learner speaks: the menus are in it, and the AI explains in it. */
  spoken: Spoken;
  /** The menus are in the language being learnt instead. */
  menusInTarget: boolean;
  book: WordBook;
  grammar: GrammarLesson[];
  /** The last month at open, plus answers given since. */
  answers: Answer[];
  earlier: () => Answer[];
  /** Null after a card changed, until progress is refreshed. */
  reviews: ReviewState[] | null;
  progressDay: number;
  nextDue: number;
  stats: Stats;
  finishedLessons: ReadonlySet<string>;
  level: Level;
  hasKey: boolean;
  textScale: number;
  /** Of my panda, once it was changed. */
  look?: Look;
  /** No course was picked yet, and nothing was learnt yet. */
  isNew: boolean;
  /** Changes when everything on screen has to be built again. */
  opened: number;
};

function progress(db: SQLiteDatabase, book: WordBook) {
  const now = Date.now();
  const progressDay = dayOf(now);
  const reviews = reviewStates(db);
  let nextDue = Infinity;
  for (const { dueAt } of reviews) {
    if (dueAt !== null && dueAt > now) nextDue = Math.min(nextDue, dueAt);
  }
  return {
    reviews,
    progressDay,
    nextDue,
    finishedLessons: finishedLessons(db),
    stats: computeStats(
      {
        words: book.words,
        states: reviews,
        correct: correctAnswers(db),
        reviewsToday: reviewsSince(db, progressDay),
        exerciseTimes: allExerciseTimes(),
        learnedTimes: allLearnedTimes(),
      },
      now,
    ),
  };
}

/** The one the course is explained in, until another is picked. Nobody learns what
 * they speak: that course is for someone else on this phone. */
const savedSpoken = ({ known, target }: Course) =>
  spokenLanguages.find((l) => l.name === appSetting("spoken") && l.name !== target.name) ?? known;

function load(course: Course, spoken = savedSpoken(course)) {
  setCurrentCourse(course);
  const db = database(course);
  const menusInTarget = courseSetting(db, "menus") === "target";
  setMenus(spoken, menusInTarget);
  const { vocabulary, grammar } = course.content();
  const book = wordBook(vocabulary, course);
  const level = courseSetting(db, "level");
  return {
    course,
    db,
    spoken,
    menusInTarget,
    book,
    grammar,
    ...answerHistory(db, book),
    level: levels.find((l) => l === level) ?? "a1",
    ...progress(db, book),
  };
}

function savedSettings() {
  const panda = appSetting("panda");
  return {
    textScale:
      Number(appSetting("text_scale")) || Math.max(defaultTextScale, PixelRatio.getFontScale()),
    look: panda === null ? undefined : readLook(panda),
  };
}

export const useApp = create<App>()(() => {
  const picked = courses.find((c) => c.id === appSetting("course"));
  const loaded = load(picked ?? courses[0]);
  return {
    ...loaded,
    ...savedSettings(),
    hasKey: loadApiKey() !== "",
    isNew: !picked && loaded.stats.activeDays.length === 0,
    opened: 0,
  };
});


/** Whether the menus are read from right to left. */
export const useRightToLeft = () => useApp((s) => !s.menusInTarget && isRightToLeft(s.spoken));

export function switchCourse(course: Course) {
  setAppSetting("course", course.id);
  useApp.setState((s) => ({ ...load(course), ...savedSettings(), isNew: false, opened: s.opened + 1 }));
}

export function setSpoken(language: Spoken) {
  setAppSetting("spoken", language.name);
  // Before a course is picked there is none to come back to.
  if (useApp.getState().isNew) useApp.setState((s) => load(s.course, language));
  else setMenusInTarget(false);
}

export function setMenusInTarget(menusInTarget: boolean) {
  const { db, course } = useApp.getState();
  setCourseSetting(db, "menus", menusInTarget ? "target" : "known");
  switchCourse(course);
}

/** Throws if the file is not a backup. */
export function restoreProgress(course: Course, file: Uint8Array) {
  restore(course, file);
  switchCourse(course);
}

export const refreshProgress = () => useApp.setState((s) => progress(s.db, s.book));

/** Also covers leaving an exercise halfway through and cards due later today. */
export function refreshIfNeeded() {
  const { reviews, progressDay, nextDue } = useApp.getState();
  const now = Date.now();
  if (!reviews || progressDay !== dayOf(now) || now >= nextDue) refreshProgress();
}

/** Lessons and detailed progress need the full six months. */
export function allAnswers() {
  const { answers, earlier } = useApp.getState();
  return earlier().concat(answers);
}

/** Keeps an answer, for the lessons and the weekly score. */
export function logAnswer(a: Omit<Answer, "at" | "item" | "note"> & Partial<Answer>) {
  const answer: Answer = { item: "", note: "", at: Date.now(), ...a };
  saveAnswer(useApp.getState().db, answer);
  useApp.setState((s) => ({ answers: [...s.answers, answer] }));
}

/** Marks mistakes as learned from. Words are left out: they have their own
 * schedule, and have to be remembered one by one. */
export function fixMistakes(which: (a: Answer) => boolean) {
  const { db, answers, earlier } = useApp.getState();
  const fixedAt = Date.now();
  const fixed = new Set(
    allAnswers().filter((a) => !a.right && !a.fixedAt && !a.topic.startsWith(topics.word) && which(a)),
  );
  if (!fixed.size) return;
  db.withTransactionSync(() => fixed.forEach((a) => saveFixed(db, a, fixedAt)));
  const mark = (a: Answer) => (fixed.has(a) ? { ...a, fixedAt } : a);
  const older = earlier().map(mark);
  useApp.setState({ answers: answers.map(mark), earlier: () => older });
}

export function setLevel(level: Level) {
  setCourseSetting(useApp.getState().db, "level", level);
  useApp.setState({ level });
}

export function setTextScale(textScale: number) {
  setAppSetting("text_scale", textScale.toFixed(2));
  useApp.setState({ textScale });
}

export const myLook = ({ look, stats }: App): Look =>
  look ?? (stats.learned >= scarfWords ? scarfLook : plainLook);

export function setLook(look: Look) {
  setAppSetting("panda", writeLook(look));
  useApp.setState({ look });
}

export function setApiKey(key: string) {
  saveApiKey(key);
  useApp.setState({ hasKey: true });
}

export async function removeApiKey() {
  await deleteApiKey();
  useApp.setState({ hasKey: false });
}
