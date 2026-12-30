import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { AddKey } from "../components/add-key";
import { sectionLabel } from "../components/exam-result";
import { Words } from "../components/words";
import {
  examResult,
  formats,
  minimumPercent,
  papers,
  passAveragePercent,
  passedLevels,
} from "../core/exam";
import { shortDate } from "../core/lesson";
import { grammarLevels, type GrammarLevel } from "../core/level";
import { tr } from "../languages/tr";
import { useApp } from "../state/app";
import { pastExams, startedExam } from "../state/exams";
import { Button } from "../ui/button";
import { Card, Divider, Fill, Row } from "../ui/card";
import { Chips } from "../ui/choice";
import { Icon } from "../ui/icon";
import { Pressable } from "../ui/pressable";
import { Bottom, Screen } from "../ui/screen";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";

/** What is expected at each level. */
const abilities: Record<GrammarLevel, string> = {
  a1: "You understand everyday words and can say who you are, what you like and what you do.",
  a2: "You manage everyday situations and can talk about your past, your plans and your town.",
  b1: "You manage most situations, can tell a story, and can say what you think and why.",
  b2: "You can argue for your opinion and talk with native speakers with ease.",
  c1: "You understand difficult texts and can speak and write precisely about almost anything.",
};

const options = grammarLevels.map((value) => ({ value, label: value.toUpperCase() }));

/** What the exam consists of, and how it works. */
function FormatCard({ level }: { level: GrammarLevel }) {
  const { minutes, choices, words, spoken, isAdvanced } = formats[level];
  const contents = [
    tr("{0} grammar questions, {0} vocabulary questions and two texts", choices),
    tr("Two recordings. You can hear each one twice."),
    tr("At least {0} words", words.join(" + ")),
    tr("{0} questions to answer out loud", spoken),
  ];
  return (
    <Card style={{ gap: 12 }}>
      <Text variant="title">
        {tr("{0} exam", level.toUpperCase())}: {tr("{0} minutes", minutes.reduce((a, b) => a + b))}
      </Text>
      {papers.map((sections, i) => (
        <View key={i}>
          <Row>
            <Fill>
              <Text variant="label">{sections.map((s) => sectionLabel(s)).join(", ")}</Text>
            </Fill>
            <Text>{tr("{0} min", minutes[i])}</Text>
          </Row>
          <Text variant="small">{contents[i]}</Text>
        </View>
      ))}
      <Divider />
      <Words>{tr("When the time is up, the part closes. You can’t go back to it.")}</Words>
      <Words>{tr("You can take a break between the parts.")}</Words>
      <Words>
        {isAdvanced
          ? tr("The instructions are in the language you are learning. You can use the dictionary only while writing.")
          : tr("You can’t use a dictionary.")}
      </Words>
    </Card>
  );
}

/** Pick a level, or look back at an exam. */
export default function Exams() {
  const { verdicts } = useTheme();
  const { hasKey, level: current } = useApp();
  const [picked, setPicked] = useState<GrammarLevel>();
  const level = picked ?? current;
  const [past, setPast] = useState(pastExams);
  useFocusEffect(useCallback(() => setPast(pastExams()), []));
  const passed = passedLevels(past);
  return (
    <Screen>
      <Stack.Screen options={{ title: tr("Level exam") }} />
      <Chips options={options} selected={[level]} onPress={setPicked} />
      <Words variant="large">{tr(abilities[level])}</Words>
      <FormatCard level={level} />
      {grammarLevels.map((l) => {
        const done = passed.includes(l);
        return (
          <Row key={l} gap={8}>
            <Icon
              name={done ? "verified" : "lock-outline"}
              color={done ? verdicts.correct.text : undefined}
            />
            <Text>
              {done
                ? tr("{0} passed", l.toUpperCase())
                : tr("{0} not passed yet", l.toUpperCase())}
            </Text>
          </Row>
        );
      })}
      <Card style={{ gap: 6 }}>
        <Text variant="title">{tr("To pass")}</Text>
        <Text>{tr("• At least {0}% in every part", minimumPercent)}</Text>
        <Text>{tr("• An average of at least {0}%", passAveragePercent)}</Text>
      </Card>
      {hasKey ? (
        <Bottom>
          <Button
            icon="play-arrow"
            label={tr("Start exam")}
            onPress={() => {
              startedExam.set({ level });
              router.push("/sit-exam");
            }}
          />
        </Bottom>
      ) : (
        <AddKey about={tr("Needed for writing, reading and exams")} />
      )}
      {past.length > 0 && (
        <>
          <Divider />
          <Text variant="title">{tr("Past exams")}</Text>
          <Text>{tr("Open one to see the marked answers.")}</Text>
          {past.map((attempt) => {
            const result = examResult(attempt);
            const tint = verdicts[result.passed ? "correct" : "wrong"];
            return (
              <Pressable
                key={attempt.taken_at}
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: "/sit-exam", params: { taken: attempt.taken_at } })
                }
                style={{ paddingVertical: 10 }}
              >
                <Row>
                  <Icon name={result.passed ? "verified" : "replay"} color={tint.text} />
                  <Fill>
                    <Text>
                      {attempt.exam.isWeekly && `${tr("Weekly test")} `}
                      {attempt.exam.level.toUpperCase()} — {result.average}%
                    </Text>
                    <Text variant="small">{shortDate(attempt.at)}</Text>
                  </Fill>
                  <Icon name="chevron-right" />
                </Row>
              </Pressable>
            );
          })}
        </>
      )}
    </Screen>
  );
}
