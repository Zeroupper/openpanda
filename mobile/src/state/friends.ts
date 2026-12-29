import type { SQLiteDatabase } from "expo-sqlite";
import { create } from "zustand";
import { addDays, dateOf, weekStart } from "../core/days";
import { decrypt, encrypt, newCode, profileKey } from "../core/recovery-code";
import { writeLook } from "../core/look";
import type { Card } from "../core/session";
import { ShownError } from "../core/shown-error";
import { shuffle } from "../core/shuffle";
import { streakAndHearts } from "../core/stats";
import type { ChoiceTask } from "../core/task";
import { courses } from "../courses";
import { lastAnswerAt, rightSince } from "../data/answers";
import { backup, checkBackup, database, restore } from "../data/database";
import {
  createProfile,
  friendsServer,
  openProfile,
  SignedOut,
  type Challenge,
  type Friend,
  type FriendsServer,
  type Played,
  type Score,
  type View,
} from "../data/friends-server";
import { openLive } from "../data/live";
import { deleteProfile, loadProfile, profileIsHere, saveProfile, type Profile } from "../data/profile";
import { correctAnswers } from "../data/reviews";
import { appSetting, exerciseTimes } from "../data/settings";
import { pushPhone } from "../device/push";
import { tr } from "../languages/tr";
import { myLook, switchCourse, useApp } from "./app";
import { readCards, wordChoice, writeCards } from "./cards";

/** More than anyone needs to get to the finish. */
const challengeSize = 15;

type Friends = {
  /** None until the learner wants friends. Nothing is sent before that. */
  profile?: Profile;
  view?: View;
  /** How far the clock of this phone is ahead of the server. */
  ahead: number;
  /** My own, as last sent. */
  week?: Score;
  /** Whether another phone has taken the profile over. */
  moved?: boolean;
};

export const useFriends = create<Friends>()(() => ({
  ahead: Infinity,
  profile: profileIsHere() ? loadProfile() : undefined,
}));

/** Those I have not finished. */
export const openChallenges = (view?: View) =>
  view?.challenges.filter((c) => c.myDone < c.total) ?? [];
export const waiting = (view?: View) => (view?.asking.length ?? 0) + openChallenges(view).length;

export const friendOf = (view: View, { friend }: Challenge) =>
  view.friends.find((f) => f.id === friend);
export const aboutChallenge = ({ byRight }: Challenge) =>
  byRight
    ? tr("The most right answers win: take your time")
    : tr("A race: every right answer makes your panda faster");
export const nameOf = (view: View, c: Challenge) => friendOf(view, c)?.name ?? "?";

const lastPractisedAt = (db: SQLiteDatabase) =>
  exerciseTimes(db).reduce((last, at) => Math.max(last, at), lastAnswerAt(db));

/** All courses together. */
function score(now = Date.now()): Score {
  const all = courses.map(database);
  const streakIn = (db: (typeof all)[number]) =>
    streakAndHearts(
      exerciseTimes(db),
      correctAnswers(db).map((c) => c.firstAt),
      now,
    ).streak;
  return {
    streak: Math.max(...all.map(streakIn)),
    points: all.reduce((sum, db) => sum + rightSince(db, weekStart(now)), 0),
    week: dateOf(weekStart(now)),
    day: dateOf(Math.max(...all.map(lastPractisedAt))),
    look: writeLook(myLook(useApp.getState())),
  };
}

/** Hearts keep a streak alive for some days, but not longer than this. */
const streakLasts = 6;

/** The points of a friend are of the last week they opened the app. */
export const current = (friend: Friend, now = Date.now()) => ({
  points: friend.week === dateOf(weekStart(now)) ? friend.points : 0,
  streak: friend.day >= dateOf(addDays(now, -streakLasts)) ? friend.streak : 0,
});

const isMine = (profile: Profile) => useFriends.getState().profile?.token === profile.token;

/** Longer than any answer takes. */
const clockJumpMs = 60_000;

/** An answer can arrive after a newer one. The quickest one tells the time best,
 * until someone sets the clock. */
const show = (view: View) =>
  useFriends.setState((s) => {
    const ahead = Date.now() - view.now;
    return {
      ahead: Math.abs(ahead - s.ahead) > clockJumpMs ? ahead : Math.min(ahead, s.ahead),
      view: s.view && view.version < s.view.version ? s.view : view,
    };
  });

/** The last action. Each waits for the one before: a late answer would show how
 * everything was before a newer one. */
let last: Promise<unknown> = Promise.resolve();

/** Runs an action on the server and shows how everything is after it. */
export function withServer(action: (server: FriendsServer) => Promise<View>): Promise<void> {
  const run = last.then(async () => {
    const { profile } = useFriends.getState();
    if (!profile) throw new ShownError(tr("Your profile is on another phone now."));
    try {
      const view = await action(friendsServer(profile.token));
      if (isMine(profile)) show(view);
    } catch (e) {
      if (!(e instanceof SignedOut)) throw e;
      // The code stays on the phone: it is the only way back.
      if (isMine(profile)) useFriends.setState({ profile: undefined, view: undefined, moved: true });
      throw new ShownError(tr("Your profile is on another phone now."));
    }
  });
  last = run.catch(() => {});
  return run;
}

export const refreshFriends = () =>
  withServer((server) => {
    const week = score();
    useFriends.setState({ week });
    return server.sync(week);
  });

const uploadEvery = 60 * 60_000;

/** In the background: without internet it just happens the next time. */
export async function syncFriends() {
  if (!useFriends.getState().profile) return;
  try {
    await refreshFriends();
    const { profile } = useFriends.getState();
    const uploadedAt = profile?.uploadedAt ?? 0;
    if (Date.now() - uploadedAt > uploadEvery) await uploadProgress(uploadedAt);
  } catch (e) {
    console.warn("Friends:", e);
  }
}

