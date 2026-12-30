import { sentenceTiles, type Task } from "../core/task";
import { usableWrong } from "../core/wrong-words";
import { tr } from "../languages/tr";
import { choices, choiceTasks, gapRules, type Choices } from "./check-questions";
import { AiError, chat, integer, list, object, text } from "./chat";
import { names, teacher } from "./names";

/** A lesson written for this learner. */
export type TutorLesson = {
  /** What the tutor noticed, said to the learner. */
  message: string;
  title: string;
  about: string;
  /** The numbers of the mistakes it is about. */
  mistakes: number[];
  tasks: Task[];
};

const minTasks = 4;
const questionCount = 4;
// Two spares for ambiguous questions, still one batch for the checker.
const candidates = questionCount + 2;

type Raw = {
  message: string;
  title: string;
  about: string;
  mistakes: number[];
  questions: Choices[];
  sentences: { sentence: string; meaning: string; wrong: string[] }[];
};

export async function tutorLesson(record: string, signal?: AbortSignal): Promise<TutorLesson> {
  const { target, known } = names();
  const raw = await chat<Raw>({
    name: "tutor_lesson",
    signal,
    system: `${teacher()} You are this student's personal tutor. You get their record. Decide on the ONE thing that will help them most now: the rule or habit behind their recent mistakes, not a single word. Do not repeat a lesson they already scored well on; return to one they scored badly on, from a new angle. If the record names a mistake the student was just shown, teach what is behind that one. With too little record to tell, teach the most useful next thing at their level.
- "message": 1-2 warm sentences in ${known} to the student saying what you noticed, quoting their own mistake if there is one. Never invent a mistake.
- "title": the subject in 2-5 ${known} words.
- "about": 2-4 short sentences in simple ${known}: the rule, with one ${target} example.
- "mistakes": the numbers of the open mistakes that this rule explains; empty if none.
- "questions": ${candidates} questions on exactly this, easiest first. "question": a ${target} sentence with one gap written as ___. "options": 4 ${target} ways to fill it, exactly one correct; the wrong ones are mistakes this student would make. ${gapRules} Vary the position of the correct option.
- "sentences": 3 short ${target} sentences that use the same rule, with words the student got wrong where they fit. Normal written sentences, each with only one natural word order. "meaning": the ${known} translation. "wrong": 4 single ${target} words that are NOT part of the sentence, as tempting mistakes: another form of a word in it, a look-alike, a wrong preposition. None may fit into the sentence and leave it a correct translation of "meaning": where that does not tell the gender or person, do not offer the other one.
If the record says what the student learns for, take the sentences from that part of life. Never go above the student's level. Return JSON only.`,
    user: record,
    schema: object({
      message: text,
      title: text,
      about: text,
      mistakes: list(integer),
      questions: list(choices),
      sentences: list(object({ sentence: text, meaning: text, wrong: list(text) })),
    }),
    maxTokens: 3072,
    timeoutMs: 40_000,
  });
  const topic = `tutor:${raw.title}`;
  const tasks: Task[] = [
    ...(await choiceTasks(raw.questions.slice(0, candidates), topic, questionCount, signal)),
    ...raw.sentences
      .filter((s) => s.sentence.trim() && s.meaning.trim())
      .map((s): Task => ({
        kind: "build",
        topic,
        item: s.sentence,
        sentence: s.sentence,
        meaning: s.meaning,
        wrong: usableWrong(s.wrong, sentenceTiles(s.sentence)),
      })),
  ];
  // A lesson of one or two would say too little about what was learned.
  if (tasks.length < minTasks) throw new AiError(tr("Could not make this part, try again."));
  const { message, title, about, mistakes } = raw;
  return { message, title, about, mistakes, tasks };
}
