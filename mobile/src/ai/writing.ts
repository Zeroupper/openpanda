import { formats } from "../core/exam";
import type { Level } from "../core/level";
import { wordCount } from "../core/word-count";
import { trKnown } from "../languages/tr";
import { boolean, chat, integer, list, object, text } from "./chat";
import { names, teacher } from "./names";

type Task = { topic: string; level: Level };

/** One question to answer in a short text. */
export async function writingPrompt({ topic, level }: Task, signal?: AbortSignal): Promise<string> {
  const { target } = names();
  const { prompt } = await chat<{ prompt: string }>({
    name: "writing_prompt",
    signal,
    system: `${teacher()} Write ONE short, clear writing prompt in ${target} at CEFR ${level.toUpperCase()} level about the given topic. The student will answer it in ${target} in at least ${formats[level].shortText} words. Return JSON only: {"prompt": "..."}.`,
    user: `Topic: ${topic}\nLevel: ${level}`,
    schema: object({ prompt: text }),
    maxTokens: 512,
  });
  return prompt;
}

export type Evaluation = {
  /** 0-100. */
  score: number;
  is_correct: boolean;
  corrected: string;
  errors: { original: string; corrected: string; explanation: string }[];
  explanation: string;
};

/** A text half as long as asked gets half the score. */
export function forLength<T extends { score: number; explanation: string }>(
  mark: T,
  written: string,
  asked: number,
): T {
  const words = wordCount(written);
  if (words >= asked) return mark;
  const tooShort = trKnown("Too short: {0} of {1} words.", words, asked);
  return {
    ...mark,
    score: Math.round((mark.score * words) / asked),
    explanation: `${mark.explanation} ${tooShort}`.trim(),
  };
}

export async function evaluateWriting(
  { topic, level }: Task,
  question: string,
  answer: string,
  signal?: AbortSignal,
): Promise<Evaluation> {
  const { target, known, teaching } = names();
  const evaluation = await chat<Evaluation>({
    name: "evaluation",
    signal,
    system: `${teacher()} Evaluate the student's ${target} writing at CEFR ${level.toUpperCase()} level, answering this question: "${question}". Score from 0 to 100 based on grammar, vocabulary, and how well it answers the question.

${teaching.rubric[level]}

Grade against the expectations for THIS level only: do not penalise a student for not using grammar above their level, but do flag errors in structures they should know at this level. List each concrete error with its correction. Write ALL explanations in ${known}, simply and encouragingly. Never take points off for how short the text is: the words are counted separately. Return JSON only.`,
    user: `Topic: ${topic}\nLevel: ${level}\nQuestion: ${question}\nStudent answer: "${answer}"`,
    schema: object({
      score: integer,
      is_correct: boolean,
      corrected: text,
      errors: list(object({ original: text, corrected: text, explanation: text })),
      explanation: text,
    }),
    maxTokens: 2048,
  });
  return forLength(evaluation, answer, formats[level].shortText);
}
