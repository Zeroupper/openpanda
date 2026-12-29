import { ExpoSpeechRecognitionModule as recognizer } from "expo-speech-recognition";
import { listen } from "../src/device/microphone";
import { usePause } from "../src/device/pause";

const mockHandlers: Record<string, (event?: object) => void> = {};
jest.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: {
    addListener: (name: string, handler: () => void) => {
      mockHandlers[name] = handler;
      return { remove: () => {} };
    },
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
  },
}));

const hear = (transcript: string) => mockHandlers.result({ results: [{ transcript }] });
const pause = () => usePause.getState().pause;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

test("the pause starts at the first word, again at every new one, and ends the round", () => {
  const onEnd = jest.fn();
  const round = listen("en-US", { pauseMs: 1400, onHeard: () => {}, onEnd });
  mockHandlers.start();
  jest.advanceTimersByTime(5000);
  expect(pause()).toBeUndefined(); // Still thinking about what to say.
  expect(recognizer.stop).not.toHaveBeenCalled();

  hear("i want");
  const first = pause();
  expect(first).toEqual({ ms: 1400 });
  jest.advanceTimersByTime(1300);
  hear("I want,"); // The same words again are no new ones.
  expect(pause()).toBe(first);
  hear("i want coffee");
  expect(pause()).not.toBe(first);
  jest.advanceTimersByTime(1399);
  expect(recognizer.stop).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(recognizer.stop).toHaveBeenCalledTimes(1);

  hear("I want coffee."); // The last guess comes after the microphone went off.
  expect(pause()).toBeUndefined();
  round.stop(); // A tap in the meantime.
  expect(recognizer.stop).toHaveBeenCalledTimes(1);
  mockHandlers.end();
  expect(onEnd).toHaveBeenCalledTimes(1);
});

test("a round that is cancelled or ends by itself leaves no countdown", () => {
  for (const finish of [(round: ReturnType<typeof listen>) => round.cancel(), () => mockHandlers.end()]) {
    const round = listen("en-US", { onHeard: () => {}, onEnd: () => {} });
    mockHandlers.start();
    hear("hello");
    expect(pause()).toEqual({ ms: 2500 });
    finish(round);
    expect(pause()).toBeUndefined();
    jest.advanceTimersByTime(5000);
    expect(recognizer.stop).not.toHaveBeenCalled();
  }
});
