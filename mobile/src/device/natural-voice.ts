import { requireOptionalNativeModule } from "expo";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { Directory, File, Paths } from "expo-file-system";
import { create } from "zustand";
import { currentCourse } from "../courses";
import { appSetting, setAppSetting } from "../data/settings";
import { spokenParts } from "../core/sentences";
import { keepAwake } from "./keep-awake";

type Line = { text: string; language: string; voice: number; speed: number };
type Native = {
  files(): string[];
  keep(uri: string, name: string): Promise<void>;
  say(line: Line & { steps: number; threads: number }, uri: string): Promise<number>;
  delete(): Promise<void>;
};

const native = requireOptionalNativeModule<Native>("NaturalVoice");
export const hasNaturalVoices = native !== null;

/** More steps sound better and take longer. */
const quality = { steps: 5, threads: 2 };

/** Supertonic 3 by Supertone, made smaller for sherpa-onnx, with the size of
 * each file. */
const source =
  "https://huggingface.co/csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/resolve/cca5a0e6c96e1d2c720986bf7e75fcc81dee3ae4/";
const files = {
  "duration_predictor.int8.onnx": 3700147,
  "text_encoder.int8.onnx": 36416150,
  "vector_estimator.int8.onnx": 78400833,
  "vocoder.int8.onnx": 25991073,
  "tts.json": 8253,
  "unicode_indexer.bin": 262144,
  "voice.bin": 517168,
};
const totalSize = Object.values(files).reduce((sum, size) => sum + size);
export const downloadMb = Math.round(totalSize / 1e6);

/** Each speaks every language. */
export const women = [1, 2, 3, 4, 5];
export const men = [6, 7, 8, 9, 10];
/** In the order of their numbers. */
export const names = [
  "Emma",
  "Sofia",
  "Clara",
  "Nora",
  "Luna",
  "Oscar",
  "Leo",
  "Hugo",
  "Felix",
  "Max",
];
/** Those a speech recognizer understood best. */
const mix = [2, 4, 5, 6, 7];

/** The phone's own, another one for every sentence, or one of the above. */
export type Voice = "phone" | "mix" | number;

type State = {
  voice: Voice;
  isDownloaded: boolean;
  /** From 0 to 1, while downloading. */
  progress?: number;
  /** From asking for the last speech to hearing it. */
  tookMs?: number;
};

function savedVoice(): Voice {
  const saved = appSetting("voice") ?? "phone";
  return saved === "phone" || saved === "mix" ? saved : Number(saved);
}

function missingFiles() {
  const kept = new Set(native?.files());
  return Object.entries(files).filter(([name]) => !kept.has(name));
}

export const useVoices = create<State>()(() => ({
  voice: savedVoice(),
  isDownloaded: missingFiles().length === 0,
}));

export function setVoice(voice: Voice) {
  setAppSetting("voice", String(voice));
  useVoices.setState({ voice });
}

/** Goes on where it was broken off, by whole files. */
export async function downloadVoices() {
  if (!native || useVoices.getState().progress !== undefined) return;
  const allowSleep = keepAwake();
  useVoices.setState({ progress: 0 });
  try {
    const missing = missingFiles();
    let done = totalSize - missing.reduce((sum, [, size]) => sum + size, 0);
    for (const [name, size] of missing) {
      const file = new File(Paths.cache, name);
      if (file.exists) file.delete();
      await File.createDownloadTask(source + name, file, {
        onProgress: ({ bytesWritten }) =>
          useVoices.setState({ progress: (done + bytesWritten) / totalSize }),
      }).downloadAsync();
      if (file.size !== size) throw new Error(`${name} is incomplete`);
      await native.keep(file.uri, name);
      done += size;
    }
    useVoices.setState({ isDownloaded: true });
    setVoice("mix");
  } finally {
    allowSleep();
    useVoices.setState({ progress: undefined });
  }
}

export async function deleteVoices() {
  stopNatural();
  ahead = [];
  setVoice("phone");
  await native?.delete();
  made.clear();
  useVoices.setState({ isDownloaded: false });
}

export const isNatural = () => {
  const { voice, isDownloaded } = useVoices.getState();
  return isDownloaded && voice !== "phone";
};

const mixed = new Map<string, number>();

/** A sentence keeps its voice when it is said again. Single words all have the
 * same one. */
