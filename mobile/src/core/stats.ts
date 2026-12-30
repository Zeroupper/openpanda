import type { Word } from "../courses";
import { addDays, dayOf } from "./days";
import { grammarLevels, type GrammarLevel } from "./level";
import type { ReviewState } from "./srs";

const wordsPerHeart = 50;
const maxHearts = 5;
/** New words that win back the first heart, the second and the third. */
const refill = [35, 20, 15];
/** Everyone starts with these. */
export const refillHearts = refill.length;
/** Days before it keep the old price, so that no streak changes. */
const refillSince = new Date(2026, 11, 30).getTime();

export const wordsForHeart = (hearts: number, day: number) =>
  (day >= refillSince ? refill[hearts] : undefined) ?? wordsPerHeart;

const answersToMaster = 3;

/** How well a word is known: missed last time, right since then, or right three
 * times in a row, over a week or more. */
export type Strength = "weak" | "growing" | "strong";
const strengthOf = (repetitions: number): Strength =>
  repetitions === 0 ? "weak" : repetitions < 3 ? "growing" : "strong";

export type Stats = {
  words: number;
  learned: number;
  mastered: number;
  due: number;
  reviewsToday: number;
  /** Exercises completed, in every course. Exactly 1 when the day's first one lands. */
  exercisesToday: number;
  /** Midnight at the start of each day with an exercise. */
  activeDays: number[];
  streak: number;
  hearts: number;
  /** 0 when the hearts are full. */
  wordsToNextHeart: number;
  /** When each word of this course was first right. */
  learnedAt: number[];
  levels: {
    level: GrammarLevel;
    words: number;
    learned: number;
    mastered: number;
    /** Of the words practised. */
    strength: Record<Strength, number>;
  }[];
};

type History = {
  words: Word[];
  states: ReviewState[];
  /** Per word: how often it was right on the first try, and when it first was. */
  correct: { wordId: number; count: number; firstAt: number }[];
  reviewsToday: number;
  /** Of completed exercises, in every course. */
  exerciseTimes: number[];
  /** When each word of every course was first right. */
  learnedTimes: number[];
};

export function computeStats(h: History, now: number): Stats {
  const count = new Map(h.correct.map((c) => [c.wordId, c.count]));
  // Asked both ways, a word is as strong as its weaker side.
  const repetitions = new Map<number, number>();
  for (const s of h.states) {
    repetitions.set(s.wordId, Math.min(s.repetitions, repetitions.get(s.wordId) ?? Infinity));
  }
  const perLevel = grammarLevels.map((level) => {
    const words = h.words.filter((w) => w.level === level);
    const counts = words.map((w) => count.get(w.id) ?? 0);
    const strength = { weak: 0, growing: 0, strong: 0 };
    for (const { id } of words) {
      const inARow = repetitions.get(id);
      if (inARow !== undefined) strength[strengthOf(inARow)]++;
    }
    return {
      level,
      words: counts.length,
      learned: counts.filter((c) => c >= 1).length,
      mastered: counts.filter((c) => c >= answersToMaster).length,
      strength,
    };
  });
  const learned = perLevel.reduce((sum, l) => sum + l.learned, 0);
  const known = new Set(h.words.map((w) => w.id));
  const today = dayOf(now);
  const { streak, hearts, wordsToNextHeart } = streakAndHearts(h.exerciseTimes, h.learnedTimes, now);
  return {
    words: h.words.length,
    learned,
    mastered: perLevel.reduce((sum, l) => sum + l.mastered, 0),
    due: h.states.filter((s) => s.dueAt !== null && s.dueAt <= now).length,
    reviewsToday: h.reviewsToday,
    exercisesToday: h.exerciseTimes.filter((t) => t >= today).length,
    activeDays: [...new Set(h.exerciseTimes.map(dayOf))],
    streak,
    hearts,
    wordsToNextHeart,
    learnedAt: h.correct.filter((c) => known.has(c.wordId)).map((c) => c.firstAt),
    levels: perLevel,
  };
}

/** Replays the history day by day. A day with a completed exercise extends the
 * streak; a skipped one costs a heart, and without hearts, the streak. Today is
 * never charged: it is not over yet. */
export function streakAndHearts(exerciseTimes: number[], learnedTimes: number[], now: number) {
  let streak = 0;
  let hearts = refillHearts;
  if (exerciseTimes.length === 0) return { streak, hearts, wordsToNextHeart: wordsPerHeart };

  const active = new Set(exerciseTimes.map(dayOf));
  const learnedOn = new Map<number, number>();
  for (const t of learnedTimes) learnedOn.set(dayOf(t), (learnedOn.get(dayOf(t)) ?? 0) + 1);

  const today = dayOf(now);
  /** Since the last heart. */
  let learned = 0;
  for (let day = Math.min(...active); day <= today; day = addDays(day, 1)) {
    if (active.has(day)) streak++;
    else if (day !== today) {
      if (hearts > 0) hearts--;
      else streak = 0;
      // Or words from before would win the heart straight back.
      if (day >= refillSince) learned = 0;
    }
    // Earned on the day itself, so a backlog of words cannot make up for a long
    // absence afterwards.
    learned += learnedOn.get(day) ?? 0;
    for (let price; learned >= (price = wordsForHeart(hearts, day)); learned -= price) {
      hearts = Math.min(maxHearts, hearts + 1);
    }
  }
  const wordsToNextHeart = hearts >= maxHearts ? 0 : wordsForHeart(hearts, today) - learned;
  return { streak, hearts, wordsToNextHeart };
}
