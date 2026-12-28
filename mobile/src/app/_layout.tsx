import { Nunito_600SemiBold } from "@expo-google-fonts/nunito/600SemiBold";
import { Nunito_800ExtraBold } from "@expo-google-fonts/nunito/800ExtraBold";
import { Nunito_900Black } from "@expo-google-fonts/nunito/900Black";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { reloadAsync } from "expo-updates";
import { useEffect } from "react";
import { ConfirmSheet } from "../components/confirm";
import { LiveCard } from "../components/live-card";
import { UpdateSheet } from "../components/update-sheet";
import { useLive } from "../components/use-live";
import { WordSheet } from "../components/words";
import { scheduleReminders } from "../device/reminders";
import { prepare } from "../device/speech";
import { useApp } from "../state/app";
import { useHeaderStyle } from "../ui/navigation";
import { useTheme } from "../ui/theme";

/** Android may keep the app running after its window was closed. expo-speech never
 * speaks again then, so the next window starts the app anew. */
let windowClosed = false;
function useFreshStart() {
  useEffect(() => {
    if (windowClosed) reloadAsync().catch(() => {});
    return () => {
      windowClosed = true;
    };
  }, []);
}

export default function App() {
  const theme = useTheme();
  const header = useHeaderStyle();
  const opened = useApp((s) => s.opened);

  useEffect(() => {
    scheduleReminders();
    prepare([]); // the first speech would wait for the voice to open
  }, [opened]);

  useFreshStart();
  useLive();

  // Without them the phone's own font still works.
  const [loaded, failed] = useFonts({ Nunito_600SemiBold, Nunito_800ExtraBold, Nunito_900Black });
  if (!loaded && !failed) return null;

  const base = theme.dark ? DarkTheme : DefaultTheme;
  const colors = {
    ...base.colors,
    primary: theme.primary,
    background: theme.surface,
    card: theme.surface,
    text: theme.onSurface,
  };
  return (
    <ThemeProvider value={{ ...base, colors }}>
      <StatusBar style={theme.dark ? "light" : "dark"} />
      {/* Another course has other menus, so every screen is built again. */}
      <Stack key={opened} screenOptions={{ ...header, title: "" }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="streak" options={{ headerShown: false, animation: "fade" }} />
      </Stack>
      <LiveCard />
      <WordSheet />
      <ConfirmSheet />
      <UpdateSheet />
    </ThemeProvider>
  );
}
