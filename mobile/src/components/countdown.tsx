import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { playSound } from "../device/sounds";
import { tr } from "../languages/tr";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";
import { usePassed } from "./use-passed";

const goLastsMs = 700;

/** 3, 2, 1, go: on top of everything until just after the start. */
export function Countdown({ startAt }: { startAt: number }) {
  const isOver = usePassed(startAt + goLastsMs);
  const [count, setCount] = useState<number>();

  useEffect(() => {
    const timers = [3, 2, 1, 0]
      .map((left) => ({ left, wait: startAt - left * 1000 - Date.now() }))
      .filter(({ wait }) => wait > 0)
      .map(({ left, wait }) =>
        setTimeout(() => {
          setCount(left);
          playSound(left ? "tick" : "go");
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle[left ? "Medium" : "Heavy"]);
        }, wait),
      );
    return () => timers.forEach(clearTimeout);
  }, [startAt]);

  if (isOver) return null;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}
    >
      {count === undefined ? (
        <Text variant="headline">{tr("Get ready!")}</Text>
      ) : (
        <Pop key={count}>{count ? String(count) : tr("GO!")}</Pop>
      )}
    </View>
  );
}

function Pop({ children }: { children: string }) {
  const { primary } = useTheme();
  const [size] = useState(() => new Animated.Value(0.3));
  useEffect(() => {
    const pop = Animated.spring(size, { toValue: 1, bounciness: 14, useNativeDriver: true });
    pop.start();
    return () => pop.stop();
  }, [size]);
  return (
    <Animated.View
      style={{
        minWidth: 190,
        height: 190,
        paddingHorizontal: 24,
        borderRadius: 95,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: primary,
        transform: [{ scale: size }],
      }}
    >
      <Text size={90} weight={900} color="#3a2a00" numberOfLines={1} adjustsFontSizeToFit>
        {children}
      </Text>
    </Animated.View>
  );
}
