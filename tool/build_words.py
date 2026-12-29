"""Builds the vocabulary.json of a course in mobile/src/courses/ from
words_{a1,a2,b1}.txt in a folder next to this file.

    uv run --with wordfreq tool/build_words.py es spanish <es.jsonl>

A line is `spanish=english;other english|other forms`. Genders and forms that a
line leaves out come from the Wiktionary extract of the language at
https://kaikki.org/dictionary/. `_ word` is a noun without an article.
"""
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

from wordfreq import zipf_frequency

folder, course, dictionary = sys.argv[1:]
HERE = Path(__file__).parent / folder
OUT = Path(__file__).parent.parent / 'mobile/src/courses' / course / 'vocabulary.json'
POS = {'noun': 'noun', 'verb': 'verb', 'adjective': 'adj'}
SKIP = {'infinitive', 'table-tags', 'inflection-template', 'diminutive',
        'augmentative', 'superlative', 'obsolete', 'archaic', 'rare', 'alternative'}


class Spanish:
    articles = 'el |la |los |las '
    letters = 'a-záéíóúüñ'
    reflexive = 'se$', ''
    plural_changes_gender = False
    # Latin American Spanish has no vosotros and, in this course, no vos.
    # Combined: "levántate".
    skip = SKIP | {'vos-form', 'imperfect-se', 'combined-form'}

    def article(self, gender, word):
        if gender[0] in 'mf':
            return {'m': 'el ', 'f': 'la '}[gender[0]] if not gender.endswith('-p') else (
                {'m': 'los ', 'f': 'las '}[gender[0]])

    def unwanted(self, tags):
        return ({'second-person', 'plural'} <= tags and 'formal' not in tags
                or {'future', 'subjunctive'} <= tags)

    def spell(self, form, tags):
        return [form]


class Italian:
    articles = "il |lo |la |l'|i |gli |le "
    letters = 'a-zàèéìòù'
    reflexive = 'rsi$', 're'
    # "l'uovo", "le uova"
    plural_changes_gender = True
    skip = SKIP | {'historic', 'auxiliary', 'apocopic', 'uncommon', 'pejorative',
                   'error-unknown-tag', 'negative', 'dialectal', 'literary', 'poetic',
                   'derogatory'}

    def article(self, gender, word):
        if gender[0] not in 'mf':
            return None
        vowel = re.match('[aeiouàèéìòùh]', word.lower())
        if gender.endswith('-p'):
            return 'le ' if gender[0] == 'f' else 'gli ' if vowel or self.hard(word) else 'i '
        return "l'" if vowel else 'la ' if gender[0] == 'f' else 'lo ' if self.hard(word) else 'il '

    def hard(self, word):
        return re.match('s[^aeiouàèéìòù]|z|gn|ps|pn|x|y', word.lower())

    def unwanted(self, tags):
        return {'participle', 'present'} <= tags

    def spell(self, form, tags):
        """Wiktionary marks the stress ("pàrlo"); Italian writes it only at the end."""
        plain = ''.join(c for c in unicodedata.normalize('NFD', form[:-1]) if c not in '\u0300\u0301')
        form = plain + form[-1]
        if not re.search('[aeiou]', plain) and form not in ('è', 'dà', 'dì'):
            form = ''.join(c for c in unicodedata.normalize('NFD', form) if c not in '\u0300\u0301')
        if {'participle', 'past'} <= tags and form.endswith('o'):
            return [form[:-1] + end for end in 'oaie']
        return [form]


class German:
    articles = 'der |die |das '
    letters = 'A-Za-zäöüÄÖÜß'
    reflexive = '^sich ', ''
    plural_changes_gender = False
    skip = SKIP | {'subjunctive-i', 'multiword-construction', 'auxiliary', 'class',
                   'error-unknown-tag', 'infinitive-zu', 'includes-article',
                   'regionally', 'dated', 'uncommon', 'colloquial', 'nonstandard'}

    def article(self, gender, word):
        return {'m': 'der ', 'f': 'die ', 'n': 'das ', 'p': 'die '}.get(gender[0])

    def unwanted(self, tags):
        return {'participle', 'present'} <= tags

    def spell(self, form, tags):
        return [form]