function voiceFor(text: string): number {
  const { voice } = useVoices.getState();
  if (typeof voice === "number") return voice;
  if (!/\s/.test(text.trim())) return mix[0];
  const number = mixed.get(text) ?? mix[mixed.size % mix.length];
  mixed.set(text, number);
  return number;
}

function linesOf(text: string, speed: number, number = voiceFor(text)): Line[] {
  const language = currentCourse().target.locale.split("-")[0];
  return spokenParts(text).map((text) => ({ text, language, voice: number - 1, speed }));
}

const cache = new Directory(Paths.cache, "speech");
type Speech = { uri: string; seconds: number };
const made = new Map<string, Promise<Speech>>();
let making = 0;
let ahead: Line[] = [];

/** The file with `line`, made at most once while the app runs. */
function make(line: Line): Promise<Speech> {
  const key = JSON.stringify(line);
  const known = made.get(key);
  if (known) return known;
  const speech = write(line);
  made.set(key, speech);
  speech.catch(() => made.delete(key));
  return speech;
}

async function write(line: Line): Promise<Speech> {
  making++;
  try {
    // What an earlier run made is not known any more.
    if (made.size === 0 && cache.exists) cache.delete();
    cache.create({ idempotent: true });
    const { uri } = new File(cache, `${made.size}-${Date.now()}.wav`);
    return { uri, seconds: await native!.say({ ...line, ...quality }, uri) };
  } finally {
    making--;
    makeNext();
  }
}

/** One at a time, so that what has to be said now never waits for more than one. */
function makeNext() {
  while (making === 0 && ahead.length > 0) make(ahead.shift()!).catch(() => {});
}

/** Makes these ready in the background, instead of what was still to be made. */
export function prepareNatural(texts: { text: string; speed: number }[]) {
  ahead = texts.flatMap(({ text, speed }) => linesOf(text, speed));
  makeNext();
}

/** The same text in every voice, to compare them. */
export function prepareEveryVoice(text: string, speed: number) {
  ahead = [...women, ...men].flatMap((number) => linesOf(text, speed, number));
  makeNext();
}

let player: AudioPlayer | undefined;
/** Changes when something else is to be said, or nothing. */
let turn = 0;

export function stopNatural() {
  turn++;
  endPlayer();
}

function endPlayer() {
  player?.pause(); // removing it does not silence it
  player?.remove();
  player?.release(); // otherwise it stays in memory until some garbage collection
  player = undefined;
}

/** On top of its length, for a player that never starts or never says it is over,
 * as when a call comes in. */
const patienceMs = 3000;

/** Until it is over. */
const play = ({ uri, seconds }: Speech, onStart: () => void) =>
  new Promise<void>((resolve, reject) => {
    endPlayer();
    let hasStarted = false;
    player = createAudioPlayer({ uri });
    player.addListener("playbackStatusUpdate", ({ playing, didJustFinish, error }) => {
      if (error) reject(new Error(error));
      else if (didJustFinish) resolve();
      else if (playing) {
        hasStarted = true;
        onStart();
      }
    });
    player.play();
    setTimeout(
      () => (hasStarted ? resolve() : reject(new Error("It never started"))),
      seconds * 1000 + patienceMs,
    );
  });

/** Says one sentence while the next is being made. `onFail` gets what could not
 * be said. */
export async function sayNatural(
  text: string,
  speed: number,
  { onStart, onDone, onFail }: {
    onStart?: () => void;
    onDone?: () => void;
    onFail: (rest: string) => void;
  },
) {
  const mine = ++turn;
  const askedAt = Date.now();
  const lines = linesOf(text, speed);
  let hasStarted = false;
  const started = () => {
    if (hasStarted || turn !== mine) return;
    hasStarted = true;
    useVoices.setState({ tookMs: Date.now() - askedAt });
    onStart?.();
  };
  for (const [i, line] of lines.entries()) {
    try {
      const speech = await make(line);
      if (turn !== mine) return;
      if (lines[i + 1]) make(lines[i + 1]).catch(() => {});
      await play(speech, started);
    } catch (e) {
      console.warn("Natural voice:", e);
      if (turn !== mine) return;
      endPlayer();
      onFail(lines.slice(i).map((l) => l.text).join(" "));
      return;
    }
    if (turn !== mine) return;
  }
  endPlayer();
  onDone?.();
}
