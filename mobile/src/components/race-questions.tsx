import * as Haptics from "expo-haptics";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ChoiceTask } from "../core/task";
import { playVerdict } from "../device/sounds";
import { tr } from "../languages/tr";
import { logAnswer } from "../state/app";
import { wordLanguage } from "../state/cards";
import { Text } from "../ui/text";
import { ChoiceQuestion } from "./choice-question";

/** Until the next question. A wrong answer costs the time to see the right one. */
const wait = { right: 450, wrong: 2000 };

type Props = {
  tasks: ChoiceTask[];
  onAnswered: (isRight: boolean) => void;
  /** After the last one was looked at. */
  onEnd: () => void;
};

/** One question after the other, without a button in between. */
export function RaceQuestions({ tasks, onAnswered, onEnd }: Props) {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number>();
  /** A second tap can come before the screen has changed. */
  const answered = useRef(-1);
  const task = tasks.at(index);
  const isRight = chosen === task?.correctIndex;

  const goOn = useEffectEvent(() => {
    setChosen(undefined);
    setIndex(index + 1);
    if (index + 1 === tasks.length) onEnd();
  });
  useEffect(() => {
    if (chosen === undefined) return;
    const timer = setTimeout(() => goOn(), isRight ? wait.right : wait.wrong);
    return () => clearTimeout(timer);
  }, [chosen, index, isRight]);

  if (!task) {
    return (
      <Text variant="heading" center>
        {tr("All answered! Run!")}
      </Text>
    );
  }
  const { question, options, correctIndex, topic, item, explanation } = task;

  function choose(option: number) {
    if (answered.current === index) return;
    answered.current = index;
    const right = option === correctIndex;
    setChosen(option);
    playVerdict(right);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle[right ? "Light" : "Heavy"]);
    logAnswer({
      skill: "words",
      topic,
      item,
      note: explanation,
      question,
      given: options[option],
      correct: options[correctIndex],
      right,
      firstTry: true,
    });
    onAnswered(right);
  }

  return (
    <>
      <ChoiceQuestion
        key={index}
        question={question}
        language={wordLanguage(task)}
        options={options}
        correctIndex={correctIndex}
        chosen={chosen}
        onChoose={choose}
        isSecret
      />
    </>
  );
}
