import { useLastAnswer } from "../src/ai/chat";
import { shareTask, sharedTasks, takeTask } from "../src/data/friends-server";
import { setSharing } from "../src/data/settings";
import { switchCourse, useApp } from "../src/state/app";
import { sharedOr } from "../src/state/shared-tasks";

jest.mock("../src/data/friends-server", () => ({
  sharedTasks: jest.fn(),
  takeTask: jest.fn(async (id: number) => ({ title: `Shared ${id}` })),
  shareTask: jest.fn(async () => 9),
}));
jest.mock("../src/device/reminders", () => ({ scheduleReminders: async () => {} }));
jest.mock("expo-secure-store", () => ({ getItem: () => null }));

const there = jest.mocked(sharedTasks);
const write = jest.fn(async () => ({ title: "Mine" }));
const get = (signal = new AbortController().signal) => sharedOr("Food", "a2", write, signal);

beforeEach(() => {
  jest.clearAllMocks();
  setSharing(true);
});

test("those of others come first, each once, and then a new one that is shared", async () => {
  there.mockResolvedValue([3, 4]);
  expect(await get()).toEqual({ title: "Shared 3" });
  expect(useLastAnswer.getState().last).toMatchObject({ task: 3 });
  expect(await get()).toEqual({ title: "Shared 4" });
  expect(write).not.toHaveBeenCalled();

  there.mockResolvedValue([3, 4, 9]);
  switchCourse(useApp.getState().course); // What was seen is kept.
  expect(await get()).toEqual({ title: "Shared 9" });
  expect(await get()).toEqual({ title: "Mine" });
  const course = useApp.getState().course.id;
  expect(shareTask).toHaveBeenCalledWith({ course, level: "a2", topic: "Food", task: { title: "Mine" } });
});

test("one's own does not come back", async () => {
  there.mockResolvedValue([]);
  jest.mocked(shareTask).mockResolvedValueOnce(12);
  await get();
  expect(useLastAnswer.getState().last).toMatchObject({ task: 12 });
  there.mockResolvedValue([12]);
  expect(await get()).toEqual({ title: "Mine" });
});

test("without the server the AI still writes", async () => {
  there.mockRejectedValue(new Error("offline"));
  jest.mocked(shareTask).mockRejectedValueOnce(new Error("offline"));
  expect(await get()).toEqual({ title: "Mine" });
});

test("turned off, nothing is sent or asked for", async () => {
  setSharing(false);
  expect(await get()).toEqual({ title: "Mine" });
  expect(there).not.toHaveBeenCalled();
  expect(shareTask).not.toHaveBeenCalled();
});

test("one that was cancelled is not used up", async () => {
  there.mockResolvedValue([20]);
  const cancelled = new AbortController();
  const asked = get(cancelled.signal);
  cancelled.abort();
  await expect(asked).rejects.toThrow();
  expect(await get()).toEqual({ title: "Shared 20" });
});
