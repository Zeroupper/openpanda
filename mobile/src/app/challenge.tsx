import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useConfirmLeave } from "../components/confirm";
import { Mascot } from "../components/mascot";
import { RoundResult } from "../components/round-result";
import { TaskRunner } from "../components/task-runner";
import { PandaPicture } from "../components/panda-picture";
import type { Pose } from "../components/panda-parts";
import { useRequest } from "../components/use-request";
import { readLook, type Look } from "../core/look";
import type { Challenge } from "../data/friends-server";
import { tr } from "../languages/tr";
import { finishExercise } from "../state/exercise";
import { challengeTasks, friendOf, startChallenge, useFriends, withServer } from "../state/friends";
import { Button } from "../ui/button";
import { Fill, Row } from "../ui/card";
import { ErrorBox } from "../ui/feedback";
import { ProgressBar } from "../ui/progress";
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

/** Both answer the same questions, and see how far the other one is. */
function Match({ challenge, name, look, isOnline, isOver }: Props) {
  const { id, mine, accepted, total, friendDone, friendRight } = challenge;
  // What was answered before leaving stays answered.
  const [from] = useState(challenge);
  const [tasks] = useState(() => challengeTasks(from).tasks.slice(from.myDone));
  const [isAlone, setIsAlone] = useState(from.myDone > 0);
  const [score, setScore] = useState({ done: from.myDone, right: from.myRight });
  const [isPlayed, setIsPlayed] = useState(tasks.length === 0);
  const sending = useRequest();
  const rematch = useRequest();
  const isWaiting = mine && !accepted && !isAlone;
  useConfirmLeave(!isWaiting && !isPlayed && !isOver);

  const mustAccept = !mine && !accepted;
  useEffect(() => {
    // Without internet the first answer accepts it too.
    if (mustAccept) withServer((server) => server.accept(id)).catch(() => {});
  }, [mustAccept, id]);

  const send = (played: typeof score) =>
    sending.run(() => withServer((server) => server.play(id, played)), () => {});

  function answered(isRight: boolean) {
    const next = { done: score.done + 1, right: score.right + (isRight ? 1 : 0) };
    setScore(next);
    send(next);
  }

  const rival = (
    <Rival name={name} look={look} done={friendDone} right={friendRight} total={total} />
  );

  if (isOver && !isPlayed) {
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
            ? tr("You both start as soon as your friend accepts.")
            : tr("{0} is not in the app right now. You can play first, and your friend later.", name)}
        </Text>
        <Bottom>
          <Button
            kind={isOnline ? "outlined" : "filled"}
            label={tr("Play without waiting")}
            onPress={() => setIsAlone(true)}
          />
        </Bottom>
      </Screen>
    );
  }

  if (!isPlayed) {
    return (
      <TaskRunner
        skill="words"
        tasks={tasks}
        isTest
        top={rival}
        onAnswered={answered}
        onDone={() => {
          setIsPlayed(true);
          finishExercise("words");
        }}
      />
    );
  }

  const isSent = challenge.myDone === total;
  const isFriendDone = friendDone === total;
  const lead = isFriendDone ? score.right - friendRight : 0;
  return (
    <Screen>
      <Pandas
        look={look}
        mine={lead < 0 ? "clapping" : "excited"}
        theirs={!isFriendDone ? "waving" : lead > 0 ? "clapping" : "excited"}
      />
      <RoundResult right={score.right} total={total} />
      {isFriendDone ? (
        <Text variant="heading" center>
          {lead > 0
            ? tr("You beat {0}, who had {1}!", name, friendRight)
            : lead === 0
              ? tr("A draw: {0} had {1} too.", name, friendRight)
              : tr("{0} won with {1}. Ask for a rematch!", name, friendRight)}
        </Text>
      ) : isOver ? (
        <Text variant="large" center>
          {tr("{0} can’t play right now.", name)}
        </Text>
      ) : friendDone > 0 ? (
        rival
      ) : (
        isSent && (
          <Text variant="large" center>
            {tr("Sent! Now it is up to {0}.", name)}
          </Text>
        )
      )}
      {!isSent && !isOver && sending.error && <ErrorBox message={sending.error} />}
      {rematch.error && <ErrorBox message={rematch.error} />}
      <Bottom>
        {!isSent && !isOver && sending.error && (
          <Button label={tr("Send again")} busy={sending.busy} onPress={() => send(score)} />
        )}
        {isFriendDone && isSent && (
          <Button
            icon="replay"
            label={tr("Rematch")}
            busy={rematch.busy}
            onPress={() =>
              rematch.run(
                () => startChallenge(challenge.friend),
                (next) => router.setParams({ id: String(next) }),
              )
            }
          />
        )}
        <Button kind="outlined" label={tr("Finish")} onPress={leave} />
      </Bottom>
    </Screen>
  );
}

type PandasProps = { look: Look; mine?: Pose; theirs: Pose };

/** Mine and the friend's. */
const Pandas = ({ look, mine = "waving", theirs }: PandasProps) => (
  <View style={{ flexDirection: "row", justifyContent: "center", paddingTop: 24 }}>
    <Mascot pose={mine} size={140} playing />
    <Mascot pose={theirs} look={look} size={140} playing />
  </View>
);

type RivalProps = { name: string; look: Look; done: number; right: number; total: number };

const Rival = ({ name, look, done, right, total }: RivalProps) => (
  <Row>
    <PandaPicture look={look} size={40} isFace />
    <Text variant="small" weight={800} numberOfLines={1} style={{ maxWidth: "35%" }}>
      {name}
    </Text>
    <Fill>
      <ProgressBar value={done / total} />
    </Fill>
    <Text variant="small">{tr("{0} right", right)}</Text>
  </Row>
);
