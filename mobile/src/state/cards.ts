import { router } from "expo-router";
import type { Grade } from "../core/check-answer";
import { grammarLevels, type GrammarLevel } from "../core/level";
import { topics } from "../core/answers";
import { promptFor } from "../core/prompt";
import { shuffle } from "../core/shuffle";
import type { ChoiceTask, WordTask } from "../core/task";
import { buildSession, cardKey, type Card } from "../core/session";
import { applyReview, directionCode, directionOf, newState, quality, type Direction } from "../core/srs";
import type { Word } from "../courses";
import { correctAnswers, reviewState, reviewStates, saveReview } from "../data/reviews";
import { appSetting, courseSetting, setCourseSetting } from "../data/settings";
import { toast } from "../device/dialogs";
import { tr } from "../languages/tr";
import { useApp } from "./app";

const directions = {
  toKnown: ["toKnown"],
  toTarget: ["toTarget"],
  mixed: ["toKnown", "toTarget"],
} satisfies Record<string, Direction[]>;

/** Which cards to practise, remembered between sessions. */
export type CardChoice = { answerIn: keyof typeof directions; levels: GrammarLevel[] };

export const defaultSessionSize = 20;
export const sessionSize = () => Number(appSetting("session_size")) || defaultSessionSize;

/** The levels the course has words for. */
export const wordLevels = () => {
  const { words } = useApp.getState().book;
  return grammarLevels.filter((level) => words.some((w) => w.level === level));
};

export function cardChoice(): CardChoice {
  const { db, level } = useApp.getState();
  const answerIn = courseSetting(db, "card_direction");
  const chosen = courseSetting(db, "card_levels")?.split(",");
  return {
    answerIn: answerIn === "toTarget" || answerIn === "toKnown" ? answerIn : "mixed",
    levels: chosen ? wordLevels().filter((l) => chosen.includes(l)) : [level],
  };
}

export function saveCardChoice(choice: CardChoice) {
  const { db } = useApp.getState();
  setCourseSetting(db, "card_direction", choice.answerIn);
  setCourseSetting(db, "card_levels", choice.levels.join(","));
}

export function cardStates() {
  const { db, reviews } = useApp.getState();
  return reviews ?? reviewStates(db);
}

export function sessionCards(choice: CardChoice, states = cardStates(), size = sessionSize()): Card[] {
  const { book } = useApp.getState();
  return buildSession({
    words: book.words.filter((w) => choice.levels.includes(w.level)),
    directions: directions[choice.answerIn],
    states,
    size,
    now: Date.now(),
  });
}

export function promptOf({ wordId, direction }: Card) {
  const { book, course } = useApp.getState();
  return promptFor(book.byId(wordId)!, direction, { course, book });
}

export const wordTask = (card: Card): WordTask => ({
  kind: "word",
  topic: topics.word + cardKey(card),
  item: "",
  prompt: promptOf(card),
});

/** What the word of a task is asked in, if it asks one. */
export function wordLanguage({ topic }: { topic: string }) {
  const { known, target } = useApp.getState().course;
  if (!topic.startsWith(topics.word)) return undefined;
  return topic.endsWith(directionCode.toKnown) ? target : known;
}

/** Its meaning to pick out of four. */
export function wordChoice(card: Card): ChoiceTask {
  const { word, question, answer, accepted } = promptOf(card);
  const likeness = (w: Word) => 2 * Number(w.pos === word.pos) + Number(w.level === word.level);
  const others = shuffle(
    useApp
      .getState()
      .book.words.filter(
        (w) => !w.known.some((k) => word.known.includes(k)) && !accepted.includes(w.target),
      ),
  ).sort((a, b) => likeness(b) - likeness(a));
  const options = new Set([answer]);
  for (const { id } of others) {
    if (options.size === 4) break;
    options.add(promptOf({ wordId: id, direction: card.direction }).answer);
  }
  return {
    kind: "choice",
    topic: topics.word + cardKey(card),
    item: "",
    word,
    question,
    options: [...options],
    correctIndex: 0,
    explanation: `${question} = ${answer}`,
  };
}

const qualities = { correct: quality.correct, almost: quality.accentOnly, wrong: quality.wrong };

/** Schedules the card by how the first answer to it went. */
export function saveFirstTry(card: Card, grade: Grade) {
  const { db } = useApp.getState();
  const state = reviewState(db, card) ?? newState(card.wordId, card.direction);
  saveReview(db, applyReview(state, qualities[grade], Date.now()), qualities[grade]);
  if (useApp.getState().reviews) useApp.setState({ reviews: null });
}

export const startCards = (choice: CardChoice) => study(sessionCards(choice));

/** Words never right so far, those of the chosen levels first. */
export function startNewWords() {
  const { book, db } = useApp.getState();
  const { answerIn, levels } = cardChoice();
  const learned = new Set(correctAnswers(db).map((c) => c.wordId));
  const isChosen = (w: Word) => levels.includes(w.level);
  const words = book.words.filter((w) => !learned.has(w.id));
  study(
    buildSession({
      words: [...words.filter(isChosen), ...words.filter((w) => !isChosen(w))],
      directions: directions[answerIn],
      states: [],
      size: sessionSize(),
      now: Date.now(),
    }),
  );
}

function study(cards: Card[]) {
  if (cards.length === 0) toast(tr("No cards to practise with these settings."));
  else router.push({ pathname: "/study", params: { cards: writeCards(cards) } });
}

export const writeCards = (cards: Card[]) => cards.map(cardKey).join(",");
export const readCards = (text: string): Card[] =>
  text.split(",").map((key) => {
    const [id, code] = key.split(":");
    return { wordId: Number(id), direction: directionOf(code) };
  });
