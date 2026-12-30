import { router } from "expo-router";
import { LanguageRequest } from "../components/language-request";
import { ownName } from "../languages/spoken";
import { useApp } from "../state/app";
import { Screen } from "../ui/screen";

export default function RequestLanguage() {
  const spoken = useApp((s) => s.spoken);
  return (
    <Screen>
      <LanguageRequest known={ownName(spoken)} onDone={router.back} />
    </Screen>
  );
}
