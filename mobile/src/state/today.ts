import { tutorLesson, type TutorLesson } from "../ai/tutor";
import { isLearned, taskId, topics, type Answer } from "../core/answers";
import { dayOf, mistakeWindow } from "../core/days";
import { topicsLeft } from "../core/grammar-path";
import { buildLesson } from "../core/lesson";
import { openMistakes, quotableMistake, studentRecord } from "../core/record";
import { cardKey, type Card } from "../core/session";
import { shuffle } from "../core/shuffle";
import type { Task, WordTask } from "../core/task";
import { findWeakSpots } from "../core/weak-spots";
import { answersAfter, lastAnswerId } from "../data/answers";
import { aiModel, courseSetting, setCourseSetting } from "../data/settings";
import { allAnswers, fixMistakes, useApp } from "./app";
import {
  cardChoice,
  cardStates,
  promptOf,
  readCards,
  sessionCards,
  sessionSize,
  wordChoice,
} from "./cards";
import { goalsRecord, lessonSize } from "./goals";
import { grammarRound } from "./lesson";
import { currentWeek } from "./week";

const newWords = 3;
const reviews = 4;
const mistakes = 3;
const grammarQuestions = 2;
const sentences = 2;
const mistakesToRead = 30;

// Keep the exact shuffled tasks promised on Home until the inputs change.
type Preview = { answers: Answer[]; finished: ReadonlySet<string>; key: string; tasks: Task[] };
let preview: Preview | undefined;

/** The one lesson to do next. What the tutor wrote comes first, then the words
 * that went wrong or are due, and a few new ones. Without a tutor, grammar and
 * listening take its place. */
export function todayLesson(tutor?: TutorLesson): Task[] {
  const state = useApp.getState();
  const { course, book, grammar, level, finishedLessons } = state;
  const now = Date.now();
  const choice = cardChoice();
  const size = sessionSize();
  const scale = lessonSize();
  const fit = (count: number) => Math.floor(count * scale);
  const key = JSON.stringify([dayOf(now), level, choice, size, scale]);
  if (
    !tutor &&
    preview?.answers === state.answers &&
    preview.finished === finishedLessons &&
    preview.key === key &&
    state.reviews &&
    now < state.nextDue
  ) {
    return preview.tasks;
  }

  const answers = allAnswers();
  const fixes = buildLesson({
    spots: findWeakSpots(tutor ? answers.filter((a) => a.topic.startsWith(topics.word)) : answers, now),
    ownSentences: [],
    course,
    book,
    grammar,
  })
    .flatMap((part) => part.tasks)
    .slice(0, fit(mistakes));
  const fixed = new Set(fixes.map((t) => t.topic));

  const states = cardStates();
  const started = new Set(states.map(cardKey));
  const cards = sessionCards(choice, states, size);
  const fixedWords = new Set(fixes.map((t) => t.kind === "word" && t.prompt.word.id));
  const others = cards.filter((c) => !fixedWords.has(c.wordId));
  const due = others.filter((c) => started.has(cardKey(c))).slice(0, fit(reviews));
  const fresh = others.filter((c) => !started.has(cardKey(c))).slice(0, fit(newWords));

  const recall = (card: Card): WordTask => ({
    kind: "word",
    topic: topics.word + cardKey(card),
    item: "",
    card,
    prompt: promptOf(card),
  });
  const local: Task[] = [];
  if (!tutor) {
    const right = new Set(answers.filter((a) => a.right).map((a) => `${a.topic} ${a.item}`));
    const next = topicsLeft(grammar, finishedLessons, level).find(
      (l) =>
        !fixed.has(topics.grammar + l.id) &&
        l.exercises.some((_, i) => !right.has(`${topics.grammar + l.id} ${i}`)),
    );

    const heard = shuffle(
      course
        .content()
        .speakingSentences.filter(
          (s) =>
            s.level === level &&
            !fixed.has(topics.sentence + s.text) &&
            !right.has(`${topics.sentence + s.text} `),
        ),
    )
      .slice(0, fit(sentences))
      .map((s): Task => ({
        kind: "build",
        topic: topics.sentence + s.text,
        item: "",
        sentence: s.text,
        meaning: "",
      }));
    if (next) local.push(...grammarRound(next, fit(grammarQuestions), answers));
    local.push(...heard);
  }

  const tasks: Task[] = [
    ...(tutor?.tasks ?? []),
    // A new word is picked out of three before it is asked from memory.
    ...fresh.map(wordChoice),
    ...shuffle<Task>([
      ...fresh.map(recall),
      ...due.map(recall),
      ...local,
      // A fix that is also a card moves it on, or it would stay due.
      ...fixes.map((t) => ({
        ...t,
        card: cards.find((c) => topics.word + cardKey(c) === t.topic),
      })),
    ]),
  ];
  if (!tutor) preview = { answers: state.answers, finished: finishedLessons, key, tasks };
  return tasks;
}

