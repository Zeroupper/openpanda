import { View, type TextStyle } from "react-native";
import type { Course } from "../courses";
import { Text } from "../ui/text";

/** The language learnt, on top of the one it is explained in. */
export const Flags = ({ course }: { course: Course }) => (
  <View style={{ width: 46, height: 40, direction: "ltr" }}>
    <Flag emoji={course.known.flag} size={20} style={{ position: "absolute" }} />
    <Flag emoji={course.target.flag} size={26} style={{ position: "absolute", left: 12, top: 6 }} />
  </View>
);

type FlagProps = { emoji: string; size: number; style?: TextStyle };

/** At one size, whatever the text size, so that the two keep their places. */
export const Flag = ({ emoji, size, style }: FlagProps) => (
  <Text style={[{ fontSize: size, lineHeight: size * 1.3 }, style]}>{emoji}</Text>
);
