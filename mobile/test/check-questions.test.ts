import { tutorLesson } from "../src/ai/tutor";
import { chat } from "../src/ai/chat";
import { checkQuestions, choiceTasks, filled } from "../src/ai/check-questions";

jest.mock("../src/ai/chat", () => ({
  ...jest.requireActual("../src/ai/chat"),
  chat: jest.fn(),
}));

const question = {
  question: "My teacher had the ___ book as my student.",
  options: ["same", "the same", "similar", "equal"],
  correct_index: 0,
};
const judge = (...questions: boolean[][]) =>
  jest.mocked(chat).mockResolvedValueOnce({
    questions: questions.map((options) => ({
      options: options.map((correct, i) => ({ why: `why ${i}`, correct })),
    })),
  });

test("the checker reads whole sentences and is not told the answer", async () => {
  judge([true, false, false, false]);
  await checkQuestions([question]);
  const { user } = jest.mocked(chat).mock.lastCall![0];
  expect(user).toContain("2) My teacher had the the same book as my student.");
  expect(user).not.toMatch(/correct/i);
});

test("without a gap the options stand alone", () => {
  expect(filled({ question: "Who came?", options: ["Anna", "Ben"] })).toEqual(["Anna", "Ben"]);
});

test.each([
  ["one right answer", [[true, false, false, false]], 1],
  ["two right answers", [[true, false, true, false]], 0],
  ["another right answer", [[false, true, false, false]], 0],
  ["no right answer", [[false, false, false, false]], 0],
  ["an option not judged", [[true, false]], 0],
  ["a question not judged", [], 0],
])("%s", async (_, judged, kept) => {
  judge(...judged);
  expect(await checkQuestions([question])).toHaveLength(kept);
});

test("a task says why each option is right or wrong", async () => {
  judge([true, false, false, false], [true, false, false, false]);
  const tasks = await choiceTasks([question, question], "tutor:Same", 1);
  expect(tasks).toEqual([
    expect.objectContaining({ explanation: "why 0", why: ["why 0", "why 1", "why 2", "why 3"] }),
  ]);
});

test("a question whose answer is not among the options is left out", async () => {
  judge([false, false, false, false]);
  expect(await checkQuestions([{ ...question, correct_index: 7 }])).toEqual([]);
});

test.each([
  ["three", ["same", "the same", "similar"]],
  ["a repeated one", ["same", "the same", "similar", "similar"]],
])("a question with %s instead of four options is left out", async (_, options) => {
  judge(options.map((_, i) => i === 0));
  expect(await checkQuestions([{ ...question, options }])).toEqual([]);
});

test("the tutor uses one blind check for six candidates and keeps four fair ones", async () => {
  const signal = new AbortController().signal;
  const generate = jest.mocked(chat).mockClear();
  generate.mockResolvedValueOnce({
    message: "Hello", title: "Same", about: "", mistakes: [], sentences: [],
    questions: Array.from({ length: 7 }, (_, i) => ({ ...question, question: `Question ${i}` })),
  });
  const fair = [true, false, false, false];
  judge([true, true, false, false], fair, fair, [false, false, false, false], fair, fair);
  const { tasks } = await tutorLesson("", signal);
  expect(generate).toHaveBeenCalledTimes(2);
  const [[request], [checker]] = generate.mock.calls;
  expect(request.system).toContain('"questions": 6 questions');
  expect(request.signal).toBe(signal);
  expect(checker.signal).toBe(signal);
  expect(checker.name).toBe("checked_questions");
  expect(tasks.map((t) => t.item)).toEqual(["Question 1", "Question 2", "Question 4", "Question 5"]);
});
