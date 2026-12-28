import type { ComponentProps } from "react";
import { Text as NativeText, TextInput, type TextProps } from "react-native";
import { useApp } from "../state/app";
import { useHold } from "./pressable";
import { useTheme } from "./theme";

/** Each weight is a font of its own. */
export const fonts = {
  500: "Nunito_500Medium",
  700: "Nunito_700Bold",
  800: "Nunito_800ExtraBold",
} as const;

const variants = {
  small: { fontSize: 14, weight: 500 },
  body: { fontSize: 16, weight: 500 },
  large: { fontSize: 18, weight: 500 },
  label: { fontSize: 17, weight: 700 },
  title: { fontSize: 18, weight: 700 },
  heading: { fontSize: 22, weight: 800 },
  headline: { fontSize: 25, weight: 800 },
  word: { fontSize: 40, weight: 800 },
} as const;

/** Whether words are too wide to have something beside them. */
export const useBigText = () => useApp((s) => s.textScale > 1.4);

type Props = TextProps & {
  variant?: keyof typeof variants;
  /** Instead of the ones of the variant. */
  size?: number;
  weight?: keyof typeof fonts;
  color?: string;
  center?: boolean;
  /** Part of an exercise, where a translation would help too much. */
  isSecret?: boolean;
};

/** Text at the size chosen in Settings, which replaces the phone's own. Holding
 * what the app itself says translates it. */
export function Text(props: Props) {
  const { variant = "body", size, weight, color, center, isSecret, style, ...rest } = props;
  const { onSurface } = useTheme();
  const scale = useApp((s) => s.textScale);
  const font = variants[variant];
  const fontSize = (size ?? font.fontSize) * scale;
  const hold = useHold(isSecret ? undefined : rest.children);
  return (
    <NativeText
      allowFontScaling={false}
      onLongPress={hold}
      {...rest}
      style={[
        {
          fontFamily: fonts[weight ?? font.weight],
          fontSize,
          lineHeight: fontSize * 1.35,
          color: color ?? onSurface,
        },
        center && { textAlign: "center" },
        style,
      ]}
    />
  );
}

type InputProps = ComponentProps<typeof TextInput> & { size?: number };

export function Input({ size = 20, style, ...props }: InputProps) {
  const theme = useTheme();
  const scale = useApp((s) => s.textScale);
  return (
    <TextInput
      allowFontScaling={false}
      placeholderTextColor={theme.onSurfaceVariant}
      selectionColor={theme.primary}
      {...props}
      style={[
        {
          fontFamily: fonts[500],
          fontSize: size * scale,
          color: theme.onSurface,
          backgroundColor: theme.card,
          borderColor: theme.outline,
          borderWidth: 2,
          borderRadius: 18,
          padding: 16,
        },
        style,
      ]}
    />
  );
}
