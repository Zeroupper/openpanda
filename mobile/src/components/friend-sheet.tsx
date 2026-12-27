import { router } from "expo-router";
import { View } from "react-native";
import type { Cheer, Friend } from "../data/friends-server";
import { readLook } from "../core/look";
import { toast } from "../device/dialogs";
import { tr } from "../languages/tr";
import { current, startChallenge, withServer } from "../state/friends";
import { ErrorBox } from "../ui/feedback";
import type { IconName } from "../ui/icon";
import { Group, ListRow } from "../ui/list";
import type { Hue } from "../ui/palettes";
import { Sheet } from "../ui/sheet";
import { Text } from "../ui/text";
import { confirm } from "./confirm";
import { Mascot } from "./mascot";
import { useRequest } from "./use-request";

/** Ready-made: friends cannot write to each other. */
export const cheers = (): Record<Cheer, { text: string; icon: IconName; hue: Hue }> => ({
  great: { text: tr("Well done!"), icon: "thumb-up", hue: "green" },
  streak: { text: tr("What a streak!"), icon: "local-fire-department", hue: "orange" },
  practise: { text: tr("Come and practise!"), icon: "notifications-active", hue: "blue" },
});

/** What to do with a friend. */
export function FriendSheet({ friend, onClose }: { friend: Friend; onClose: () => void }) {
  const { id, name, tag } = friend;
  const { streak, points } = current(friend);
  const request = useRequest();

  const challenge = (byRight: boolean) =>
    !request.busy &&
    request.run(
      () => startChallenge(id, byRight),
      (challenge) => {
        onClose();
        router.push({ pathname: "/challenge", params: { id: challenge } });
      },
    );

  const cheer = (kind: Cheer) =>
    request.run(
      () => withServer((server) => server.cheer(id, kind)),
      () => {
        onClose();
        toast(tr("Sent to {0}", name));
      },
    );

  async function end(isBlock: boolean) {
    onClose(); // Only one sheet can be open.
    const sure = await confirm({
      title: isBlock ? tr("Block {0}?", name) : tr("Remove {0}?", name),
      message: isBlock
        ? tr("You will not see each other, and new requests from this person stay hidden.")
        : tr("You will not see each other’s week any more."),
      yes: isBlock ? tr("Block") : tr("Remove"),
    });
    if (!sure) return;
    withServer((server) => (isBlock ? server.block(id) : server.part(id))).catch(() =>
      toast(tr("Something went wrong, try again.")),
    );
  }

  return (
    <Sheet onClose={onClose}>
      <View style={{ alignItems: "center" }}>
        <Mascot pose="waving" look={readLook(friend.look)} size={130} playing />
      </View>
      <Text variant="heading">{tag}</Text>
      <Text>
        {tr("Streak: {0} days", streak)} · {tr("{0} points this week", points)}
      </Text>
      <Group title={tr("Challenge")}>
        <ListRow
          icon="speed"
          hue="orange"
          title={tr("Who is faster")}
          about={tr("Every right answer makes your panda faster")}
          onPress={() => challenge(false)}
        />
        <ListRow
          icon="check-circle"
          hue="green"
          title={tr("Who knows more")}
          about={tr("The most right answers win: take your time")}
          onPress={() => challenge(true)}
        />
      </Group>
      <Group title={tr("Cheer")}>
        {Object.entries(cheers()).map(([kind, { text, icon, hue }]) => (
          <ListRow
            key={kind}
            icon={icon}
            hue={hue}
            title={text}
            onPress={() => !request.busy && cheer(kind as Cheer)}
          />
        ))}
      </Group>
      {request.error && <ErrorBox message={request.error} />}
      <Group>
        <ListRow icon="person-remove" title={tr("Remove friend")} onPress={() => end(false)} />
        <ListRow icon="block" hue="coral" title={tr("Block")} onPress={() => end(true)} />
      </Group>
    </Sheet>
  );
}
