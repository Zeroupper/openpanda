import { useEffect, useEffectEvent, useRef, useState } from "react";
import { View } from "react-native";
import {
  formats,
  papersOf,
  type Exam,
  type ExamPart,
  type ExamQuestion,
  type Section,
} from "../core/exam";
import { stopSpeaking } from "../device/speech";
import { tr, trTarget } from "../languages/tr";
import { useApp } from "../state/app";
import { Button } from "../ui/button";
import { Card, Divider, Fill, Row } from "../ui/card";
import { Icon } from "../ui/icon";
import { Radio } from "../ui/radio";
import { Bottom, Screen } from "../ui/screen";
import { Input, Text } from "../ui/text";
import { useTheme } from "../ui/theme";
import { closeConfirm, confirm } from "./confirm";
import { Dictionary } from "./dictionary";
import { sectionLabel } from "./exam-result";
import { MicButton } from "./mic-button";
import { maxPlays, Recording } from "./recording";
import { useShuffled } from "./use-shuffled";
import { useSpeech } from "./use-speech";
import { WordCounter } from "./word-counter";
import { Words } from "./words";

type Answers = Record<string, string>;

type Props = {
  exam: Exam;
  answers: Answers;
  onAnswer: (id: string, answer: string) => void;
  /** How often each recording was played, by its text. */
  plays: Record<string, number>;
  onPlay: (passage: string) => void;
  onSubmit: () => void;
};

/** What the exam says, in the language of its instructions. */
const sayingOf = ({ level }: Exam) => (formats[level].isAdvanced ? trTarget : tr);

/** Sitting the exam, one paper after another. */
export function ExamPaper({ onSubmit, ...props }: Props) {
  const { exam } = props;
  const papers = papersOf(exam);
  const [index, setIndex] = useState(0);
  const [deadline, setDeadline] = useState<number>();
  const { sections, minutes } = papers[index];
  const isLast = index === papers.length - 1;

  function goOn() {
    if (isLast) return onSubmit();
    setIndex(index + 1);
    setDeadline(undefined);
  }

  if (minutes && !deadline) {
    return (
      <PaperIntro
        key={index}
        exam={exam}
        sections={sections}
        minutes={minutes}
        place={`${index + 1}/${papers.length}`}
        onStart={() => setDeadline(Date.now() + minutes * 60_000)}
      />
    );
  }
  return (
    <Paper
      key={index}
      {...props}
      pages={sections}
      deadline={deadline}
      isLast={isLast}
      onDone={goOn}
    />
  );
}

type PaperIntroProps = {
  exam: Exam;
  sections: Section[];
  minutes: number;
  place: string;
  onStart: () => void;
};

/** How the next paper works. The clock waits for the start. */
function PaperIntro({ exam, sections, minutes, place, onStart }: PaperIntroProps) {
  const say = sayingOf(exam);
  const questions = exam.parts.filter((p) => sections.includes(p.section)).flatMap((p) => p.questions);
  const has = (section: Section) => sections.includes(section);
  return (
    <Screen>
      <Text variant="heading">{place}</Text>
      <Text variant="headline">{sections.map((s) => sectionLabel(s, say)).join(", ")}</Text>
      <Card style={{ gap: 12 }}>
        <Row gap={8}>
          <Icon name="timer" />
          <Text variant="title">{say("{0} minutes", minutes)}</Text>
        </Row>
        <Words>{say("Questions: {0}", questions.length)}</Words>
        {has("listening") && <Words>{say("Read the questions first, then listen.")}</Words>}
        {has("writing") && <Words>{say("A text that is too short loses points.")}</Words>}
        {has("writing") && formats[exam.level].isAdvanced && (
          <Words>{say("You can look up words in the dictionary at the bottom.")}</Words>
        )}
        {has("speaking") && <Words>{say("Answer out loud.")}</Words>}
        <Words>{say("When the time is up, the part closes. You can’t go back to it.")}</Words>
      </Card>
      <Bottom>
        <Button icon="play-arrow" label={say("Start")} onPress={onStart} />
      </Bottom>
    </Screen>
  );
}

