import { Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { tr } from "../languages/tr";
import { useApp } from "../state/app";
import {
  cardChoice,
  saveCardChoice,
  sessionCards,
  startCards,
  wordLevels,
  type CardChoice,
} from "../state/cards";
import { Button } from "../ui/button";
import { Chips } from "../ui/choice";
import { Bottom, Screen } from "../ui/screen";
import { Text } from "../ui/text";

export default function Vocabulary() {
  const { known, target } = useApp((s) => s.course);
  const [choice, setChoice] = useState(cardChoice);
  const [count, setCount] = useState(0);

  function show(next: CardChoice) {
    setChoice(next);
    setCount(sessionCards(next).length);
  }
  // Again after a session, which changes what is due.
  useFocusEffect(useCallback(() => show(cardChoice()), []));

  function choose(change: Partial<CardChoice>) {
    const next = { ...choice, ...change };
    saveCardChoice(next);
    show(next);
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: tr("Vocabulary") }} />
      <Text variant="title">{tr("I answer in")}</Text>
      <Chips<CardChoice["answerIn"]>
        options={[
          { value: "toKnown", label: tr(known.name) },
          { value: "toTarget", label: tr(target.name) },
          { value: "mixed", label: tr("Both") },
        ]}
        selected={[choice.answerIn]}
        onPress={(answerIn) => choose({ answerIn })}
      />
      <Text variant="title" style={{ marginTop: 8 }}>
        {tr("Level")}
      </Text>
      <Chips
        options={wordLevels().map((value) => ({ value, label: value.toUpperCase() }))}
        selected={choice.levels}
        onPress={(level) => {
          const rest = choice.levels.filter((l) => l !== level);
          if (rest.length === choice.levels.length) choose({ levels: [...rest, level] });
          else if (rest.length > 0) choose({ levels: rest });
        }}
      />
      <Bottom>
        <Text center>{tr("Cards in this session: {0}", count)}</Text>
        <Button label={tr("Start")} onPress={() => startCards(choice)} />
      </Bottom>
    </Screen>
  );
}
