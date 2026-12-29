import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { act } from "react";
import { decrypt, encrypt, newCode, readCode } from "../src/core/recovery-code";
import { courses } from "../src/courses";
import { database, deleteAll } from "../src/data/database";
import { rightSince } from "../src/data/answers";
import { loadProfile } from "../src/data/profile";
import type { View } from "../src/data/friends-server";
import { logAnswer, switchCourse, useApp } from "../src/state/app";
import { challengeTasks, comeBack, join, syncFriends, uploadProgress, useFriends, withAnswered, withServer } from "../src/state/friends";

// A race is a lot to draw on a busy machine.
jest.setTimeout(20_000);

/** What the server says while the app is open. */
let mockSay: (view: View) => void = () => {};
// English menus in the course from Hungarian, to find things by.
jest.mock("../src/languages/hungarian.menus.json", () => ({}));
jest.mock("../src/data/live", () => ({
  openLive: (_token: string, onView: (view: View) => void) => {
    mockSay = onView;
    return () => {};
  },
}));
jest.mock("lottie-react-native", () => () => null);
jest.mock("../src/device/celebration", () => ({ celebrate: () => () => {} }));
jest.mock("../src/device/reminders", () => ({ scheduleReminders: async () => {} }));
jest.mock("../src/device/push", () => ({ pushPhone: async () => ({ token: "", words: {} }), clearNotifications: async () => {} }));
jest.mock("../src/device/speech", () => ({ speak: () => {}, prepare: () => {}, praise: () => {}, stopSpeaking: () => {} }));
jest.mock("../src/device/microphone", () => ({ canListen: async () => false, micWorks: () => false }));
jest.mock("../src/device/sounds", () => ({ playSound: () => {}, playVerdict: () => {} }));
jest.mock("expo-secure-store", () => {
  const kept = new Map<string, string>();
  return {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => void kept.set(name, value),
    deleteItemAsync: async (name: string) => void kept.delete(name),
  };
});
jest.mock("expo", () => ({
  ...jest.requireActual("expo"),
  uuid: { v4: () => jest.requireActual("node:crypto").randomUUID() },
}));

const anna = { id: 1, name: "Anna", tag: "Anna#0001" };
const bo = { id: 2, name: "Bo", tag: "Bo#0002" };
const empty: View = { version: 1, now: 0, me: anna, friends: [], asking: [], asked: [], blocked: [], challenges: [] };
const old = { week: "2020-01-06", day: "2020-01-07", look: "", cheer: null, online: true };

const round = {
  id: 5,
  friend: 2,
  mine: false,
  course: "none",
  cards: "1:en_hu",
  total: 10,
  byRight: false,
  accepted: false,
  myDone: 0,
  myRight: 0,
  friendDone: 0,
  friendRight: 0,
  myStart: 0,
  friendStart: 0,
  myRun: "",
  friendRun: "",
  at: 1,
};

const sameWords = () => ({ course: useApp.getState().course.id, cards: challengeTasks().cards, total: 15 });

/** Files by address, and what every action answers. */
const files = new Map<string, Uint8Array<ArrayBuffer>>();
let view: View;
let refuses = false;
const calls: string[] = [];

beforeEach(() => {
  view = empty;
  refuses = false;
  files.clear();
  calls.length = 0;
  jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const path = new URL(String(url)).pathname;
    calls.push(`${init?.method} ${path}`);
    if (refuses) return Response.json({ error: "auth" }, { status: 401 });
    if (init?.method === "PUT") {
      files.set(path, init.body as Uint8Array<ArrayBuffer>);
      return new Response(null, { status: 204 });
    }
    if (path === "/progress") return Response.json([...files.keys()].map((f) => f.split("/")[2]));
    if (files.has(path)) return new Response(files.get(path));
    if (path === "/profile" || path === "/login") return Response.json({ token: "t", view: { ...view, now: Date.now() } });
    return Response.json({ ...view, now: Date.now() });
  });
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  useFriends.setState({ profile: undefined, view: undefined, moved: false });
});