type PaperProps = Omit<Props, "onSubmit"> & {
  pages: Section[];
  deadline?: number;
  isLast: boolean;
  onDone: () => void;
};

/** One section per page. */
function Paper(props: PaperProps) {
  const { exam, answers, onAnswer, plays, onPlay, pages, deadline, isLast, onDone } = props;
  const theme = useTheme();
  const say = sayingOf(exam);
  const [step, setStep] = useState(0);
  const isClosed = useRef(false);
  const partsOn = (page: Section) => exam.parts.filter((p) => p.section === page);
  const parts = partsOn(pages[step]);
  const questions = parts.flatMap((p) => p.questions);
  const choices = questions.filter((q) => q.options.length > 0);

  function goTo(next: number) {
    stopSpeaking();
    setStep(next);
  }

  /** Once: the time can run out while it is being handed in. */
  function close() {
    if (isClosed.current) return;
    isClosed.current = true;
    closeConfirm();
    stopSpeaking();
    onDone();
  }

  async function handIn() {
    const blank = pages
      .flatMap(partsOn)
      .flatMap((p) => p.questions)
      .filter((q) => !answers[q.id]?.trim()).length;
    const sure =
      blank === 0 ||
      (await confirm({
        title: say("Submit anyway?"),
        message: say("Unanswered questions: {0}. Blank answers score 0.", blank),
        yes: say("Submit"),
        no: say("Back"),
      }));
    if (sure) close();
  }

  return (
    <Screen
      scrollKey={step}
      top={
        <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 6 }}>
          <Row gap={4}>
            {pages.map((page, i) => (
              <View
                key={page}
                style={{
                  flex: 1,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: i <= step ? theme.progress : theme.field,
                }}
              />
            ))}
          </Row>
          <Row>
            <Fill>
              <Text variant="heading">
                {pages.length > 1 && `${step + 1}/${pages.length} — `}
                {sectionLabel(pages[step], say)}
              </Text>
            </Fill>
            {deadline && <Clock deadline={deadline} onOver={close} />}
          </Row>
          {choices.length > 0 && (
            <Text>
              {say("{0}/{1} answered", choices.filter((q) => answers[q.id]).length, choices.length)}
            </Text>
          )}
        </View>
      }
    >
      <Bottom>
        <Row>
          {step > 0 && (
            <Fill>
              <Button kind="outlined" label={say("Back")} onPress={() => goTo(step - 1)} />
            </Fill>
          )}
          <Fill>
            {step < pages.length - 1 ? (
              <Button label={say("Next")} onPress={() => goTo(step + 1)} />
            ) : (
              <Button
                icon="check"
                label={isLast ? say("Submit") : say("Finish this part")}
                onPress={handIn}
              />
            )}
          </Fill>
        </Row>
      </Bottom>
      {parts.map((part, i) => (
        <View key={i} style={{ gap: 14 }}>
          {i > 0 && <Divider />}
          <PartIntro
            exam={exam}
            part={part}
            number={parts.length > 1 ? i + 1 : undefined}
            plays={plays[part.passage] ?? 0}
            onPlay={() => onPlay(part.passage)}
          />
          {part.questions.map((q) => (
            <Question
              key={q.id}
              exam={exam}
              question={q}
              // Numbered across the page, not per text.
              number={questions.indexOf(q) + 1}
              section={part.section}
              answer={answers[q.id] ?? ""}
              onAnswer={(answer) => onAnswer(q.id, answer)}
            />
          ))}
        </View>
      ))}
      {pages[step] === "writing" && formats[exam.level].isAdvanced && <Dictionary say={say} />}
    </Screen>
  );
}

