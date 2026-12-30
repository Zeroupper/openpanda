export const levels = ["a1", "a2", "b1"] as const;
export type Level = (typeof levels)[number];

/** Grammar, words and exams go further than the other AI exercises. */
export const grammarLevels = [...levels, "b2", "c1"] as const;
export type GrammarLevel = (typeof grammarLevels)[number];
