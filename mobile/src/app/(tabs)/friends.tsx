import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Share } from "react-native";
import { cheers, FriendSheet } from "../../components/friend-sheet";
import { PandaPicture } from "../../components/panda-picture";
import { RecoverySheet } from "../../components/recovery-code";
import { useRequest } from "../../components/use-request";
import { readLook } from "../../core/look";
import { finishMs, isByTime, leadOf, readRun, seconds } from "../../core/race";
import { inviteLink, type Person, type View } from "../../data/friends-server";
import { tr, trKnown } from "../../languages/tr";
import { myLook, useApp } from "../../state/app";
import {
  aboutChallenge,
  current,
  join,
  nameOf,
  openChallenges,
  refreshFriends,
  useFriends,
  withServer,
} from "../../state/friends";
import { Button } from "../../ui/button";
import { Card, Fill, Row } from "../../ui/card";
import { ErrorBox } from "../../ui/feedback";
import { IconButton } from "../../ui/icon";
import { Group, ListRow } from "../../ui/list";
import { Screen } from "../../ui/screen";
import { Input, Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";
import { privacyPolicy } from "../../components/links";

export default function Friends() {
  const hasProfile = useFriends((s) => s.profile !== undefined);
  return (
    <Screen>
      <Text variant="headline">{tr("Friends")}</Text>
      <MyPanda />
      {hasProfile ? <Everyone /> : <Join />}
    </Screen>
  );
}

function MyPanda() {
  const look = useApp(myLook);
  return (
    <Card>
      <Row>
        <PandaPicture look={look} size={104} />
        <Fill>
          <Button
            icon="checkroom"
            label={tr("Customize panda")}
            onPress={() => router.push("/panda")}
          />
        </Fill>
      </Row>
    </Card>
  );
}

function Join() {
  const moved = useFriends((s) => s.moved);
  const [name, setName] = useState("");
  const request = useRequest();
  return (
    <>
      {moved && <ErrorBox message={tr("Your profile is on another phone now.")} />}
      <Text variant="large">
        {tr("Compare your week with friends, cheer them on and challenge them.")}
      </Text>
      <Text variant="title">{tr("Choose a nickname")}</Text>
      <Input
        value={name}
        onChangeText={setName}
        placeholder="Anna"
        maxLength={16}
        autoCorrect={false}
        autoComplete="off"
      />
      {request.error && <ErrorBox message={request.error} />}
      <Button
        label={tr("Find friends")}
        disabled={name.trim() === ""}
        busy={request.busy}
        onPress={() => request.run(() => join(name), () => {})}
      />
      <Button
        kind="outlined"
        label={tr("I already have a profile")}
        disabled={request.busy}
        onPress={() => router.push("/recovery")}
      />
      <Text variant="small">
        {trKnown(
          "Our server then keeps your nickname, panda, streak, points and challenges for your friends, and a locked copy of your progress that only you can open. You can delete it all at any time.",
        )}
      </Text>
      <Button
        kind="text"
        label={tr("Privacy policy")}
        onPress={() => Linking.openURL(privacyPolicy)}
      />
    </>
  );
}

function Everyone() {
  const view = useFriends((s) => s.view);
  const { busy, error, run } = useRequest();
  // The function is new on every render, but does the same.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => void run(refreshFriends, () => {}), []));

  return (
    <>
      <RecoverySheet />
      {error && <ErrorBox message={error} />}
      {view ? (
        <>
          <Requests view={view} />
          <OpenChallenges view={view} />
          <Leaderboard view={view} />
          <AddFriend view={view} />
          <Results view={view} />
          <Group>
            <ListRow
              icon="manage-accounts"
              hue="purple"
              title={tr("Your friends profile")}
              about={tr("Nickname, recovery code and blocked people")}
              onPress={() => router.push("/friends-profile")}
            />
          </Group>
        </>
      ) : busy ? (
        <ActivityIndicator size="large" />
      ) : (
        <Button label={tr("Try again")} onPress={() => run(refreshFriends, () => {})} />
      )}
    </>
  );
}

function Requests({ view: { asking } }: { view: View }) {
  const { verdicts } = useTheme();
  const request = useRequest();
  if (asking.length === 0) return null;
  const answer = (action: Parameters<typeof withServer>[0]) =>
    !request.busy && request.run(() => withServer(action), () => {});
  const buttons = ({ id, tag }: Person) => (
    <Row gap={4}>
      <IconButton
        name="check-circle"
        size={32}
        color={verdicts.correct.text}
        label={`${tr("Accept")}: ${tag}`}
        onPress={() => answer((server) => server.befriend(tag))}
      />
      <IconButton
        name="cancel"
        size={32}
        label={`${tr("Ignore")}: ${tag}`}
        onPress={() => answer((server) => server.part(id))}
      />
    </Row>
  );
  return (
    <>
      <Group title={tr("Wants to be friends")}>
        {asking.map((person) => (
          <ListRow key={person.id} title={person.tag} end={buttons(person)} />
        ))}
      </Group>
      {request.error && <ErrorBox message={request.error} />}
    </>
  );
}

function OpenChallenges({ view }: { view: View }) {
  const open = openChallenges(view);
  if (open.length === 0) return null;
  return (
    <Group title={tr("Your turn")}>
      {open.map((c) => (
        <ListRow
          key={c.id}
          icon="sports-esports"
          hue="orange"
          title={tr(c.mine ? "Your challenge to {0}" : "{0} challenges you", nameOf(view, c))}
          about={
            !c.friendStart || c.friendDone < c.total
              ? aboutChallenge(c)
              : c.byRight
                ? tr("{0} of {1} correct. Can you beat that?", c.friendRight, c.total)
                : tr("At the finish in {0} s. Can you beat that?", timeOf(c.friendRun))
          }
          onPress={() => router.push({ pathname: "/challenge", params: { id: c.id } })}
        />
      ))}
    </Group>
  );
}

function Leaderboard({ view }: { view: View }) {
  const myWeek = useFriends((s) => s.week);
  const look = useApp(myLook);
  const [picked, setPicked] = useState<number>();
  const friend = view.friends.find((f) => f.id === picked);
  const rows = [
    { ...view.me, points: myWeek?.points ?? 0, streak: myWeek?.streak ?? 0, cheer: null, online: false, look },
    ...view.friends.map((f) => ({ ...f, ...current(f), look: readLook(f.look) })),
  ].sort((a, b) => b.points - a.points);
  const about = cheers();
  return (
    <>
      <Group title={tr("This week")}>
        {rows.map(({ id, name, points, streak, cheer, online, look }, i) => (
          <ListRow
            key={id}
            start={
              <Row gap={6}>
                <Text variant="heading" center style={{ minWidth: 24 }}>
                  {i + 1}
                </Text>
                <PandaPicture look={look} size={48} isFace />
              </Row>
            }
            title={id === view.me.id ? `${name} (${tr("you")})` : name}
            about={[
              online && tr("In the app now"),
              tr("Streak: {0} days", streak),
              cheer && `“${about[cheer].text}”`,
            ]
              .filter(Boolean)
              .join(" · ")}
            end={<Text variant="title">{points}</Text>}
            onPress={id === view.me.id ? undefined : () => setPicked(id)}
          />
        ))}
      </Group>
      <Text variant="small">{tr("One point for every answer right the first time.")}</Text>
      {friend && <FriendSheet friend={friend} onClose={() => setPicked(undefined)} />}
    </>
  );
}

function AddFriend({ view: { me, asked } }: { view: View }) {
  const { add = "" } = useLocalSearchParams<{ add?: string }>();
  const [typed, setTyped] = useState<string>();
  const request = useRequest();
  // From an invitation, until something else is typed.
  const tag = typed ?? add.replace(/-(?=\d{4}$)/, "#");
  return (
    <Card>
      <Text variant="small">{tr("Your tag")}</Text>
      <Row>
        <Fill>
          <Text variant="heading" selectable>
            {me.tag}
          </Text>
        </Fill>
        <IconButton
          name="share"
          size={28}
          label={tr("Invite a friend")}
          onPress={() =>
            Share.share({
              message: `${tr("Learn a language with me in OpenPanda! My tag is {0}", me.tag)}\n${inviteLink(me.tag)}`,
            })
          }
        />
      </Row>
      <Input
        value={tag}
        onChangeText={setTyped}
        placeholder="Anna#1234"
        autoCorrect={false}
        autoCapitalize="words"
        style={{ marginVertical: 14 }}
      />
      {request.error && <ErrorBox message={request.error} />}
      <Button
        icon="person-add"
        label={tr("Add friend")}
        disabled={tag.trim() === ""}
        busy={request.busy}
        onPress={() =>
          request.run(
            () => withServer((server) => server.befriend(tag)),
            () => setTyped(""),
          )
        }
      />
      {asked.map(({ id, tag }) => (
        <Row key={id} style={{ marginTop: 14 }}>
          <Fill>
            <Text variant="small">{tr("No answer yet: {0}", tag)}</Text>
          </Fill>
          <IconButton
            name="close"
            label={`${tr("Cancel")}: ${tag}`}
            onPress={() =>
              !request.busy &&
              request.run(() => withServer((server) => server.part(id)), () => {})
            }
          />
        </Row>
      ))}
    </Card>
  );
}

const timeOf = (run: string) => seconds(finishMs(readRun(run)));

const resultsShown = 5;

function Results({ view }: { view: View }) {
  const played = view.challenges.filter((c) => c.myDone === c.total).slice(0, resultsShown);
  if (played.length === 0) return null;
  return (
    <Group title={tr("Challenges")}>
      {played.map((c) => {
        const isOpen = c.friendDone < c.total;
        const lead = leadOf(c);
        const [mine, theirs] =
          isByTime(c)
            ? [timeOf(c.myRun), `${timeOf(c.friendRun)} s`]
            : [c.myRight, c.friendRight];
        return (
          <ListRow
            key={c.id}
            icon={isOpen ? "hourglass-empty" : lead > 0 ? "emoji-events" : "sports-esports"}
            hue={isOpen ? "grey" : lead > 0 ? "green" : lead === 0 ? "blue" : "coral"}
            title={nameOf(view, c)}
            about={
              isOpen
                ? tr("Has not played yet")
                : lead > 0
                  ? tr("You won!")
                  : lead === 0
                    ? tr("A draw!")
                    : tr("Your friend won. Ask for a rematch!")
            }
            end={!isOpen && <Text variant="title">{`${mine} : ${theirs}`}</Text>}
          />
        );
      })}
    </Group>
  );
}
