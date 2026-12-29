import * as Speech from "expo-speech";
import { Platform } from "react-native";
import { currentCourse } from "../courses";
import { trTarget } from "../languages/tr";
import { isNatural, prepareNatural, sayNatural, stopNatural } from "./natural-voice";

/** 1 is the voice's own speed; the default is clear for learners. */
export const speeds = { slow: 0.6, normal: 0.9, fast: 1.2 } as const;

/** Every voice of Google's speech engine that works without internet, as in
 * "da-dk-x-kfm-local". Other engines name theirs differently and keep to one. */
let voices: string[] = [];
Speech.getAvailableVoicesAsync().then(
  (all) => (voices = all.map((v) => v.identifier).filter((id) => id.endsWith("-local")).sort()),
  () => {},
);

const voiceOf = new Map<string, string>();

/** Every new sentence gets the next voice and keeps it when it is said again.
 * Single words stay with the usual voice. */
function voiceFor(text: string, locale: string): string | undefined {
  const ours = voices.filter((id) => id.startsWith(`${locale.toLowerCase()}-x-`));
  if (ours.length === 0 || !/\s/.test(text.trim())) return undefined;
  const key = `${locale} ${text}`;
  const voice = voiceOf.get(key) ?? ours[voiceOf.size % ours.length];
  voiceOf.set(key, voice);
  return voice;
}

/** Says `text` in the language being learnt, instead of whatever is being said.
 * `onDone` runs once it is over or cannot be said, not when it is stopped. */
export function speak(
  text: string,
  { rate = speeds.normal, onStart, onDone }: {
    rate?: number;
    onStart?: () => void;
    onDone?: () => void;
  } = {},
) {
  stopSpeaking();
  // Falling back to the phone partway through must not count as a second start.
  const started = () => {
    onStart?.();
    onStart = undefined;
  };
  const sayWithPhone = (rest: string) => speakWithPhone(rest, rate, onStart, onDone);
  if (isNatural()) sayNatural(text, rate, { onStart: started, onDone, onFail: sayWithPhone });
  else sayWithPhone(text);
}

function speakWithPhone(text: string, rate: number, onStart?: () => void, onDone?: () => void) {
  // On Android expo-speech takes "en" but not "en-US", and then uses the voice of
  // the phone's own language.
  const { locale } = currentCourse().target;
  const language = Platform.OS === "android" ? locale.split("-")[0] : locale;
  const voice = voiceFor(text, locale);
  Speech.speak(text, { language, ...(voice && { voice }), rate, onStart, onDone, onError: onDone });
}

export function stopSpeaking() {
  stopNatural();
  Speech.stop();
}

/** Gets what will probably be said soon ready, the first of it first. */
export function prepare(texts: string[]) {
  if (!isNatural()) return;
  prepareNatural([
    ...texts.map((text) => ({ text, speed: speeds.normal })),
    { text: trTarget(nextPraise), speed: praiseSpeed },
  ]);
}

const praises = [
  "Nice job!",
  "Well done!",
  "Amazing!",
  "Great work!",
  "Perfect!",
  "Excellent!",
  "You nailed it!",
  "Fantastic!",
  "Awesome!",
  "Brilliant!",
];

const praiseSpeed = 1;
const anyPraise = () => praises[Math.floor(Math.random() * praises.length)];
/** Known beforehand, so that it can be made beforehand. */
let nextPraise = anyPraise();

export function praise() {
  speak(trTarget(nextPraise), { rate: praiseSpeed });
  nextPraise = anyPraise();
}
