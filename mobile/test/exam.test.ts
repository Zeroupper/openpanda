import { chat } from "../src/ai/chat";
import { markExam, writeExam } from "../src/ai/exam";
import { examCheck } from "../src/core/check";
import { formats, papers, papersOf, passedLevels, type Exam } from "../src/core/exam";
import { grammarLevels } from "../src/core/level";

jest.mock("../src/ai/chat", () => ({
  ...jest.requireActual("../src/ai/chat"),
  chat: jest.fn(),
}));

test("what was chosen is marked here, also when the AI gets it wrong or skips it", async () => {
  const choice = { prompt: "She ___ here.", options: ["is", "are"], correct_index: 0 };
  const part = { instructions: "", passage: "", passage_title: "" };
  const exam: Exam = {
    level: "a1",
    parts: [
      { ...part, section: "grammar", questions: ["1", "2", "3"].map((id) => ({ ...choice, id })) },
      {
        ...part,
        section: "writing",
        questions: [{ id: "4", prompt: "Who are you?", options: [], correct_index: -1 }],
      },
    ],
  };
  const mark = { explanation: "Because.", expected: "is" };
  jest.mocked(chat).mockResolvedValueOnce({
    marks: [
      { ...mark, id: "1", score: 0 },
      { ...mark, id: "2", score: 100 },
      { ...mark, id: "4", score: 80 },
    ],
    overall_feedback: "Good.",
  });
  const { marks } = await markExam(exam, { 1: "is", 2: "are", 3: "is", 4: "I am Anna." });
  expect(marks.map((m) => m.score)).toEqual([100, 0, 100, 80]);
});

const own = { prompt: "Who are you?", options: [], correct_index: -1 };
const empty = { instructions: "", passage: "", passage_title: "" };

test("a text that is too short loses as much of its points", async () => {
  const exam: Exam = {
    level: "a1",
    parts: [
      {
        ...empty,
        section: "writing",
        questions: [
          { ...own, id: "1", min_words: 4 },
          { ...own, id: "2", min_words: 4 },
        ],
      },
    ],
  };
  const mark = { score: 80, explanation: "", expected: "I am Anna." };
  jest.mocked(chat).mockResolvedValueOnce({
    marks: [{ ...mark, id: "1" }, { ...mark, id: "2" }],
    overall_feedback: "",
  });
  const { marks } = await markExam(exam, { 1: "I am", 2: "I am Anna Berg." });
  expect(marks.map((m) => m.score)).toEqual([40, 80]);
  expect(marks[0].explanation).toContain("2");
  expect(marks[1].explanation).toBe("");
});

test("saying nothing scores nothing, whatever the AI gives", async () => {
  const exam: Exam = {
    level: "a1",
    parts: [{ ...empty, section: "speaking", questions: [{ ...own, id: "1" }] }],
  };
  jest.mocked(chat).mockResolvedValueOnce({
    marks: [{ id: "1", score: 80, explanation: "", expected: "I am Anna." }],
    overall_feedback: "",
  });
  expect((await markExam(exam, {})).marks[0].score).toBe(0);
});

test.each(grammarLevels)("an exam at %s has its papers, clocks and lengths", async (level) => {
  const { words, minutes } = formats[level];
  const write = (section: string, count: number) => ({
    ...empty,
    section,
    questions: Array.from({ length: count }, () => ({ ...own, id: "same" })),
  });
  const choice = { prompt: "Pick b", options: ["a", "b", "c", "d"], correct_index: 1 };
  const choose = (section: string) => ({ ...empty, section, questions: [{ ...choice, id: "same" }] });
  const parts = [
    ...["grammar", "vocabulary", "reading", "reading", "listening", "listening"].map(choose),
    write("writing", words.length + 1),
    write("speaking", 3),
  ];
  const answer = (written: object[]) =>
    jest.mocked(chat).mockImplementation(async ({ name }) =>
      name === "exam"
        ? { parts: written }
        : { questions: [{ options: choice.options.map((o) => ({ why: "", correct: o === "b" })) }] },
    );
  const minimums = ({ parts }: Exam) =>
    parts.find((p) => p.section === "writing")!.questions.map((q) => q.min_words);

  answer(parts);
  const exam = await writeExam(level, { canSpeak: true });
  expect(minimums(exam)).toEqual(words);
  expect(papersOf(exam)).toEqual(papers.map((sections, i) => ({ sections, minutes: minutes[i] })));
  const weekly = await writeExam(level, { canSpeak: true, weeklyRecord: "" });
  expect(minimums(weekly)).toEqual([formats[level].shortText]);
  expect(papersOf(weekly)).toEqual([{ sections: papers.flat() }]);

  answer(parts.slice(0, -1));
  await expect(writeExam(level, { canSpeak: true })).rejects.toThrow();
  await expect(writeExam(level, { canSpeak: false })).resolves.toBeTruthy();
});

test("an exam above the practised levels completes its own level, and no skill is measured by it", () => {
  const part = { ...empty, section: "speaking" as const, questions: [{ ...own, id: "1" }] };
  const sat = (level: Exam["level"]) => ({
    taken_at: "",
    exam: { level, parts: [part] },
    answers: {},
    marks: [{ id: "1", score: 90, explanation: "", expected: "" }],
    feedback: "",
  });
  expect(passedLevels([sat("c1"), sat("b1")])).toEqual(["b1", "c1"]);
  expect(examCheck(sat("b1"), 1)).toEqual({ at: 1, level: "b1", scores: { speaking: 90 } });
  expect(examCheck(sat("c1"), 1)).toBeUndefined();
});
