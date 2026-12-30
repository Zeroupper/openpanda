import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { router, Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { act } from "react";
import { setItem } from "expo-secure-store";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Linking, StyleSheet } from "react-native";
import { courses } from "../src/courses";
import { useLastAnswer } from "../src/ai/chat";
import { markExam, writeExam } from "../src/ai/exam";
import { names } from "../src/ai/names";
import { tutorLesson, type TutorLesson } from "../src/ai/tutor";
import { answerTalk, markTalk } from "../src/ai/talk";
import { SentenceBuilder } from "../src/components/sentence-builder";
import { TaskRunner } from "../src/components/task-runner";
import { WordFeedback } from "../src/components/word-question";
import { bare } from "../src/core/check-answer";
import { addDays } from "../src/core/days";
import { promptFor } from "../src/core/prompt";
import { newState } from "../src/core/srs";
import { placeAt } from "../src/core/place-at";
import { grammarRoundSize, sentenceTiles, type Task } from "../src/core/task";
import { database } from "../src/data/database";
import { reviewStates, saveReview } from "../src/data/reviews";
import { courseSetting, isSharing, saveExam, setCourseSetting } from "../src/data/settings";
import { playVerdict } from "../src/device/sounds";
import { canListen, listen } from "../src/device/microphone";
import { speak } from "../src/device/speech";
import { spokenLanguages } from "../src/languages/spoken";
import { menuText, tr, trKnown, trTarget } from "../src/languages/tr";
import {
  allAnswers, fixMistakes, logAnswer, refreshIfNeeded, refreshProgress, restoreProgress, setLevel,
  setMenusInTarget, setSpoken, switchCourse, useApp,
} from "../src/state/app";
import { formats, type Exam } from "../src/core/exam";
import { ExamPaper } from "../src/components/exam-paper";
import { wordBook } from "../src/core/word-book";
import { cardChoice, readCards, saveFirstTry, sessionCards, wordChoice, wordTask, writeCards } from "../src/state/cards";
import { allChecks, saveLevelCheck, saveWeekly } from "../src/state/checks";
import { goals, saveGoals } from "../src/state/goals";
import { startLogin } from "../src/state/openrouter-login";
import { useShown } from "../src/state/shown-word";
import { hues, palettes } from "../src/ui/palettes";
import { currentWeek, weekPlan, writeReview } from "../src/state/week";
import { finishLesson, todayLesson, writeLesson } from "../src/state/today";

// English menus in the course from Hungarian, to find things by.
jest.mock("../src/languages/hungarian.menus.json", () => ({}));
jest.mock(
  "lottie-react-native",
  () =>
    class extends jest.requireActual("react").Component {
      play() {}
      render() {
        return null;
      }
    },
);
jest.mock("../src/device/celebration", () => ({ celebrate: () => () => {} }));
jest.mock("../src/device/reminders", () => ({ scheduleReminders: async () => {} }));
jest.mock("../src/device/push", () => ({ pushPhone: async () => ({ token: "", words: {} }), clearNotifications: async () => {} }));
jest.mock("../src/device/speech", () => ({
  prepare: jest.fn(),
  speak: jest.fn(),
  praise: jest.fn(),
  stopSpeaking: jest.fn(),
  speeds: { slow: 0.6, normal: 0.9, fast: 1.2 },
}));
jest.mock("../src/device/natural-voice", () => ({
  ...jest.requireActual("../src/device/natural-voice"),
  downloadVoices: jest.fn(async () => {}),
}));
jest.mock("../src/device/sounds", () => ({ playVerdict: jest.fn() }));
jest.mock("../src/device/microphone", () => ({
  canListen: jest.fn(async () => false),
  mayListen: jest.fn(async () => false),
  micWorks: () => true,
  hasSpeech: () => true,
  cannotListen: () => "",
  listen: jest.fn(),
}));
jest.mock("../src/ai/talk", () => ({
  startTalk: jest.fn(async () => ({
    title: "At the café",
    situation: "You are in a café.",
    role: "a waitress",
    opening: "Hi. What can I get for you?",
  })),
  answerTalk: jest.fn(async () => ({ say: "Here you are. Goodbye!", isOver: true })),
  markTalk: jest.fn(async () => ({
    level: "a2",
    percent: 60,
    summary: "You got your coffee.",
    good: "You were polite.",
    focus: "Articles.",
    mistakes: [
      {
        question: "Hi. What can I get for you?",
        said: "i want coffee",
        better: "I want a coffee",
        why: "A coffee is one cup.",
      },
    ],
  })),
}));
jest.mock("../src/ai/reading", () => ({
  readingExercise: jest.fn(async (topic: string) => ({
    title: topic,
    text: `A text about ${topic}.`,
    questions: [
      { question: "What is it?", options: ["A text", "A dog"], correct_index: 0, why: ["Yes.", "No."] },
    ],
    glossary: [],
  })),
}));
jest.mock("../src/ai/writing", () => ({
  writingPrompt: jest.fn(async () => "What did you do yesterday?"),
  evaluateWriting: jest.fn(async () => ({
    score: 90,
    is_correct: true,
    corrected: "I went home.",
    errors: [],
    explanation: "Well written.",
  })),
}));
jest.mock("../src/state/shared-tasks", () => ({
  sharedOr: (_topic: string, _level: string, write: (s: AbortSignal) => unknown, signal: AbortSignal) =>
    write(signal),
}));
jest.mock("../src/ai/exam", () => ({ writeExam: jest.fn(), markExam: jest.fn() }));
jest.mock("../src/ai/tutor", () => ({
  tutorLesson: jest.fn(async () => ({
    message: "You keep leaving out “to”.",
    title: "Verbs with to",
    about: "I want to go.",
    mistakes: [0],
    tasks: [
      {
        kind: "choice",
        topic: "tutor:Verbs with to",
        item: "",
        question: "I want ___ go.",
        options: ["to", "for", "at", "of"],
        correctIndex: 0,
        explanation: "want to",
      },
    ],
  })),
}));
jest.mock("../src/ai/review", () => ({
  weekReview: async () => ({
    summary: "A good week.",
    better: "Words: A1 60% to A1 80%.",
    missing: "Small words.",
    plan: "Listening.",
    tip: "Say it out loud.",
    focus: ["listening", "speaking"],
  }),
}));
jest.mock("expo-secure-store", () => {
  const saved = new Map([["openrouter_api_key", "sk-or-test"]]);
  return {
    getItem: (name: string) => saved.get(name) ?? null,
    setItem: jest.fn((name: string, value: string) => void saved.set(name, value)),
    deleteItemAsync: jest.fn(),
  };
});

const open = (initialUrl: string) => renderRouter("src/app", { initialUrl });

const routes = [
  "/",
  "/vocabulary",
  "/grammar",
  "/practice",
  "/lesson",
  "/today",
  "/progress",
  "/speaking",
  "/role-play",
  "/writing",
  "/reading",
  "/listening",
  "/exam",
  "/friends",
  "/recovery",
  "/friends-profile",
  "/challenge",
  "/profile",
  "/api-key",
  "/advanced",
  "/menu-language",
  "/request-language",
  "/about",
  "/streak",
  "/week",
  "/level-check",
  "/goals",
  "/talk",
];