class French:
    articles = "le |la |l'|les "
    letters = 'a-zàâäçéèêëîïôöùûüÿœ-'
    reflexive = "^(se |s')", ''
    plural_changes_gender = False
    skip = SKIP | {'historic', 'multiword-construction', 'error-unknown-tag',
                   'dated', 'uncommon', 'nonstandard', 'pre-1990', 'post-1990'}

    # Participles that never agree.
    fixed = {'été', 'pu', 'plu', 'fallu', 'ri', 'souri', 'suffi', 'menti', 'dormi'}

    def article(self, gender, word):
        """The few with a consonant for an h, like "le haricot", are written out."""
        if gender[0] not in 'mf':
            return None
        if gender.endswith('-p'):
            return 'les '
        vowel = re.match('[aeiouhàâéèêëîïôùûœ]', word.lower())
        return "l'" if vowel else {'m': 'le ', 'f': 'la '}[gender[0]]

    def unwanted(self, tags):
        return {'subjunctive', 'imperfect'} <= tags

    def spell(self, form, tags):
        form = re.sub("^((me|te|se|nous|vous) |[mts]')", '', form)
        if form in self.fixed:
            return [form]
        if {'participle', 'past'} <= tags:
            stem = form.replace('û', 'u') if form.endswith('û') else form
            return [form, stem + 'e', *([] if form.endswith('s') else [stem + 's']), stem + 'es']
        # Some forms are only how one sounds: "di" for "dis".
        conjugated = tags & {'indicative', 'conditional', 'subjunctive', 'imperative'}
        is_word = (form, 'verb') in entries or (form, 'noun') in entries
        return [form] if is_word or not conjugated else []


language = {'es': Spanish, 'it': Italian, 'de': German, 'fr': French}[folder]()

entries = defaultdict(list)
for line in open(dictionary):
    e = json.loads(line)
    entries[e['word'], e['pos']].append(e)


def article(entry):
    for t in entry['head_templates']:
        if gender := t['args'].get('1'):
            if found := language.article(gender, entry['word']):
                return found


def lookup(word, pos, wanted, english):
    """The entry with this article, best the one that has this meaning."""
    found = entries[word, POS[pos]]
    if wanted:
        found = [e for e in found if article(e) == wanted] or found
    means = lambda e: any(re.search(rf'\b{re.escape(english)}\b', g)
                          for s in e['senses'] for g in s['glosses'])
    return next(filter(means, found), found[0] if found else None)


def modern(forms):
    """Without the later tables, where Italian verbs have their old forms."""
    tables = [i for i, f in enumerate(forms) if 'table-tags' in f['tags']]
    return forms[:tables[1]] if folder == 'it' and len(tables) > 1 else forms


def forms(entry, word):
    found = []
    for f in modern(entry.get('forms', [])):
        tags = set(f.get('tags', []))
        other_word = entry['pos'] == 'noun' and tags & {'masculine', 'feminine'} and not (
            language.plural_changes_gender and 'plural' in tags)
        if tags and not tags & language.skip and not other_word and not language.unwanted(tags):
            found += [form for form in language.spell(f['form'], tags)
                      if re.fullmatch(f'[{language.letters}]{{2,}}', form)]
    return [f for f in dict.fromkeys(found) if f != word]


ids = {}
if OUT.exists():
    ids = {(w['target'], w['pos']): w['id'] for w in json.loads(OUT.read_text())}
words = []
missing = []
for level in ('a1', 'a2', 'b1'):
    batch = []
    for line in (HERE / f'words_{level}.txt').read_text().splitlines():
        if line.startswith('# '):
            pos = line[2:]
            continue
        line, listed, extra = line.partition('|')
        word, english = line.split('=')
        known = english.split(';')
        front = None
        if pos == 'noun' and (m := re.match(rf'({language.articles}|_ )(.*)', word)):
            front, word = m[1].replace('_ ', ''), m[2]
        head = re.sub(*language.reflexive, word) if pos == 'verb' else word
        head = head.split()[0] if pos in ('noun', 'verb') else head
        entry = lookup(head, pos, front, known[0]) if pos in POS else None
        if pos in POS and not entry and not listed:
            missing.append(f'"{word}" is not in Wiktionary: list its forms')
        others = [f for f in extra.split(',') if f] if listed else (
            forms(entry, word) if entry else [])
        if pos == 'noun':
            front = front if front is not None else entry and article(entry)
            if front is None:
                missing.append(f'No gender for "{word}"')
                front = ''
            word = front + word
        if pos == 'verb':
            known = [f'to {k}' for k in known]
        batch.append({'target': word, 'forms': others, 'known': known,
                      'level': level, 'pos': pos})
    counted = lambda w: re.sub(f'^({language.articles})(?=.)', '', w['target'])
    words += sorted(batch, key=lambda w: -zipf_frequency(counted(w), folder))

seen = defaultdict(list)
for w in words:
    seen[w['target'], w['pos']].append(w['level'])
missing += [f'Listed twice: {k} {v}' for k, v in seen.items() if len(v) > 1]
if missing:
    sys.exit('\n'.join(missing))
free = max(ids.values(), default=0)
for w in words:
    key = w['target'], w['pos']
    if key not in ids:
        free += 1
        ids[key] = free
OUT.parent.mkdir(exist_ok=True)
OUT.write_text(json.dumps([{'id': ids[w['target'], w['pos']], **w} for w in words],
                          ensure_ascii=False, indent=1) + '\n')
print(len(words), 'words')
