import { router, Stack } from "expo-router";
import { createdAt } from "expo-updates";
import { useState } from "react";
import { expo } from "../../app.json";
import { confirm } from "../components/confirm";
import { CourseSheet } from "../components/course-sheet";
import { PickerSheet } from "../components/picker-sheet";
import { setAppSetting } from "../data/settings";
import { toast } from "../device/dialogs";
import { hasNaturalVoices, useVoices } from "../device/natural-voice";
import { pickProgress, saveProgress, shareProgress } from "../device/progress-file";
import { tr } from "../languages/tr";
import {
  restoreProgress,
  setMenuLanguage,
  setTextScale,
  textScales,
  useApp,
} from "../state/app";
import { sessionSize } from "../state/cards";
import { Row } from "../ui/card";
import { Group, ListRow } from "../ui/list";
import { Pressable } from "../ui/pressable";
import { Screen } from "../ui/screen";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";
import { voiceName } from "./voice";

export default function Profile() {
  const hasKey = useApp((s) => s.hasKey);
  return (
    <Screen>
      <Stack.Screen options={{ title: tr("Profile") }} />
      <Group>
        <ListRow
          icon="insights"
          hue="teal"
          title={tr("Your progress")}
          about={tr("Your words, your week and your mistakes")}
          onPress={() => router.push("/progress")}
        />
      </Group>
      <Group title={tr("Learning")}>
        <CourseSetting />
        <MenuSetting />
        {hasNaturalVoices && <VoiceSetting />}
        <SessionSetting />
        <ListRow
          icon="speed"
          hue="teal"
          title={tr("Check my level")}
          about={tr("A few questions, from easy to hard")}
          onPress={() => router.push("/level-check")}
        />
        <ListRow
          icon="flag"
          hue="coral"
          title={tr("Your goals")}
          about={tr("Why you learn and how much time you have")}
          onPress={() => router.push("/goals")}
        />
      </Group>
      <Group title={tr("AI tutor")}>
        <ListRow
          icon="vpn-key"
          hue="purple"
          title={tr("OpenRouter key")}
          about={hasKey ? tr("Saved") : tr("Needed for writing, reading and exams")}
          onPress={() => router.push("/api-key")}
        />
      </Group>
      <Group title={tr("Look")}>
        <TextSizeSetting />
      </Group>
      <BackupSetting />
      <Group title={tr("More")}>
        <ListRow icon="tune" title={tr("Advanced")} onPress={() => router.push("/advanced")} />
        <ListRow
          icon="info"
          title={tr("About and licences")}
          about={version()}
          onPress={() => router.push("/about")}
        />
      </Group>
    </Screen>
  );
}

/** Live updates keep the version number, so their date tells them apart. */
function version() {
  const updated = createdAt?.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });
  return [`OpenPanda ${expo.version}`, updated].filter(Boolean).join(" · ");
}

function CourseSetting() {
  const { target } = useApp((s) => s.course);
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListRow
        icon="translate"
        hue="blue"
        title={tr("Language")}
        about={`${tr(target.name)} ${target.flag}`}
        onPress={() => setOpen(true)}
      />
      {open && <CourseSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** In the known language, or for practice in the one being learnt. */
function MenuSetting() {
  const { course, menusInTarget } = useApp();
  const [open, setOpen] = useState(false);
  const title = tr("Menu language");
  const [known, target] = [course.known, course.target].map(({ name, flag }) => `${tr(name)} ${flag}`);
  return (
    <>
      <ListRow
        icon="menu"
        hue="purple"
        title={title}
        about={menusInTarget ? target : known}
        onPress={() => setOpen(true)}
      />
      {open && (
        <PickerSheet
          title={title}
          about={tr("Menus in the language you learn are extra practice. Hold any text to see what it means.")}
          options={[
            { value: "known", title: known },
            { value: "target", title: target },
          ]}
          selected={menusInTarget ? "target" : "known"}
          onPick={(value) => setMenuLanguage(value === "target")}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function VoiceSetting() {
  const voice = useVoices((s) => s.voice);
  return (
    <ListRow
      icon="record-voice-over"
      hue="purple"
      title={tr("Voice")}
      about={voiceName(voice)}
      onPress={() => router.push("/voice")}
    />
  );
}

function SessionSetting() {
  const [size, setSize] = useState(sessionSize);
  // Any number could be typed in here once, so the saved one stays on offer.
  const [sizes] = useState(() => [...new Set([10, 20, 30, 50, size])].sort((a, b) => a - b));
  const [open, setOpen] = useState(false);
  const title = tr("Cards per session");
  return (
    <>
      <ListRow
        icon="style"
        hue="orange"
        title={title}
        about={String(size)}
        onPress={() => setOpen(true)}
      />
      {open && (
        <PickerSheet
          title={title}
          options={sizes.map((value) => ({ value, title: String(value) }))}
          selected={size}
          onPick={(next) => {
            setSize(next);
            setAppSetting("session_size", String(next));
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const textStep = 0.1;

/** The screen itself shows what the size looks like. */
function TextSizeSetting() {
  const { field } = useTheme();
  const scale = useApp((s) => s.textScale);
  const step = (label: string, size: number, by: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() =>
        setTextScale(Math.min(textScales.max, Math.max(textScales.min, scale + by)))
      }
      style={({ pressed }) => ({
        width: 52,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        backgroundColor: field,
        opacity: pressed ? 0.5 : 1,
      })}
    >
      <Text weight={800} style={{ fontSize: size, lineHeight: size * 1.35 }}>
        A
      </Text>
    </Pressable>
  );
  return (
    <ListRow
      icon="format-size"
      hue="green"
      title={tr("Text size")}
      end={
        <Row gap={4}>
          {step(tr("Smaller"), 16, -textStep)}
          {step(tr("Larger"), 26, textStep)}
        </Row>
      }
    />
  );
}

function BackupSetting() {
  const course = useApp((s) => s.course);

  async function save() {
    if (await saveProgress(course)) toast(tr("Saved"));
  }

  async function restore() {
    const file = await pickProgress();
    if (!file) return;
    const sure = await confirm({
      title: tr("Replace your progress?"),
      message: tr(
        "The progress in {0} on this phone is replaced by the file.",
        tr(file.course.target.name),
      ),
      yes: tr("Replace"),
    });
    if (sure) restoreProgress(file.course, file.bytes);
  }

  const run = (action: () => Promise<void>) =>
    action().catch((e) => {
      console.warn("Progress file:", e);
      toast(tr("That did not work. Your progress has not changed."));
    });

  return (
    <Group title={tr("Backup")}>
      <ListRow
        icon="save-alt"
        hue="blue"
        title={tr("Save to a file")}
        onPress={() => run(save)}
      />
      <ListRow
        icon="share"
        hue="blue"
        title={tr("Send the file")}
        onPress={() => run(() => shareProgress(course))}
      />
      <ListRow
        icon="restore"
        hue="blue"
        title={tr("Restore from a file")}
        onPress={() => run(restore)}
      />
    </Group>
  );
}
