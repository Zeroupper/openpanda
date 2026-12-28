import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { topics } from "../../core/answers";
import { grammarLevels, type GrammarLevel } from "../../core/level";
import { findWeakSpots } from "../../core/weak-spots";
import { tr } from "../../languages/tr";
import { useApp } from "../../state/app";
import { Button } from "../../ui/button";
import { Card, Fill, Row } from "../../ui/card";
import { Icon } from "../../ui/icon";
import { Pressable } from "../../ui/pressable";
import { Group, ListRow } from "../../ui/list";
import { Screen } from "../../ui/screen";
import { Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";

const open = (id: string) => router.push({ pathname: "/grammar/[id]", params: { id } });

/** The next topic on top, then all of them, with only its level unfolded. */
export default function Grammar() {
  const { verdicts } = useTheme();
  const { grammar, finishedLessons, answers, level: own } = useApp();
  const weak = new Set(findWeakSpots(answers, Date.now()).map((s) => s.topic));
  const left = grammar.filter((l) => !finishedLessons.has(l.id));
  const next = left.find((l) => l.level === own) ?? left[0];
  const [folded, setFolded] = useState<Partial<Record<GrammarLevel, boolean>>>({});
  return (
    <Screen>
      <Text variant="headline">{tr("Grammar")}</Text>
      {next && (
        <Card style={{ gap: 12 }}>
          <View>
            <Text variant="small">
              {tr("Next for you")} · {next.level.toUpperCase()}
            </Text>
            <Text variant="heading">{next.title}</Text>
            <Text>{next.subtitle}</Text>
          </View>
          <Button label={tr("Start")} onPress={() => open(next.id)} />
        </Card>
      )}
      {grammarLevels.map((level) => {
        const lessons = grammar.filter((l) => l.level === level);
        if (lessons.length === 0) return null;
        const done = lessons.filter((l) => finishedLessons.has(l.id)).length;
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
                  <Text variant="label">{level.toUpperCase()}</Text>
                </Fill>
                {done === lessons.length && (
                  <Icon name="check-circle" color={verdicts.correct.text} />
                )}
                <Text>
                  {done} / {lessons.length}
                </Text>
                <Icon name={isOpen ? "expand-less" : "expand-more"} />
              </Row>
            </Pressable>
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
    </Screen>
  );
}
