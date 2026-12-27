import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator } from "react-native";
import { useConfirmLeave } from "../components/confirm";
import { RoundResult } from "../components/round-result";
import { leaveTask } from "../components/task-end";
import { TaskRunner } from "../components/task-runner";
import { useRequest } from "../components/use-request";
import { tr } from "../languages/tr";
import { useApp } from "../state/app";
import { finishExercise } from "../state/exercise";
import { challengeTasks, useFriends, withServer } from "../state/friends";
import { Button } from "../ui/button";
import { ErrorBox } from "../ui/feedback";
import { Bottom, Screen } from "../ui/screen";
import { Text } from "../ui/text";

type Params = {
  /** To start one with this friend. */
  friend?: string;
  /** To answer this one. */
  id?: string;
};

export default function ChallengeScreen() {
  const params = useLocalSearchParams<Params>();
  // Fixed at the start: the answer to sending the score changes the view.
  const [challenge] = useState(() =>
    useFriends.getState().view?.challenges.find((c) => c.id === Number(params.id)),
  );
  const [friend] = useState(() =>
    useFriends
      .getState()
      .view?.friends.find((f) => f.id === (challenge?.friend ?? Number(params.friend))),
  );
  const [{ cards, tasks }] = useState(() => challengeTasks(challenge));
  const [right, setRight] = useState<number>();
  const [sent, setSent] = useState(false);
  const request = useRequest();
  useConfirmLeave(friend !== undefined && !sent);
  if (!friend) return <Redirect href="/friends" />;

  const total = tasks.length;
  const send = (score: number) =>
    request.run(
      () =>
        withServer((server) =>
          challenge
            ? server.answer(challenge.id, score)
            : server.challenge(friend.id, {
                course: useApp.getState().course.id,
                cards,
                total,
                right: score,
              }),
        ),
      () => setSent(true),
    );

  const title = <Stack.Screen options={{ title: tr("Challenge") }} />;
  if (right === undefined) {
    return (
      <>
        {title}
        <TaskRunner
          skill="words"
          tasks={tasks}
          onDone={(done) => {
            setRight(done.length);
            finishExercise("words");
            send(done.length);
          }}
        />
      </>
    );
  }
  const theirs = challenge?.friendRight;
  return (
    <Screen>
      {title}
      <RoundResult right={right} total={total} />
      {theirs != null && (
        <Text variant="heading" center>
          {right > theirs
            ? tr("You beat {0}, who had {1}!", friend.name, theirs)
            : right === theirs
              ? tr("A draw: {0} had {1} too.", friend.name, theirs)
              : tr("{0} won with {1}. Ask for a rematch!", friend.name, theirs)}
        </Text>
      )}
      {request.busy && <ActivityIndicator size="large" />}
      {sent && !challenge && (
        <Text variant="large" center>
          {tr("Sent! Now it is up to {0}.", friend.name)}
        </Text>
      )}
      {request.error && <ErrorBox message={request.error} />}
      <Bottom>
        {request.error && (
          <Button label={tr("Send again")} busy={request.busy} onPress={() => send(right)} />
        )}
        <Button
          kind={request.error ? "outlined" : "filled"}
          label={tr("Finish")}
          disabled={request.busy}
          onPress={leaveTask}
        />
      </Bottom>
    </Screen>
  );
}
