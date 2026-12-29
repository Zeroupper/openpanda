import { spellNumbers } from "../src/core/numbers";
import { addHeard, saidRight, spokenWords } from "../src/core/spoken";
import { shownWords } from "../src/core/task";
import { danish, english, french, hungarian } from "../src/languages";

test("numbers are heard as words", () => {
  expect(spellNumbers("Jeg er 30 år", danish, "Jeg er tredive år.")).toBe("Jeg er tredive år");
  expect(spellNumbers("i 25 år", danish, "i femogtyve år")).toBe("i femogtyve år");
  expect(spellNumbers("1 bil", danish, "en bil")).toBe("en bil");
  expect(spellNumbers("over 100 år", danish, "mere end hundrede år")).toBe("over hundrede år");
  expect(spellNumbers("I am 23", english, "I am twenty-three.")).toBe("I am twenty-three");
  expect(spellNumbers("at 7:00", english, "at seven o'clock")).toBe("at seven o'clock");
  expect(spellNumbers("my 1st", english, "my first")).toBe("my first");
  expect(spellNumbers("2", hungarian, "két")).toBe("két");
});

test("French hours, floors and marks that stand alone", () => {
  const heard = (text: string, target: string) => saidRight(spellNumbers(text, french, target), target);
  expect(heard("Il est 8h", "Il est huit heures.")).toBe(true);
  expect(heard("à 6 h", "à six heures")).toBe(true);
  expect(heard("au 3e étage", "au troisième étage")).toBe(true);
  expect(heard("1h", "une heure")).toBe(true);
  expect(heard("21\u00a0h", "vingt et une heures")).toBe(true);
  expect(heard("tu peux m’aider", "Tu peux m'aider ?")).toBe(true);
  expect(spellNumbers("in 5 hours", english, "in five hours")).toBe("in five hours");
});

test("a mark that stands alone is shown with its word", () => {
  const sentence = "Il dit : « Tu viens ? »";
  expect(shownWords(sentence)).toEqual(["Il", "dit :", "« Tu", "viens ? »"]);
  expect(spokenWords(sentence)).toHaveLength(4);
});

test("words that sound like a number", () => {
  expect(spellNumbers("2", english, "to")).toBe("to");
  expect(spellNumbers("4", english, "for")).toBe("for");
  expect(spellNumbers("2", english, "too")).toBe("too");
  expect(spellNumbers("2", english, "two")).toBe("two");
  expect(spellNumbers("4", english, "dog")).toBe("four");
});

test("a pause does not lose the start of a sentence", () => {
  const heard = ["Jeg", "Jeg er", " tredive", " tredive år"].reduce(addHeard, [] as string[]);
  expect(heard).toEqual(["Jeg er", " tredive år"]);
  expect(saidRight(heard.join(" "), "Jeg er tredive år.")).toBe(true);
  expect(["Jeg", "Jeg er tre"].reduce(addHeard, [] as string[])).toEqual(["Jeg er tre"]);
});
