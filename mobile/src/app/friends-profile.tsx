import { Redirect, router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { confirm } from "../components/confirm";
import { useRequest } from "../components/use-request";
import { toast } from "../device/dialogs";
import { tr, trKnown } from "../languages/tr";
import { leaveFriends, rename, uploadProgress, useFriends, withServer } from "../state/friends";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { ErrorBox } from "../ui/feedback";
import { IconButton } from "../ui/icon";
import { Group, ListRow } from "../ui/list";
import { Screen } from "../ui/screen";
import { Input, Text } from "../ui/text";

/** Who the learner is to friends, and how to take that to another phone. */
export default function FriendsProfile() {
  const { profile, view } = useFriends();
  const [name, setName] = useState(view?.me.name ?? "");
  const saving = useRequest();
  const request = useRequest();
  // Who looks up the code is about to use it.
  const { run: save } = saving;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void save(() => uploadProgress(), () => {}), []);
  if (!profile || !view) return <Redirect href="/friends" />;

  async function leave() {
    const sure = await confirm({
      title: tr("Delete your friends profile?"),
      message: trKnown(
        "Your tag, friends, challenges and the copy of your progress are deleted from the server. The progress on this phone stays.",
      ),
      yes: tr("Delete"),
    });
    if (sure) request.run(leaveFriends, () => router.dismissTo("/friends"));
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: tr("Your friends profile") }} />
      <Text variant="title">{tr("Recovery code")}</Text>
      <Card>
        <Text variant="heading" selectable>
          {profile.code}
        </Text>
      </Card>
      <Text>
        {trKnown(
          "Write these 8 words down. On a new phone they bring back your friends and your progress. Without them nobody can, not even we. Never share them.",
        )}
      </Text>
      <Text variant="small">
        {saving.busy
          ? tr("Saving your progress…")
          : saving.error
            ? tr("Your progress could not be saved: {0}", saving.error)
            : tr("Your progress is saved with your profile.")}
      </Text>
      <Text variant="title">{tr("Nickname")}</Text>
      <Input value={name} onChangeText={setName} maxLength={16} autoCorrect={false} />
      <Button
        kind="outlined"
        label={tr("Change")}
        disabled={name.trim() === "" || name.trim() === view.me.name}
        busy={request.busy}
        onPress={() =>
          request.run(
            () => rename(name),
            () => toast(tr("Your tag is {0} now.", useFriends.getState().view?.me.tag ?? "")),
          )
        }
      />
      {request.error && <ErrorBox message={request.error} />}
      {view.blocked.length > 0 && (
        <Group title={tr("Blocked")}>
          {view.blocked.map(({ id, tag }) => (
            <ListRow
              key={id}
              title={tag}
              end={
                <IconButton
                  name="close"
                  label={`${tr("Unblock")}: ${tag}`}
                  onPress={() =>
                    request.run(() => withServer((server) => server.part(id)), () => {})
                  }
                />
              }
            />
          ))}
        </Group>
      )}
      <Button
        kind="text"
        label={tr("Delete my friends profile")}
        disabled={request.busy}
        onPress={leave}
      />
    </Screen>
  );
}
