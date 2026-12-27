import { Redirect, router, Stack, useIsFocused, useLocalSearchParams } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useConfirmLeave } from "../components/confirm";
import { Countdown } from "../components/countdown";
import { Mascot } from "../components/mascot";
import type { Pose } from "../components/panda-parts";
import { RaceQuestions } from "../components/race-questions";
import { RaceTrack } from "../components/race-track";
import { usePassed } from "../components/use-passed";
import { useRequest } from "../components/use-request";
import { readLook, type Look } from "../core/look";
import { finishMs, isByTime, readRun, seconds } from "../core/race";
import type { Challenge } from "../data/friends-server";
import { tr } from "../languages/tr";
import { finishExercise } from "../state/exercise";
import { challengeTasks, friendOf, play, startChallenge, useFriends, withAnswered, withServer } from "../state/friends";
import { Button } from "../ui/button";
import { ErrorBox } from "../ui/feedback";
import { Bottom, Screen } from "../ui/screen";
import { Text } from "../ui/text";

const leave = () => (router.canGoBack() ? router.back() : router.replace("/friends"));

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { view, profile } = useFriends();
  const live = view?.challenges.find((c) => c.id === Number(id));
  /** The last that was seen of it: a friend can end it at any time. */
  const [known, setKnown] = useState(live);
  if (live && live !== known) setKnown(live);
  const challenge = live ?? known;
  const friend = view && challenge && friendOf(view, challenge);
  if (!profile || (view && !challenge)) return <Redirect href="/friends" />;
  return (
    <>
      <Stack.Screen options={{ title: tr("Challenge") }} />
      {view && challenge ? (
        <Match
          key={challenge.id}
          challenge={challenge}
          name={friend?.name ?? "?"}
          look={readLook(friend?.look)}
          isOnline={friend?.online ?? false}
          isOver={!live}
        />
      ) : (
        <ActivityIndicator size="large" style={{ flex: 1 }} />
      )}
    </>
  );
}

type Props = {
  challenge: Challenge;
  name: string;
  /** Of the friend's panda. */
  look: Look;
  isOnline: boolean;
  /** Turned down, or gone with the friend. */
  isOver: boolean;
};

const readyEveryMs = 5000;
const streakAfterMs = 3500;

/** Both answer the same questions, and every right answer makes their panda run
 * faster, or jump forward when only the right answers count. A friend who ran before runs again as they did then. */
