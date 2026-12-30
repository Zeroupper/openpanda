import { Linking } from "react-native";
import { translationIn } from "../core/translate";
import type { Course } from "../courses";
import type { Spoken } from "../languages";
import { languageCode } from "../languages/spoken";

type Locale = Pick<Spoken, "locale">;

/** What is explained in one language to a learner who speaks another can be in
 * either. */
export const eitherOf = (spoken: Spoken, { known }: Course): Locale =>
  spoken.name === known.name ? known : { locale: "auto" };

/** Only Chinese needs to say how it is written. */
const code = (language: Locale) =>
  language.locale.startsWith("zh") ? language.locale : languageCode(language);

const timeoutMs = 10_000;
const found = new Map<string, string>();

/** Asks Google the way its dictionary extension for Chrome does: free and without
 * a key, but not an official API, so it may refuse. Throws when it does. */
export async function translate(
  text: string,
  from: Locale,
  to: Locale,
): Promise<string | null> {
  const query = `sl=${code(from)}&tl=${code(to)}&q=${encodeURIComponent(text)}`;
  const saved = found.get(query);
  if (saved) return saved;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(
      `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&${query}`,
      { signal: abort.signal },
    );
    const translation = translationIn(await response.json());
    if (translation) found.set(query, translation);
    return translation;
  } finally {
    clearTimeout(timer);
  }
}

/** Of text in the known language. The tutor also quotes the one being learnt:
 * that comes back unchanged, and is translated the other way. `target` is the
 * side to say out loud. */
export async function translateKnown(text: string, course: Course, spoken: Spoken) {
  const { target } = course;
  const translation = await translate(text, eitherOf(spoken, course), target);
  return translation?.toLowerCase() === text.toLowerCase()
    ? { text: await translate(text, target, spoken), target: text }
    : { text: translation, target: translation };
}

export const openGoogleTranslate = (text: string, from: Locale, to: Locale) =>
  Linking.openURL(
    `https://translate.google.com/?op=translate&sl=${code(from)}&tl=${code(to)}&text=${encodeURIComponent(text)}`,
  );