type Lesson = TutorLesson & { fixes: Answer[] };
type Draft = {
  key: string;
  after: number;
  lesson: Lesson;
  // Word prompts contain language functions. Rebuild them from the card instead.
  local: (Exclude<Task, WordTask> | Omit<WordTask, "prompt">)[];
};
export type WrittenLesson = Lesson & {
  round: { tasks: Task[]; queue: Task[]; index: number; right: Task[] };
};

/** Rebuild the first-try score and the repeat queue. Any other practice
 * since the draft means the tutor should look at the new record instead. */
function resume(draft: Draft): WrittenLesson | undefined {
  const { db, book } = useApp.getState();
  const { lesson, local, after } = draft;
  const tasks = [...lesson.tasks];
  for (const task of local) {
    if (task.kind !== "word") tasks.push(task);
    else {
      const [card] = readCards(task.topic.slice(topics.word.length));
      if (!book.byId(card.wordId)) return;
      tasks.push({ ...task, prompt: promptOf(card) });
    }
  }
  const queue = [...tasks];
  const right: Task[] = [];
  const answered = answersAfter(db, after, tasks.length * 2 + 1);
  for (const [i, a] of answered.entries()) {
    const task = queue[i];
    if (a.skill !== "lesson" || task?.topic !== a.topic || task.item !== a.item) return;
    if (i >= tasks.length) continue;
    if (a.is_right) right.push(task);
    else queue.push(task);
  }
  return { ...lesson, round: { tasks, queue, right, index: answered.length } };
}

/** A paid lesson survives leaving halfway through, even across a restart. */
export async function writeLesson(signal?: AbortSignal): Promise<WrittenLesson> {
  const { course, db, level, spoken } = useApp.getState();
  const now = Date.now();
  const goals = goalsRecord();
  // The weekly review can arrive while a paid lesson is already under way.
  const key = JSON.stringify([
    ...[dayOf(now), level, goals, aiModel(), cardChoice(), sessionSize()],
    ...(spoken.name === course.known.name ? [] : [spoken.name]),
  ]);
  const saved = courseSetting(db, "pending_lesson");
  if (saved) {
    const draft = JSON.parse(saved) as Draft;
    const pending = draft.key === key && resume(draft);
    if (pending) return pending;
  }

  const plan = currentWeek(now).review?.plan;
  const after = lastAnswerId(db);
  const answers = allAnswers();
  const open = openMistakes(answers);
  const mistakes = open.slice(0, mistakesToRead);
  const shown = mistakeToShow(open);
  const tutor = await tutorLesson(
    studentRecord({ answers, mistakes, shown, level, goals, plan }, now),
    signal,
  );
  signal?.throwIfAborted();
  const fixes = [shown?.mistake, ...tutor.mistakes.map((i) => mistakes[i])].filter(
    (a) => a !== undefined,
  );
  const lesson = { ...tutor, fixes };
  const tasks = todayLesson(tutor);
  const local = tasks.slice(tutor.tasks.length).map((t) =>
    t.kind === "word" ? { kind: t.kind, topic: t.topic, item: t.item, card: t.card } : t,
  );
  const draft: Draft = { key, after, lesson, local };
  if (db === useApp.getState().db) setCourseSetting(db, "pending_lesson", JSON.stringify(draft));
  return { ...lesson, round: { tasks, queue: tasks, right: [], index: 0 } };
}

/** Keeps the score. Returns whether what the tutor taught is learned now, which
 * fixes the mistakes behind it. */
export function finishLesson(tasks: Task[], right: Task[], tutor?: WrittenLesson): boolean {
  const last: LastLesson = {
    endedAt: Date.now(),
    right: right.length,
    total: tasks.length,
    title: tutor?.title,
  };
  setCourseSetting(useApp.getState().db, "last_lesson", JSON.stringify(last));
  if (!tutor) return false;
  setCourseSetting(useApp.getState().db, "pending_lesson", "");
  const taught = new Set(tutor.tasks);
  if (!isLearned(right.filter((t) => taught.has(t)).length, taught.size)) return false;
  const fixed = new Set(tutor.fixes.map(taskId));
  const topic = tutor.tasks[0].topic;
  fixMistakes((a) => a.topic === topic || fixed.has(taskId(a)));
  return true;
}

export type LastLesson = {
  endedAt: number;
  right: number;
  total: number;
  /** What the tutor taught. */
  title?: string;
};

export function lastLesson(): LastLesson | undefined {
  const saved = courseSetting(useApp.getState().db, "last_lesson");
  return saved ? JSON.parse(saved) : undefined;
}

/** The mistake the home page brings up: one that `tasks` ask again, or without
 * them, one with a rule behind it for the tutor to teach. */
export function mistakeToShow(open: Answer[], tasks?: Task[]) {
  const asked = tasks && new Set(tasks.map((t) => `${t.topic} ${t.item}`));
  return quotableMistake(open, Date.now() - mistakeWindow, (a) =>
    asked ? asked.has(`${a.topic} ${a.item}`) : !a.topic.startsWith(topics.word),
  );
}
