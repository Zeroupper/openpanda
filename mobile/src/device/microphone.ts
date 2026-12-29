import { ExpoSpeechRecognitionModule as recognizer } from "expo-speech-recognition";
import { Platform } from "react-native";
import { spokenWords } from "../core/spoken";
import { tr } from "../languages/tr";
import { usePause } from "./pause";

let isRefused = false;

/** Whether this device can recognize speech at all. */
export const hasSpeech = () => recognizer.isRecognitionAvailable();

/** Asks for the permission the first time. False when speech cannot be
 * recognized on this device. */
export async function canListen(): Promise<boolean> {
  if (!hasSpeech()) return false;
  const { granted } = await recognizer.requestPermissionsAsync();
  isRefused = !granted;
  return granted;
}

/** Whether it may be used already. Never asks. */
export async function mayListen(): Promise<boolean> {
  if (!hasSpeech()) return false;
  const { granted } = await recognizer.getPermissionsAsync();
  if (granted) isRefused = false;
  return granted;
}

/** As far as is known without asking. */
export const micWorks = () => hasSpeech() && !isRefused;

/** Said when it does not work, with what to do about it. */
export const cannotListen = () =>
  Platform.OS === "ios"
    ? tr("Speech recognition is unavailable. Allow the microphone and speech recognition in Settings.")
    : tr(
        "Speech recognition is unavailable. Allow microphone access and install Google speech recognition.",
      );

/** The recognizer ends by itself too, at a moment that cannot be shown. */
const recognizerWaitsMs = 1500;

type Options = {
  /** The silence that ends it, once something was heard. By default learners get
   * time to find the next word. */
  pauseMs?: number;
  /** What may well be said. Without it a word as short as "a" is often heard as
   * nothing at all. */
  expected?: string[];
  /** Every guess at what was said so far, the best first. */
  onHeard: (guesses: string[], lastWordAt?: number) => void;
  /** The microphone is off. `error` is set when that is not the speaker's
   * doing. */
  onEnd: (error?: string) => void;
};

/** Listens until the speaker falls silent. */
export function listen(locale: string, { expected, onHeard, onEnd, pauseMs = 2500 }: Options) {
  let started = false;
  let startedAt = 0;
  let error: string | undefined;
  let latest = "";
  let isStopping = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const endPause = () => {
    clearTimeout(timer);
    usePause.setState({ pause: undefined });
  };
  const startPause = () => {
    clearTimeout(timer);
    timer = setTimeout(stop, pauseMs);
    usePause.setState({ pause: { ms: pauseMs } });
  };
  function stop() {
    if (isStopping) return;
    isStopping = true;
    endPause();
    recognizer.stop();
  }
  const subscriptions = [
    recognizer.addListener("start", () => {
      started = true;
      startedAt = performance.now();
    }),
    recognizer.addListener("result", (e) => {
      const guesses = e.results.map((r) => r.transcript).filter(Boolean);
      const last = e.results[0]?.segments?.at(-1);
      // Android often reports only the start time, not the end of the word.
      const end = last && last.endTimeMillis > last.startTimeMillis
        ? startedAt + last.endTimeMillis
        : undefined;
      if (guesses.length === 0) return;
      const words = spokenWords(guesses[0]).join(" ");
      if (words !== latest && !isStopping) startPause();
      latest = words;
      onHeard(guesses, end);
    }),
    recognizer.addListener("error", (e) => {
      // Saying nothing is not a fault, and "aborted" is the previous round.
      if (!["no-speech", "speech-timeout", "aborted"].includes(e.error)) error = e.error;
    }),
    recognizer.addListener("end", () => {
      // Without a start it is the end of the previous round.
      if (!started && !error) return;
      release();
      onEnd(error);
    }),
  ];
  const release = () => {
    endPause();
    subscriptions.forEach((s) => s.remove());
  };
  recognizer.start({
    lang: locale,
    interimResults: true,
    maxAlternatives: 5,
    contextualStrings: expected,
    // The default mode leaves everything played afterwards quiet.
    iosCategory: {
      category: "playAndRecord",
      categoryOptions: ["defaultToSpeaker", "allowBluetooth"],
      mode: "default",
    },
    androidIntentOptions: {
      EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: pauseMs + recognizerWaitsMs,
      EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: pauseMs + recognizerWaitsMs,
    },
  });
  return {
    /** Ends early, keeping what was said. */
    stop,
    /** Ends without another word to the handlers. */
    cancel: () => {
      release();
      recognizer.abort();
    },
  };
}

export type Listening = ReturnType<typeof listen>;
