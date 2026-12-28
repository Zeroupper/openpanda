import { useRef } from "react";
import { ScrollView, View, type LayoutChangeEvent, type ScrollViewInstance } from "react-native";
import { levels, type Level } from "../core/level";
import { tr } from "../languages/tr";
import { setLevel, useApp } from "../state/app";
import { Icon } from "./icon";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { raised, useTheme } from "./theme";

type Props<T> = {
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onPress: (value: T) => void;
  disabled?: boolean;
  /** On one line from edge to edge of the screen, however many there are. */
  inRow?: boolean;
};

/** How much of the chip before the selected one stays in sight. */
const peek = 60;

/** Options to tap; the selected ones have a tick. */
export function Chips<T extends string | number | null>(props: Props<T>) {
  const { options, selected, onPress, disabled, inRow } = props;
  const theme = useTheme();
  const row = useRef<ScrollViewInstance>(null);
  // The tick makes a chip wider, so this also runs when one gets selected.
  const show = ({ nativeEvent }: LayoutChangeEvent) =>
    row.current?.scrollTo({ x: Math.max(0, nativeEvent.layout.x - peek) });
  const chips = (
    <>
      {options.map(({ value, label }) => {
        const on = selected.includes(value);
        const color = on ? theme.onPrimary : theme.onSurface;
        return (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: on, disabled }}
            disabled={disabled}
            onLayout={inRow && on ? show : undefined}
            onPress={() => onPress(value)}
            style={({ pressed }) => [
              {
                minHeight: 48,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 16,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: on ? theme.primary : theme.line,
                backgroundColor: on ? theme.primary : theme.card,
                opacity: disabled ? 0.5 : 1,
              },
              raised(on ? { color: theme.primary } : { edge: theme.line }, pressed),
            ]}
          >
            {on && <Icon name="check" size={20} color={color} />}
            <Text variant="label" color={color}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </>
  );
  if (!inRow) {
    return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{chips}</View>;
  }
  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}
    >
      {chips}
    </ScrollView>
  );
}

export const levelOptions = levels.map((value) => ({ value, label: value.toUpperCase() }));

/** The level the AI exercises are written for. */
export function LevelPicker({ disabled }: { disabled?: boolean }) {
  const level = useApp((s) => s.level);
  return (
    <View style={{ gap: 8 }}>
      <Text variant="title">{tr("Level")}</Text>
      <Chips<Level>
        options={levelOptions}
        selected={[level]}
        onPress={setLevel}
        disabled={disabled}
      />
    </View>
  );
}
