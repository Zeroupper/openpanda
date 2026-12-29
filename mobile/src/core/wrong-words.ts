import type { Word } from "../courses";
import type { Language } from "../languages";
import { bare, isOneSlip } from "./check-answer";
import { shuffle } from "./shuffle";
import { sentenceTiles } from "./task";
import type { WordBook } from "./word-book";

const most = 4;

/** The same for "traveled" and "travelled", which are both right. */
const soundOf = (word: string) => word.toLowerCase().replace(/(.)\1/g, "$1");

/** Those that can be put beside the tiles of a sentence. */
export function usableWrong(words: string[], sentence: string[]): string[] {
  const used = new Set(sentence.map(soundOf));
  return words
    .flatMap(sentenceTiles)
    .filter((t) => {
      const isNew = !used.has(soundOf(t));
      used.add(soundOf(t));
      return isNew;
    })
    .slice(0, most);
}

type Source = { book: WordBook; language: Language };

export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

const formsOf = (w: Word, language: Language) =>
  [bare(w.target, language), ...(w.forms ?? [])].filter((text) => !text.includes(" "));

/** For a sentence built by ear, where only what was said is right: some that are
 * easily taken for a word in it, and some of `others`, sentences of the course. */
export function wrongByEar(sentence: string, others: string[], { book, language }: Source) {
  const tiles = sentenceTiles(sentence);
  const lines = shuffle(others).map(sentenceTiles);
  // The first of a line may only have its capital from being the first.
  const said = lines.flatMap((line) => line.slice(1));
  const known = [...book.words.flatMap((w) => formsOf(w, language)), ...said];
  const alike = tiles.flatMap((tile, place) => {
    const text = tile.toLowerCase();
    const word = book.byTarget(tile);
    const close = [
      ...(word ? formsOf(word, language) : []),
      ...(text.length > 2 ? known.filter((k) => k !== text && isOneSlip(k, text)) : []),
    ];
    // Of a verb with forty forms no more than of a word that has one.
    return usableWrong(shuffle(close), tiles)
      .slice(0, 2)
      .map((t) => (place === 0 ? capital(t) : t));
  });
  const starts = lines.flatMap((line) => line.slice(0, 1)).slice(0, 1);
  return usableWrong(
    [...usableWrong(shuffle(alike), tiles).slice(0, 2), ...starts, ...shuffle(said)],
    tiles,
  );
}

/** Others can leave the sentence right: "also" fits in, "pretty" is as good as
 * "beautiful". */
const kinds = ["noun", "verb"];

/** For a sentence built from its meaning: words that mean something else, in the
 * form of one in it. Not another form of the same word, as that can be right too:
 * "I'm tired" is both "cansado" and "cansada". */
export function wrongByMeaning(sentence: string, { book, language }: Source) {
  const tiles = sentenceTiles(sentence);
  const found = tiles.map((tile) => book.byTarget(tile));
  const meanings = new Set(found.flatMap((w) => w?.known ?? []));
  const likely = tiles.map((tile, place) => {
    const word = found[place];
    if (!word || !kinds.includes(word.pos ?? "")) return [];
    const form = formsOf(word, language).findIndex((f) => f.toLowerCase() === tile.toLowerCase());
    return shuffle(book.words)
      .filter(
        (w) =>
          w.pos === word.pos && w.level === word.level && !w.known.some((k) => meanings.has(k)),
      )
      .flatMap((w) => formsOf(w, language)[Math.max(form, 0)] ?? [])
      .slice(0, most)
      .map((t) => (place === 0 ? capital(t) : t));
  });
  // One for each word of the sentence before a second for any.
  const inTurn = Array.from({ length: most }, (_, i) =>
    shuffle(likely).flatMap((texts) => texts[i] ?? []),
  );
  return usableWrong(inTurn.flat(), tiles);
}