function Match({ challenge, name, look, isOnline, isOver }: Props) {
  const { id, total, byRight, myStart, friendStart, friendDone, friendRun } = challenge;
  const ahead = useFriends((s) => s.ahead);
  // What was answered before leaving stays answered.
  const [from] = useState(() => withAnswered(challenge));
  const [tasks] = useState(() => challengeTasks(from).tasks.slice(from.myDone));
  const [score, setScore] = useState({ done: from.myDone, right: from.myRight, run: from.myRun });
  const sending = useRequest();
  const starting = useRequest();

  const isWaiting = !myStart && from.myDone < total;
  const myMs = finishMs(readRun(score.run));
  const friendMs = finishMs(readRun(friendRun));
  const startAt = myStart ? myStart + ahead : undefined;
  const friendAt = friendStart && myStart ? Math.max(friendStart, myStart) + ahead : undefined;
  const isFriendDone = friendDone === total;
  const hasStarted = usePassed(startAt);
  const [hasAnsweredAll, setHasAnsweredAll] = useState(from.myDone === total);
  const hasRunAll = usePassed(startAt && startAt + myMs) || !myStart;
  const amHome = byRight ? hasAnsweredAll : hasRunAll;
  const hasArrived = usePassed(friendAt && friendAt + friendMs);
  // Without a word from them, answers may still be on their way. In an app from
  // before there were races, nobody runs.
  const isFriendHome = isFriendDone && (byRight || hasArrived || !friendAt);
  useConfirmLeave(!isWaiting && !amHome && !isOver);

  // Not while the streak of the last race is on top.
  const canStart = useIsFocused() && isWaiting && !isOver;
  useEffect(() => {
    if (!canStart) return;
    const say = (ready: "together" | "no") =>
      withServer((server) => server.start(id, ready)).catch(() => {});
    say("together");
    // Again and again: the connection may have been gone for a moment.
    const timer = setInterval(() => say("together"), readyEveryMs);
    return () => {
      clearInterval(timer);
      say("no");
    };
  }, [canStart, id]);

  const send = (played: typeof score) =>
    sending.run(() => play(id, played), () => {});

  function answered(isRight: boolean) {
    const at = Date.now() - (startAt ?? 0);
    const next = {
      done: score.done + 1,
      right: score.right + (isRight ? 1 : 0),
      run: isRight ? [...readRun(score.run), at].join() : score.run,
    };
    setScore(next);
    send(next);
  }

  const [wasHome] = useState(!isWaiting && amHome);
  const isDone = !isWaiting && amHome;
  const arrive = useEffectEvent(() => {
    if (challenge.myDone < total) send({ ...score, done: total });
  });
  const counted = useRef(wasHome);
  const count = useEffectEvent(() => {
    if (!counted.current) finishExercise("words");
    counted.current = true;
  });
  useEffect(() => {
    if (!isDone) return;
    arrive();
    return () => count();
  }, [isDone]);
  // The streak would hide who wins.
  const isSettled = isDone && (isFriendHome || !friendAt);
  useEffect(() => {
    if (!isSettled) return;
    const timer = setTimeout(() => count(), streakAfterMs);
    return () => clearTimeout(timer);
  }, [isSettled]);

  if (isOver && !isDone) {
    return (
      <Screen>
        <Pandas look={look} theirs="sad" />
        <Text variant="heading" center>
          {tr("{0} can’t play right now.", name)}
        </Text>
        <Bottom>
          <Button label={tr("Finish")} onPress={leave} />
        </Bottom>
      </Screen>
    );
  }

  if (isWaiting) {
    return (
      <Screen>
        <Pandas look={look} theirs={isOnline ? "waving" : "sleepy"} />
        <Text variant="heading" center>
          {tr("Waiting for {0}…", name)}
        </Text>
        {isOnline && <ActivityIndicator size="large" />}
        <Text variant="large" center>
          {isOnline
            ? byRight
              ? tr("It starts as soon as you are both here. Every right answer makes your panda jump forward!")
              : tr("The race starts as soon as you are both here. Every right answer makes your panda faster!")
            : tr("{0} is not in the app right now. You can race first, and your friend later.", name)}
        </Text>
        {starting.error && <ErrorBox message={starting.error} />}
        <Bottom>
          <Button
            kind={isOnline ? "outlined" : "filled"}
            label={tr("Race without waiting")}
            busy={starting.busy}
            onPress={() =>
              starting.run(() => withServer((server) => server.start(id, "alone")), () => {})
            }
          />
        </Bottom>
      </Screen>
    );
  }

  return (
    <Screen
      top={
        startAt && (
          <RaceTrack
            jumps={byRight ? total : undefined}
            runners={[
              {
                name,
                look,
                run: friendRun,
                // Nothing to wait for at the end: it shows how far they are.
                startAt: byRight && isDone && friendStart ? friendStart + ahead : friendAt,
                pose: friendAt ? "waving" : "sleepy",
              },
              { name: tr("You"), run: score.run, startAt },
            ]}
          />
        )
      }
    >
      {!isDone ? (
        <View style={{ flex: 1, gap: 14 }}>
          {hasStarted && (
            <RaceQuestions
              tasks={tasks}
              onAnswered={answered}
              onEnd={() => setHasAnsweredAll(true)}
            />
          )}
          <Countdown startAt={startAt ?? 0} />
        </View>
      ) : (
        <Result
          challenge={challenge}
          name={name}
          look={look}
          right={score.right}
          ms={[myMs, friendMs]}
          isFriendHome={isFriendHome}
          isFriendRunning={byRight ? friendStart > 0 : friendAt !== undefined && !hasArrived}
        />
      )}
      {isDone && (
        <Bottom>
          {sending.error && challenge.myDone < total && !isOver && (
            <>
              <ErrorBox message={sending.error} />
              <Button
                label={tr("Send again")}
                busy={sending.busy}
                onPress={() => send({ ...score, done: total })}
              />
            </>
          )}
          {isFriendHome && !isOver && <Rematch {...challenge} />}
          <Button kind="outlined" label={tr("Finish")} onPress={leave} />
        </Bottom>
      )}
    </Screen>
  );
}

