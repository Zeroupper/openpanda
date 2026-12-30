import { sentences, spokenParts } from "../src/core/sentences";
import { courses, setCurrentCourse } from "../src/courses";
import {
  deleteVoices,
  downloadVoices,
  prepareEveryVoice,
  setVoice,
  useVoices,
} from "../src/device/natural-voice";
import { prepare, speak, stopSpeaking } from "../src/device/speech";

const mockSay = jest.fn<Promise<number>, [{ text: string; voice: number; language: string }, string]>();
const mockPhone = jest.fn();
let mockFinish = () => {};
let mockStart = () => {};
const mockPlayed: string[] = [];
const mockSizes: Record<string, number> = {
  "duration_predictor.int8.onnx": 3700147,
  "text_encoder.int8.onnx": 36416150,
  "vector_estimator.int8.onnx": 78400833,
  "vocoder.int8.onnx": 25991073,
  "tts.json": 8253,
  "unicode_indexer.bin": 262144,
  "voice.bin": 517168,
};
const mockDownload = jest.fn();

jest.mock("../src/device/keep-awake", () => ({ keepAwake: () => () => {} }));
jest.mock("expo", () => {
  const files = new Set<string>();
  return {
    ...jest.requireActual("expo"),
    requireOptionalNativeModule: () => ({
      files: () => [...files],
      keep: async (_uri: string, name: string) => void files.add(name),
      delete: async () => files.clear(),
      say: (...args: Parameters<typeof mockSay>) => mockSay(...args),
    }),
  };
});
jest.mock("expo-file-system", () => {
  class Entry {
    uri: string;
    exists = true;
    get size() {
      return mockSizes[this.uri.split("/").pop()!];
    }
    static createDownloadTask = (url: string) => ({ downloadAsync: async () => mockDownload(url) });
    constructor(...parts: (string | Entry)[]) {
      this.uri = parts.map((p) => (typeof p === "string" ? p : p.uri)).join("/");
    }
    create() {}
    delete() {}
  }
  return { File: Entry, Directory: Entry, Paths: { cache: "file:///cache" } };
});
jest.mock("expo-audio", () => ({
  createAudioPlayer: ({ uri }: { uri: string }) => ({
    addListener: (_: string, listener: (s: object) => void) => {
      mockFinish = () => listener({ didJustFinish: true, error: null });
      mockStart = () => listener({ playing: true, error: null });
    },
    play: () => mockPlayed.push(uri),
    pause: () => {},
    remove: () => {},
    release: () => {},
  }),
}));
jest.mock("expo-speech", () => ({
  speak: (text: string) => mockPhone(text),
  stop: () => {},
  getAvailableVoicesAsync: async () => [],
}));

const settle = () => new Promise((resolve) => setImmediate(resolve));
const said = () => mockSay.mock.calls.map(([line]) => line.text);

beforeEach(async () => {
  mockDownload.mockReset();
  await downloadVoices();
  setCurrentCourse(courses.find((c) => c.id === "danish")!);
  mockSay.mockReset().mockResolvedValue(1);
  mockPhone.mockReset();
  mockPlayed.length = 0;
  setVoice(6);
});

test("a text is cut into sentences, very short ones go with the next", () => {
  expect(sentences("Hej! Hvordan går det? Jeg er 3.5 år.")).toEqual([
    "Hej! Hvordan går det?",
    "Jeg er 3.5 år.",
  ]);
  expect(sentences("hund")).toEqual(["hund"]);
});

test("a long first sentence starts with its first clause", () => {
  expect(spokenParts("Hvis jeg havde mere tid, ville jeg lære at spille klaver. Og dig?")).toEqual([
    "Hvis jeg havde mere tid,",
    "ville jeg lære at spille klaver.",
    "Og dig?",
  ]);
  expect(spokenParts("Ja, det vil jeg gerne.")).toEqual(["Ja, det vil jeg gerne."]);
  expect(spokenParts("")).toEqual([]);
});

