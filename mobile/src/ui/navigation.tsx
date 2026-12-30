import { lineHeight, Text } from "./text";
import { useTheme } from "./theme";

export function useHeaderStyle() {
  const theme = useTheme();
  return {
    headerStyle: { backgroundColor: theme.surface },
    headerTintColor: theme.onSurface,
    /** At one size, so that it always fits. */
    headerTitle: ({ children }: { children: string }) => (
      <Text
        weight={800}
        numberOfLines={1}
        style={{ fontSize: 24, lineHeight: lineHeight(24, children) }}
      >
        {children}
      </Text>
    ),
    headerShadowVisible: false,
    headerBackButtonDisplayMode: "minimal",
    /** Asking before leaving turns this off. Turning it back on while the screen
     * closes crashes Android, so it is always off. */
    headerBackButtonMenuEnabled: false,
  } as const;
}
