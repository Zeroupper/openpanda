import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator } from "react-native";
import { useRequest } from "../components/use-request";
import { toast } from "../device/dialogs";
import { tr } from "../languages/tr";
import { finishLogin } from "../state/openrouter-login";
import { Button } from "../ui/button";
import { ErrorBox } from "../ui/feedback";
import { Bottom, Screen } from "../ui/screen";

const toKey = () => router.dismissTo("/api-key");

/** Where signing in with OpenRouter ends. */
export default function OpenRouter() {
  const { code = "" } = useLocalSearchParams<{ code?: string }>();
  const request = useRequest();
  useEffect(() => {
    request.run(
      () => finishLogin(code),
      () => {
        toast(tr("API key saved."));
        toKey();
      },
    );
    // Once: a code works one time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Screen>
      <Stack.Screen options={{ title: tr("OpenRouter key") }} />
      {request.error ? (
        <>
          <ErrorBox message={request.error} />
          <Bottom>
            <Button label={tr("Back")} onPress={toKey} />
          </Bottom>
        </>
      ) : (
        <ActivityIndicator size="large" />
      )}
    </Screen>
  );
}
