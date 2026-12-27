import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { act } from "react";
import { decrypt, encrypt, newCode, readCode } from "../src/core/recovery-code";
import { courses } from "../src/courses";
import { database, deleteAll } from "../src/data/database";
import { rightSince } from "../src/data/answers";
import type { View } from "../src/data/friends-server";
import { logAnswer, switchCourse, useApp } from "../src/state/app";
import { challengeTasks, comeBack, join, syncFriends, useFriends, withServer } from "../src/state/friends";

jest.mock("lottie-react-native", () => () => null);
jest.mock("../src/device/celebration", () => ({ celebrate: () => () => {} }));
jest.mock("../src/device/reminders", () => ({ scheduleReminders: async () => {} }));
jest.mock("../src/device/speech", () => ({ speak: () => {}, praise: () => {}, stopSpeaking: () => {} }));
jest.mock("../src/device/microphone", () => ({ canListen: async () => false, micWorks: () => false }));
jest.mock("../src/device/sounds", () => ({ playVerdict: () => {} }));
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
const empty: View = { me: anna, friends: [], asking: [], asked: [], blocked: [], challenges: [] };
const old = { week: "2020-01-06", day: "2020-01-07", cheer: null };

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
    if (path === "/profile" || path === "/login") return Response.json({ token: "t", view });
    return Response.json(view);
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
  db.execSync("PRAGMA user_version = 4");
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
  expect(mine.tasks).toHaveLength(10);
  const from = { id: 1, friend: 2, mine: false, total: 10, myRight: null, friendRight: 8, at: 0 };
  const { id } = useApp.getState().course;
  expect(challengeTasks({ ...from, course: id, cards: mine.cards }).cards).toBe(mine.cards);
  expect(challengeTasks({ ...from, course: "klingon", cards: mine.cards }).cards).not.toBe(mine.cards);
  // A word that this version of the app does not have.
  expect(challengeTasks({ ...from, course: id, cards: "99999999:en_hu" }).tasks).toHaveLength(10);
});

test("joining, a request, and a challenge played to the end", async () => {
  await renderRouter("src/app", { initialUrl: "/friends?add=Bo-0002" });
  await act(async () => fireEvent.changeText(screen.getByPlaceholderText("Anna"), "Anna"));
  view = {
    ...empty,
    asking: [{ id: 3, name: "Cy", tag: "Cy#0003" }],
    friends: [{ ...bo, ...old, streak: 9, points: 500 }],
    challenges: [
      { id: 5, friend: 2, mine: false, course: "none", cards: "1:en_hu", total: 10, myRight: null, friendRight: 0, at: 1 },
    ],
  };
  await act(async () => fireEvent.press(screen.getByText("Find friends")));
  expect(screen.getByText("Anna#0001")).toBeTruthy();
  expect(screen.getByDisplayValue("Bo#0002")).toBeTruthy();
  expect(screen.queryByText("500")).toBeNull(); // Of another week.
  await act(async () => fireEvent.press(screen.getByLabelText("Accept: Cy#0003")));
  expect(calls).toContain("POST /friends");

  await act(async () => fireEvent.press(screen.getByText("Bo challenges you")));
  for (let i = 0; i < 45 && !screen.queryByText("Finish"); i++) {
    const next = screen.queryByText("Next");
    // Any option will do; a wrong one is asked again.
    await act(async () => fireEvent.press(next ?? screen.getAllByRole("button").at(-1)!));
  }
  expect(calls).toContain("POST /challenges/5");
});
