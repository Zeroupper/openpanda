import { useEffect, useRef, useState, type ReactNode } from "react";
import { Keyboard, View } from "react-native";
import { topics, type Skill } from "../core/answers";
import { checkAnswer, type Grade } from "../core/check-answer";
import { spellNumbers } from "../core/numbers";
import { shuffle } from "../core/shuffle";
import { matchedWords, saidRight, writtenMistakes } from "../core/spoken";
import {
  sentenceTiles,
  type BuildTask,
  type ChoiceTask,
  type SayTask,
  type Task,
  type WriteDownTask,
} from "../core/task";
import { wrongByEar, wrongByMeaning } from "../core/wrong-words";
import { praise, prepare, speak, stopSpeaking } from "../device/speech";
import { tr } from "../languages/tr";
import { logAnswer, useApp } from "../state/app";
import { saveFirstTry } from "../state/cards";
import { Button } from "../ui/button";
import { Card, Fill, Row } from "../ui/card";
import { FeedbackCard } from "../ui/feedback";
import { SpeakButton } from "../ui/icon";
import { ProgressBar } from "../ui/progress";
import { Bottom, Screen } from "../ui/screen";
import { Input, Text } from "../ui/text";
import { useTheme } from "../ui/theme";
import { ChoiceQuestion } from "./choice-question";
import { MicButton } from "./mic-button";
import { MicNote } from "./mic-note";
import { Recording } from "./recording";
import { Correction, SentenceBuilder } from "./sentence-builder";
import { useSpeech } from "./use-speech";
import { WordFeedback, WordQuestion } from "./word-question";
import { Example } from "./example";
import { Meaning, Words } from "./words";

/** What the learner did with a task. */
type Result = { grade: Grade; question: string; given: string; correct: string; note?: string };

type Props = {
  skill: Skill;
  tasks: Task[];
  /** Same task objects, so first-try scores survive leaving a lesson. */
  resume?: { queue: Task[]; index: number; right: Task[] };
  /** The answers are known, so nothing counts as a first try. */
  isReplay?: boolean;
  /** To see what the learner knows: they can pass, and nothing comes back. */
  isTest?: boolean;
  /** Stays above the task. */
  top?: ReactNode;
  /** Not for one that came back. */
  onAnswered?: (isRight: boolean) => void;
  /** Gets the ones right first time. */
  onDone: (right: Task[]) => void;
};

function spokenIn(task: Task): string[] {
  if (task.kind === "choice") return [];
  return [task.kind === "word" ? task.prompt.word.target : task.sentence];
}

/** Asks the tasks one at a time and logs every answer. One that goes wrong
 * comes back once at the end. */
export function TaskRunner(props: Props) {
  const { skill, tasks, isReplay = false, isTest = false, top, onAnswered, onDone } = props;
  const [queue, setQueue] = useState(props.resume?.queue ?? tasks);
  const [right, setRight] = useState<Task[]>(props.resume?.right ?? []);
  const [index, setIndex] = useState(props.resume?.index ?? 0);
  const [result, setResult] = useState<Result | null>(null);
  const task = queue[index];
  const isRepeat = index >= tasks.length;
  const firstTry = !isRepeat && !isReplay;
  /** The tasks answered and left. A second tap can come before the screen has
   * changed. */
  const answered = useRef(-1);
  const left = useRef(-1);

  useEffect(() => stopSpeaking, []);
  useEffect(() => {
    const [now, ...soon] = queue.slice(index, index + 3);
    const tiles = now.kind === "build" ? sentenceTiles(now.sentence) : [];
    prepare([now, ...soon].flatMap(spokenIn).concat(tiles));
  }, [queue, index]);

  /** One that comes back is not done yet, so the total stays the same. */
  const done = tasks.length - (queue.length - index - (result ? 1 : 0));

  function answer({ grade, note = "", ...given }: Result) {
    if (answered.current === index) return;
    answered.current = index;
    const isRight = grade !== "wrong";
    setResult({ grade, ...given });
    if (!isRepeat) onAnswered?.(isRight);
    if (isRight) {
      if (!isRepeat) setRight([...right, task]);
      if (task.kind === "build" || task.kind === "writeDown") speak(task.sentence);
      else praise();
    } else if (!isRepeat && !isTest) {
      setQueue([...queue, task]);
    }
    const { topic, item, card } = task;
    if (card && firstTry) saveFirstTry(card, grade);
    logAnswer({ skill: task.skill ?? skill, topic, item, note, ...given, right: isRight, firstTry });
  }

  function next() {
    if (left.current === index) return;
    left.current = index;
    stopSpeaking();
    if (index + 1 === queue.length) return onDone(right);
    setIndex(index + 1);
    setResult(null);
  }

  const shared = { result, isTest, onAnswer: answer, onNext: next };
  return (
    <Screen
      scrollKey={index}
      top={
        <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 8 }}>
          <Row>
            <Fill>
              <ProgressBar value={done / tasks.length} />
            </Fill>
            <Text>
              {done} / {tasks.length}
            </Text>
          </Row>
          {top}
        </View>
      }
    >
      {task.kind === "choice" ? (
        <Choice key={index} task={task} {...shared} />
      ) : task.kind === "build" ? (
        <Build key={index} task={task} {...shared} />
      ) : task.kind === "writeDown" ? (
        <WriteDown key={index} task={task} {...shared} />
      ) : task.kind === "say" ? (
        <Say key={index} task={task} {...shared} />
      ) : (
        <WordQuestion
          key={index}
          prompt={task.prompt}
          isTyped={isTest}
          onSubmit={(given) => {
            const { accepted, answerLanguage, question, answer: correct } = task.prompt;
            const { knows } = useApp.getState().book;
            const grade = checkAnswer(given, accepted, answerLanguage, knows);
            answer({ grade, question, given: given.trim(), correct });
          }}
          feedback={
            result && (
              <WordFeedback
                prompt={task.prompt}
                given={result.given}
                grade={result.grade}
                onNext={next}
              />
            )
          }
        />
      )}
    </Screen>
  );
}

