import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { RoundResult } from "../../components/round-result";
import { Rules } from "../../components/rule";
import { leaveTask } from "../../components/task-end";
import { TaskRunner } from "../../components/task-runner";
import { isLearned, toLearn, topics } from "../../core/answers";
import { topicsLeft } from "../../core/grammar-path";
import { grammarRoundSize, type Task } from "../../core/task";
import { tr } from "../../languages/tr";
import { fixMistakes, useApp } from "../../state/app";
import { finishExercise } from "../../state/exercise";
import { grammarRound } from "../../state/lesson";
import { Button } from "../../ui/button";
import { Bottom, Screen } from "../../ui/screen";
import { Text } from "../../ui/text";

type Step =
  { is: "rule" } | { is: "round"; tasks: Task[] } | { is: "result"; right: number; total: number };

export default function GrammarLessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { grammar, finishedLessons, level } = useApp();
  const lesson = grammar.find((l) => l.id === id);
  const next = topicsLeft(grammar, finishedLessons, level).find((l) => l.id !== id);
  const [step, setStep] = useState<Step>({ is: "rule" });
  if (!lesson) return null;

  const practise = () => setStep({ is: "round", tasks: grammarRound(lesson, grammarRoundSize) });
  return (
    <>
      <Stack.Screen options={{ title: lesson.title }} />
      {step.is === "rule" ? (
        <Screen>
          <Rules sections={lesson.sections} />
          <Bottom>
            <Button label={tr("Practise")} onPress={practise} />
          </Bottom>
        </Screen>
      ) : step.is === "round" ? (
        <TaskRunner
          skill="grammar"
          tasks={step.tasks}
          onDone={(right) => {
            setStep({ is: "result", right: right.length, total: step.tasks.length });
            const learned = isLearned(right.length, step.tasks.length);
            if (learned) fixMistakes((a) => a.topic === topics.grammar + lesson.id);
            finishExercise("grammar", learned ? lesson.id : undefined);
          }}
        />
      ) : (
        <Screen>
          <RoundResult right={step.right} total={step.total} />
          {isLearned(step.right, step.total) ? (
            <Bottom>
              {next && (
                <Button
                  label={tr("Next topic: {0}", next.title)}
                  onPress={() =>
                    router.replace({ pathname: "/grammar/[id]", params: { id: next.id } })
                  }
                />
              )}
              <Button kind="outlined" label={tr("Finish")} onPress={leaveTask} />
            </Bottom>
          ) : (
            <>
              <Text center>
                {tr("You need {0} right first time to finish this topic.", toLearn(step.total))}
              </Text>
              <Bottom>
                <Button label={tr("Try again")} onPress={practise} />
                <Button kind="outlined" label={tr("Finish")} onPress={leaveTask} />
              </Bottom>
            </>
          )}
        </Screen>
      )}
    </>
  );
}
