import { ShownError } from "../core/shown-error";
import { tr } from "../languages/tr";

export const server = "https://openpanda.2.31.10.195.sslip.io";
const timeoutMs = 15_000;
const uploadTimeoutMs = 60_000;
/** Without the server the AI writes a new one. */
const taskTimeoutMs = 5_000;

export type Person = { id: number; name: string; tag: string };

export type Friend = Person & {
  streak: number;
  points: number;
  /** The Monday the points are of, and the day the friend last practised. */
  week: string;
  day: string;
  /** Of their panda, for `readLook`. */
  look: string;
  cheer: Cheer | null;
  /** Whether they have the app open. */
  online: boolean;
};

export type Cheer = "streak" | "practise" | "great";

export type Challenge = {
  id: number;
  /** The id of the other one. */
  friend: number;
  mine: boolean;
  course: string;
  cards: string;
  total: number;
  /** Whether the most right answers win, and not the fastest. */
  byRight: boolean;
  accepted: boolean;
  /** How many questions each has answered, and how many of them right. */
  myDone: number;
  myRight: number;
  friendDone: number;
  friendRight: number;
  /** When each ran off, on the clock of the server, or 0. */
  myStart: number;
  friendStart: number;
  /** For `readRun`. */
  myRun: string;
  friendRun: string;
  at: number;
};

/** All the friends screen shows. The answer to every action. */
export type View = {
  /** A higher one is newer. */
  version: number;
  /** The time on the server. */
  now: number;
  me: Person;
  friends: Friend[];
  asking: Person[];
  asked: Person[];
  blocked: Person[];
  challenges: Challenge[];
};

export type Score = { streak: number; points: number; week: string; day: string; look: string };
export type Played = { done: number; right: number; run: string };
export type NewChallenge = { course: string; cards: string; total: number; byRight: boolean };

/** The profile is gone, or has moved to another phone. */
export class SignedOut extends ShownError {}

function errorFor(status: number, why?: string): ShownError {
  if (status === 401) return new SignedOut(tr("No profile has this code."));
  switch (why) {
    case "name":
      return new ShownError(tr("Choose another name: 2 to 16 letters or numbers, no spaces."));
    case "email":
      return new ShownError(tr("Check your email address."));
    case "tag":
      return new ShownError(tr("Nobody has this tag. It looks like Anna#1234."));
    case "yourself":
      return new ShownError(tr("That is your own tag."));
    case "many":
      return new ShownError(tr("That is too many for now. Try again later."));
    default:
      return new ShownError(tr("Server error ({0}). Try again later.", status));
  }
}

type Call = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  token?: string;
  json?: object;
  file?: Uint8Array<ArrayBuffer>;
  within?: number;
};

async function call(
  path: string,
  { method = "POST", token, json, file, within = file ? uploadTimeoutMs : timeoutMs }: Call,
): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), within);
  let response: Response;
  try {
    response = await fetch(server + path, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(json && { "Content-Type": "application/json" }),
      },
      body: file ?? (json && JSON.stringify(json)),
      signal: abort.signal,
    });
  } catch {
    throw new ShownError(tr("Network error. Check your internet connection."));
  } finally {
    clearTimeout(timer);
  }
  if (response.ok) return response;
  const why = await response.json().catch(() => undefined);
  throw errorFor(response.status, why?.error);
}

/** For news from friends when the app is closed: a title and a text for each. */
export type Phone = {
  token: string;
  words: Partial<Record<"challenge" | "ready" | "asking", [title: string, body: string]>>;
};

export type LanguageRequest = {
  email: string;
  known: string;
  target: string;
  /** Whether they agreed to news about the app. */
  news: boolean;
};

export const requestLanguage = (request: LanguageRequest) => call("/languages", { json: request });

/** An answer of the AI that is offensive, and the model it came from. */
export type Report = {
  answer: string;
  model: string;
  /** The shared exercise it is in, if it is in one. */
  task?: number;
};

export const sendReport = (report: Report) => call("/reports", { json: report });

/** Where a shared exercise belongs. */
export type Slot = { course: string; level: string; topic: string };

const getTasks = async (path: string) =>
  (await call(`/tasks/${path}`, { method: "GET", within: taskTimeoutMs })).json();

/** Their ids. */
export const sharedTasks = ({ course, level, topic }: Slot): Promise<number[]> =>
  getTasks(`${course}/${level}/${topic}`);

export const takeTask = <T>(id: number): Promise<T> => getTasks(String(id));

/** Its id, or of the one there already is like it. Null if there are enough. */
export const shareTask = async (task: Slot & { task: object }): Promise<number | null> =>
  (await call("/tasks", { json: task })).json();

type Opened = { token: string; view: View };

export const createProfile = async (name: string, recovery: string): Promise<Opened> =>
  (await call("/profile", { json: { name, recovery } })).json();

export const openProfile = async (recovery: string): Promise<Opened> =>
  (await call("/login", { json: { recovery } })).json();

const act = async (token: string, path: string, json?: object, method?: Call["method"]) =>
  (await call(path, { token, json, method })).json() as Promise<View>;

/** What the phone with this token can do. The key of a profile only opens the
 * saved progress. */
export const friendsServer = (token: string) => ({
  sync: (score: Score) => act(token, "/sync", score),
  setPhone: (phone: Phone) => call("/phone", { token, json: phone, method: "PUT" }),
  rename: (name: string) => act(token, "/name", { name }),
  /** Asks to be friends, or says yes to who asked. */
  befriend: (tag: string) => act(token, "/friends", { tag }),
  part: (id: number) => act(token, `/friends/${id}`, undefined, "DELETE"),
  block: (id: number) => act(token, `/friends/${id}/block`),
  cheer: (id: number, kind: Cheer) => act(token, `/friends/${id}/cheer`, { kind }),
  challenge: (id: number, round: NewChallenge) => act(token, `/friends/${id}/challenge`, round),
  /** Together starts when the friend is ready too, or has run already. */
  start: (id: number, ready: "together" | "alone" | "no") =>
    act(token, `/challenges/${id}/start`, { ready }),
  play: (id: number, score: Played) =>
    act(token, `/challenges/${id}`, score),
  dropChallenge: (id: number) => act(token, `/challenges/${id}`, undefined, "DELETE"),
  deleteProfile: () => call("/profile", { token, method: "DELETE" }),
  upload: (course: string, file: Uint8Array<ArrayBuffer>) =>
    call(`/progress/${course}`, { token, method: "PUT", file }),
  uploaded: async (): Promise<string[]> =>
    (await call("/progress", { token, method: "GET" })).json(),
  download: async (course: string) =>
    new Uint8Array(await (await call(`/progress/${course}`, { token, method: "GET" })).arrayBuffer()),
});

export type FriendsServer = ReturnType<typeof friendsServer>;

export const inviteLink = (tag: string) =>
  `${server}/add/${encodeURIComponent(tag.replace("#", "-"))}`;