type TaskProps<T> = {
  task: T;
  result: Result | null;
  isTest: boolean;
  onAnswer: (result: Result) => void;
  onNext: () => void;
};

function Choice({ task, result, isTest, onAnswer, onNext }: TaskProps<ChoiceTask>) {
  const [chosen, setChosen] = useState<number>();
  const { question, options, correctIndex, explanation, passage, word } = task;
  const choose = (i: number) => {
    setChosen(i);
    onAnswer({
      grade: i === correctIndex ? "correct" : "wrong",
      question,
      given: options[i] ?? "",
      correct: options[correctIndex],
      note: explanation,
    });
  };
  return (
    <>
      {passage && (
        <Card>
          <Text variant="large">{passage}</Text>
        </Card>
      )}
      <ChoiceQuestion
        question={question}
        options={options}
        correctIndex={correctIndex}
        chosen={chosen}
        onChoose={choose}
        isWord={word !== undefined}
        isSpoken={word?.target === question}
        isSecret={isTest || task.topic.startsWith(topics.word)}
      />
      {isTest && !result && <Pass onPress={() => choose(unknown)} />}
      {result && (
        <Verdict result={result} onNext={onNext}>
          {chosen !== undefined && options[chosen] && chosen !== correctIndex && task.why && (
            <Reason option={options[chosen]} why={task.why[chosen]} />
          )}
          {task.why ? (
            <Reason option={options[correctIndex]} why={explanation} />
          ) : (
            <Words isKnown>{explanation}</Words>
          )}
          {word && <Example word={word} />}
        </Verdict>
      )}
    </>
  );
}

/** The choice of someone who does not know. */
const unknown = -1;

const Pass = ({ onPress }: { onPress: () => void }) => (
  <Bottom>
    <Button kind="outlined" label={tr("I don't know")} onPress={onPress} />
  </Bottom>
);

const Reason = ({ option, why }: { option: string; why: string }) => (
  <View>
    <Words weight={800}>{option}</Words>
    <Words isKnown>{why}</Words>
  </View>
);

function wrongFor(sentence: string, byEar: boolean): string[] {
  const { book, course, level } = useApp.getState();
  const source = { book, language: course.target };
  if (!byEar) return wrongByMeaning(sentence, source);
  const others = course.content().speakingSentences.filter((s) => s.level === level);
  return wrongByEar(sentence, others.map((s) => s.text), source);
}

function Build({ task, result, isTest, onAnswer, onNext }: TaskProps<BuildTask>) {
  const { sentence, meaning } = task;
  const [tiles] = useState(() => {
    const wrong = task.wrong?.length ? task.wrong : wrongFor(sentence, !meaning);
    return shuffle([...sentenceTiles(sentence), ...wrong]);
  });
  const [picked, setPicked] = useState<number[]>([]);
  const target = useApp((s) => s.course.target);

  useEffect(() => {
    if (!meaning) speak(sentence);
  }, [meaning, sentence]);

  function check() {
    const given = picked.map((i) => tiles[i]).join(" ");
    const wanted = sentenceTiles(sentence).join(" ");
    onAnswer({
      grade: given.toLowerCase() === wanted.toLowerCase() ? "correct" : "wrong",
      question: meaning || tr("Listen and build"),
      given,
      correct: sentence,
    });
  }

  return (
    <>
      <Words variant="large">
        {meaning ? tr("Say this in {0}", tr(target.name)) : tr("Listen, then build the sentence")}
      </Words>
      {meaning ? (
        <Text variant="heading">{meaning}</Text>
      ) : (
        <Button
          hue="blue"
          icon="volume-up"
          label={tr("Listen again")}
          onPress={() => speak(sentence)}
        />
      )}
      <SentenceBuilder
        tiles={tiles}
        picked={picked}
        onChange={result ? undefined : setPicked}
        answer={result?.grade === "wrong" ? sentenceTiles(sentence) : undefined}
      />
      {result ? (
        <Verdict result={result} onNext={onNext}>
          <Solution
            sentence={sentence}
            meaning={meaning}
            built={result.grade === "correct" ? undefined : picked.map((i) => tiles[i])}
          />
        </Verdict>
      ) : (
        <Bottom>
          <Button label={tr("Check")} disabled={picked.length === 0} onPress={check} />
          {isTest && picked.length === 0 && (
            <Button kind="outlined" label={tr("I don't know")} onPress={check} />
          )}
        </Bottom>
      )}
    </>
  );
}

