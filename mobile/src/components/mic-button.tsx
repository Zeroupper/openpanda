import { useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { usePause } from "../device/pause";
import { tr } from "../languages/tr";
import { Icon } from "../ui/icon";
import { Pressable } from "../ui/pressable";
import { raised, useTheme } from "../ui/theme";

const button = 92;
const stroke = 7;
const size = button + 4 * stroke;
const radius = (size - stroke) / 2;
const length = 2 * Math.PI * radius;
/** Between two words of a sentence the ring stays full. */
const betweenWordsMs = 400;

type Props = { listening: boolean; disabled?: boolean; onPress: () => void };

export function MicButton({ listening, disabled, onPress }: Props) {
  const { hues } = useTheme();
  const pause = usePause((s) => s.pause);
  const color = listening ? hues.coral : hues.green;
  return (
    <View style={{ alignSelf: "center", padding: 2 * stroke }}>
      {listening && pause && <PauseRing ms={pause.ms} since={pause} />}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={listening ? tr("Stop") : tr("Speak")}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          {
            padding: 22,
            borderRadius: button / 2,
            backgroundColor: color,
            opacity: disabled ? 0.4 : 1,
          },
          raised({ color }, pressed),
        ]}
      >
        <Icon name={listening ? "stop" : "mic"} size={48} color="#ffffff" />
      </Pressable>
    </View>
  );
}

const MovingCircle = Animated.createAnimatedComponent(Circle);

/** Runs empty while the learner is silent, and fills up with every word. The
 * microphone goes off when it is empty. */
function PauseRing({ ms, since }: { ms: number; since: object }) {
  const { hues, field } = useTheme();
  const [gone] = useState(() => new Animated.Value(0));
  useEffect(() => {
    gone.setValue(0);
    const run = Animated.timing(gone, {
      toValue: length,
      delay: betweenWordsMs,
      duration: ms - betweenWordsMs,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    run.start();
    return () => run.stop();
  }, [gone, ms, since]);
  const ring = { cx: size / 2, cy: size / 2, r: radius, strokeWidth: stroke, fill: "none" };
  return (
    <Svg
      testID="pause"
      width={size}
      height={size}
      pointerEvents="none"
      style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}
    >
      <Circle {...ring} stroke={field} />
      <MovingCircle
        {...ring}
        stroke={hues.coral}
        strokeDasharray={length}
        strokeDashoffset={gone}
      />
    </Svg>
  );
}
