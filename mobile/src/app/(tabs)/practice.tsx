import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AiPreview, type Preview } from "../../components/ai-preview";
import { skillHues, skillIcons, skillLabel, skillRoutes } from "../../components/skills";
import type { Skill } from "../../core/answers";
import { tr } from "../../languages/tr";
import { useApp } from "../../state/app";
import { personalLesson } from "../../state/lesson";
import { Screen } from "../../ui/screen";
import { Text } from "../../ui/text";
import { Tile } from "../../ui/tile";

export default function Practice() {
  const hasKey = useApp((s) => s.hasKey);
  const language = tr(useApp((s) => s.course).target.name);
  const [shown, setShown] = useState<Preview>();
  const [lesson, setLesson] = useState(personalLesson);
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (!first.current) setLesson(personalLesson());
      first.current = false;
    }, []),
  );
  const tile = (skill: Skill, about: string, title = skillLabel(skill)) => (
    <Tile
      wide
      icon={skillIcons[skill]}
      hue={skillHues[skill]}
      title={title}
      about={about}
      onPress={() => router.push(skillRoutes[skill])}
    />
  );
  const withAi = (skill: Exclude<Preview, "talk">, about: string) => (
    <Tile
      wide
      isLocked={!hasKey}
      icon={skillIcons[skill]}
      hue={skillHues[skill]}
      title={skillLabel(skill)}
      about={about}
      onPress={() => (hasKey ? router.push(skillRoutes[skill]) : setShown(skill))}
    />
  );
  return (
    <Screen>
      <Text variant="headline">{tr("Practice")}</Text>
      {lesson.length > 0 &&
        tile("lesson", lesson.map((part) => part.title).join(", "), tr("Fix mistakes"))}
      {/* Without the AI, so they need no key. */}
      {tile("words", tr("Cards with the words you need next."))}
      {tile("speaking", tr("Say a sentence out loud."))}
      {!hasKey && (
        <Text variant="title" style={{ marginTop: 8 }}>
          {tr("With the AI tutor")}
        </Text>
      )}
      <Tile
        wide
        isLocked={!hasKey}
        icon="record-voice-over"
        hue="teal"
        title={tr("Conversation")}
        about={tr("Talk with the tutor out loud, about real situations.")}
        onPress={() => (hasKey ? router.push("/talk") : setShown("talk"))}
      />
      {withAi("rolePlay", tr("Talk in a real situation, word by word."))}
      {withAi("writing", tr("Write in {0} and see what to fix.", language))}
      {withAi("reading", tr("Read a short text at your level."))}
      {withAi("listening", tr("Listen, then answer the questions."))}
      {withAi("exam", tr("See if you pass your level."))}
      {shown && (
        <AiPreview
          title={shown === "talk" ? tr("Conversation") : skillLabel(shown)}
          preview={shown}
          onClose={() => setShown(undefined)}
        />
      )}
    </Screen>
  );
}
