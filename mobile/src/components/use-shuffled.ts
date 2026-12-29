import { useMemo } from "react";
import { shuffle } from "../core/shuffle";

/** The options in a random order that stays while they are on screen, each with
 * its original index, so the order they were written in gives nothing away. */
export function useShuffled(options: string[]) {
  const key = JSON.stringify(options);
  return useMemo(
    () => shuffle((JSON.parse(key) as string[]).map((option, index) => ({ option, index }))),
    [key],
  );
}