type ResultProps = Pick<Props, "challenge" | "name" | "look"> & {
  /** My right answers. */
  right: number;
  /** Mine and the friend's, from the start to the finish. */
  ms: [number, number];
  isFriendHome: boolean;
  isFriendRunning: boolean;
};

function Result(props: ResultProps) {
  const { challenge, name, look, right, isFriendHome, isFriendRunning } = props;
  const { total, friendRight } = challenge;
  const [mine, theirs] = props.ms;
  if (!isFriendHome) {
    return (
      <>
        <Text variant="heading" center>
          {challenge.byRight
            ? isFriendRunning
              ? tr("All answered! {0} is still playing…", name)
              : tr("All answered! Now it is up to {0}.", name)
            : isFriendRunning
              ? tr("You are at the finish! {0} is still running…", name)
              : tr("You are at the finish! Now it is up to {0}.", name)}
        </Text>
        <Text variant="large" center>
          {tr("{0} of {1} correct", right, total)}
        </Text>
      </>
    );
  }
  const isRace = isByTime(challenge);
  const lead = isRace ? theirs - mine : right - friendRight;
  return (
    <>
      <Text variant="headline" center>
        {lead > 0 ? tr("You won!") : lead === 0 ? tr("A draw!") : tr("{0} won!", name)}
      </Text>
      <Pandas
        size={110}
        look={look}
        mine={lead < 0 ? "clapping" : "excited"}
        theirs={lead > 0 ? "clapping" : "excited"}
      />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Score name={tr("You")} right={right} total={total} ms={isRace ? mine : undefined} />
        <Score name={name} right={friendRight} total={total} ms={isRace ? theirs : undefined} />
      </View>
    </>
  );
}

type ScoreProps = { name: string; right: number; total: number; ms?: number };

/** Under the panda of each. */
const Score = ({ name, right, total, ms }: ScoreProps) => (
  <View style={{ flex: 1 }}>
    <Text variant="title" center>
      {name}
    </Text>
    <Text variant="large" center>
      {tr("{0} of {1} correct", right, total)}
    </Text>
    {ms !== undefined && <Text center>{`${seconds(ms)} s`}</Text>}
  </View>
);

/** Also takes the one the friend asks for. */
function Rematch({ friend, byRight }: Pick<Challenge, "friend" | "byRight">) {
  const request = useRequest();
  const theirs = useFriends((s) =>
    s.view?.challenges.find(
      (c) => c.friend === friend && c.byRight === byRight && !c.mine && !c.myStart && !c.myDone,
    ),
  );
  const open = (id: number) => router.setParams({ id: String(id) });
  return (
    <>
      {request.error && <ErrorBox message={request.error} />}
      <Button
        icon="replay"
        label={theirs ? tr("Accept the rematch") : tr("Rematch")}
        busy={request.busy}
        onPress={() => (theirs ? open(theirs.id) : request.run(() => startChallenge(friend, byRight), open))}
      />
    </>
  );
}

type PandasProps = { size?: number; look: Look; mine?: Pose; theirs: Pose };

/** Mine and the friend's. */
const Pandas = ({ size = 140, look, mine = "waving", theirs }: PandasProps) => (
  <View style={{ flexDirection: "row", justifyContent: "center" }}>
    <Mascot pose={mine} size={size} playing />
    <Mascot pose={theirs} look={look} size={size} playing />
  </View>
);
