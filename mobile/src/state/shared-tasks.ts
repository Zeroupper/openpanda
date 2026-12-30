import { useLastAnswer } from "../ai/chat";
import type { GrammarLevel } from "../core/level";
import { shareTask, sharedTasks, takeTask, type Slot } from "../data/friends-server";
import { aiModel, isSharing, markSeen, seenTasks } from "../data/settings";
import { useApp } from "./app";

/** An exercise the AI wrote for someone else and this learner has not had, or
 * else a new one, for others to get too. Only for what the AI writes from a topic
 * and a level: nothing of the learner may be in it. */
export async function sharedOr<T extends object>(
  topic: string,
  level: GrammarLevel,
  write: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  if (!isSharing()) return write(signal);
  const { course, db, spoken } = useApp.getState();
  // The explanations in it are in the language of the learner.
  const isOwn = spoken.name === course.known.name;
  const slot = {
    course: isOwn ? course.id : `${course.id}-${spoken.locale.toLowerCase()}`,
    level,
    topic,
  };
  const seen = seenTasks(db);
  const found = await take<T>(slot, seen).catch(() => undefined);
  signal.throwIfAborted();
  if (found) {
    markSeen(db, found.id);
    const answer = JSON.stringify(found.task);
    useLastAnswer.setState({ last: { answer, model: "shared", task: found.id } });
    return found.task;
  }
  const task = await write(signal);
  const last = { answer: JSON.stringify(task), model: aiModel() };
  useLastAnswer.setState({ last });
  if (!isSharing()) return task; // Turned off meanwhile.
  shareTask({ ...slot, task }).then(
    (id) => {
      if (id === null) return;
      markSeen(db, id);
      if (useLastAnswer.getState().last === last) {
        useLastAnswer.setState({ last: { ...last, task: id } });
      }
    },
    () => {}, // Then others do without it.
  );
  return task;
}

async function take<T>(slot: Slot, seen: Set<number>) {
  const id = (await sharedTasks(slot)).find((id) => !seen.has(id));
  return id === undefined ? undefined : { id, task: await takeTask<T>(id) };
}
