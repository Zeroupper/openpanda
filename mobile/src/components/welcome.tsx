import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { capital } from "../core/wrong-words";
import { courses } from "../courses";
import { menuText } from "../languages/tr";
import type { Language } from "../languages/types";
import { switchCourse } from "../state/app";
import { Group, ListRow } from "../ui/list";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";
import { Flag } from "./flags";
import { Mascot } from "./mascot";
import { RequestLanguage } from "./request-language";

const spoken = [...new Set(courses.map((c) => c.known))];

/** Instead of the app until a course is picked: the language already known, then
 * the one to learn. */
export function Welcome() {
  const { surface } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const [known, setKnown] = useState<Language>();
  return (
    <ScrollView
      style={{ backgroundColor: surface }}
      contentContainerStyle={{ padding: 20, paddingTop: 20 + top, paddingBottom: 20 + bottom, gap: 14 }}
    >
      <View style={{ alignItems: "center", gap: 6 }}>
        <Mascot pose="waving" size={144} playing />
        {spoken.map((language) => (
          <Text key={language.name} variant="title" center>
            {menuText(language, "Which language do you speak?")}
          </Text>
        ))}
      </View>
      <Group>
        {spoken.map((language) => (
          <ListRow
            key={language.name}
            start={<Flag emoji={language.flag} size={26} />}
            title={capital(menuText(language, language.name))}
            selected={language === known}
            onPress={() => setKnown(language)}
          />
        ))}
      </Group>
      {known && (
        <>
          <Text variant="title" center>
            {menuText(known, "What do you want to learn?")}
          </Text>
          <Group>
            {courses
              .filter((c) => c.known === known)
              .map((course) => (
                <ListRow
                  key={course.id}
                  start={<Flag emoji={course.target.flag} size={26} />}
                  title={capital(menuText(known, course.target.name))}
                  onPress={() => switchCourse(course)}
                />
              ))}
          </Group>
        </>
      )}
      <RequestLanguage
        label={(known ? [known] : spoken)
          .map((language) => menuText(language, "Request a language"))
          .join(" / ")}
      />
    </ScrollView>
  );
}
