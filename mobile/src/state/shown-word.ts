import * as Haptics from "expo-haptics";
import { create } from "zustand";
import { isWord, sentenceAround, tokensOf, type Place } from "../core/translate";

export type Shown = Place & {
  /** Of the word itself, when known already, so it is not looked up. */
  meaning?: string;
  /** Starts with all of it selected instead of the one word. */
  isWhole?: boolean;
};

export const useShown = create<{ shown?: Shown }>()(() => ({}));

function show(shown: Shown) {
  Haptics.selectionAsync();
  useShown.setState({ shown });
}

/** Opens the translation of a word over the screen, with the sentence it is in. */
export function showWord(place: Place, meaning?: string) {
  if (isWord(place.tokens[place.index])) show({ ...sentenceAround(place), meaning });
}

/** Opens the translation of all of `text`, also of what is in brackets. */
export const showText = (text: string, isKnown: boolean) =>
  show({ tokens: tokensOf(text, true), index: 0, isWhole: true, isKnown });
