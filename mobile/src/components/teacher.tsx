import * as Haptics from "expo-haptics";
import { useFocusEffect, useIsFocused } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { dayOf } from "../core/days";
import { daysAway, moodOf, type Mood } from "../core/mascot";
import type { Stats } from "../core/stats";
import { tr } from "../languages/tr";
import { useApp } from "../state/app";
import { Pressable } from "../ui/pressable";
import { useTheme } from "../ui/theme";
import { masterPoses, PandaMaster } from "./panda-master";
import { Words } from "./words";

function words(mood: Mood, { activeDays, streak }: Stats, now: number): string {
  const away = daysAway(activeDays, now);
  switch (mood) {
    case "waving":
      return activeDays.length === 0
        ? tr("Hi! I’m your teacher. Shall we start?")
        : tr("Ready for day {0}?", streak + 1);
    case "excited":
      return streak > 1
        ? tr("{0} days in a row! I’m so proud of you!", streak)
        : tr("You did it! I knew you would.");
    case "worried":
      return tr("The day is almost over. One quick round?");
    case "sad":
      if (streak === 0) return tr("Your streak is gone. Today we start a new one!");
      return away === 1
        ? tr("You missed yesterday. It cost a heart, but your streak is safe.")
        : tr("You missed {0} days. It cost {0} hearts, but your streak is safe.", away);
    case "sleepy":
      return activeDays.includes(dayOf(now))
        ? tr("Good night! See you tomorrow.")
        : tr("Still up? One round, then bed.");
  }
}

const wisdoms = () => [
  tr("Hmm. From small words grow big conversations."),
  tr("Fear no mistake. It may be your best teacher."),
  tr("Slowly grows the bamboo. But it grows."),
  tr("Speak first. Perfect comes later."),
  tr("Forgot a word? Good. Now you learn it twice."),
  tr("Fall off the stick seven times. Climb up eight."),
  tr("Quiet the mind. Then open the mouth."),
  tr("One lesson today is worth ten tomorrow."),
  tr("Strong is the one who comes back every day."),
  tr("Two ears you have, and one mouth. Listen twice."),
  tr("Even a master was once a beginner. And hungry."),
  tr("The hardest step is the first. You just took it."),
  tr("Breathe in. Breathe out. Learn a word."),
  tr("Hmm. Patience you need. And snacks."),
];

const size = 144;
const any = (count: number) => Math.floor(Math.random() * count);

/** The old master, standing on the card below. He starts with `news` about that
 * card or how the work is going. When tapped, and sometimes on coming back, he
 * says something wise. */
export function Teacher({ news }: { news?: string }) {
  const { card } = useTheme();
  const stats = useApp((s) => s.stats);
  const playing = useIsFocused();
  const [wisdom, setWisdom] = useState<number>();
  const [pose, setPose] = useState(0);
  const speakWisely = () => {
    const { length } = wisdoms();
    // Never the same twice in a row.
    setWisdom((last) =>
      last === undefined ? any(length) : (last + 1 + any(length - 1)) % length,
    );
    setPose((last) => (last + 1) % masterPoses.length);
  };
  useFocusEffect(
    useCallback(
      () => () => {
        if (any(2)) speakWisely();
        else setWisdom(undefined);
      },
      [],
    ),
  );

  const now = Date.now();
  const mood = moodOf(stats, now);
  // What missed days have cost goes before the news.
  const greeting = (mood !== "sad" && news) || words(mood, stats, now);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: -31, zIndex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("Your teacher")}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          speakWisely();
        }}
      >
        <PandaMaster pose={masterPoses[pose]} size={size} playing={playing} />
      </Pressable>
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", marginBottom: 31 }}>
        <View
          style={{
            width: 16,
            height: 16,
            marginLeft: 6,
            marginRight: -10,
            borderRadius: 3,
            backgroundColor: card,
            transform: [{ rotate: "45deg" }],
          }}
        />
        <View style={{ flexShrink: 1, backgroundColor: card, borderRadius: 22, padding: 14 }}>
          <Words weight={700}>
            {wisdom === undefined ? greeting : wisdoms()[wisdom]}
          </Words>
        </View>
      </View>
    </View>
  );
}
