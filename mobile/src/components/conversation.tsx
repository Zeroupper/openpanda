import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { answerTalk } from "../ai/talk";
import type { Level } from "../core/level";
import { talkSeconds, type Talk, type TalkLine } from "../core/talk";
import type { Place } from "../core/translate";
import { keepAwake } from "../device/keep-awake";
import { speak, stopSpeaking } from "../device/speech";
import { tr } from "../languages/tr";
import { showWord } from "../state/shown-word";
import { Button } from "../ui/button";
import { Card, Fill, Row } from "../ui/card";
import { ErrorBox } from "../ui/feedback";
import { IconButton } from "../ui/icon";
import { ProgressBar } from "../ui/progress";
import { Bottom, Screen, useScrollToEnd } from "../ui/screen";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";
import { MicButton } from "./mic-button";
import { useRequest } from "./use-request";
import { useSpeech } from "./use-speech";
import { Words } from "./words";

/** After this many silences in a row the learner turns the microphone on. */
const maxSilences = 3;
// Keep the full thinking pause for beginners. Other exercises keep the default.
const pauseMs = { a1: 2500, a2: 1800, b1: 1400 };

const secondsUntil = (at: number) => Math.max(0, Math.ceil((at - Date.now()) / 1000));

function useSecondsUntil(at: number) {
  const [left, setLeft] = useState(() => secondsUntil(at));
  useEffect(() => {
    const timer = setInterval(() => setLeft(secondsUntil(at)), 500);
    return () => clearInterval(timer);
  }, [at]);
  return left;
}

type Props = {
  talk: Talk;
  level: Level;
  /** Gets everything that was said. */
  onDone: (lines: TalkLine[]) => void;
};

/** Talking in turns: the microphone goes on when the partner has spoken, and
 * what was heard is answered. It ends when the partner says goodbye or the time
 * is up. */
export function Conversation({ talk, level, onDone }: Props) {
  const [lines, setLines] = useState<TalkLine[]>([{ by: "partner", text: talk.opening }]);
  const [isOver, setIsOver] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(true);
  const [silences, setSilences] = useState(0);
  /** Goes up whenever it is the learner's turn. */
  const [turn, setTurn] = useState(0);
  const [endsAt] = useState(() => Date.now() + talkSeconds * 1000);
  const left = useSecondsUntil(endsAt);
  const isFinished = useRef(false);
  const request = useRequest();
  const { heard, listening, available, toggle, reset } = useSpeech(
    "",
    (text, lastWordAt) => {
      if (text) {
        setSilences(0);
        answer([...lines, { by: "learner", text }], lastWordAt);
      } else {
        setSilences(silences + 1);
        setTurn(turn + 1);
      }
    },
    pauseMs[level],
  );
  const all: TalkLine[] = listening && heard ? [...lines, { by: "learner", text: heard }] : lines;

  function finish() {
    if (isFinished.current) return;
    isFinished.current = true;
    onDone(all);
  }

  function answer(said: TalkLine[], lastWordAt?: number) {
    const sent = performance.now();
    setLines(said);
    request.run(
      (signal) => answerTalk(talk, said, level, secondsUntil(endsAt), signal),
      (reply) => {
        setIsOver(reply.isOver);
        setLines([...said, { by: "partner", text: reply.say }]);
        const received = performance.now();
        say(reply.say, () => {
          if (!__DEV__ || lastWordAt === undefined) return;
          const started = performance.now();
          console.debug("Talk turn (ms)", {
            recognition: Math.round(sent - lastWordAt),
            reply: Math.round(received - sent),
            playbackStart: Math.round(started - received),
            total: Math.round(started - lastWordAt),
          });
        });
      },
    );
  }

  function say(text: string, onStart?: () => void) {
    setIsSpeaking(true);
    speak(text, {
      onStart,
      onDone: () => {
        setIsSpeaking(false);
        setTurn((t) => t + 1);
      },
    });
  }

  /** The learner goes on by tapping the microphone. Not while the partner
   * thinks, or its answer would talk over the translation. */
  function lookUp(place: Place) {
    if (isOver || request.busy) return;
    showWord(place);
    stopSpeaking();
    reset();
    setIsSpeaking(false);
  }

  const isIdle = !listening && !isSpeaking && !request.busy;

  useEffect(() => {
    const allowSleep = keepAwake();
    return () => {
      allowSleep();
      stopSpeaking();
    };
  }, []);

  // Each of these answers one event, with what is on the screen at that moment.
  /* eslint-disable react-hooks/exhaustive-deps */
  useEffect(() => {
    say(talk.opening);
  }, [talk.opening]);
  useEffect(() => {
    if (turn === 0 || listening) return;
    if (isOver || secondsUntil(endsAt) === 0) finish();
    else if (silences < maxSilences) toggle();
  }, [turn]);
  useEffect(() => {
    if (left > 0) return;
    // What is being said still gets its answer, which is a goodbye.
    if (listening) toggle();
    else if (isIdle) finish();
  }, [left, isIdle]);
  /* eslint-enable react-hooks/exhaustive-deps */

  return (
    <Screen
      top={
        <Row style={{ paddingHorizontal: 20, paddingTop: 12 }}>
          <Fill>
            <ProgressBar value={left / talkSeconds} />
          </Fill>
          <Text>{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</Text>
        </Row>
      }
    >
      <Words isKnown onLongPress={lookUp}>
        {talk.situation}
      </Words>
      <Lines
        lines={all}
        onReplay={listening || request.busy || request.error ? undefined : say}
        onLookUp={lookUp}
      />
      <Bottom>
        {request.error ? (
          <>
            <ErrorBox message={request.error} />
            <Button label={tr("Try again")} onPress={() => answer(lines)} />
          </>
        ) : (
          <>
            <MicButton
              listening={listening}
              disabled={!available || request.busy || isOver || (left === 0 && !listening)}
              onPress={() => {
                setIsSpeaking(false);
                toggle();
              }}
            />
            <Text variant="small" center>
              {listening
                ? tr("Speak now… tap when you are done")
                : request.busy
                  ? tr("Thinking…")
                  : isSpeaking
                    ? tr("Listen, then answer")
                    : tr("Tap the microphone")}
            </Text>
          </>
        )}
        <Button kind="text" label={tr("End the conversation")} onPress={finish} />
      </Bottom>
    </Screen>
  );
}

type LinesProps = {
  lines: TalkLine[];
  onReplay?: (text: string) => void;
  onLookUp: (place: Place) => void;
};

function Lines({ lines, onReplay, onLookUp }: LinesProps) {
  const { field } = useTheme();
  const scrollToEnd = useScrollToEnd();
  return (
    <View style={{ gap: 12 }} onLayout={scrollToEnd}>
      {lines.map(({ by, text }, i) =>
        by === "partner" ? (
          <Card key={i} style={{ marginRight: 32 }}>
            <Row>
              <Words variant="title" style={{ flex: 1 }} onLongPress={onLookUp}>
                {text}
              </Words>
              {onReplay && (
                <IconButton name="volume-up" label={tr("Listen")} onPress={() => onReplay(text)} />
              )}
            </Row>
          </Card>
        ) : (
          <Card key={i} color={field} style={{ marginLeft: 32 }}>
            <Words variant="title" onLongPress={onLookUp}>
              {text}
            </Words>
          </Card>
        ),
      )}
    </View>
  );
}
