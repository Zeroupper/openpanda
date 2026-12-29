import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { Platform } from "react-native";
import { courses, currentCourse, type Course } from "../courses";
import { backup } from "../data/database";

const mimeType = "application/octet-stream";

/** Android does not let an app into Downloads itself, but it does into this. */
const documents =
  Platform.OS === "android"
    ? "content://com.android.externalstorage.documents/document/primary%3ADocuments"
    : undefined;

/** Of the folder picker on Android and on iOS. */
const cancelled = ["ERR_PICKER_CANCELLED", "ERR_FILE_PICKING_CANCELLED"];

/** With the time, as the iPhone refuses a name that is there already. */
const fileName = (what: string) =>
  `openpanda-${what}-${new Date().toISOString().slice(0, 19).replaceAll(":", "-")}`;
const progressName = (course: Course) => `${fileName(course.id)}.db`;

/** In a folder the learner picks. False if they pick none. */
async function save(name: string, type: string, content: string | Uint8Array) {
  const folder = await Directory.pickDirectoryAsync(documents).catch((e) => {
    if (cancelled.includes(e.code)) return undefined;
    throw e;
  });
  if (!folder) return false;
  await folder.createFile(name, type).write(content);
  return true;
}

export const saveProgress = (course: Course) =>
  save(progressName(course), mimeType, backup(course));

export const saveCode = (code: string) =>
  save(`${fileName("recovery-code")}.txt`, "text/plain", code);

/** Hands the progress in a course over as a file, to send or upload. */
export async function shareProgress(course: Course) {
  const file = new File(Paths.cache, progressName(course));
  file.create({ overwrite: true });
  await file.write(backup(course));
  await shareAsync(file.uri, { mimeType });
}

/** The file the learner picks, if any, and the course it is of. Only its name
 * tells: a renamed one is taken to be of the current course. */
export async function pickProgress() {
  const { canceled, result } = await File.pickFileAsync({ initialUri: documents });
  if (canceled) return undefined;
  const course = courses.find((c) => result.name.includes(c.id)) ?? currentCourse();
  return { course, bytes: await result.bytes() };
}
