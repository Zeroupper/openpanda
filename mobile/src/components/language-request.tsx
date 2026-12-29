import { useState } from "react";
import { Linking, View } from "react-native";
import { requestLanguage } from "../data/friends-server";
import { tr, trKnown } from "../languages/tr";
import { Button } from "../ui/button";
import { ErrorBox } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { Group, ListRow } from "../ui/list";
import { Bottom } from "../ui/screen";
import { Input, Text } from "../ui/text";
import { privacyPolicy } from "./links";
import { Mascot } from "./mascot";
import { useRequest } from "./use-request";

type Props = {
  /** The language already known, if it is one of the app. */
  known?: string;
  onDone: () => void;
  /** Whether there is no other way back. */
  canCancel?: boolean;
};

/** Asks us for a language that is not in the app yet. */
export function LanguageRequest({ known: knownBefore = "", onDone, canCancel }: Props) {
  const [target, setTarget] = useState("");
  const [known, setKnown] = useState(knownBefore);
  const [email, setEmail] = useState("");
  const [news, setNews] = useState(false);
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useRequest();

  if (sent) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 14 }}>
        <Mascot pose="excited" size={160} playing />
        <Text variant="heading" center>
          {tr("Thanks! We’ll email you when it’s ready.")}
        </Text>
        <Bottom>
          <Button label={tr("Back")} onPress={onDone} />
        </Bottom>
      </View>
    );
  }
  return (
    <>
      <Text variant="heading">{tr("Request a language")}</Text>
      <Text variant="title">{tr("I want to learn")}</Text>
      <Input value={target} onChangeText={setTarget} maxLength={40} autoCorrect={false} />
      <Text variant="title">{tr("I speak")}</Text>
      <Input value={known} onChangeText={setKnown} maxLength={40} autoCorrect={false} />
      <Text variant="title">{tr("My email address")}</Text>
      <Input
        value={email}
        onChangeText={setEmail}
        placeholder="anna@example.com"
        maxLength={254}
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Text variant="small">
        {trKnown("We email you when your language is ready. You can unsubscribe any time.")}
      </Text>
      <Group>
        <ListRow
          title={trKnown("Also send me news and offers from OpenPanda")}
          end={<Icon name={news ? "check-box" : "check-box-outline-blank"} size={28} />}
          onPress={() => !busy && setNews(!news)}
        />
      </Group>
      <Button
        kind="text"
        label={trKnown("Privacy policy")}
        onPress={() => Linking.openURL(privacyPolicy)}
      />
      {error && <ErrorBox message={error} />}
      <Bottom>
        <Button
          label={tr("Send request")}
          busy={busy}
          disabled={[target, known, email].some((text) => text.trim().length < 2)}
          onPress={() =>
            run(
              () => requestLanguage({ email, known, target, news }),
              () => setSent(true),
            )
          }
        />
        {canCancel && <Button kind="text" label={tr("Back")} disabled={busy} onPress={onDone} />}
      </Bottom>
    </>
  );
}
