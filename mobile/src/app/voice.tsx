import { Stack } from "expo-router";
import { useEffect } from "react";
import { confirm } from "../components/confirm";
import { currentCourse } from "../courses";
import { toast } from "../device/dialogs";
import { keepAwake } from "../device/keep-awake";
import {
  deleteVoices,
  downloadMb,
  downloadVoices,
  men,
  names,
  prepareEveryVoice,
  setVoice,
  useVoices,
  women,
  type Voice,
} from "../device/natural-voice";
import { speak, speeds, stopSpeaking } from "../device/speech";
import { tr } from "../languages/tr";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Group, ListRow } from "../ui/list";
import { ProgressBar } from "../ui/progress";
import { Screen } from "../ui/screen";
import { Text } from "../ui/text";

export const voiceName = (voice: Voice) =>
  voice === "phone"
    ? tr("Your phone's voice")
    : voice === "mix"
      ? tr("A mix")
      : names[voice - 1];

/** The same for every voice, to compare them. */
const sample = () =>
  currentCourse()
    .content()
    .speakingSentences.find((s) => s.level === "b1")!.text;

export default function VoiceScreen() {
  const { isDownloaded, tookMs } = useVoices();
  useEffect(() => stopSpeaking, []);
  useEffect(() => {
    if (isDownloaded) prepareEveryVoice(sample(), speeds.normal);
  }, [isDownloaded]);
  return (
    <Screen
      top={
        isDownloaded && (
          <Card style={{ marginHorizontal: 20, marginTop: 12 }}>
            <Text variant="large" center>
              {sample()}
            </Text>
          </Card>
        )
      }
    >
      <Stack.Screen options={{ title: tr("Voice") }} />
      <Text variant="large">
        {tr("Natural voices, made on your phone. Every voice speaks every language in the app.")}
      </Text>
      {isDownloaded ? (
        <>
          <Group>
            <Choice voice="mix" about={tr("Another voice for every sentence")} />
            <Choice voice="phone" />
          </Group>
          <Group title={tr("Women")}>
            {women.map((voice) => (
              <Choice key={voice} voice={voice} />
            ))}
          </Group>
          <Group title={tr("Men")}>
            {men.map((voice) => (
              <Choice key={voice} voice={voice} />
            ))}
          </Group>
          {tookMs !== undefined && (
            <Text variant="small" center>
              {tr("The last one started after {0} s.", (tookMs / 1000).toFixed(2))}
            </Text>
          )}
          <Button kind="text" label={tr("Delete the voices")} onPress={remove} />
        </>
      ) : (
        <Download />
      )}
    </Screen>
  );
}

async function remove() {
  const sure = await confirm({
    title: tr("Delete the voices?"),
    message: tr("This frees {0} MB. You can download them again.", downloadMb),
    yes: tr("Delete"),
  });
  if (sure) await deleteVoices();
}

/** Tapping it also lets it speak. */
function Choice({ voice, about }: { voice: Voice; about?: string }) {
  const selected = useVoices((s) => s.voice === voice);
  return (
    <ListRow
      title={voiceName(voice)}
      about={about}
      selected={selected}
      onPress={() => {
        setVoice(voice);
        speak(sample());
      }}
    />
  );
}

function Download() {
  const progress = useVoices((s) => s.progress);
  const isBusy = progress !== undefined;
  useEffect(() => (isBusy ? keepAwake() : undefined), [isBusy]);
  if (isBusy) {
    return (
      <>
        <ProgressBar value={progress} />
        <Text center>{tr("Downloading… keep the app open.")}</Text>
      </>
    );
  }
  return (
    <Button
      icon="download"
      label={tr("Download the voices ({0} MB)", downloadMb)}
      onPress={() =>
        downloadVoices().catch((e) => {
          console.warn("Voices:", e);
          toast(tr("Something went wrong, try again."));
        })
      }
    />
  );
}
