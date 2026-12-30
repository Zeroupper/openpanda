// Writes the file `add_menus.mjs` reads, translated by Google, and adds it:
// `node tool/translate_menus.mjs ko-KR:ko vi-VN:vi` (locale:code of Google Translate).
// Unclear texts are translated from the fuller English in menu_hints.json.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const tool = (name) => fileURLToPath(new URL(name, import.meta.url));
const hints = JSON.parse(readFileSync(tool("menu_hints.json"), "utf8"));
const keys = execFileSync("node", [tool("add_menus.mjs"), "--list"], { encoding: "utf8" })
  .trimEnd()
  .split("\n")
  .map((line) => line.slice(line.indexOf("|") + 1).replaceAll("\\n", "\n"));
const out = `${tmpdir()}/menus`;
mkdirSync(out, { recursive: true });

async function translate(texts, code) {
  const response = await fetch(`https://translate.googleapis.com/translate_a/t?client=gtx&sl=en&tl=${code}`, {
    method: "POST",
    body: new URLSearchParams(texts.map((q) => ["q", q])),
  });
  if (!response.ok) throw new Error(`${code}: ${response.status}`);
  return response.json();
}

for (const wanted of process.argv.slice(2)) {
  const [locale, code] = wanted.split(":");
  const language = locale === "pt-PT" ? locale : locale.split("-")[0];
  const names = (of) => new Intl.DisplayNames(of, { type: "language" }).of(language);
  const texts = [];
  for (let i = 0; i < keys.length; i += 50) {
    texts.push(...(await translate(keys.slice(i, i + 50).map((k) => hints[k] ?? k), code)));
  }
  const own = names(locale);
  const file = `${out}/${locale}.txt`;
  const first = `${names("en")}|${language === "ka" ? own[0] : own[0].toLocaleUpperCase(locale)}${own.slice(1)}|${locale}`;
  writeFileSync(file, [first, ...texts.map((t) => t.replaceAll("\n", "\\n"))].join("\n") + "\n");
  process.stdout.write(execFileSync("node", [tool("add_menus.mjs"), file], { encoding: "utf8" }));
}