function WriteDown({ task: { sentence }, result, onAnswer, onNext }: TaskProps<WriteDownTask>) {
  const [plays, setPlays] = useState(0);
  const [text, setText] = useState("");
  const target = useApp((s) => s.course.target);

  function check() {
    Keyboard.dismiss();
    const given = spellNumbers(text.trim(), target, sentence);
    const mistakes = writtenMistakes(given, sentence);
    const isSlip = mistakes === 1 && sentenceTiles(sentence).length >= 5;
    onAnswer({
      grade: mistakes === 0 ? "correct" : isSlip ? "almost" : "wrong",
      question: tr("Write down what you hear"),
      given,
      correct: sentence,
    });
  }

  return (
    <>
      <Words variant="large">{tr("Write down what you hear")}</Words>
      {!result && <Recording text={sentence} plays={plays} onPlay={() => setPlays(plays + 1)} />}
      <Input
        multiline
        value={text}
        editable={!result}
        onChangeText={setText}
        placeholder={tr("Write the whole sentence")}
        // The keyboard would write it for them.
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        style={{ minHeight: 90, textAlignVertical: "top" }}
      />
      {result ? (
        <Verdict result={result} onNext={onNext}>
          <Solution
            sentence={sentence}
            built={result.grade === "correct" ? undefined : sentenceTiles(result.given)}
          />
        </Verdict>
      ) : (
        <Bottom>
          {text.trim() ? (
            <Button label={tr("Check")} onPress={check} />
          ) : (
            <Button kind="outlined" label={tr("I don't know")} onPress={check} />
          )}
        </Bottom>
      )}
    </>
  );
}

/** What the sentence means. The sentence itself is on the screen already, so it
 * only comes back to correct what was `built`. */
function Solution(props: { sentence: string; meaning?: string; built?: string[] }) {
  const { sentence, meaning, built } = props;
  const known = (
    <Meaning
      phrase={sentence}
      meaning={meaning || undefined}
      fallback={built ? undefined : sentence}
    />
  );
  return built ? (
    <>
      <Correction sentence={sentence} built={built} />
      {known}
    </>
  ) : (
    <Row gap={4}>
      {known}
      <SpeakButton text={sentence} />
    </Row>
  );
}

/** Recognition mishears, so the first miss is free. */
const triesToSay = 2;

function Say({ task: { sentence }, result, onAnswer, onNext }: TaskProps<SayTask>) {
  const { verdicts } = useTheme();
  const [misses, setMisses] = useState(0);
  const { heard, listening, available, toggle } = useSpeech(sentence, (said) => {
    if (!said) return;
    const right = saidRight(said, sentence);
    if (!right && misses + 1 < triesToSay) return setMisses(misses + 1);
    onAnswer({
      grade: right ? "correct" : "wrong",
      question: tr("Say it out loud"),
      given: said,
      correct: sentence,
    });
  });
  const matched = matchedWords(heard, sentence);
  return (
    <>
      <Words variant="large">{tr("Say it out loud:")}</Words>
      <Text isSecret size={26} weight={700}>
        {sentence.split(/\s+/).map((word, i) => (
          <Text
            key={i}
            isSecret
            size={26}
            weight={700}
            color={matched[i] ? verdicts.correct.text : undefined}
          >
            {word}{" "}
          </Text>
        ))}
      </Text>
      {heard !== "" && (
        <Text>
          {tr("I heard:")} “{heard}”
        </Text>
      )}
      {result ? (
        <Verdict result={result} onNext={onNext}>
          <Solution sentence={sentence} />
        </Verdict>
      ) : (
        <Bottom>
          {misses > 0 && !listening && (
            <Text center>{tr("Not a match. Try again. (Attempt {0})", misses)}</Text>
          )}
          <MicNote />
          <MicButton listening={listening} disabled={!available} onPress={toggle} />
          <Text variant="small" center>
            {listening ? tr("Speak now… tap when you are done") : tr("Tap the microphone")}
          </Text>
          {!listening && (
            <Button kind="text" label={tr("I can’t speak now")} onPress={onNext} />
          )}
        </Bottom>
      )}
    </>
  );
}

function Verdict({
  result,
  onNext,
  children,
}: {
  result: Result;
  onNext: () => void;
  children: React.ReactNode;
}) {
  const title = {
    correct: tr("Correct!"),
    almost: tr("Almost! Look closely"),
    wrong: tr("Not quite"),
  }[result.grade];
  return (
    <FeedbackCard
      verdict={result.grade}
      title={title}
      button={tr("Next")}
      onNext={onNext}
    >
      <View style={{ gap: 10 }}>{children}</View>
    </FeedbackCard>
  );
}