const answerRight = () =>
  logAnswer({ skill: "words", topic: "word:1", question: "?", given: "x", correct: "x", right: true, firstTry: true });

test("a code opens only what was locked with it", () => {
  const [code, other] = [newCode(), newCode()];
  expect(code.split(" ")).toHaveLength(8);
  expect(readCode(` ${code.toUpperCase().replaceAll(" ", ",\n")}. `)).toBe(code);
  expect(readCode(code.split(" ").slice(1).join(" "))).toBeUndefined();
  expect(readCode(code.replace(/^\w+/, "notaword"))).toBeUndefined();
  const file = new Uint8Array(100_000).fill(7);
  expect(decrypt(encrypt(file, code), code)).toEqual(file);
  expect(() => decrypt(encrypt(file, code), other)).toThrow();
});

test("nothing is sent without a profile", async () => {
  await syncFriends();
  expect(calls).toEqual([]);
});

test("the code brings the progress to another phone", async () => {
  answerRight();
  await join("Anna");
  await act(async () => {});
  await syncFriends();
  const { code } = useFriends.getState().profile!;
  expect([...files.keys()]).toEqual([`/progress/${useApp.getState().course.id}`]);

  deleteAll();
  switchCourse(courses[0]);
  expect(rightSince(database(courses[0]), 0)).toBe(0);
  await comeBack(code);
  expect(rightSince(database(courses[0]), 0)).toBe(1);
});

test("a copy that cannot be opened changes nothing here", async () => {
  files.set("/progress/english", encrypt(new Uint8Array(10), newCode()));
  const before = rightSince(database(courses[0]), 0);
  await expect(comeBack(newCode())).rejects.toThrow();
  expect(useFriends.getState().profile).toBeUndefined();
  expect(rightSince(database(courses[0]), 0)).toBe(before);
});

test("a copy from a newer app does not sign the other phone out", async () => {
  const [code, db] = [newCode(), database(courses[0])];
  db.execSync("PRAGMA user_version = 99");
  files.set("/progress/english", encrypt(db.serializeSync() as Uint8Array<ArrayBuffer>, code));
  db.execSync("PRAGMA user_version = 5");
  await expect(comeBack(code)).rejects.toThrow();
  expect(calls).not.toContain("POST /login");
});

test("the profile opens with the code on its screen", async () => {
  const code = newCode();
  await renderRouter("src/app", { initialUrl: "/recovery" });
  await act(async () => fireEvent.changeText(screen.getByDisplayValue(/ /), code));
  // It ends only after the question below.
  await act(async () => void fireEvent.press(screen.getByText("Open my profile")));
  await act(async () => fireEvent.press(screen.getByText("Bring it here")));
  expect(screen.getByText("Anna#0001")).toBeTruthy();
});

test("the old phone hears that the profile has moved", async () => {
  await join("Anna");
  refuses = true;
  await expect(withServer((s) => s.befriend("Bo#0002"))).rejects.toThrow();
  expect(useFriends.getState()).toMatchObject({ profile: undefined, moved: true });
});

test("the same words for the same course, my own for another", () => {
  const mine = challengeTasks();
  expect(mine.tasks).toHaveLength(15);
  const from = { ...round, total: 10 };
  const { id } = useApp.getState().course;
  expect(challengeTasks({ ...from, course: id, cards: mine.cards }).cards).toBe(mine.cards);
  expect(challengeTasks({ ...from, course: "klingon", cards: mine.cards }).cards).not.toBe(mine.cards);
  // A word that this version of the app does not have.
  expect(challengeTasks({ ...from, course: id, cards: "99999999:en_hu" }).tasks).toHaveLength(10);
});

