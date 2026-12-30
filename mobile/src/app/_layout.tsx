import { Nunito_500Medium } from "@expo-google-fonts/nunito/500Medium";
import { Nunito_700Bold } from "@expo-google-fonts/nunito/700Bold";
import { Nunito_800ExtraBold } from "@expo-google-fonts/nunito/800ExtraBold";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from "expo-router";
import { LocaleDirContext } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { reloadAsync } from "expo-updates";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { ConfirmSheet } from "../components/confirm";
import { LiveCard } from "../components/live-card";
import { ReportButton } from "../components/report-button";
import { UpdateSheet } from "../components/update-sheet";
import { useLive } from "../components/use-live";
import { Welcome } from "../components/welcome";
import { WordSheet } from "../components/words";
import { scheduleReminders } from "../device/reminders";
import { prepare } from "../device/speech";
import { useApp, useRightToLeft } from "../state/app";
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

/** A link that starts the app opens on top of the tabs, so there is a way back. */
export const unstable_settings = { anchor: "(tabs)" };

export default function App() {
  const theme = useTheme();
  const header = useHeaderStyle();
  const opened = useApp((s) => s.opened);
  const isNew = useApp((s) => s.isNew);
  const direction = useRightToLeft() ? "rtl" : "ltr";

  useEffect(() => {
    if (isNew) return;
    scheduleReminders();
    prepare([]); // the first speech would wait for the voice to open
  }, [opened, isNew]);

  const wantsTutor = useRef(false);
  useEffect(() => {
    if (!isNew && wantsTutor.current) router.push("/api-key");
  }, [isNew]);

  useFreshStart();
  useLive();

  // Without them the phone's own font still works.
  const [loaded, failed] = useFonts({ Nunito_500Medium, Nunito_700Bold, Nunito_800ExtraBold });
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
      {/* The phone's own headers do not follow the View. */}
      <LocaleDirContext value={direction}>
        <View style={{ flex: 1, direction }}>
          <StatusBar style={theme.dark ? "light" : "dark"} />
          {/* Another course has other menus, so every screen is built again. */}
          {isNew ? (
            <Welcome onSetUpTutor={() => (wantsTutor.current = true)} />
          ) : (
            <Stack key={opened} screenOptions={{ ...header, title: "", headerRight: ReportButton }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="streak" options={{ headerShown: false, animation: "fade" }} />
            </Stack>
          )}
          <LiveCard />
          <WordSheet />
          <ConfirmSheet />
          <UpdateSheet />
        </View>
      </LocaleDirContext>
    </ThemeProvider>
  );
}
