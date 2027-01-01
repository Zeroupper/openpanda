<img src="mobile/assets/icon.png" width="96" alt="OpenPanda icon">

# OpenPanda

**Making a personalized language tutor available to everyone.**

[![Download for Android](https://img.shields.io/badge/Android-Download_APK-3DDC84?logo=android&logoColor=white&style=for-the-badge)](https://github.com/Zeroupper/openpanda/releases/latest)
[![Download on the App Store](https://img.shields.io/badge/iPhone-App_Store-0D96F6?logo=apple&logoColor=white&style=for-the-badge)](https://apps.apple.com/app/id6852427302)
[![Support on Ko-fi](https://img.shields.io/badge/Ko--fi-Support_us-FF6433?logo=kofi&logoColor=white&style=for-the-badge)](https://ko-fi.com/openpanda)
[![AI by OpenRouter](https://img.shields.io/badge/AI-OpenRouter-6467F2?logo=openrouter&logoColor=white&style=for-the-badge)](https://openrouter.ai)
[![Request a language](https://img.shields.io/badge/Languages-Request_yours-F5A623?style=for-the-badge)](https://github.com/Zeroupper/openpanda/issues/new?template=language.yml)
[![Open source, MIT licence](https://img.shields.io/badge/Open_source-MIT-2EA44F?logo=opensourceinitiative&logoColor=white&style=for-the-badge)](LICENSE)

OpenPanda is the free, open source, community-driven alternative for AI language
tutoring.

Learning a language shouldn't take yet another subscription. We're building
something cheaper, faster and better, together.

Found a bug or have an idea? [Open an
issue](https://github.com/Zeroupper/openpanda/issues/new/choose).

<img src="store/ios/screenshots/1_home.png" width="24%" alt="Home: the week and where it goes wrong">
<img src="store/ios/screenshots/2_rp2.png" width="24%" alt="Role-play in a restaurant">
<img src="store/ios/screenshots/3_writing.png" width="24%" alt="Writing, corrected and explained">
<img src="store/ios/screenshots/4_practice.png" width="24%" alt="All the ways to practice">

## What it does

Free, without an API key:

- **Flashcards** with spaced repetition: words you struggle with come back sooner
- **Grammar lessons** with exercises
- **Speaking practice**: say a sentence and see which words were understood
- **A level check, a weekly plan and a daily streak**
- **Friends**, if you want: compare your week, cheer and race each other live. No
  login, just a nickname

With the AI tutor, on your own key:

- **Lessons from your own mistakes**, fitted to your goals
- **Conversations** out loud, and **role-play** in real situations
- **Writing** with corrections, **reading** and **listening** at your level
- **Level exams**, marked and explained

Flashcards and grammar also work offline.

## Languages

| You speak | You learn | Status |
|---|---|---|
| Hungarian | English (A1–B1; words, grammar and exams to C1) | Ready |
| English | Danish (A1–B1; words, grammar and exams to C1) | Ready, not yet reviewed by a native speaker |
| English | Spanish (A1–B1, exams to C1) | Ready, not yet reviewed by a native speaker |
| English | Italian (A1–B1, exams to C1) | Ready, not yet reviewed by a native speaker |
| English | German (A1–B1, exams to C1) | Ready, not yet reviewed by a native speaker |
| English | French (A1–B1, exams to C1) | Ready, not yet reviewed by a native speaker |

**Want another language? Add it.** It is content, not code:

1. `mobile/src/languages/`: how the language is written, checked and spoken.
   Its menus and what the AI teaches per level are here too. Skip it if the
   language is already there.
2. `mobile/src/courses/<course>/`: vocabulary, speaking sentences and grammar
   lessons as JSON, explained in the language the learner speaks. Copy the shape
   of `english/`.
3. An entry at the end of `mobile/src/courses/index.ts`.

Never change the id of a course, word or lesson: progress is stored under it.

`npm test` checks the content of every course. [Request a
language](https://github.com/Zeroupper/openpanda/issues/new?template=language.yml),
or send a pull request.

## What it costs

The app is free. The AI features run on your own
[OpenRouter](https://openrouter.ai) API key, so you pay OpenRouter for what you
use. That can get expensive with heavy use or a pricier model. If more people
find the app useful, we'll optimize it further to bring the cost down.

Want to help? [Support OpenPanda on Ko-fi](https://ko-fi.com/openpanda).

Set the key in the app under Profile → OpenRouter key. It is kept in the
device's encrypted storage and is never built into the app.

## Privacy

No login, no ads and no tracking. Your progress stays on your phone. Only if you
turn on Friends does our server keep your nickname, scores and a copy of your
progress that only you can open, and your email address only if you request a
language. What is sent to OpenRouter, Google, Apple and Expo, and when, is in
the [privacy policy](PRIVACY.md).

## Install

Android 7 or newer: download the APK from
[Releases](https://github.com/Zeroupper/openpanda/releases/latest).

Coming from Fluentine, the old name of the app? OpenPanda installs next to it.
The [release notes](https://github.com/Zeroupper/openpanda/releases/latest) say
how to move your progress.

iPhone: get it from the [App Store](https://apps.apple.com/app/id6852427302).

## Development

The app is in `mobile/`: Expo, React Native and TypeScript.

```bash
cd mobile
npm install
npm run android     # on a phone or an emulator
npm test
npm run typecheck
../publish.sh "What changed"   # live update to Android and iPhone
../deploy.sh        # signed release APK onto the connected phone
```

A live update carries code, content and assets. It reaches only builds with the
same native side, so a new native package, permission or Expo SDK needs a new
release. `releases.txt` lists the released builds (add each new one with
`./record.sh <build>`), and `publish.sh` stops if none of them would get the
update. Always publish with it, not with `eas update`
or `npm run release`.

| Folder in `mobile/src/` | What is in it |
|---|---|
| `languages/`, `courses/` | Everything specific to a language |
| `core/` | The learning rules: plain functions, no React |
| `data/` | What is stored on the device |
| `ai/` | Prompts and the OpenRouter client |
| `state/` | What the screens share |
| `device/` | Speech, microphone, reminders, files |
| `ui/`, `components/` | Building blocks of the screens |
| `app/` | The screens: one file per route |

The server for Friends is in `server/`: Rust, axum and one SQLite file.

```bash
cd server
cargo test
cargo run         # on 127.0.0.1:8140, data in ./data
./deploy.sh       # builds for Linux and puts it live
bun load.ts       # simulated players
```

The scripts in `tool/` read the OpenRouter key from `.env` (gitignored, see
`.env.example`).

The A1–B1 English vocabulary (2000 words) is generated offline from the CEFR-J
wordlist and a Wiktionary `.mobi` dictionary. Common words are hand-verified in
`tool/overrides.json`. The B2 and C1 words (id 2001 and up) are translated by hand:
running the script again would drop them. The C1 words were picked from the
[Octanove Vocabulary Profile](https://github.com/openlanguageprofiles/olp-en-cefrj)
(CC BY-SA 4.0).

```bash
pip install mobi beautifulsoup4 wordfreq
python tool/build_vocab.py --mobi "path/to/Hungarian-English Wiktionary dictionary.mobi"
```

The other courses are written by hand in `tool/da/`, `tool/es/`, `tool/it/` and
`tool/de/`. Genders and word forms come from the [Wiktionary
extract](https://kaikki.org/dictionary/) of each language.

```bash
uv run --with wordfreq tool/da/build_vocab.py kaikki.org-dictionary-Danish.jsonl
uv run --with wordfreq tool/build_words.py de german kaikki.org-dictionary-German.jsonl
python tool/build_lessons.py de german
```

## License

The code is [MIT](LICENSE). The vocabulary data is CC BY-SA 4.0. Sounds
and animations have their own terms. See
[LICENSES.md](mobile/src/courses/LICENSES.md).
