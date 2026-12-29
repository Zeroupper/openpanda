import { HeaderHeightContext } from "expo-router/react-navigation";
import { useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { capital } from "../core/wrong-words";
import { courses, type Course } from "../courses";
import { menuText, tr } from "../languages/tr";
import { previewCourse, switchCourse, useApp } from "../state/app";
import { Button } from "../ui/button";
import { Group, ListRow } from "../ui/list";
import { Bottom, Screen } from "../ui/screen";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";
import { Flag } from "./flags";
import { LanguageRequest } from "./language-request";
import { Mascot } from "./mascot";

const spoken = [...new Set(courses.map((c) => c.known))];

type Step = "speak" | "about" | "learn" | "tutor" | "request";

/** Instead of the app until a course is picked: what it is, in the language
 * already known, and which one to learn. */
export function Welcome({ onSetUpTutor }: { onSetUpTutor: () => void }) {
  const { surface } = useTheme();
  const { top } = useSafeAreaInsets();
  const { known } = useApp((s) => s.course);
  const [step, setStep] = useState<Step>("speak");
  const [before, setBefore] = useState<Step>("speak");
  const [course, setCourse] = useState<Course>();

  const request = () => {
    setBefore(step);
    setStep("request");
  };

  const steps: Record<Step, () => React.ReactNode> = {
    speak: () => (
      <>
        <Panda />
        {spoken.map((language) => (
          <Text key={language.name} variant="title" center>
            {menuText(language, "Which language do you speak?")}
          </Text>
        ))}
        <Group>
          {spoken.map((language) => (
            <ListRow
              key={language.name}
              start={<Flag emoji={language.flag} size={26} />}
              title={capital(menuText(language, language.name))}
              onPress={() => {
                previewCourse(courses.find((c) => c.known === language)!);
                setStep("about");
              }}
            />
          ))}
        </Group>
        <Button
          kind="text"
          label="My language is not here"
          onPress={() => {
            previewCourse(courses.find((c) => c.known.name === "English")!);
            request();
          }}
        />
      </>
    ),
    about: () => (
      <>
        <Panda />
        <Text variant="headline" center>
          {tr("Learn languages for real")}
        </Text>
        <Text center>{tr("Free and open source. No ads, no subscription.")}</Text>
        <Group>
          <ListRow
            icon="style"
            hue="orange"
            title={tr("Vocabulary")}
            about={tr("Words come back until you know them")}
          />
          <ListRow
            icon="school"
            hue="blue"
            title={tr("Grammar")}
            about={tr("Short lessons, then exercises")}
          />
          <ListRow
            icon="group"
            hue="green"
            title={tr("Friends")}
            about={tr("Race each other in quizzes")}
          />
          <ListRow
            icon="auto-awesome"
            hue="purple"
            title={tr("AI tutor")}
            about={tr("Lessons made from your own mistakes")}
          />
        </Group>
        <Bottom>
          <Button label={tr("Next")} onPress={() => setStep("learn")} />
          <Button kind="text" label={tr("Back")} onPress={() => setStep("speak")} />
        </Bottom>
      </>
    ),
    learn: () => (
      <>
        <Panda />
        <Text variant="headline" center>
          {tr("What do you want to learn?")}
        </Text>
        <Group>
          {courses
            .filter((c) => c.known === known)
            .map((c) => (
              <ListRow
                key={c.id}
                start={<Flag emoji={c.target.flag} size={26} />}
                title={capital(tr(c.target.name))}
                onPress={() => {
                  setCourse(c);
                  setStep("tutor");
                }}
              />
            ))}
        </Group>
        <Button kind="text" label={tr("Request a language")} onPress={request} />
        <Bottom>
          <Button kind="text" label={tr("Back")} onPress={() => setStep("about")} />
        </Bottom>
      </>
    ),
    tutor: () => (
      <>
        <Panda />
        <Text variant="headline" center>
          {tr("Do you want an AI tutor?")}
        </Text>
        <Text center>
          {tr("It plans your week, talks with you and corrects your writing.")}
        </Text>
        <Text center>
          {tr("The AI tutor runs on your own OpenRouter account. You only pay for what you use.")}
        </Text>
        <Text center>{tr("Everything else is free, and you can add it later.")}</Text>
        <Bottom>
          <Button
            label={tr("Set up my tutor")}
            onPress={() => {
              onSetUpTutor();
              switchCourse(course!);
            }}
          />
          <Button kind="outlined" label={tr("Start without it")} onPress={() => switchCourse(course!)} />
        </Bottom>
      </>
    ),
    request: () => (
      <LanguageRequest
        canCancel
        known={before === "learn" ? tr(known.name) : undefined}
        onDone={() => setStep(before)}
      />
    ),
  };

  return (
    <HeaderHeightContext value={0}>
      <View style={{ flex: 1, paddingTop: top, backgroundColor: surface }}>
        <Screen scrollKey={step}>{steps[step]()}</Screen>
      </View>
    </HeaderHeightContext>
  );
}

const Panda = () => (
  <View style={{ alignItems: "center" }}>
    <Mascot pose="waving" size={130} playing />
  </View>
);
