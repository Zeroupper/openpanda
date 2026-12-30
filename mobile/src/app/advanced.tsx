import { Stack } from "expo-router";
import { useState } from "react";
import { aiModel, defaultModel, isSharing, setAppSetting, setSharing } from "../data/settings";
import { tr } from "../languages/tr";
import { Icon } from "../ui/icon";
import { Group, ListRow } from "../ui/list";
import { Screen } from "../ui/screen";
import { Input, Text } from "../ui/text";

export default function Advanced() {
  const [model, setModel] = useState(aiModel);
  const [sharing, setShares] = useState(isSharing);
  return (
    <Screen>
      <Stack.Screen options={{ title: tr("Advanced") }} />
      <Text variant="title">{tr("AI model")}</Text>
      <Input
        value={model}
        onChangeText={setModel}
        onEndEditing={() => setAppSetting("ai_model", model.trim())}
        autoCorrect={false}
        autoCapitalize="none"
        size={16}
      />
      <Text variant="small">{tr("e.g. {0}", defaultModel)}</Text>
      <Group>
        <ListRow
          title={tr("Share exercises")}
          about={tr(
            "Others can use the texts and exams the AI writes for you, and you theirs. Never your answers or your name.",
          )}
          end={<Icon name={sharing ? "check-box" : "check-box-outline-blank"} size={28} />}
          onPress={() => {
            setSharing(!sharing);
            setShares(!sharing);
          }}
        />
      </Group>
    </Screen>
  );
}
