import { Stack } from "expo-router";
import { Linking, Platform, View } from "react-native";
import { donate, issues, privacyPolicy } from "../components/links";
import { hasNaturalVoices } from "../device/natural-voice";
import { tr } from "../languages/tr";
import { useApp } from "../state/app";
import { Button } from "../ui/button";
import { Divider } from "../ui/card";
import { Screen } from "../ui/screen";
import { Text } from "../ui/text";

const voiceLicence = "https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE";

export default function About() {
  const course = useApp((s) => s.course);
  return (
    <Screen>
      <Stack.Screen options={{ title: tr("About and licences") }} />
      <Text variant="heading">OpenPanda</Text>
      <Text>
        {tr(
          "An affordable AI language tutor, driven by its community and as personal as possible. It learns from your mistakes and fits the lessons to your goals.",
        )}
      </Text>
      <Button
        kind="outlined"
        icon="open-in-new"
        label={tr("Privacy policy")}
        onPress={() => Linking.openURL(privacyPolicy)}
      />
      <Button
        kind="outlined"
        icon="feedback"
        label={tr("Report a bug or suggest an idea")}
        onPress={() => Linking.openURL(issues)}
      />
      {/* Apple wants tips for the developer to go through in-app purchase. */}
      {Platform.OS === "android" && (
        <Button
          kind="outlined"
          icon="favorite"
          label={tr("Support OpenPanda")}
          onPress={() => Linking.openURL(donate)}
        />
      )}
      <Divider />
      <Text variant="title">{tr("Data sources")}</Text>
      {course.id === "english" && (
        <Source
          title="CEFR-J Wordlist"
          about={tr("Word list and CEFR levels. © CEFR-J, CC BY-SA 4.0.")}
        />
      )}
      <Source
        title="Wiktionary"
        about={tr(
          "Dictionary data for the words. Text: CC BY-SA 4.0, Wikimedia Foundation and contributors.",
        )}
      />
      <Source
        title="wordfreq"
        about={tr("Frequency ranking for word selection. CC BY-SA 4.0.")}
      />
      <Source
        title="Google Translate"
        about={tr(
          "Translates the words you select, if they are not in the app. Only those words are sent.",
        )}
      />
      <Source title="Text-to-speech" about={tr("Text-to-speech using the device speech engine.")} />
      {hasNaturalVoices && (
        <>
          <Source
            title="Supertonic 3"
            about={tr(
              "The natural voices. © Supertone Inc., OpenRAIL-M licence, which also says what they must not be used for.",
            )}
          />
          <Button
            kind="text"
            label={tr("Licence of the voices")}
            onPress={() => Linking.openURL(voiceLicence)}
          />
        </>
      )}
      <Source
        title="OpenRouter"
        about={tr("AI writing feedback and text generation (with your own API key).")}
      />
    </Screen>
  );
}

const Source = ({ title, about }: { title: string; about: string }) => (
  <View>
    <Text variant="label">{title}</Text>
    <Text variant="small">{about}</Text>
  </View>
);