test("joining, a request, and a race against who ran before", async () => {
  await renderRouter("src/app", { initialUrl: "/friends?add=Bo-0002" });
  await act(async () => fireEvent.changeText(screen.getByPlaceholderText("Anna"), "Anna"));
  view = {
    ...empty,
    asking: [{ id: 3, name: "Cy", tag: "Cy#0003" }],
    friends: [{ ...bo, ...old, streak: 9, points: 500 }],
    challenges: [{ ...round, ...sameWords(), friendDone: 15, friendStart: 1 }],
  };
  await act(async () => fireEvent.press(screen.getByText("Find friends")));
  expect(screen.getByText(useFriends.getState().profile!.code)).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByText("I saved it")));
  expect(screen.queryByText("I saved it")).toBeNull();
  await act(async () => uploadProgress());
  expect(loadProfile()?.codeSaved).toBe(true);
  expect(screen.getByText("Anna#0001")).toBeTruthy();
  expect(screen.getByDisplayValue("Bo#0002")).toBeTruthy();
  expect(screen.queryByText("500")).toBeNull(); // Of another week.
  await act(async () => fireEvent.press(screen.getByLabelText("Accept: Cy#0003")));
  expect(calls).toContain("POST /friends");

  await act(async () => fireEvent.press(screen.getByText("Accept")));
  await waitFor(() => expect(calls).toContain("POST /challenges/5/start"));
  await race();
  // Each answer, and the finish.
  expect(calls.filter((c) => c === "POST /challenges/5")).toHaveLength(16);
  expect(screen.getByText("You won!")).toBeTruthy();
});

const seen = async (next: Partial<View>) =>
  act(async () => mockSay((view = { ...view, now: Date.now(), ...next, version: view.version + 1 })));

/** Starts when the server says so, answers everything right, and runs to the end. */
async function race(friend: Partial<View["challenges"][number]> = {}) {
  jest.useFakeTimers();
  try {
    const now = Date.now();
    const [before] = view.challenges;
    const started = { ...before, accepted: true, myStart: now + 4000, friendStart: 1, ...friend };
    await seen({ challenges: [started] });
    expect(screen.getByText("Get ready!")).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(1100));
    expect(screen.getByText("3")).toBeTruthy();
    const { tasks } = challengeTasks(started);
    expect(screen.queryByText(tasks[0].question)).toBeNull(); // No answers before the start.
    await act(async () => jest.advanceTimersByTime(3000));
    expect(screen.getByText("GO!")).toBeTruthy();
    for (const { options, correctIndex } of tasks) {
      // Some words are the same in both languages: the question comes first.
      const [answer] = screen.getAllByText(options[correctIndex]).slice(-1);
      await act(async () => fireEvent.press(answer));
      await act(async () => jest.advanceTimersByTime(1000));
    }
    if (started.byRight) return;
    expect(screen.getByText("All answered! Run!")).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(90_000));
  } finally {
    jest.useRealTimers();
  }
}

test("what a friend wants shows up on any screen, and an older answer changes nothing", async () => {
  await renderRouter("src/app", { initialUrl: "/practice" });
  await act(async () => join("Anna"));
  await seen({ asking: [bo] });
  expect(screen.getByText("Bo#0002")).toBeTruthy();
  const older = view;
  view = { ...view, asking: [], friends: [{ ...bo, ...old, streak: 1, points: 1 }], version: 9 };
  await act(async () => fireEvent.press(screen.getByText("Accept")));
  expect(calls).toContain("POST /friends");
  expect(screen.queryByText("Bo#0002")).toBeNull();
  await act(async () => mockSay(older));
  expect(screen.queryByText("Bo#0002")).toBeNull();

  await seen({ challenges: [round] });
  view = { ...view, challenges: [], version: view.version + 1 };
  await act(async () => fireEvent.press(screen.getByText("Reject")));
  expect(calls).toContain("DELETE /challenges/5");
  expect(screen.queryByText("Bo challenges you")).toBeNull();
});