describe("the first start", () => {
  const press = (label: string) =>
    act(async () => fireEvent.press(screen.getAllByText(label).at(-1)!));

  test("a language that is missing can be asked for", async () => {
    const asked = jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(null, { status: 204 }));
    await open("/");
    await press("My language is not here");
    const [target, known, email] = screen.getAllByDisplayValue("");
    await act(async () => fireEvent.changeText(target, "French"));
    await act(async () => fireEvent.changeText(known, "Polish"));
    await press("Send request"); // Not without an address.
    expect(asked).not.toHaveBeenCalled();
    await act(async () => fireEvent.changeText(email, "anna@example.com"));
    await press("Send request");
    expect(JSON.parse(String(asked.mock.lastCall![1]!.body))).toEqual({
      email: "anna@example.com",
      known: "Polish",
      target: "French",
      news: false,
    });
    asked.mockRestore();
    await press("Back");
    expect(screen.getByText("Which language do you speak?")).toBeTruthy();
  });

  test("says what the app is, and leads to a course and the tutor", async () => {
    await open("/");
    await press("English");
    expect(screen.getByText("Learn languages for real")).toBeTruthy();
    await press("Next");
    expect(screen.queryByText("English")).toBeNull(); // Not from English.
    await press("Danish");
    expect(useApp.getState().isNew).toBe(true);
    await press("Set up my tutor");
    await press("Do not share");
    expect(isSharing()).toBe(false);
    expect(useApp.getState()).toMatchObject({ isNew: false, course: { id: "danish" } });
    expect(screen).toHavePathname("/api-key");
  });

  test("natural voices are downloaded only at the end, for who chose them", async () => {
    const voices = jest.requireMock("../src/device/natural-voice");
    voices.hasNaturalVoices = true;
    for (const choice of ["Your phone's voice", "Natural voices"]) {
      useApp.setState({ isNew: true });
      await open("/");
      for (const label of ["English", "Next", "Danish", "Natural voices", choice, "Next", "Start without it"]) {
        await press(label);
      }
      expect(voices.downloadVoices).not.toHaveBeenCalled();
      await press("Share exercises");
      expect(voices.downloadVoices).toHaveBeenCalledTimes(choice === "Natural voices" ? 1 : 0);
    }
    voices.hasNaturalVoices = false;
  });

  test("who speaks another language gets it in the menus and from the AI", async () => {
    useApp.setState({ isNew: true });
    await open("/");
    await act(async () => fireEvent.changeText(screen.getByPlaceholderText("Search"), "POLSK"));
    await press("Polski");
    const polish = useApp.getState().spoken;
    expect(polish.name).toBe("Polish");
    await press(menuText(polish, "Next"));
    // No course is explained in it, so those in English are offered, and say so.
    expect(screen.getAllByText(/^Wyjaśnienia: angielski$/)).toHaveLength(courses.length - 1);
    await press("Duński");
    await press(menuText(polish, "Start without it"));
    await press(menuText(polish, "Share exercises"));
    expect(isSharing()).toBe(true);
    expect(useApp.getState()).toMatchObject({ course: { id: "danish" }, spoken: { name: "Polish" } });
    expect(tr("Next")).toBe("Dalej");
    expect(names()).toMatchObject({ target: "DANISH", known: "POLISH" });
  });
});

