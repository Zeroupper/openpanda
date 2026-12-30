import { currentCourse } from "../courses";
import { spokenLanguage } from "../languages/tr";

/** The language being learnt and the one the learner speaks, the way the prompts write them. */
export function names() {
  const { target } = currentCourse();
  if (!target.teaching) throw new Error(`${target.name} cannot be learnt: it has no teaching`);
  return {
    target: target.name.toUpperCase(),
    known: spokenLanguage().name.toUpperCase(),
    teaching: target.teaching,
  };
}

/** How most prompts open. */
export function teacher() {
  const { target, known } = names();
  return `You are a teacher of ${target} for ${known} speakers.`;
}
