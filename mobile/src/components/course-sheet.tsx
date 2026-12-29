import { router } from "expo-router";
import { courses } from "../courses";
import { tr } from "../languages/tr";
import { switchCourse, useApp } from "../state/app";
import { Button } from "../ui/button";
import { Flags } from "./flags";
import { PickerSheet } from "./picker-sheet";

/** To switch to another course. */
export function CourseSheet({ onClose }: { onClose: () => void }) {
  const current = useApp((s) => s.course);
  return (
    <PickerSheet
      title={tr("Language")}
      about={tr("Each language keeps its own progress.")}
      options={courses.map((c) => ({ value: c.id, title: c.title, start: <Flags course={c} /> }))}
      selected={current.id}
      onPick={(id) => switchCourse(courses.find((c) => c.id === id)!)}
      onClose={onClose}
    >
      <Button
        kind="text"
        label={tr("Request a language")}
        onPress={() => {
          onClose();
          router.push("/request-language");
        }}
      />
    </PickerSheet>
  );
}