describe.each(courses.map((c) => c.id))("%s", (id) => {
  beforeAll(() => {
    const course = courses.find((c) => c.id === id)!;
    const saved = process.env.PROGRESS_BACKUP;
    if (id === "english" && saved) restoreProgress(course, readFileSync(saved));
    else switchCourse(course);
    setSpoken(course.known);
  });

  test.each(routes)("%s opens", async (route) => {
    await open(route);
    expect(screen.queryByText(/Unmatched/)).toBeNull();
  });

  test("progress shows every level that has words", async () => {
    await open("/progress");
    await act(async () => fireEvent.press(screen.getByText(tr("Word strength"))));
    const withWords = useApp.getState().stats.levels.filter((l) => l.words > 0);
    for (const { level } of withWords) {
      expect(screen.getAllByText(level.toUpperCase())).not.toHaveLength(0);
    }
  });

  test("the flags on top open the list of courses", async () => {
    const { course } = useApp.getState();
    await open("/");
    await act(async () =>
      fireEvent.press(screen.getByLabelText(`${tr("Language")}: ${course.title}`)),
    );
    for (const { title } of courses) expect(screen.getByText(title)).toBeTruthy();
  });

  test("the teacher says something wise when tapped", async () => {
    const random = jest.spyOn(Math, "random").mockReturnValue(0);
    await open("/");
    await act(async () => fireEvent.press(screen.getByLabelText(tr("Your teacher"))));
    expect(screen.getByText(tr("Hmm. From small words grow big conversations."))).toBeTruthy();
    random.mockRestore();
  });

  test("home shows what to practise again, and a tap practises that", async () => {
    const before = useApp.getState().answers;
    for (const item of ["a", "b"]) {
      logAnswer({
        skill: "listening",
        topic: "listening",
        item,
        question: "?",
        given: "x",
        correct: "y",
        right: false,
        firstTry: true,
      });
    }
    await open("/");
    expect(screen.getByText(tr("Ready to practise").split(/(?<=\s)/)[0])).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByLabelText(`${tr("Listening")}: 2`)));
    expect(screen.getByText(tr("Start listening"))).toBeTruthy();
    useApp.setState({ answers: before });
  });

  test("one tap on home starts the lesson", async () => {
    await open("/");
    await act(async () => fireEvent.press(screen.getByText(tr("Start lesson"))));
    expect(screen.getByText("You keep leaving out “to”.")).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByText(tr("Practise"))));
    expect(screen.getByText("I want ___ go.")).toBeTruthy();
  });

  test("a day of the chart can be touched", async () => {
    await open("/progress");
    const chart = screen.getByTestId("history");
    await act(async () => fireEvent(chart, "layout", { nativeEvent: { layout: { width: 300 } } }));
    await act(async () => fireEvent(chart, "responderGrant", { nativeEvent: { locationX: 0 } }));
    expect(chart.props.accessibilityValue.text).not.toBe(tr("Today"));
    await act(async () => fireEvent(chart, "responderMove", { nativeEvent: { locationX: 299 } }));
    expect(chart.props.accessibilityValue.text).toBe(tr("Today"));
  });

  test("a tutor lesson that goes well fixes the mistakes behind it", async () => {
    const miss = { skill: "grammar", topic: "grammar:x", question: "I want ___ eat." } as const;
    logAnswer({ ...miss, given: "for", correct: "to", right: false, firstTry: true });
    const { answers, course } = useApp.getState();
    const lesson = await writeLesson();
    // Quoted on the home page, and named by the tutor.
    expect(lesson.fixes).toEqual(Array(2).fill(expect.objectContaining({ ...miss, correct: "to" })));
    expect(finishLesson(lesson.tasks, [], lesson)).toBe(false);
    expect(useApp.getState().answers.at(-1)!.fixedAt).toBeUndefined();
    expect(finishLesson(lesson.tasks, lesson.tasks, lesson)).toBe(true);
    expect(useApp.getState().answers).toHaveLength(answers.length);
    // Also after the app is opened again.
    switchCourse(course);
    expect(useApp.getState().answers.at(-1)!.fixedAt).toBeDefined();
  });

  test("a grammar lesson can be practised", async () => {
    await open(`/grammar/${useApp.getState().grammar[0].id}`);
    const buttons = screen.getAllByRole("button");
    await act(async () => fireEvent.press(buttons.at(-1)!));
    expect(screen.getByText(`0 / ${grammarRoundSize}`)).toBeTruthy();

    const { id } = useApp.getState().grammar[1];
    await act(async () => router.replace({ pathname: "/grammar/[id]", params: { id } }));
    expect(screen.queryByText(`0 / ${grammarRoundSize}`)).toBeNull();
  });

  test("holding a word translates it", async () => {
    const { grammar, book } = useApp.getState();
    const examples = grammar.flatMap((g) =>
      g.sections.flatMap((s) => (s.examples ?? []).map((e) => ({ id: g.id, target: e.target }))),
    );
    const word = (target: string) => target.split(/\s+/).find((w) => /^\p{L}+$/u.test(w) && book.byTarget(w));
    const example = examples.find((e) => word(e.target))!;
    const held = word(example.target)!;
    await open(`/grammar/${example.id}`);
    const meaning = book.byTarget(held)!.known.join(", ");
    const shown = screen.queryAllByText(meaning).length;
    await act(async () => fireEvent(screen.getAllByText(held)[0], "longPress"));
    expect(screen.getAllByText(meaning)).toHaveLength(shown + 1);
    await act(async () => fireEvent.press(screen.getAllByLabelText(tr("Back")).at(-1)!));
    expect(screen.queryAllByText(meaning)).toHaveLength(shown);
  });

  test("a held word can be translated with the words around it", async () => {
    const asked = jest.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(["…"]));
    await open("/exam");
    const sentence = tr(
      "You can’t use a dictionary.",
    ).split(/(?<=\.)\s/)[0];
    const [first, second] = sentence.split(/(?<=\s)/);
    const last = () => decodeURIComponent(String(asked.mock.lastCall![0]).split("&q=")[1]);
    await act(async () => fireEvent(screen.getAllByText(first).at(-1)!, "longPress"));
    await act(async () => fireEvent.press(screen.getAllByText(second).at(-1)!));
    expect(last()).toBe((first + second).trim());
    await act(async () => fireEvent.press(screen.getByText(tr("Whole sentence"))));
    expect(last()).toBe(sentence);
    await act(async () => fireEvent.press(screen.getAllByLabelText(tr("Back")).at(-1)!));
    asked.mockRestore();
  });

  test("what the tutor says is translated into the language being learnt", async () => {
    const asked = jest.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      const query = new URL(String(url)).searchParams;
      // Google leaves a word that is not in the language it comes from.
      const isQuoted = query.get("q") === "to";
      return Response.json([isQuoted && query.get("sl") === known ? "to" : `in ${query.get("tl")}`]);
    });
    const { course, hasKey } = useApp.getState();
    const [target, known] = [course.target, course.known].map((l) => l.locale.split("-")[0]);
    useApp.setState({ hasKey: true });
    await open("/today");
    const hold = async (text: string) => {
      await act(async () => fireEvent(screen.getByText(text), "longPress"));
      await act(async () => {});
    };
    const close = () =>
      act(async () => fireEvent.press(screen.getAllByLabelText(tr("Back")).at(-1)!));
    await hold("leaving ");
    expect(screen.getByText(`in ${target}`)).toBeTruthy();
    await close();
    await hold("“to”.");
    expect(screen.getByText(`in ${known}`)).toBeTruthy();
    await close();
    useApp.setState({ hasKey });
    asked.mockRestore();
  });

  test("words on Progress can be held", async () => {
    await open("/progress");
    const first = tr("Ready to practise: {0}").split(/(?<=\s)/)[0];
    await act(async () => fireEvent(screen.getAllByText(first)[0], "longPress"));
    expect(screen.getByText(tr("Open in Google Translate"))).toBeTruthy();
    await act(async () => fireEvent.press(screen.getAllByLabelText(tr("Back")).at(-1)!));
  });

  test("holding any text of the app translates all of it", async () => {
    const asked = jest.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(["…"]));
    const last = () => decodeURIComponent(String(asked.mock.lastCall![0]).split("&q=")[1]);
    const hold = async (text: string) => {
      await act(async () => fireEvent(screen.getAllByText(text)[0], "longPress"));
      expect(screen.getByText(tr("Open in Google Translate"))).toBeTruthy();
      await act(async () => fireEvent.press(screen.getAllByLabelText(tr("Back")).at(-1)!));
    };
    await open("/profile");
    expect(screen.getByText(/^OpenPanda \d+\.\d+\.\d+/)).toBeTruthy();
    // On a row, with what is below it.
    await hold(tr("Your goals"));
    expect(last()).toBe(
      `${tr("Your goals")} – ${tr("Why you learn and how much time you have")}`,
    );
    await open("/practice");
    await hold(tr("Speaking"));
    expect(last()).toContain(tr("Speaking"));
    await open("/api-key");
    await hold(
      tr("The AI tutor runs on your own OpenRouter account. You only pay for what you use."),
    );
    asked.mockRestore();
  });

  test("the words of an exercise cannot be held before the answer", async () => {
    // The app says it too.
    await render(<SentenceBuilder tiles={[tr("Home")]} picked={[]} onChange={() => {}} />);
    await act(async () => fireEvent(screen.getByText(tr("Home")), "longPress"));
    expect(useShown.getState().shown).toBeUndefined();
  });

  test("the button of a task stays below the part that scrolls", async () => {
    await open("/vocabulary");
    const inScroll = (label: string) => {
      let node = screen.getByText(tr(label)).parent;
      while (node && node.type !== "RCTScrollView") node = node.parent;
      return node !== null;
    };
    expect(inScroll("Level")).toBe(true);
    expect(inScroll("Start")).toBe(false);
  });

  test("the menus can be in the language being learnt", async () => {
    const { course } = useApp.getState();
    const { menus } = course.target;
    await act(async () => setMenusInTarget(true));
    await open("/practice");
    expect(screen.getAllByText(menus?.Practice ?? "Practice")).not.toHaveLength(0);
    await act(async () => setMenusInTarget(false));
    // What they agree to and what is said out loud do not follow it.
    expect(trTarget("Practice")).toBe(menus?.Practice ?? "Practice");
    expect(trKnown("Practice")).toBe(tr("Practice"));
  });

  test("an AI answer can be reported on the screen that got it", async () => {
    const sent = jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(null, { status: 204 }));
    const flag = trKnown("Report this AI answer?");
    useLastAnswer.setState({ last: { answer: "from another screen", model: "some/model" } });
    await open("/writing");
    expect(screen.queryByLabelText(flag)).toBeNull();
    const last = { answer: '{"prompt":"Something rude"}', model: "some/model" };
    await act(async () => useLastAnswer.setState({ last }));
    // Its handler only ends once the question is answered.
    await act(async () => void fireEvent.press(screen.getByLabelText(flag)));
    expect(sent).not.toHaveBeenCalled(); // Only after a yes.
    await act(async () => fireEvent.press(screen.getByText(trKnown("Report"))));
    const [url, request] = sent.mock.lastCall!;
    expect(url).toMatch(/\/reports$/);
    expect(JSON.parse(String(request!.body))).toEqual(last);
    sent.mockRestore();
  });

  test("without a key an exercise shows what the AI does in it", async () => {
    const { hasKey } = useApp.getState();
    useApp.setState({ hasKey: false });
    await open("/practice");
    await act(async () => fireEvent.press(screen.getByText(tr("Writing"))));
    await act(async () => fireEvent.press(screen.getByText(tr("Unlock with OpenRouter"))));
    expect(screen.getByText(tr("Agree and sign in with OpenRouter"))).toBeTruthy();
    useApp.setState({ hasKey });
  });

  test("signing in with OpenRouter saves the key it gives", async () => {
    const opened = jest.spyOn(Linking, "openURL").mockResolvedValue();
    const asked = jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json({ key: "sk-or-new" }));
    await startLogin();
    const sent = new URL(opened.mock.lastCall![0]).searchParams;
    await open("/openrouter?code=abc");
    const { code, code_verifier } = JSON.parse(String(asked.mock.lastCall![1]!.body));
    expect(code).toBe("abc");
    expect(sent.get("code_challenge")).toBe(
      createHash("sha256").update(code_verifier).digest("base64url"),
    );
    expect(setItem).toHaveBeenLastCalledWith(expect.any(String), "sk-or-new");
    opened.mockRestore();
    asked.mockRestore();
  });

  test("a login that was not started here is refused", async () => {
    const asked = jest.spyOn(globalThis, "fetch");
    await open("/openrouter?code=abc");
    expect(screen.getByText(tr("Signing in did not work. Try again."))).toBeTruthy();
    expect(asked).not.toHaveBeenCalled();
    asked.mockRestore();
  });

  test("an example has the word itself in it", () => {
    const { course, book } = useApp.getState();
    const { examples } = course.content();
    for (const [id, text] of Object.entries(examples)) {
      const word = book.byId(Number(id))!;
      const forms = [word.target, ...(word.forms ?? [])].map((f) => bare(f, course.target));
      expect(forms.some((f) => text.toLowerCase().includes(f.toLowerCase()))).toBe(true);
    }
  });

  test("a word is said when it is added to the sentence", async () => {
    const onChange = jest.fn();
    await render(<SentenceBuilder tiles={["good", "day"]} picked={[]} onChange={onChange} />);
    await act(async () => fireEvent(screen.getByText("day"), "accessibilityAction"));
    expect(speak).toHaveBeenLastCalledWith("day");
    expect(onChange).toHaveBeenCalledWith([1]);
  });

  test("a word in the sentence leaves no gap among the others", async () => {
    await render(<SentenceBuilder tiles={["good", "day"]} picked={[1]} />);
    expect(screen.getAllByText("day")).toHaveLength(1);
  });

  test("a dragged word goes between the words it is dropped at", () => {
    const box = (left: number, top: number) => ({ left, top, right: left + 50, bottom: top + 48 });
    const words = [box(0, 0), box(60, 0), box(0, 56)];
    expect(placeAt([], 30, 30)).toBe(0);
    expect(placeAt(words, 10, 20)).toBe(0);
    expect(placeAt(words, 55, 20)).toBe(1);
    expect(placeAt(words, 200, 20)).toBe(2);
    expect(placeAt(words, 10, 70)).toBe(2);
    expect(placeAt(words, 200, 200)).toBe(3);
  });

  test("an exam can be started, handed in and left", async () => {
    const question = { id: "q1", prompt: "Pick one", options: ["yes", "no"] };
    const part = { section: "grammar", instructions: "", passage: "", passage_title: "" };
    jest.mocked(writeExam)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        level: "a1",
        parts: [{ ...part, questions: [question] }],
      } as unknown as Awaited<ReturnType<typeof writeExam>>);
    const mark = { id: "q1", score: 100, expected: "yes", explanation: "" };
    jest.mocked(markExam).mockResolvedValueOnce({ marks: [mark], feedback: "Well done." });
    const press = (label: string) =>
      act(async () => fireEvent.press(screen.getAllByText(tr(label)).at(-1)!));
    await open("/exam");
    await press("Start exam");
    await press("Try again");
    await act(async () => router.back());
    expect(screen.getByText(tr("Leave practice?"))).toBeTruthy();
    await press("Cancel");
    expect(screen.queryByText(tr("Leave practice?"))).toBeNull();
    await press("Start");
    await press("yes");
    await press("Submit");
    act(() => {
      if (screen.queryByText("Well done.") === null) router.back(); // The streak is on top.
    });
    expect(screen.getByText("Well done.")).toBeTruthy();
    jest.mocked(writeExam).mockClear().mockRejectedValueOnce(new Error("offline"));
    await press("Try again");
    expect(jest.mocked(writeExam).mock.lastCall![0]).toBe("a1");
    expect(screen.getByText(tr("Something went wrong, try again."))).toBeTruthy();
  });

  test("mistakes in an exam above the lessons are not practised, right answers count", async () => {
    const question = { options: ["yes", "no"], correct_index: 0 };
    const part = { section: "grammar" as const, instructions: "", passage: "", passage_title: "" };
    const questions = ["1", "2"].map((id) => ({ ...question, id, prompt: `Advanced ${id}` }));
    jest.mocked(writeExam).mockResolvedValueOnce({ level: "c1", parts: [{ ...part, questions }] });
    const mark = { expected: "yes", explanation: "" };
    const marks = [{ ...mark, id: "1", score: 100 }, { ...mark, id: "2", score: 0 }];
    jest.mocked(markExam).mockResolvedValueOnce({ marks, feedback: "" });
    const press = (label: string, at = -1) =>
      act(async () => fireEvent.press(screen.getAllByText(label).at(at)!));
    await open("/exam");
    await press("C1");
    await press(tr("Start exam"));
    await press(trTarget("Start"));
    await press("yes", 0);
    await press("no");
    await press(trTarget("Submit"));
    const logged = allAnswers().filter((a) => a.question.startsWith("Advanced"));
    expect(logged.map((a) => a.question)).toEqual(["Advanced 1"]);
  });

  test("each part of an exam has its own time, and closes when it is over", async () => {
    const part = { instructions: "", passage: "", passage_title: "" };
    const exam: Exam = {
      level: "b1",
      parts: [
        {
          ...part,
          section: "grammar",
          questions: [{ id: "1", prompt: "Pick one", options: ["yes", "no"], correct_index: 0 }],
        },
        {
          ...part,
          section: "writing",
          questions: [{ id: "2", prompt: "Who are you?", options: [], correct_index: -1, min_words: 100 }],
        },
      ],
    };
    const onSubmit = jest.fn();
    const onAnswer = jest.fn();
    const paper = { exam, answers: {}, onAnswer, plays: {}, onPlay: () => {}, onSubmit };
    jest.useFakeTimers();
    try {
      await renderRouter({ _layout: () => <Stack />, index: () => <ExamPaper {...paper} /> });
      const press = (label: string) =>
        act(async () => fireEvent.press(screen.getAllByText(trTarget(label)).at(-1)!));
      const wait = (minutes: number) =>
        act(async () => jest.advanceTimersByTime(minutes * 60_000 + 1000));
      await wait(formats.b1.minutes[0]); // The clock waits for the start.
      await press("Start");
      expect(screen.getByText("Pick one", { exact: false })).toBeTruthy();
      expect(screen.queryByText(trTarget("Dictionary"))).toBeNull();
      await wait(formats.b1.minutes[0]);
      expect(screen.queryByText("Pick one", { exact: false })).toBeNull();
      expect(onSubmit).not.toHaveBeenCalled();
      await press("Start");
      expect(screen.getByText(trTarget("Dictionary"))).toBeTruthy();
      expect(screen.getByText(trTarget("Words: {0} / {1}", 0, 100))).toBeTruthy();
      await wait(formats.b1.minutes[2] - 1);
      expect(onSubmit).not.toHaveBeenCalled();
      await wait(1);
      expect(onSubmit).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  test("a link can't start an exam", async () => {
    jest.mocked(writeExam).mockClear();
    await open("/sit-exam?level=a2&taken=never");
    expect(screen.getByText(tr("Start exam"))).toBeTruthy();
    expect(writeExam).not.toHaveBeenCalled();
  });

  test("a past exam opens from its tab", async () => {
    const taken_at = new Date().toISOString();
    const exam = { level: "a2", parts: [] };
    const attempt = { taken_at, exam, answers: {}, marks: [], feedback: "Read more." };
    saveExam(useApp.getState().db, taken_at, JSON.stringify(attempt));
    await open("/exam");
    await act(async () => fireEvent.press(screen.getByText(/^A2 — /)));
    expect(screen.getByText("Read more.")).toBeTruthy();
  });

  test("a card answered twice at once counts once", async () => {
    const [card] = sessionCards({ answerIn: "toKnown", levels: ["a1"] });
    const { book, course, db, answers } = useApp.getState();
    const prompt = promptFor(book.byId(card.wordId)!, card.direction, { course, book });
    await open("/");
    await act(async () =>
      router.push({ pathname: "/study", params: { cards: writeCards([card]) } }),
    );
    const input = screen.getByPlaceholderText(/./);
    await act(async () => fireEvent.changeText(input, prompt.accepted[0]));
    await act(async () => {
      fireEvent(input, "submitEditing");
      fireEvent(input, "submitEditing");
    });
    expect(useApp.getState().answers).toHaveLength(answers.length + 1);
    expect(useApp.getState().answers.at(-1)).toMatchObject({ right: true, skill: "words" });
    const state = reviewStates(db).find(
      (s) => s.wordId === card.wordId && s.direction === card.direction,
    );
    expect(state!.lastReviewedAt).toBeGreaterThan(Date.now() - 60_000);
    expect(playVerdict).toHaveBeenLastCalledWith(true);
  });

  test("a finished task can be done again, or left", async () => {
    const [card] = sessionCards({ answerIn: "toKnown", levels: ["a1"] });
    const { book, course } = useApp.getState();
    const prompt = promptFor(book.byId(card.wordId)!, card.direction, { course, book });
    const press = (label: string) =>
      act(async () => fireEvent.press(screen.getAllByText(tr(label)).at(-1)!));
    const answer = async () => {
      const input = screen.getByPlaceholderText(/./);
      await act(async () => fireEvent.changeText(input, prompt.accepted[0]));
      await act(async () => fireEvent(input, "submitEditing"));
      await press("Next");
      act(() => {
        if (screen.queryByText(tr("Finish")) === null) router.back(); // The streak is on top.
      });
    };
    await open("/practice");
    await act(async () => router.push("/vocabulary"));
    await act(async () =>
      router.push({ pathname: "/study", params: { cards: writeCards([card]) } }),
    );
    await answer();
    await press("Try again");
    await answer();
    expect(useApp.getState().answers.at(-1)).toMatchObject({ right: true, firstTry: false });
    await press("Finish");
    expect(screen).toHavePathname("/practice");
  });

  test("a lesson done again does not count as a first try", async () => {
    const task: Task = {
      kind: "choice",
      topic: "t",
      item: "",
      question: "Pick",
      options: ["yes", "no"],
      correctIndex: 0,
      explanation: "",
    };
    const onDone = jest.fn();
    await renderRouter({
      _layout: () => <Stack />,
      index: () => <TaskRunner skill="lesson" tasks={[task]} isReplay onDone={onDone} />,
    });
    await act(async () => fireEvent.press(screen.getByText("yes")));
    expect(useApp.getState().answers.at(-1)).toMatchObject({ right: true, firstTry: false });
    await act(async () => fireEvent.press(screen.getByText(tr("Next"))));
    expect(onDone.mock.lastCall![0]).toHaveLength(1);
  });

  test("a sentence is written down after two plays at most", async () => {
    jest.mocked(speak).mockClear();
    const tasks = ["I have a black cat.", "Where is it?"].map(
      (sentence): Task => ({ kind: "writeDown", topic: `say:${sentence}`, item: "", sentence }),
    );
    const onDone = jest.fn();
    await renderRouter({
      _layout: () => <Stack />,
      index: () => <TaskRunner skill="listening" tasks={tasks} isTest onDone={onDone} />,
    });
    const press = (label: string) =>
      act(async () => fireEvent.press(screen.getAllByText(label).at(-1)!));
    const write = (text: string) =>
      act(async () =>
        fireEvent.changeText(screen.getByPlaceholderText(tr("Write the whole sentence")), text),
      );
    for (const left of [2, 1]) {
      await press(tr("Play ({0} left)", left));
      await act(() => jest.advanceTimersByTimeAsync(1500));
    }
    await press(tr("No plays left"));
    expect(speak).toHaveBeenCalledTimes(2);
    await write("i have a blak cat");
    await press(tr("Check"));
    expect(screen.getByText(tr("Almost! Look closely"))).toBeTruthy();
    await press(tr("Next"));
    await write("There it");
    await press(tr("Check"));
    expect(screen.getByText(tr("Not quite"))).toBeTruthy();
    await press(tr("Next"));
    expect(onDone.mock.lastCall![0]).toEqual([tasks[0]]);
  });

  test.each([
    ["means", "I have a dog.", async () => Response.json(["…"]), "…"],
    ["says, without internet", "I have a cat.", () => Promise.reject(new Error("offline")), undefined],
  ])("a sentence built by ear shows what it %s", async (_, sentence, answer, shown) => {
    const asked = jest.spyOn(globalThis, "fetch").mockImplementation(answer);
    const task: Task = { kind: "build", topic: "say:", item: "", sentence, meaning: "" };
    await renderRouter({
      _layout: () => <Stack />,
      index: () => <TaskRunner skill="lesson" tasks={[task]} onDone={() => {}} />,
    });
    for (const word of sentenceTiles(sentence)) {
      const tile = screen.getAllByRole("button").find((b) => within(b).queryByText(word))!;
      await act(async () => fireEvent(tile, "accessibilityAction"));
    }
    await act(async () => fireEvent.press(screen.getByText(tr("Check"))));
    expect(screen.getByText(tr("Correct!"))).toBeTruthy();
    expect(screen.getByText(shown ?? tr("Could not translate it here."))).toBeTruthy();
    expect(screen.getAllByLabelText(tr("Listen"))).toHaveLength(1);
    asked.mockRestore();
  });

  test("a wrong answer has its own sound", async () => {
    await open("/");
    const [card] = sessionCards({ answerIn: "toKnown", levels: ["a1"] });
    await act(async () =>
      router.push({ pathname: "/study", params: { cards: writeCards([card]) } }),
    );
    await act(async () => fireEvent.press(screen.getByText(tr("I don't know"))));
    expect(playVerdict).toHaveBeenLastCalledWith(false);
  });
});

describe("someone new", () => {
  const english = courses[0];
  const press = (label: string) =>
    act(async () => fireEvent.press(screen.getAllByText(tr(label)).at(-1)!));

  const setUp = async () => {
    await open("/");
    await press("Set up my tutor");
    expect(screen).toHavePathname("/goals");
    await press("Travel");
    await press("Next");
    expect(screen).toHavePathname("/goals"); // Not without the time.
    await press("{0} minutes".replace("{0}", "10"));
    await press("Next");
    expect(screen).toHavePathname("/level-check");
  };
  const failAll = async () => {
    while (screen.queryByText(tr("I don't know"))) {
      await press("I don't know");
      await press(screen.queryByText(tr("Got it")) ? "Got it" : "Next");
    }
  };
  /** The text to read is not understood, the one they write is good. */
  const readAndWrite = async () => {
    expect(screen.getByText(/^A text about/)).toBeTruthy();
    await failAll();
    expect(screen.getByText("What did you do yesterday?".split(" ")[0] + " ")).toBeTruthy();
    const input = screen.getByPlaceholderText(tr("Write your answer in {0}", tr("English")));
    for (const [text, words] of [["I went home.", 3], ["", 0], ["I went home.", 3]] as const) {
      await act(async () => fireEvent.changeText(input, text));
      expect(screen.getByText(tr("Words: {0} / {1}", words, formats.a1.shortText))).toBeTruthy();
    }
    await press("Check my writing");
    expect(allChecks().at(-1)?.scores).toEqual({ writing: 90 }); // Before going on.
    await press("Next");
  };
  /** The learner says `said` each time the microphone goes on. */
  const talking = (said: string) => {
    jest.mocked(canListen).mockResolvedValue(true);
    jest.mocked(speak).mockImplementation((_, options) => void setTimeout(() => options?.onDone?.()));
    jest.mocked(listen).mockImplementation((_, { onHeard, onEnd }) => {
      setTimeout(() => {
        if (said) onHeard([said]);
        onEnd();
      });
      return { stop: jest.fn(), cancel: jest.fn() };
    });
  };
  /** In steps, as what follows a change only happens after it is on the screen. */
  const wait = async (ms: number) => {
    for (let i = 0; i < 20; i++) await act(() => jest.advanceTimersByTimeAsync(ms / 20));
  };

  afterEach(() => {
    jest.mocked(canListen).mockResolvedValue(false);
    jest.mocked(speak).mockReset();
    jest.mocked(listen).mockReset();
  });

  beforeEach(() => {
    switchCourse(english);
    for (const db of courses.map(database)) {
      for (const table of ["settings", "answer_log", "review_log", "review_state"]) {
        db.runSync(`DELETE FROM ${table}`);
      }
    }
    switchCourse(english);
  });

  const miss = {
    skill: "lesson", topic: "grammar:article", question: "___ cat", given: "an", correct: "a",
    firstTry: true, right: false,
  } as const;

  test("Home reuses the same preview up to an answer or newly due card", () => {
    const first = todayLesson();
    const { stats } = useApp.getState();
    refreshIfNeeded();
    expect(useApp.getState().stats).toBe(stats);
    expect(todayLesson()).toBe(first);
    logAnswer(miss);
    expect(todayLesson()).not.toBe(first);
    const card = sessionCards(cardChoice())[0];
    saveFirstTry(card, "wrong");
    refreshIfNeeded();
    expect(useApp.getState().stats.reviewsToday).toBe(1);
    const before = todayLesson();
    const clock = jest.spyOn(Date, "now").mockReturnValue(useApp.getState().nextDue);
    refreshIfNeeded();
    expect(useApp.getState().stats.due).toBe(1);
    expect(todayLesson()).not.toBe(before);
    clock.mockRestore();
  });

  test("Home cancels the offline preview when the learner leaves", async () => {
    const { hasKey, earlier } = useApp.getState();
    const history = jest.fn(earlier);
    const { requestIdleCallback, cancelIdleCallback } = globalThis;
    const idle = jest.fn(() => 123);
    const cancel = jest.fn();
    Object.assign(globalThis, { requestIdleCallback: idle, cancelIdleCallback: cancel });
    try {
      useApp.setState({ hasKey: false, earlier: history });
      logAnswer(miss);
      await open("/");
      expect(idle).toHaveBeenCalled();
      expect(history).not.toHaveBeenCalled();
      await act(async () => router.push("/goals"));
      expect(cancel).toHaveBeenCalledWith(123);
    } finally {
      Object.assign(globalThis, { requestIdleCallback, cancelIdleCallback });
      useApp.setState({ hasKey, earlier });
    }
  });

  test("fixing a mistake updates both halves of history and survives reopening", () => {
    logAnswer({ ...miss, at: Date.now() - 40 * 86400000 });
    logAnswer(miss);
    switchCourse(english);
    expect(useApp.getState().answers).toHaveLength(1);
    fixMistakes((a) => a.topic === miss.topic);
    expect(allAnswers().filter((a) => a.fixedAt)).toHaveLength(2);
    switchCourse(english);
    expect(allAnswers().filter((a) => a.fixedAt)).toHaveLength(2);
  });

  test("a paid lesson resumes the exact queue, without a second first try", async () => {
    jest.mocked(tutorLesson).mockClear();
    const first = await writeLesson();
    await writeReview(); // A weekly review can finish after the lesson started.
    switchCourse(english);
    expect((await writeLesson()).round.tasks).toEqual(first.round.tasks);
    const [a, b] = first.round.tasks;
    logAnswer({ ...miss, topic: a.topic, item: a.item });
    logAnswer({ ...miss, topic: b.topic, item: b.item, right: true });
    switchCourse(english);
    const { round } = await writeLesson();
    expect(round.index).toBe(2);
    expect(round.queue.at(-1)).toBe(round.tasks[0]);
    expect(round.right[0]).toBe(round.tasks[1]);
    await open("/today");
    await press("Continue");
    // Only one is done: the missed question is at the back of the queue.
    expect(screen.getByText(`1 / ${round.tasks.length}`)).toBeTruthy();
    expect(screen.queryByText("I want ___ go.")).toBeNull();
    expect(tutorLesson).toHaveBeenCalledTimes(1);
  });

  test("a different lesson, level change and completion each retire the draft", async () => {
    jest.mocked(tutorLesson).mockClear();
    await writeLesson();
    logAnswer(miss); // Fix mistakes also logs skill = lesson.
    await writeLesson();
    setLevel("a2");
    const next = await writeLesson();
    finishLesson(next.round.tasks, [], next);
    await writeLesson();
    expect(tutorLesson).toHaveBeenCalledTimes(4);
  });

  test("local practice cancels the request and ignores a late tutor response", async () => {
    let complete!: (lesson: TutorLesson) => void;
    jest.mocked(tutorLesson).mockImplementationOnce(() => new Promise((done) => (complete = done)));
    await open("/today");
    const signal = jest.mocked(tutorLesson).mock.lastCall![1]!;
    expect(signal.aborted).toBe(false);
    await press("Practise without the tutor");
    expect(signal.aborted).toBe(true);
    await act(async () => complete({ title: "Late", message: "Late", about: "", mistakes: [], tasks: [] }));
    expect(screen.queryByText("Late")).toBeNull();
    expect(screen.getByText(/^0 \/ \d+$/)).toBeTruthy();
    expect(courseSetting(useApp.getState().db, "pending_lesson")).toBeNull();
  });

  test("leaving while the tutor prepares cancels generation", async () => {
    jest.mocked(tutorLesson).mockImplementationOnce(() => new Promise(() => {}));
    await open("/");
    await press("Start lesson");
    const signal = jest.mocked(tutorLesson).mock.lastCall![1]!;
    await act(async () => router.back());
    expect(signal.aborted).toBe(true);
  });

  test("only the language being learnt is spoken", async () => {
    const { book, course } = useApp.getState();
    const speakers = async (direction: "toTarget" | "toKnown") => {
      const [card] = sessionCards({ answerIn: direction, levels: ["a1"] });
      const prompt = promptFor(book.byId(card.wordId)!, direction, { course, book });
      await render(
        <WordFeedback prompt={prompt} given="" grade="correct" onNext={jest.fn()} />,
      );
      return screen.queryAllByLabelText(tr("Listen")).length;
    };
    // The example always has one.
    expect((await speakers("toTarget")) - (await speakers("toKnown"))).toBe(1);
  });

  test.each(["toTarget", "toKnown"] as const)("a word has the flag of its language, %s", async (direction) => {
    const { known, target } = useApp.getState().course;
    const [card] = sessionCards({ answerIn: direction, levels: ["a1"] });
    const { flag } = direction === "toKnown" ? target : known;
    for (const task of [wordTask(card), wordChoice(card)]) {
      await renderRouter({
        _layout: () => <Stack />,
        index: () => <TaskRunner skill="words" tasks={[task]} onDone={() => {}} />,
      });
      expect(screen.getByText(flag)).toBeTruthy();
    }
  });

  test("a word has four meanings to pick from, even if few are like it", () => {
    const { book, course } = useApp.getState();
    const german = courses.find((c) => c.id === "german")!;
    const { vocabulary } = german.content();
    act(() => useApp.setState({ course: german, book: wordBook(vocabulary, german) }));
    const { id } = vocabulary.find((w) => w.pos === "article")!;
    for (const direction of ["toTarget", "toKnown"] as const) {
      expect(new Set(wordChoice({ wordId: id, direction }).options).size).toBe(4);
    }
    act(() => useApp.setState({ course, book }));
  });

  test("missed days are named, and new words win the hearts back", async () => {
    const { book, db } = useApp.getState();
    jest.useFakeTimers({ now: new Date(2027, 0, 5, 12) }); // At night the panda is asleep.
    const now = Date.now();
    db.runSync("INSERT INTO settings (key, value) VALUES (?, ?)", [
      "session_done:1", new Date(addDays(now, -3)).toISOString(),
    ]);
    const [known, missed] = book.words.filter((w) => w.level === "a1");
    const review = (wordId: number, quality: number) =>
      saveReview(db, { ...newState(wordId, "toKnown"), dueAt: 1, lastReviewedAt: now }, quality);
    review(known.id, 5);
    review(missed.id, 1);
    refreshProgress();
    expect(useApp.getState().stats).toMatchObject({ streak: 1, hearts: 1, wordsToNextHeart: 19 });
    const router = await open("/");
    expect(
      screen.getByText("You missed 2 days. It cost 2 hearts, but your streak is safe."),
    ).toBeTruthy();
    await press("Win back your hearts");
    expect(screen).toHavePathname("/study");
    const params = new URLSearchParams(router.getPathnameWithParams().split("?")[1]);
    const ids = readCards(params.get("cards")!).map((c) => c.wordId);
    expect(ids).toHaveLength(20);
    expect(ids).toContain(missed.id);
    expect(ids).not.toContain(known.id);
  });

  test("the flame is only lit after an exercise today", async () => {
    await open("/practice");
    const color = (exercisesToday: number) => {
      act(() => useApp.setState((s) => ({ stats: { ...s.stats, streak: 3, exercisesToday } })));
      const flame = screen.getAllByLabelText(`${tr("Streak (days)")}: 3`)[0];
      return StyleSheet.flatten(within(flame).getByText("3").props.style).color;
    };
    expect(color(0)).toBe(palettes.light.outline);
    expect(color(1)).toBe(hues.orange);
  });

  test("is asked how good they are, and gets a plan", async () => {
    await setUp();
    expect(goals()).toMatchObject({ why: ["Travel"], minutes: 10 });
    await press("Start");
    const { answers } = useApp.getState();
    await failAll();
    // A miss is not asked again, and nothing harder follows.
    expect(useApp.getState().answers.length - answers.length).toBe(20);
    act(() => router.back()); // The streak is on top.
    await readAndWrite();
    expect(useApp.getState().level).toBe("a1");
    expect(allChecks().map((c) => c.scores)).toEqual([
      { words: 0, grammar: 0, listening: 0 },
      { reading: 0 },
      { writing: 90 },
    ]);
    expect(screen.getByText("A good week.")).toBeTruthy();
    expect(currentWeek()).toMatchObject({ seen: true, review: { summary: "A good week." } });
    act(() => router.back());
    expect(screen).toHavePathname("/");
  });

  test("ends the setup with a conversation that gives the level", async () => {
    await setUp();
    talking("i want coffee");
    await press("Start");
    await failAll();
    act(() => router.back()); // The streak is on top.
    await readAndWrite();
    expect(screen.getByText("You are in a café.")).toBeTruthy();
    await press("Start talking");
    await wait(100);
    // The partner said goodbye, so it was marked.
    expect(jest.mocked(answerTalk).mock.lastCall?.[1]).toEqual([
      { by: "partner", text: "Hi. What can I get for you?" },
      { by: "learner", text: "i want coffee" },
    ]);
    expect(jest.mocked(markTalk).mock.lastCall?.[2]).toContain("Learns for: travel");
    expect(screen.getByText(tr("Your level: {0}", "A2"))).toBeTruthy();
    expect(screen.getByText("You got your coffee.")).toBeTruthy();
    expect(screen.getByText("A coffee is one cup.")).toBeTruthy();
    expect(useApp.getState().level).toBe("a2");
    expect(allChecks().map((c) => c.scores)).toEqual([
      { words: 0, grammar: 0, listening: 0 },
      { reading: 0 },
      { writing: 90 },
      { speaking: 60 },
    ]);
    expect(useApp.getState().answers.at(-1)).toMatchObject({ topic: "talk", right: false });
    await press("See my plan for the week");
    expect(screen).toHavePathname("/week");
  });

  test.each([["a2", 1800], ["b1", 1400]] as const)(
    "a %s talk measures through playback start, without logging the conversation",
    async (level, pauseMs) => {
      setLevel(level);
      talking("i want coffee");
      const log = jest.spyOn(console, "debug").mockImplementation(() => {});
      try {
        jest.mocked(speak).mockImplementation((_, options) => {
          setTimeout(() => options?.onStart?.(), 5);
          setTimeout(() => options?.onDone?.(), 10);
        });
        await open("/talk");
        await press("Surprise me");
        await press("Start talking");
        await wait(100);
        expect(jest.mocked(listen).mock.calls[0][1].pauseMs).toBe(pauseMs);
        expect(log).toHaveBeenCalledWith("Talk turn (ms)", {
          recognition: expect.any(Number), reply: expect.any(Number),
          playbackStart: 5, total: expect.any(Number),
        });
      } finally {
        log.mockRestore();
      }
    },
  );

  test("who says nothing gets no marks", async () => {
    talking("");
    jest.mocked(markTalk).mockClear();
    await open("/talk");
    await press("Surprise me");
    await press("Start talking");
    await wait(100);
    // It waits for a tap after a few silences.
    expect(listen).toHaveBeenCalledTimes(3);
    expect(jest.mocked(listen).mock.lastCall![1].pauseMs).toBe(2500);
    await press("End the conversation");
    expect(markTalk).not.toHaveBeenCalled();
    expect(screen.getByText(tr("Pick a scene"))).toBeTruthy();
  });

  test("a talk goes on after a replay, and ends when the time is up", async () => {
    talking("i want coffee");
    jest.mocked(speak).mockImplementation(() => {}); // Stopped, or still speaking.
    await open("/talk");
    await press("Surprise me");
    await press("Start talking");
    expect(listen).not.toHaveBeenCalled();
    talking("i want coffee");
    jest.mocked(answerTalk).mockResolvedValue({ say: "And to drink?", isOver: false });
    await act(async () => fireEvent.press(screen.getByLabelText(tr("Listen"))));
    await wait(10);
    expect(listen).toHaveBeenCalled();
    jest.mocked(markTalk).mockClear();
    talking("");
    await wait(100);
    expect(markTalk).not.toHaveBeenCalled();
    await wait(181_000);
    expect(markTalk).toHaveBeenCalledTimes(1);
    // The streak is on top.
    expect(screen.getByText("You got your coffee.", { includeHiddenElements: true })).toBeTruthy();
  });

  test("a talk whose last answer fails is still marked", async () => {
    talking("i want coffee");
    jest.mocked(answerTalk).mockImplementationOnce(async () => {
      await new Promise((done) => setTimeout(done, 200_000));
      throw new Error("offline");
    });
    jest.mocked(markTalk).mockClear();
    await open("/talk");
    await press("Surprise me");
    await press("Start talking");
    await wait(100);
    await wait(190_000);
    expect(markTalk).not.toHaveBeenCalled();
    await wait(20_000);
    expect(markTalk).toHaveBeenCalledTimes(1);
  });

  test("ending a talk keeps what was just said", async () => {
    talking("");
    jest.mocked(listen).mockImplementation((_, { onHeard }) => {
      setTimeout(() => onHeard(["a tea please"]));
      return { stop: jest.fn(), cancel: jest.fn() };
    });
    await open("/talk");
    await press("Surprise me");
    await press("Start talking");
    await wait(100);
    await press("End the conversation");
    expect(jest.mocked(markTalk).mock.lastCall?.[1].at(-1)).toEqual({
      by: "learner",
      text: "a tea please",
    });
  });

  test("is asked again after four weeks what they learn for", async () => {
    saveGoals({ why: ["Work"], minutes: 5 });
    await open("/week");
    expect(screen.queryByText(tr("Is this still right?"))).toBeNull();
    const later = Date.now() + 29 * 24 * 60 * 60_000;
    const clock = jest.spyOn(Date, "now").mockReturnValue(later);
    await open("/week");
    await press("Yes, still right");
    expect(screen.queryByText(tr("Is this still right?"))).toBeNull();
    expect(goals()).toEqual({ why: ["Work"], minutes: 5, at: later });
    clock.mockRestore();
  });

  test("can learn without setting up the tutor", async () => {
    await open("/");
    expect(screen).toHavePathname("/");
    expect(screen.queryByText(tr("See my plan for the week"))).toBeNull();
    await press("Start lesson");
    expect(screen).toHavePathname("/today");
  });

  test("gets no second plan when the course changes during the review", async () => {
    const review = writeReview();
    switchCourse(courses[1]);
    useApp.getState().db.runSync("DELETE FROM settings");
    await review;
    expect(currentWeek().review).toBeUndefined();
  });

  test("a review in another language is written again, an old one is in the course's", async () => {
    const { course } = useApp.getState();
    await writeReview();
    expect(weekPlan().week.review).toBeDefined();
    setSpoken(spokenLanguages.find((l) => l.name === "Polish")!);
    expect(weekPlan().week.review).toBeUndefined();
    await writeReview();
    expect(weekPlan().week.review?.language).toBe("Polish");
    setSpoken(course.known);
    const { language: _, ...old } = currentWeek().review!;
    setCourseSetting(useApp.getState().db, "week", JSON.stringify({ ...currentWeek(), review: old }));
    expect(weekPlan().week.review).toEqual(old);
  });

  test("a level check done again soon replaces the last one", () => {
    const day = 24 * 60 * 60_000;
    const check = (at: number, grammar: number) => ({ at, level: "a1" as const, scores: { grammar } });
    saveLevelCheck([check(0, 10)]);
    saveLevelCheck([check(20 * day, 0)]);
    saveWeekly(check(20 * day, 50));
    saveLevelCheck([check(21 * day, 60)]);
    saveLevelCheck([{ at: 21 * day, level: "a1", scores: { writing: 70 } }]);
    expect(allChecks().map((c) => c.scores)).toEqual([{ grammar: 10 }, { grammar: 50 }, { grammar: 60 }, { writing: 70 }]);
  });

  test("can say they are a beginner", async () => {
    await setUp();
    await press("I’m a complete beginner");
    expect(allChecks()).toEqual([expect.objectContaining({ level: "a1", scores: {} })]);
    // Saying so is no exercise.
    expect(useApp.getState().stats.exercisesToday).toBe(0);
    await open("/");
    expect(screen.queryByText(tr("Set up my tutor"))).toBeNull();
  });
});

test("an unknown address is not mistaken for a screen", async () => {
  await open("/nowhere");
  expect(screen.getByText(/Unmatched/)).toBeTruthy();
});

test("nobody is offered the language they speak", async () => {
  useApp.setState({ isNew: true });
  await open("/");
  await act(async () => fireEvent.press(screen.getByText("Français")));
  await act(async () => fireEvent.press(screen.getByText(tr("Next"))));
  expect(screen.queryByText("Français")).toBeNull();
  expect(screen.getByText("Danois")).toBeTruthy();
  switchCourse(courses.find((c) => c.id === "french")!);
  expect(useApp.getState().spoken.name).toBe("English");
});
