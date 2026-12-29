import { Redirect, router, Stack, usePreventRemove } from "expo-router";
import { useState } from "react";
import { confirm } from "../components/confirm";
import { useRequest } from "../components/use-request";
import { readCode } from "../core/recovery-code";
import { loadProfile } from "../data/profile";
import { toast } from "../device/dialogs";
import { tr, trKnown } from "../languages/tr";
import { comeBack, useFriends } from "../state/friends";
import { Button } from "../ui/button";
import { ErrorBox } from "../ui/feedback";
import { Bottom, Screen } from "../ui/screen";
import { Input, Text } from "../ui/text";

/** Opens a profile made on another phone. */
export default function Recovery() {
  // Still here if another phone took the profile over, or the app was removed.
  const [text, setText] = useState(() => loadProfile()?.code ?? "");
  const request = useRequest();
  const code = readCode(text);
  // What is learned meanwhile would be replaced.
  usePreventRemove(request.busy, ({ repeat }) => {
    if (useFriends.getState().profile) repeat();
  });
  const [hasProfile] = useState(() => useFriends.getState().profile !== undefined);
  if (hasProfile) return <Redirect href="/friends" />;

  async function open() {
    if (!code) return;
    const sure = await confirm({
      title: tr("Bring your profile here?"),
      message: trKnown(
        "The courses saved with your profile replace the ones on this phone. Other courses here stay. The other phone is signed out of Friends.",
      ),
      yes: tr("Bring it here"),
    });
    if (!sure) return;
    request.run(
      () => comeBack(code),
      () => {
        toast(tr("Welcome back!"));
        router.dismissTo("/friends");
      },
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: tr("I already have a profile") }} />
      <Text variant="large">
        {tr(
          "Type the 8 words of your recovery code. If you did not save them, they are on your other phone, under Friends.",
        )}
      </Text>
      <Input
        multiline
        value={text}
        onChangeText={setText}
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        style={{ minHeight: 110, textAlignVertical: "top" }}
      />
      {request.error && <ErrorBox message={request.error} />}
      <Text variant="small">
        {tr("Your OpenRouter key is not part of it. Add it again in Profile.")}
      </Text>
      <Bottom>
        <Button
          label={tr("Open my profile")}
          disabled={!code}
          busy={request.busy}
          onPress={open}
        />
      </Bottom>
    </Screen>
  );
}
