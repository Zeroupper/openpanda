// Adds a language to the menus: `node tool/add_menus.mjs <file>`. The first line of
// the file is `Name|own name|locale`, and then each text of `--list` on its own line,
// in that order. A line `@50` checks that the next one is number 50.
import { readFileSync, writeFileSync } from "node:fs";

const languages = new URL("../mobile/src/languages/", import.meta.url);
const keys = Object.keys(JSON.parse(readFileSync(new URL("hungarian.menus.json", languages), "utf8")));

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const names = { English: "en", Danish: "da", Hungarian: "hu", French: "fr", German: "de", Italian: "it", Spanish: "es" };

/** What Unicode knows better. */
function known(key, locale) {
  const date = (day, month, options) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }).format(Date.UTC(2024, month, day));
  if (months.includes(key)) return date(1, months.indexOf(key), { month: "short" });
  if (days.includes(key)) return date(1 + days.indexOf(key), 0, { weekday: "long" });
  if (key === "M T W T F S S") return days.map((_, i) => date(1 + i, 0, { weekday: "narrow" })).join(" ");
  if (names[key]) return new Intl.DisplayNames(locale, { type: "language" }).of(names[key]);
}

if (process.argv[2] === "--list") {
  keys.forEach((key, i) => known(key, "en") ?? console.log(`${i}|${key.replaceAll("\n", "\\n")}`));
  process.exit();
}

for (const file of process.argv.slice(2)) {
  const [first, ...lines] = readFileSync(file, "utf8").trimEnd().split("\n");
  const [name, ownName, locale] = first.split("|");
  const wrong = [];
  if (Intl.DateTimeFormat.supportedLocalesOf(locale).length === 0) wrong.push(`no Unicode data for ${locale}`);
  const texts = keys.map((key, i) => {
    const found = known(key, locale);
    if (found) return [key, found];
    while (lines[0]?.startsWith("@")) {
      const check = Number(lines.shift().slice(1));
      if (check !== i) wrong.push(`@${check} is at ${i}`);
    }
    const text = lines.shift()?.trim().replaceAll("\\n", "\n");
    const marks = (t) => [...new Set(t?.match(/\{\d\}|\n/g))].sort().join();
    if (!text) wrong.push(`${i} is missing`);
    else if (marks(text) !== marks(key)) wrong.push(`${i}: ${key} → ${text}`);
    return [key, text];
  });
  if (lines.length) wrong.push(`${lines.length} too many`);
  if (wrong.length) {
    console.log(`${name}: ${wrong.length} wrong\n${wrong.slice(0, 12).join("\n")}`);
    continue;
  }
  writeFileSync(
    new URL(`menus/${locale}.json`, languages),
    JSON.stringify(Object.fromEntries(texts), null, 2) + "\n",
  );
  const index = new URL("spoken.ts", languages);
  const code = readFileSync(index, "utf8");
  if (!code.includes(`menus/${locale}.json`)) {
    const entry = `  spoken("${name}", "${ownName}", "${locale}", () => require("./menus/${locale}.json")),\n`;
    writeFileSync(index, code.replace(/^\];/m, entry + "];"));
  }
  console.log(`${name}: ok`);
}