test("both run off together, and the times say who won", async () => {
  view = { ...empty, friends: [{ ...bo, ...old, streak: 1, points: 1 }] };
  await join("Anna");
  const mine = { ...round, id: 7, ...sameWords(), mine: true };
  await renderRouter("src/app", { initialUrl: "/friends" });
  await seen({ challenges: [mine] });
  await act(async () => router.push("/challenge?id=7"));
  expect(screen.getByText("Waiting for Bo…")).toBeTruthy();
  await seen({ challenges: [{ ...mine, accepted: true }] });
  expect(screen.getByText("Waiting for Bo…")).toBeTruthy();
  const friendRun = Array.from({ length: 14 }, (_, i) => 500 * (i + 1)).join();
  await race({ friendDone: 14, friendRight: 14, friendRun });
  // Nobody has won before the last word of both.
  expect(screen.getByText("You are at the finish! Now it is up to Bo.")).toBeTruthy();
  await seen({ challenges: view.challenges.map((c) => ({ ...c, friendDone: 15 })) });
  expect(screen.getByText("Bo won!")).toBeTruthy();
  expect(screen.getByText("×4.6")).toBeTruthy();
  expect(screen.getByText("×4.4")).toBeTruthy();
  expect(screen.getByText("15 of 15 correct")).toBeTruthy();
  expect(screen.getByText("14 of 15 correct")).toBeTruthy();
  expect(screen.getByText("Rematch")).toBeTruthy();
  await seen({ challenges: [...view.challenges, { ...round, id: 6 }] });
  await act(async () => fireEvent.press(screen.getByText("Accept the rematch")));
  // The streak is on top.
  if (screen.queryByText("Continue")) await act(async () => router.back());
  expect(screen.getByText("Waiting for Bo…")).toBeTruthy();
  await waitFor(() => expect(calls).toContain("POST /challenges/6/start"));
});

test("the most right answers win, however long they took", async () => {
  view = { ...empty, friends: [{ ...bo, ...old, streak: 1, points: 1 }] };
  await join("Anna");
  const mine = { ...round, id: 8, ...sameWords(), byRight: true };
  await renderRouter("src/app", { initialUrl: "/friends" });
  await act(async () => fireEvent.press(screen.getByText("Bo")));
  // Bo asks for the same at the same time.
  view = { ...view, challenges: [mine], version: view.version + 1 };
  await act(async () => fireEvent.press(screen.getByText("Who knows more")));
  const asked = jest.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith("/friends/2/challenge"));
  expect(JSON.parse(String(asked?.[1]?.body))).toMatchObject({ total: 15, byRight: true });
  expect(screen.getByText(/makes your panda jump forward/)).toBeTruthy();

  const friendRun = Array.from({ length: 13 }, (_, i) => 100 * (i + 1)).join();
  await race({ friendStart: Date.now(), friendDone: 14, friendRight: 13, friendRun });
  expect(screen.getByText("All answered! Bo is still playing…")).toBeTruthy();
  expect(screen.getByText("✓ 15")).toBeTruthy();
  expect(screen.getByText("✓ 13")).toBeTruthy();
  await seen({ challenges: view.challenges.map((c) => ({ ...c, friendDone: 15, friendRight: 14 })) });
  expect(screen.getByText("You won!")).toBeTruthy();
  expect(screen.queryByText(/\d s$/)).toBeNull();
  // Opened again before the server knows the last answers.
  expect(withAnswered({ ...mine, myDone: 14 })).toMatchObject({ myDone: 15, myRight: 15 });
});

test("a challenge that is turned down ends the waiting", async () => {
  view = { ...empty, friends: [{ ...bo, ...old, streak: 1, points: 1 }], challenges: [{ ...round, id: 9, mine: true }] };
  await join("Anna");
  await renderRouter("src/app", { initialUrl: "/challenge?id=9" });
  await seen({ challenges: [] });
  expect(screen.getByText("Bo can’t play right now.")).toBeTruthy();
});

test("the panda is dressed under Friends, and friends see it", async () => {
  await renderRouter("src/app", { initialUrl: "/friends" });
  await act(async () => fireEvent.press(screen.getByText("Customize panda")));
  await act(async () => fireEvent.press(screen.getByLabelText("Hat 3")));
  await act(async () => fireEvent.press(screen.getByText("Save")));
  expect(useApp.getState().look?.hat).toBe("crown");
  switchCourse(courses[1]);
  expect(useApp.getState().look?.hat).toBe("crown");
  switchCourse(courses[0]);

  await join("Anna");
  await act(async () => syncFriends());
  const sync = jest.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith("/sync"));
  expect(JSON.parse(String(sync?.[1]?.body)).look).toContain("hat:crown");
});