test("the sample is ready in every voice before one is picked", async () => {
  prepareEveryVoice("Vi prøver stemmerne.", 0.9);
  await settle();
  const count = said().length;
  setVoice(9);
  speak("Vi prøver stemmerne.");
  await settle();
  expect(said()).toHaveLength(count);
});

test("the next sentence is made while one is said", async () => {
  const onDone = jest.fn();
  const onStart = jest.fn();
  speak("Den første sætning. Den anden sætning.", { onStart, onDone });
  await settle();
  expect(said()).toEqual(["Den første sætning.", "Den anden sætning."]);
  expect(mockSay.mock.calls[0][0]).toMatchObject({ voice: 5, language: "da" });
  expect(mockPlayed).toHaveLength(1);
  expect(onStart).not.toHaveBeenCalled();
  mockStart();
  mockFinish();
  await settle();
  expect(mockPlayed).toHaveLength(2);
  mockStart();
  expect(onStart).toHaveBeenCalledTimes(1);
  expect(onDone).not.toHaveBeenCalled();
  mockFinish();
  await settle();
  expect(onDone).toHaveBeenCalledTimes(1);
});

test("what was prepared is not made again", async () => {
  prepare(["Katten sover nu."]);
  await settle();
  const count = said().length;
  speak("Katten sover nu.");
  await settle();
  expect(said()).toHaveLength(count);
  expect(mockPlayed).toHaveLength(1);
});

test("nothing is said once it was stopped", async () => {
  speak("Det her bliver stoppet.");
  stopSpeaking();
  await settle();
  expect(mockPlayed).toHaveLength(0);
});

test("the phone's voice says what could not be made", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  mockSay.mockRejectedValue(new Error("no memory"));
  speak("Det går ikke i dag.");
  await settle();
  expect(mockPhone).toHaveBeenCalledWith("Det går ikke i dag.");
});

test("a broken download goes on with the files that are missing", async () => {
  await deleteVoices();
  expect(useVoices.getState()).toMatchObject({ isDownloaded: false, voice: "phone" });
  mockDownload.mockImplementation((url: string) => {
    if (url.endsWith("vocoder.int8.onnx")) throw new Error("offline");
  });
  await expect(downloadVoices()).rejects.toThrow("offline");
  expect(useVoices.getState()).toMatchObject({ isDownloaded: false, progress: undefined });
  mockDownload.mockReset();
  await downloadVoices();
  expect(mockDownload.mock.calls.map(([url]) => url.split("/").pop())).toEqual([
    "vocoder.int8.onnx",
    "tts.json",
    "unicode_indexer.bin",
    "voice.bin",
  ]);
  expect(useVoices.getState()).toMatchObject({ isDownloaded: true, voice: "mix" });
});

test("a player that never ends does not hold up what comes after", async () => {
  jest.useFakeTimers({ doNotFake: ["setImmediate"] });
  const onDone = jest.fn();
  speak("Der er ingen lyd.", { onDone });
  await settle();
  mockStart();
  jest.advanceTimersByTime(4000);
  await settle();
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(mockPhone).not.toHaveBeenCalled();
  jest.useRealTimers();
});

test("the phone's voice says what the player never started", async () => {
  jest.useFakeTimers({ doNotFake: ["setImmediate"] });
  jest.spyOn(console, "warn").mockImplementation(() => {});
  speak("Telefonen er optaget.");
  await settle();
  jest.advanceTimersByTime(4000);
  await settle();
  expect(mockPhone).toHaveBeenCalledWith("Telefonen er optaget.");
  jest.useRealTimers();
});

test("the phone's voice stays until another is picked", () => {
  setVoice("phone");
  speak("Hej med dig.");
  expect(mockPhone).toHaveBeenCalledWith("Hej med dig.");
  expect(useVoices.getState().isDownloaded).toBe(true);
});
