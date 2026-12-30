import { router, Stack } from "expo-router";
import { LanguageList } from "../components/language-list";
import { capital } from "../core/wrong-words";
import { tr } from "../languages/tr";
import { setMenusInTarget, setSpoken, useApp } from "../state/app";
import { Group, ListRow } from "../ui/list";
import { Screen } from "../ui/screen";
import { Text } from "../ui/text";

/** What the learner speaks, or for practice the language being learnt. */
export default function MenuLanguage() {
  const { course, spoken, menusInTarget } = useApp();
  const pick = (change: () => void) => {
    router.back();
    change();
  };
  return (
    <Screen>
      <Stack.Screen options={{ title: tr("Menu language") }} />
      <Text>
        {tr("Menus in the language you learn are extra practice. Hold any text to see what it means.")}
      </Text>
      <Group>
        <ListRow
          title={`${capital(tr(course.target.name))} ${course.target.flag}`}
          selected={menusInTarget}
          onPress={() => pick(() => setMenusInTarget(true))}
        />
      </Group>
      <LanguageList
        search={tr("Search")}
        without={course.target.name}
        selected={menusInTarget ? "" : spoken.name}
        onPick={(language) => pick(() => setSpoken(language))}
      />
    </Screen>
  );
}
