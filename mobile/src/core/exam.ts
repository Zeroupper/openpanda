import { grammarLevels, type GrammarLevel } from "./level";

/** In the order they are sat. */
export const sections = [
  "grammar",
  "vocabulary",
  "reading",
  "listening",
  "writing",
  "speaking",
] as const;
export type Section = (typeof sections)[number];

/** No single section may fall below this. */
export const minimumPercent = 50;
/** The average across sections must reach this. */
export const passAveragePercent = 70;

type Format = {
  /** For each of the `papers`. */
  minutes: [number, number, number, number];
  /** Grammar questions, and as many on vocabulary. */
  choices: number;
  /** The least to write, for each writing task. */
  words: number[];
  /** The same for a single short text. */
  shortText: number;
  /** Questions to answer out loud. */
  spoken: number;
  /** How fast the recordings are. */
  rate: number;
  /** Instructions in the language being learnt, and a dictionary for writing. */
  isAdvanced: boolean;
};

export const formats: Record<GrammarLevel, Format> = {
  a1: { minutes: [15, 10, 10, 5], choices: 10, words: [20, 30], shortText: 20, spoken: 3, rate: 0.75, isAdvanced: false },
  a2: { minutes: [20, 15, 15, 5], choices: 12, words: [25, 35], shortText: 25, spoken: 3, rate: 0.8, isAdvanced: false },
  b1: { minutes: [30, 15, 25, 10], choices: 15, words: [100], shortText: 50, spoken: 4, rate: 0.9, isAdvanced: true },
  b2: { minutes: [40, 20, 40, 10], choices: 15, words: [140], shortText: 70, spoken: 4, rate: 1, isAdvanced: true },
  c1: { minutes: [45, 20, 45, 10], choices: 15, words: [220], shortText: 90, spoken: 4, rate: 1.05, isAdvanced: true },
};

/** Sections that share a clock. */
export const papers: Section[][] = [
  ["grammar", "vocabulary", "reading"],
  ["listening"],
  ["writing"],
  ["speaking"],
];

/** Without options it is answered in the learner's own words. */
export type ExamQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correct_index: number;
  min_words?: number;
};

export type ExamPart = {
  section: Section;
  instructions: string;
  passage_title: string;
  /** What is read, or read aloud for listening. */
  passage: string;
  questions: ExamQuestion[];
};

export type Exam = {
  level: GrammarLevel;
  parts: ExamPart[];
  /** The short one that ends the week. It does not complete a level. */
  isWeekly?: boolean;
};

export type Paper = { sections: Section[]; minutes?: number };

/** The short test is one paper, without a clock. */
export function papersOf({ level, parts, isWeekly }: Exam): Paper[] {
  const isAsked = (section: Section) => parts.some((p) => p.section === section);
  if (isWeekly) return [{ sections: sections.filter(isAsked) }];
  return papers
    .map((paper, i) => ({ sections: paper.filter(isAsked), minutes: formats[level].minutes[i] }))
    .filter((paper) => paper.sections.length > 0);
}

export type Mark = {
  id: string;
  /** 0-100. */
  score: number;
  /** Why it is wrong; empty when it is not. */
  explanation: string;
  /** The model answer. */
  expected: string;
};

/** A marked exam, stored like this. The percentages are worked out again, so a
 * change to the rules applies to old papers too. */
export type ExamAttempt = {
  taken_at: string;
  exam: Exam;
  /** By question id. */
  answers: Record<string, string>;
  marks: Mark[];
  feedback: string;
};

export function examResult({ exam, marks }: ExamAttempt) {
  const scoreOf = new Map(marks.map((m) => [m.id, Math.min(100, Math.max(0, m.score))]));
  const percents = sections
    .map((section) => ({
      section,
      // Reading and listening are sat on two texts, but count as one skill. A
      // question the AI did not mark counts as zero.
      scores: exam.parts
        .filter((p) => p.section === section)
        .flatMap((p) => p.questions.map((q) => scoreOf.get(q.id) ?? 0)),
    }))
    .filter((s) => s.scores.length > 0)
    .map(({ section, scores }) => ({ section, percent: Math.round(mean(scores)) }));
  const average = percents.length ? Math.round(mean(percents.map((p) => p.percent))) : 0;
  const failed = percents.filter((p) => p.percent < minimumPercent).map((p) => p.section);
  return {
    sections: percents,
    average,
    failed,
    passed: percents.length > 0 && failed.length === 0 && average >= passAveragePercent,
  };
}

const mean = (numbers: number[]) => numbers.reduce((sum, n) => sum + n, 0) / numbers.length;

export const passedLevels = (attempts: ExamAttempt[]): GrammarLevel[] =>
  grammarLevels.filter((level) =>
    attempts.some((a) => !a.exam.isWeekly && a.exam.level === level && examResult(a).passed),
  );

export const isRight = (mark: Mark) => mark.score >= 100;
