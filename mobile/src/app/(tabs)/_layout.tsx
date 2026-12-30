import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import { Animated, AppState } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CourseSheet } from "../../components/course-sheet";
import { Flags } from "../../components/flags";
import { skillIcons } from "../../components/skills";
import { daysAway } from "../../core/mascot";
import { toast } from "../../device/dialogs";
import { isFixedInKnown, tr } from "../../languages/tr";
import { refreshIfNeeded, useApp } from "../../state/app";
import { useFriends, waiting } from "../../state/friends";
import { showText } from "../../state/shown-word";
import { Row } from "../../ui/card";
import { Icon, type IconName } from "../../ui/icon";
import { Pressable } from "../../ui/pressable";
import { lineHeight, Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";

const tab = (title: string, icon: IconName, news = 0) => ({
  options: {
    title,
    tabBarIcon: ({ color }: { color: unknown }) => (
      <Icon name={icon} size={28} color={color as string} />
    ),
    // At one size, or smaller where the word is too long.
    tabBarLabel: ({ color }: { color: unknown }) => (
      <Text
        isSecret
        weight={700}
        color={color as string}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontSize: 13, lineHeight: lineHeight(13, title) }}
      >
        {title}
      </Text>
    ),
    tabBarBadge: news || undefined,
  },
  listeners: { tabLongPress: () => showText(title, isFixedInKnown(title)) },
});

export default function TabsLayout() {
  const theme = useTheme();
  const news = useFriends((s) => waiting(s.view));
  useEffect(() => {
    // It may be another day.
    const opened = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshIfNeeded();
    });
    return () => opened.remove();
  }, []);
  return (
    <Tabs
      screenOptions={{
        header: () => <Header />,
        tabBarStyle: { backgroundColor: theme.card, borderTopWidth: 0 },
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.onSurfaceVariant,
      }}
    >
      <Tabs.Screen name="index" {...tab(tr("Home"), "home")} />
      <Tabs.Screen name="practice" {...tab(tr("Practice"), "forum")} />
      <Tabs.Screen name="grammar" {...tab(tr("Grammar"), skillIcons.grammar)} />
      <Tabs.Screen name="friends" {...tab(tr("Friends"), "group", news)} />
    </Tabs>
  );
}

/** Bright enough to read on a dark screen. */
const bright = { orange: "#ff9f1c", coral: "#ff5d73" };

function Header() {
  const { surface, dark, hues, outline } = useTheme();
  const { streak, exercisesToday, hearts, wordsToNextHeart, activeDays } = useApp((s) => s.stats);
  // Until the next exercise.
  const isBroken = daysAway(activeDays, Date.now()) > 0;
  const course = useApp((s) => s.course);
  const [picking, setPicking] = useState(false);
  const insets = useSafeAreaInsets();
  const colors = dark ? bright : hues;
  return (
    <Row
      gap={0}
      style={{
        justifyContent: "space-between",
        paddingTop: insets.top + 6,
        paddingBottom: 6,
        paddingHorizontal: 20,
        backgroundColor: surface,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr("Language")}: ${course.title}`}
        hitSlop={10}
        onPress={() => setPicking(true)}
      >
        <Flags course={course} />
      </Pressable>
      <Row gap={20}>
        <Counter
          icon="local-fire-department"
          color={exercisesToday > 0 ? colors.orange : outline}
          value={streak}
          label={tr("Streak (days)")}
        />
        <Counter
          icon={isBroken ? "heart-broken" : "favorite"}
          shakes={isBroken}
          color={hearts > 0 ? colors.coral : outline}
          value={hearts}
          label={
            wordsToNextHeart === 0
              ? tr("Hearts — each missed day costs one")
              : tr("Hearts — words to the next one: {0}", wordsToNextHeart)
          }
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr("Profile")}
          hitSlop={10}
          onPress={() => router.push("/profile")}
        >
          <Icon name="account-circle" size={32} />
        </Pressable>
      </Row>
      {picking && <CourseSheet onClose={() => setPicking(false)} />}
    </Row>
  );
}

type CounterProps = {
  icon: IconName;
  color: string;
  value: number;
  label: string;
  /** Once, when it starts. */
  shakes?: boolean;
};

/** Says what it counts when tapped. */
function Counter({ icon, color, value, label, shakes = false }: CounterProps) {
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!shakes) return;
    const shake = Animated.sequence(
      [1, -1, 1, -1, 0].map((toValue) =>
        Animated.timing(turn, { toValue, duration: 110, useNativeDriver: true }),
      ),
    );
    const start = setTimeout(() => shake.start(), 600);
    return () => {
      clearTimeout(start);
      shake.stop();
    };
  }, [shakes, turn]);
  const rotate = turn.interpolate({ inputRange: [-1, 1], outputRange: ["-20deg", "20deg"] });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      hitSlop={10}
      onPress={() => toast(label)}
    >
      <Row gap={5}>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Icon name={icon} size={26} color={color} />
        </Animated.View>
        {/* At one size, so that the row always fits. */}
        <Text weight={800} color={color} style={{ fontSize: 24, lineHeight: 32 }}>
          {value}
        </Text>
      </Row>
    </Pressable>
  );
}
