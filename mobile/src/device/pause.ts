import { create } from "zustand";

/** The silence after the last word heard. When `ms` have passed the microphone
 * goes off. */
type Pause = { ms: number };

/** A new object for every word, so that the countdown starts again. */
export const usePause = create<{ pause?: Pause }>()(() => ({}));
