import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { toLearn, topics } from "../../core/answers";
import { topicsLeft } from "../../core/grammar-path";
import { grammarLevels, type GrammarLevel } from "../../core/level";
import { grammarRoundSize } from "../../core/task";
import { findWeakSpots } from "../../core/weak-spots";
import { tr } from "../../languages/tr";
import { allAnswers, useApp } from "../../state/app";
import { Button } from "../../ui/button";
import { Fill, Row } from "../../ui/card";
import { Icon } from "../../ui/icon";
import { Pressable } from "../../ui/pressable";
import { Group, ListRow } from "../../ui/list";
import { ProgressBar } from "../../ui/progress";
import { Bottom, Screen } from "../../ui/screen";
import { Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";

const open = (id: string) => router.push({ pathname: "/grammar/[id]", params: { id } });

const levelName = (level: GrammarLevel) =>
  ({
    a1: tr("Beginner"),
    a2: tr("Elementary"),
    b1: tr("Intermediate"),
    b2: tr("Upper intermediate"),
    c1: tr("Proficient"),
  })[level];

/** All topics, with only the level of the next one unfolded. */
export default function Grammar() {
  const { verdicts, accent } = useTheme();
  const grammar = useApp((s) => s.grammar);
  const finishedLessons = useApp((s) => s.finishedLessons);
  const own = useApp((s) => s.level);
  const [weak, setWeak] = useState(new Set<string>());
  useFocusEffect(
    useCallback(() => {
      setWeak(new Set(findWeakSpots(allAnswers(), Date.now()).map((s) => s.topic)));
    }, []),
  );
  const next = topicsLeft(grammar, finishedLessons, own).at(0);
  const [folded, setFolded] = useState<Partial<Record<GrammarLevel, boolean>>>({});
  return (
    <Screen>
      <Text variant="headline">{tr("Grammar")}</Text>
      <Text>
        {tr(
          "Take the topics in order: read the rule, then answer {0} questions. With {1} right first time, the topic is done.",
          grammarRoundSize,
          toLearn(grammarRoundSize),
        )}
      </Text>
      {grammarLevels.map((level) => {
        const lessons = grammar.filter((l) => l.level === level);
        if (lessons.length === 0) return null;
        const done = lessons.filter((l) => finishedLessons.has(l.id)).length;
        const isSkipped =
          next && done === 0 && grammarLevels.indexOf(level) < grammarLevels.indexOf(next.level);
        const isOpen = !(folded[level] ?? level !== next?.level);
        return (
          <View key={level} style={{ gap: 6 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              onPress={() => setFolded({ ...folded, [level]: isOpen })}
            >
              <Row style={{ minHeight: 48, paddingHorizontal: 6 }}>
                <Fill>
                  <Text variant="label">
                    {level.toUpperCase()} · {levelName(level)}
                  </Text>
                  <Text variant="small">
                    {isSkipped
                      ? tr("Below your level, so you can skip it")
                      : tr("{0} of {1} done", done, lessons.length)}
                  </Text>
                </Fill>
                {done === lessons.length && (
                  <Icon name="check-circle" color={verdicts.correct.text} />
                )}
                <Icon name={isOpen ? "expand-less" : "expand-more"} />
              </Row>
            </Pressable>
            {isOpen && <ProgressBar value={done / lessons.length} />}
            {isOpen && (
              <Group>
                {lessons.map(({ id, title, subtitle }) => {
                  const isWeak = weak.has(topics.grammar + id);
                  return (
                    <ListRow
                      key={id}
                      start={
                        finishedLessons.has(id) ? (
                          <Icon name="check-circle" size={30} color={verdicts.correct.text} />
                        ) : id === next?.id ? (
                          <Icon name="play-circle-filled" size={30} color={accent} />
                        ) : (
                          <Icon name="radio-button-unchecked" size={30} />
                        )
                      }
                      title={title}
                      about={subtitle}
                      end={
                        isWeak ? (
                          <Text variant="small" weight={700} color={verdicts.almost.text}>
                            {tr("Needs work")}
                          </Text>
                        ) : undefined
                      }
                      onPress={() => open(id)}
                    />
                  );
                })}
              </Group>
            )}
          </View>
        );
      })}
      {next && (
        <Bottom>
          <Text variant="small" center>
            {tr("Next for you")} · {next.level.toUpperCase()}
          </Text>
          <Button label={tr("Start: {0}", next.title)} onPress={() => open(next.id)} />
        </Bottom>
      )}
    </Screen>
  );
}