/** So that friends reach this phone when the app is closed. */
export async function registerPhone(token: string) {
  try {
    await friendsServer(token).setPhone(await pushPhone());
  } catch (e) {
    console.warn("Push:", e);
  }
}

/** Shows everything as it happens, and connects again when that ends. Returns how
 * to stop. */
export function stayLive(token: string) {
  let tries = 0;
  let again: ReturnType<typeof setTimeout>;
  let stop: () => void;
  const connect = () => {
    // Also finds out whether the profile is still here.
    syncFriends();
    stop = openLive(
      token,
      (view) => {
        tries = 0;
        show(view);
      },
      () => {
        again = setTimeout(connect, Math.min(30_000, 1000 * 2 ** tries++));
      },
    );
  };
  connect();
  return () => {
    clearTimeout(again);
    stop();
  };
}

let lastUpload: Promise<unknown> = Promise.resolve();

/** Keeps a copy on the server that only the code can open, of the courses
 * practised since then. */
export function uploadProgress(since = 0): Promise<void> {
  const upload = lastUpload.then(() => sendProgress(since));
  lastUpload = upload.catch(() => {});
  return upload;
}

async function sendProgress(since: number) {
  const { profile } = useFriends.getState();
  if (!profile) return;
  const uploadedAt = Date.now();
  const server = friendsServer(profile.token);
  for (const course of courses.filter((c) => lastPractisedAt(database(c)) > since)) {
    await server.upload(course.id, encrypt(backup(course), profile.code));
  }
  const { profile: current } = useFriends.getState();
  if (current && isMine(profile)) keep({ ...current, uploadedAt });
}

function keep(profile: Profile, view?: View) {
  saveProfile(profile);
  useFriends.setState({ profile, moved: false });
  if (view) show(view);
}

export async function join(name: string) {
  const code = newCode();
  const { token, view } = await createProfile(name.trim(), profileKey(code));
  keep({ code, token }, view);
}

export function confirmCodeSaved() {
  const { profile } = useFriends.getState();
  if (profile) keep({ ...profile, codeSaved: true });
}

/** Brings the profile and its progress to this phone, and signs out the one it
 * was on. Nothing changes on either before all of it has arrived. */
export async function comeBack(code: string) {
  const key = profileKey(code);
  const server = friendsServer(key);
  const uploaded = await server.uploaded();
  const files = [];
  for (const course of courses.filter((c) => uploaded.includes(c.id))) {
    const file = decrypt(await server.download(course.id), code);
    checkBackup(file);
    files.push({ course, file });
  }
  const { token, view } = await openProfile(key);
  const before = files.map(({ course }) => ({ course, file: backup(course) }));
  try {
    for (const { course, file } of files) restore(course, file);
  } catch (e) {
    for (const { course, file } of before) restore(course, file);
    throw e;
  }
  const old = loadProfile();
  // The iPhone may have filled it in by itself.
  const codeSaved = old?.code !== code || old.codeSaved;
  keep({ code, codeSaved, token, uploadedAt: Date.now() }, view);
  switchCourse(courses.find((c) => c.id === appSetting("course")) ?? courses[0]);
}

export async function rename(name: string) {
  await withServer((server) => server.rename(name.trim()));
}

/** Also deletes everything the server has. The progress on the phone stays. */
export async function leaveFriends() {
  const { profile } = useFriends.getState();
  if (!profile) return;
  await friendsServer(profile.token).deleteProfile();
  await deleteProfile();
  useFriends.setState({ profile: undefined, view: undefined });
}

/** Invites the friend to one, or takes what they just invited me to. Returns its id. */
export async function startChallenge(friend: number, byRight: boolean): Promise<number> {
  const course = useApp.getState().course.id;
  const { cards, tasks } = challengeTasks();
  const total = tasks.length;
  await withServer((server) => server.challenge(friend, { course, cards, total, byRight }));
  const { view } = useFriends.getState();
  const all = view?.challenges.filter((c) => c.friend === friend && c.byRight === byRight) ?? [];
  const made = all.find((c) => c.mine && c.cards === cards) ?? all.find(isUntouched);
  if (!made) throw new Error("The new challenge did not come back");
  return made.id;
}

/** What I answered since the app was opened: the server may not know all of it yet. */
const answered = new Map<number, Played>();

export function play(id: number, played: Played) {
  answered.set(id, played);
  return withServer((server) => server.play(id, played));
}

export function withAnswered(c: Challenge): Challenge {
  const mine = answered.get(c.id);
  if (!mine || mine.done <= c.myDone) return c;
  return { ...c, myDone: mine.done, myRight: mine.right, myRun: mine.run };
}

/** Asked by the friend, and nobody has begun. */
export const isUntouched = (c: Challenge) =>
  !c.mine && !c.myStart && !c.friendStart && !c.myDone && !c.friendDone;

/** The questions of a challenge: the same as the friend had, if we learn the same
 * language. Otherwise as many of my own. */
export function challengeTasks(from?: Challenge): { cards: string; tasks: ChoiceTask[] } {
  const { book, course, level } = useApp.getState();
  const same = from?.course === course.id ? readCards(from.cards) : [];
  const isKnown = same.length > 0 && same.every((c) => book.byId(c.wordId));
  const cards: Card[] = isKnown
    ? same
    : shuffle(book.words.filter((w) => w.level === level))
        .slice(0, from?.total ?? challengeSize)
        .map((w, i) => ({ wordId: w.id, direction: i % 2 ? "toTarget" : "toKnown" }));
  return { cards: writeCards(cards), tasks: cards.map(wordChoice) };
}
