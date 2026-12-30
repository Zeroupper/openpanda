import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { markExam, writeExam } from "../ai/exam";
import { useConfirmLeave } from "../components/confirm";
import { ExamPaper } from "../components/exam-paper";
import { ExamResult } from "../components/exam-result";
import { useRequest } from "../components/use-request";
import { isRight, type Exam, type ExamAttempt } from "../core/exam";
import { levels } from "../core/level";
import { saveExam } from "../data/settings";
import { canListen, mayListen } from "../device/microphone";
import { stopSpeaking } from "../device/speech";
import { tr } from "../languages/tr";
import { logAnswer, useApp } from "../state/app";
import { pastExams, startedExam, type ExamChoice } from "../state/exams";
import { finishExercise } from "../state/exercise";
import { sharedOr } from "../state/shared-tasks";
import { learnerRecord } from "../state/week";
import { Button } from "../ui/button";
import { ErrorBox } from "../ui/feedback";
import { Bottom, Screen } from "../ui/screen";
import { Text } from "../ui/text";

type Params = {
  /** When a past exam was taken, to see it again. */
  taken?: string;
};

export default function SitExam() {
  const { taken } = useLocalSearchParams<Params>();
  const [choice, setChoice] = useState(startedExam.get);
  const [exam, setExam] = useState<Exam>();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [attempt, setAttempt] = useState<ExamAttempt | undefined>(() =>
    pastExams().find((e) => e.taken_at === taken),
  );
  const request = useRequest();
  useConfirmLeave(exam !== undefined);

  const write = ({ level, isWeekly }: ExamChoice) =>
    request.run(
      async (signal) => {
        if (isWeekly) {
          const own = { canSpeak: await mayListen(), weeklyRecord: learnerRecord() };
          return writeExam(level, own, signal);
        }
        // Whole, for others: only this phone may not be able to listen.
        const write = (s: AbortSignal) => writeExam(level, { canSpeak: true }, s);
        const [paper, canSpeak] = await Promise.all([
          sharedOr("exam", level, write, signal),
          canListen(),
        ]);
        const parts = paper.parts.filter((p) => canSpeak || p.section !== "speaking");
        return { ...paper, parts };
      },
      setExam,
    );
  useEffect(() => {
    startedExam.set(undefined);
    if (choice) write(choice);
    return stopSpeaking;
    // Once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** With new questions: the answers to these have been shown. */
  function again({ level, isWeekly }: Exam) {
    setChoice({ level, isWeekly });
    setAnswers({});
    setPlays({});
    setAttempt(undefined);
    write({ level, isWeekly });
  }

  function submit(paper: Exam) {
    request.run(
      (signal) => markExam(paper, answers, signal),
      ({ marks, feedback }) => {
        const marked: ExamAttempt = {
          taken_at: new Date().toISOString(),
          exam: paper,
          answers,
          marks,
          feedback,
        };
        setExam(undefined);
        setAttempt(marked);
        saveExam(useApp.getState().db, marked.taken_at, JSON.stringify(marked));
        logMarks(marked);
        finishExercise("exam");
      },
    );
  }

  if (!attempt && !choice) return <Redirect href="/exam" />;

  const title = attempt
    ? tr("Result")
    : choice?.isWeekly
      ? tr("Weekly test")
      : exam
        ? tr("{0} exam", exam.level.toUpperCase())
        : tr("Level exam");
  return (
    <>
      <Stack.Screen options={{ title }} />
      {attempt ? (
        <ExamResult attempt={attempt} onAgain={() => again(attempt.exam)} />
      ) : exam && !request.busy && !request.error ? (
        <ExamPaper
          exam={exam}
          answers={answers}
          onAnswer={(id, answer) => setAnswers({ ...answers, [id]: answer })}
          plays={plays}
          onPlay={(passage) => setPlays({ ...plays, [passage]: (plays[passage] ?? 0) + 1 })}
          onSubmit={() => submit(exam)}
        />
      ) : request.error ? (
        <Screen>
          <ErrorBox message={request.error} />
          <Bottom>
            <Button label={tr("Try again")} onPress={() => (exam ? submit(exam) : write(choice!))} />
          </Bottom>
        </Screen>
      ) : exam ? (
        <Busy
          title={choice?.isWeekly ? tr("Marking your test…") : tr("Marking your exam…")}
          about={tr("The AI is checking your answers and explaining the mistakes.")}
        />
      ) : (
        <Busy
          title={choice?.isWeekly ? tr("Creating your test…") : tr("Creating your exam…")}
          about={tr("The AI is writing the questions. This can take half a minute.")}
        />
      )}
    </>
  );
}

/** Mistakes come up again in lessons, so not those from above their levels. */
function logMarks({ exam, answers, marks }: ExamAttempt) {
  const isPractised = levels.some((l) => l === exam.level);
  const markOf = new Map(marks.map((m) => [m.id, m]));
  for (const { section, questions } of exam.parts) {
    for (const { id, prompt } of questions) {
      const mark = markOf.get(id);
      if (!mark || (!isPractised && !isRight(mark))) continue;
      logAnswer({
        skill: "exam",
        topic: `exam:${section}`,
        question: prompt,
        given: answers[id] ?? "",
        correct: mark.expected,
        note: mark.explanation,
        right: isRight(mark),
        firstTry: true,
      });
    }
  }
}

const Busy = ({ title, about }: { title: string; about: string }) => (
  <View style={{ flex: 1, justifyContent: "center", padding: 32, gap: 16 }}>
    <ActivityIndicator size="large" />
    <Text variant="title" center>
      {title}
    </Text>
    <Text center>{about}</Text>
  </View>
);