/** The time left. It also runs while the app is in the background. */
function Clock({ deadline, onOver }: { deadline: number; onOver: () => void }) {
  const { verdicts } = useTheme();
  const [now, setNow] = useState(Date.now);
  const over = useEffectEvent(onOver);
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= deadline) over();
    }, 500);
    return () => clearInterval(timer);
  }, [deadline]);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return (
    <Text variant="heading" color={seconds <= 60 ? verdicts.wrong.text : undefined}>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </Text>
  );
}

type IntroProps = { exam: Exam; part: ExamPart; number?: number; plays: number; onPlay: () => void };

function PartIntro({ exam, part, number, plays, onPlay }: IntroProps) {
  const say = sayingOf(exam);
  const { rate, isAdvanced } = formats[exam.level];
  const listening = part.section === "listening";
  return (
    <View style={{ gap: 8 }}>
      {number && (
        <Text variant="title">
          {listening ? say("Recording {0}", number) : say("Text {0}", number)}
        </Text>
      )}
      {part.instructions !== "" && <Words isKnown={!isAdvanced}>{part.instructions}</Words>}
      {part.passage !== "" &&
        (listening ? (
          // What is said is never shown.
          <Card style={{ gap: 12 }}>
            <Words>{say("You can listen {0} times.", maxPlays)}</Words>
            <Recording text={part.passage} plays={plays} onPlay={onPlay} rate={rate} say={say} />
          </Card>
        ) : (
          <Card style={{ gap: 8 }}>
            {part.passage_title !== "" && <Text isSecret variant="title">{part.passage_title}</Text>}
            <Text isSecret variant="large">{part.passage}</Text>
          </Card>
        ))}
    </View>
  );
}

type QuestionProps = {
  exam: Exam;
  question: ExamQuestion;
  number: number;
  section: Section;
  answer: string;
  onAnswer: (answer: string) => void;
};

function Question({ exam, question, number, section, answer, onAnswer }: QuestionProps) {
  const say = sayingOf(exam);
  const language = say(useApp((s) => s.course).target.name);
  const shuffled = useShuffled(question.options);
  return (
    <Card>
      {section === "writing" && formats[exam.level].isAdvanced ? (
        <Words variant="label" style={{ marginBottom: 8 }}>{`${number}. ${question.prompt}`}</Words>
      ) : (
        <Text isSecret variant="label" style={{ marginBottom: 8 }}>
          {number}. {question.prompt}
        </Text>
      )}
      {shuffled.map(({ option }) => (
        <Radio
          key={option}
          label={option}
          selected={answer === option}
          onPress={() => onAnswer(option)}
        />
      ))}
      {section === "speaking" && <SpokenAnswer say={say} answer={answer} onAnswer={onAnswer} />}
      {section === "writing" && (
        <>
          <Input
            multiline
            value={answer}
            onChangeText={onAnswer}
            placeholder={say("Write your answer in {0}…", language)}
            size={18}
            style={{ minHeight: 110, textAlignVertical: "top" }}
          />
          <WordCounter text={answer} minimum={question.min_words ?? 0} say={say} />
        </>
      )}
    </Card>
  );
}

/** What was heard is shown, so that it can be said again if it went wrong. */
function SpokenAnswer({
  say,
  answer,
  onAnswer,
}: Pick<QuestionProps, "answer" | "onAnswer"> & { say: typeof tr }) {
  const { heard, listening, available, toggle } = useSpeech("");
  // Right away: the learner may go on before the microphone is off.
  useEffect(() => {
    if (heard) onAnswer(heard);
    // Only something new that was heard changes the answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heard]);
  return (
    <View style={{ gap: 12 }}>
      {answer !== "" && <Text variant="large">{`“${answer}”`}</Text>}
      <MicButton listening={listening} disabled={!available} onPress={toggle} />
      <Text variant="small" center>
        {listening
          ? say("Speak now… tap when you are done")
          : answer
            ? say("Tap to say it again")
            : say("Tap the microphone")}
      </Text>
    </View>
  );
}
