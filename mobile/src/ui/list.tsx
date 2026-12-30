import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { Fill, Row } from "./card";
import { Icon, IconBadge, type IconName } from "./icon";
import type { Hue } from "./palettes";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { useTheme } from "./theme";

/** Rows that belong together. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  const { line, onSurfaceVariant } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {title && (
        <Text variant="small" weight={700} color={onSurfaceVariant} style={{ marginStart: 6 }}>
          {title}
        </Text>
      )}
      {/* What shows between the rows is the line. */}
      <View style={{ borderRadius: 22, overflow: "hidden", backgroundColor: line, gap: 1 }}>
        {children}
      </View>
    </View>
  );
}

type Props = {
  title: string;
  /** What it is for, or what it is set to. */
  about?: string;
  /** Before the title. */
  start?: ReactNode;
  icon?: IconName;
  hue?: Hue;
  /** Instead of the arrow. */
  end?: ReactNode;
  /** For one of a list to pick from. */
  selected?: boolean;
  onPress?: () => void;
};

export function ListRow(props: Props) {
  const { title, about, start, icon, hue = "grey", end, selected, onPress } = props;
  const { card, field, accent, onSurfaceVariant } = useTheme();
  const look: ViewStyle = {
    minHeight: 60,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: card,
  };
  const content = (
    <Row>
      {start}
      {icon && <IconBadge name={icon} hue={hue} />}
      <Fill>
        <Text weight={700}>{title}</Text>
        {about && (
          <Text variant="small" color={onSurfaceVariant}>
            {about}
          </Text>
        )}
      </Fill>
      {selected === undefined ? (
        (end ?? (onPress && <Icon name="chevron-right" />))
      ) : selected ? (
        <Icon name="check-circle" size={28} color={accent} />
      ) : (
        <Icon name="radio-button-unchecked" size={28} />
      )}
    </Row>
  );
  if (!onPress) return <View style={look}>{content}</View>;
  return (
    <Pressable
      accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && { backgroundColor: field }]}
    >
      {content}
    </Pressable>
  );
}
