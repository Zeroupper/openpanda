import {
  formats,
  papers,
  sections,
  type Exam,
  type ExamPart,
  type ExamQuestion,
  type Mark,
  type Section,
} from "../core/exam";
import type { GrammarLevel } from "../core/level";
import { tr } from "../languages/tr";
import { checkQuestions } from "./check-questions";
import { AiError, chat, integer, list, object, oneOf, text } from "./chat";
import { examPrompt, markingPrompt, weeklyPrompt } from "./exam-prompts";
import { forLength } from "./writing";

// About sixty questions, or as many explanations, in a single answer.
const wholePaper = { maxTokens: 16384, timeoutMs: 180_000 };

type Options = {
  canSpeak: boolean;
  /** What the test at the end of a week is made for. */
  weeklyRecord?: string;
};

export async function writeExam(
  level: GrammarLevel,
  { canSpeak, weeklyRecord }: Options,
  signal?: AbortSignal,
): Promise<Exam> {
  const isWeekly = weeklyRecord !== undefined;
  const { choices, words, shortText } = formats[level];
  const { parts } = await chat<Exam>({
    ...wholePaper,
    name: "exam",
    signal,
    system: isWeekly ? weeklyPrompt(level, canSpeak) : examPrompt(level, canSpeak),
    user: weeklyRecord ?? `Write the complete ${level.toUpperCase()} exam now.`,
    schema: object({
      level: text,
      parts: list(
        object({
          section: oneOf(sections),
          instructions: text,
          passage_title: text,
          passage: text,
          questions: list(
            object({ id: text, prompt: text, options: list(text), correct_index: integer }),
          ),
        }),
      ),
    }),
  });
  const checked = await Promise.all(parts.map((part) => fair(part, signal)));
  const written = checked.filter((p) => p.questions.length > 0);
  if (written.length === 0) throw new AiError(tr("The exam came back empty. Try again."));
  if (!isWeekly && !isComplete(written, canSpeak)) {
    throw new AiError(tr("Something went wrong, try again."));
  }
  // Numbered here: the AI sometimes uses an id twice.
  let id = 0;
  const minimums = isWeekly ? [shortText] : [...words];
  const atMost: Partial<Record<Section, number>> = {
    grammar: choices,
    vocabulary: choices,
    writing: minimums.length,
  };
  return {
    level,
    ...(isWeekly && { isWeekly }),
    parts: written.map((part) => ({
      ...part,
      questions: part.questions
        .slice(0, atMost[part.section])
        .map((q) => ({
          ...q,
          id: String(++id),
          ...(part.section === "writing" && { min_words: minimums.shift() }),
        })),
    })),
  };
}

/** A missing section would count as passed. */
const isComplete = (parts: ExamPart[], canSpeak: boolean) =>
  papers.flat().every((section) => {
    const count = parts.filter((p) => p.section === section).length;
    if (section === "speaking") return !canSpeak || count > 0;
    return count >= (section === "reading" || section === "listening" ? 2 : 1);
  });

/** Without the questions that have no single right answer. */
async function fair(part: ExamPart, signal?: AbortSignal): Promise<ExamPart> {
  if (part.section === "writing" || part.section === "speaking") return part;
  const asked = part.questions.map((q) => ({ ...q, question: q.prompt }));
  const checked = await checkQuestions(asked, part.passage, signal);
  return {
    ...part,
    questions: checked.map(({ id, prompt, options, correct_index }) => ({
      id,
      prompt,
      options,
      correct_index,
    })),
  };
}

/** `answers` are by question id: the chosen option, or the learner's own
 * text. */
export async function markExam(exam: Exam, answers: Record<string, string>, signal?: AbortSignal) {
  const { marks, overall_feedback } = await chat<{ marks: Mark[]; overall_feedback: string }>({
    ...wholePaper,
    name: "exam_marks",
    signal,
    system: markingPrompt(exam.level),
    user: exam.parts
      .flatMap((part) => [
        `## SECTION: ${part.section}`,
        ...(part.passage ? ["Passage the student worked from:", part.passage] : []),
        ...part.questions.flatMap((q) => [
          "---",
          `id: ${q.id}`,
          `question: ${q.prompt}`,
          ...(q.options.length
            ? [
                `options: ${q.options.join(" | ")}`,
                `correct answer: ${q.options[q.correct_index] ?? "(unknown)"}`,
              ]
            : []),
          // Said, not left out, or the marker skips the question.
          `student answer: ${answers[q.id]?.trim() || "(no answer)"}`,
        ]),
        "",
      ])
      .join("\n"),
    schema: object({
      marks: list(object({ id: text, score: integer, explanation: text, expected: text })),
      overall_feedback: text,
    }),
  });
  const markOf = new Map(marks.map((m) => [m.id, m]));
  const questions = exam.parts.flatMap((p) => p.questions);
  return {
    marks: questions.flatMap((q) => finalMark(q, answers[q.id], markOf.get(q.id)) ?? []),
    feedback: overall_feedback,
  };
}

/** What was chosen is right or wrong, whatever the AI makes of it. */
function finalMark(question: ExamQuestion, answer = "", mark?: Mark) {
  const { id, options, correct_index, min_words = 0 } = question;
  if (options.length === 0) {
    return mark && (answer.trim() ? forLength(mark, answer, min_words) : { ...mark, score: 0 });
  }
  const expected = options[correct_index];
  const right = answer === expected;
  return { id, expected, score: right ? 100 : 0, explanation: (!right && mark?.explanation) || "" };
}
