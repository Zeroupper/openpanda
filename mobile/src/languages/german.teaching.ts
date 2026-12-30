import type { Teaching } from "./types";

/** What a learner is expected to know at each level: it drives both what the AI
 * writes and how strictly it marks. */
export const teaching: Teaching = {
  syllabus: {
    a1: `Use standard German as spoken today in Germany.
A1 GRAMMAR IN SCOPE: the genders and the articles der/die/das and ein/eine,
plurals, kein and nicht, the present tense including verbs that change their
vowel, sein and haben, the accusative after common verbs, es gibt and für,
the verb in second place, questions with and without a question word, the
possessives mein, dein, sein and ihr, können, müssen, wollen, dürfen, sollen and
möchte, separable verbs, gern, du versus Sie, fixed phrases such as mit dem Bus,
zum Arzt, im Büro and zu Hause, numbers and the time.
A1 VOCABULARY IN SCOPE: any word that is genuinely A1 level — the everyday
high-frequency vocabulary a beginner meets first. Do not work from a topic
list and do not restrict yourself to a handful of subjects; the only test is
whether an A1 learner would know the word.
NOT IN SCOPE AT A1: past tenses other than war and hatte, the dative other than
in fixed phrases, adjective endings, the genitive, subordinate clauses, the
Konjunktiv other than möchte, the passive.`,
    a2: `Use standard German as spoken today in Germany.
A2 GRAMMAR IN SCOPE: everything from A1, plus the Perfekt with haben and sein,
war, hatte and the modal verbs in the past, the dative after its prepositions and
verbs, personal pronouns in the accusative and the dative, prepositions of place
with both cases, reflexive verbs, subordinate clauses with weil, dass, wenn and
ob, comparatives and superlatives, adjective endings after der and ein in the
nominative and accusative, commands, connectors (denn, deshalb, trotzdem,
sondern), time expressions with vor, seit and ab.
A2 VOCABULARY IN SCOPE: any word that is genuinely A2 level or below. Do not
work from a topic list; the only test is whether an A2 learner would know the
word.
NOT IN SCOPE AT A2: the Präteritum of other verbs, the genitive, relative
clauses, the passive, unreal conditionals, the Plusquamperfekt.`,
    b1: `Use standard German as spoken today in Germany.
B1 GRAMMAR IN SCOPE: everything from A2, plus adjective endings in all cases and
without an article, relative clauses, würde, hätte, wäre and könnte, unreal
conditionals also in the past, the passive with werden, the Präteritum, the
genitive and its prepositions, infinitives with zu, um ... zu and damit, indirect
questions and reported speech with dass, verbs with a fixed preposition and
darauf/worauf, the future and assumptions with werden, the Plusquamperfekt, als
versus wenn, nachdem, während and bis, two-part connectors (je ... desto,
sowohl ... als auch, weder ... noch, zwar ... aber).
B1 VOCABULARY IN SCOPE: any word that is genuinely B1 level or below,
including common verb phrases and collocations. Do not work from a topic
list; the only test is whether a B1 learner would know the word.
NOT IN SCOPE AT B1: the Konjunktiv I other than er sei and er habe, long
participle phrases before a noun.`,
    b2: `B2 GRAMMAR IN SCOPE: everything from B1, plus Konjunktiv II in the present and
past, the passive in all tenses and with modal verbs, passive alternatives
(sich lassen, sein + zu), relative clauses with prepositions, was and wo,
participles as adjectives, two-part connectors (je ... desto, weder ... noch),
subordinate clauses of concession, purpose, result and manner (obwohl, damit,
sodass, indem), infinitive clauses with um, ohne and anstatt, the genitive and
its prepositions, verbs, nouns and adjectives with fixed prepositions, da- and
wo- words, fixed noun-verb phrases, the past perfect, word order in the middle
field, n-declension.
B2 VOCABULARY IN SCOPE: any word that is genuinely B2 level or below,
including collocations and idioms. Do not work from a topic list; the only
test is whether a B2 learner would know the word.`,
    c1: `C1 GRAMMAR IN SCOPE: everything from B2, plus Konjunktiv I in reported speech,
subjective meanings of modal verbs (er soll reich sein, sie muss es gewusst
haben), extended participle attributes, nominal and verbal style, conditions
without wenn, unreal comparisons (als ob), modal particles, advanced
connectors and prepositions (sofern, wohingegen, angesichts, zufolge),
separable and inseparable prefixes with a change of meaning, impersonal
passives, fixed noun-verb phrases, idioms and register.
C1 VOCABULARY IN SCOPE: any word that is genuinely C1 level or below,
including collocations and idioms. Do not work from a topic list; the only
test is whether a C1 learner would know the word.`,
  },
  rubric: {
    a1: `A1 expectations: the present tense, sein and haben, articles and gender, the accusative of der and ein, the verb in second place, common everyday vocabulary. Focus feedback on these basics. Be lenient and encouraging: short, simple, correct sentences should score high (80-100). Do not expect connectors or subordinate clauses.`,
    a2: `A2 expectations: the Perfekt with haben or sein, the dative and the accusative, pronouns, prepositions, the verb at the end after weil, dass and wenn, basic connectors (und, aber, denn, deshalb). Check tense consistency, cases, word order, capital letters of nouns and spelling. Expect 2-4 connected sentences.`,
    b1: `B1 expectations: a range of tenses, relative clauses, würde and hätte, the passive, infinitives with zu, richer connectors and vocabulary, expressing opinions with reasons. In informal texts accept the Perfekt for the past and weil with spoken word order only when quoting speech. Check cases, adjective endings, word order, word choice and collocation, and coherence. Expect a short connected paragraph; mark more strictly.`,
  },
};
