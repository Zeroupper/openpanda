import { courses } from "../courses";
import { tr } from "../languages/tr";
import { switchCourse, useApp } from "../state/app";
import { Flags } from "./flags";
import { PickerSheet } from "./picker-sheet";
import { RequestLanguage } from "./request-language";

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
      <RequestLanguage label={tr("Request a language")} />
    </PickerSheet>
  );
}
