import { router } from "expo-router";
import { LanguageRequest } from "../components/language-request";
import { tr } from "../languages/tr";
import { useApp } from "../state/app";
import { Screen } from "../ui/screen";

export default function RequestLanguage() {
  const { known } = useApp((s) => s.course);
  return (
    <Screen>
      <LanguageRequest known={tr(known.name)} onDone={router.back} />
    </Screen>
  );
}
