import type { Teaching } from "./types";

/** What a learner is expected to know at each level: it drives both what the AI
 * writes and how strictly it marks. */
export const teaching: Teaching = {
  syllabus: {
    a1: `Use standard French as spoken in France today.
A1 GRAMMAR IN SCOPE: the genders and the articles le/la/l'/les, un/une/des and
du/de la/de l' for "some", plurals, adjective agreement and position, the
present tense of regular -er, -ir and -re verbs and of common irregular verbs,
être and avoir (also for age, hunger and cold), c'est versus il est, il y a, on
for "we", tu versus vous, ne … pas/jamais/rien/plus and pas de, questions with
est-ce que, with rising voice and with a question word, mon/ma/mes, aimer with
an article or an infinitive, je voudrais, à, en, au, chez and de with places,
numbers and the time.
A1 VOCABULARY IN SCOPE: any word that is genuinely A1 level — the everyday
high-frequency vocabulary a beginner meets first. Do not work from a topic
list and do not restrict yourself to a handful of subjects; the only test is
whether an A1 learner would know the word.
NOT IN SCOPE AT A1: past tenses, object pronouns, comparatives, commands, the
conditional other than je voudrais, the subjunctive, relative clauses.`,
    a2: `Use standard French as spoken in France today.
A2 GRAMMAR IN SCOPE: everything from A1, plus pouvoir, vouloir, devoir, savoir
and il faut, reflexive verbs, aller + infinitive and venir de, ce/cette and
celui, quantities with de, tout, the passé composé with avoir and être and its
agreement, irregular participles, the imperfect, passé composé versus
imperfect, direct and indirect object pronouns, moi/toi/lui after a
preposition, y and en, comparatives and superlatives, commands, connectors (et,
mais, parce que, quand, donc, si + present).
A2 VOCABULARY IN SCOPE: any word that is genuinely A2 level or below. Do not
work from a topic list; the only test is whether an A2 learner would know the
word.
NOT IN SCOPE AT A2: the subjunctive, the conditional other than je voudrais, the
past perfect, unreal conditionals, reported speech, the passé simple.`,
    b1: `Use standard French as spoken in France today.
B1 GRAMMAR IN SCOPE: everything from A2, plus the future and the conditional
(also in the past), the past perfect, the present subjunctive after wishes,
feelings, doubt, il faut que and avant que, pour que, bien que and the like, si
with the imperfect and the past perfect, relative clauses with qui, que, où,
dont, ce qui/ce que and lequel, on for people in general, the passive, two object
pronouns together (me le, le lui), en + -ant, savoir versus connaître, reported
speech, depuis, il y a and pendant, a wider set of connectors (pourtant, par
contre, comme, cependant, quand même).
B1 VOCABULARY IN SCOPE: any word that is genuinely B1 level or below,
including common verb phrases and collocations. Do not work from a topic
list; the only test is whether a B1 learner would know the word.
NOT IN SCOPE AT B1: the passé simple, the imperfect subjunctive.`,
    b2: `B2 GRAMMAR IN SCOPE: everything from B1, plus the present and past subjunctive
and when it is needed, si-clauses of all types, the past conditional, the
pluperfect, the future perfect, the sequence of tenses and reported speech,
the passive and its alternatives, agreement of the past participle, double
pronouns, y and en, relative clauses with dont, lequel and ce qui/ce que, the
gerund and the present participle, faire and laisser + infinitive, cause,
consequence, concession and purpose (bien que, afin que, si bien que), verbs
with fixed prepositions, nominalisation.
B2 VOCABULARY IN SCOPE: any word that is genuinely B2 level or below,
including collocations and idioms. Do not work from a topic list; the only
test is whether a B2 learner would know the word.`,
    c1: `C1 GRAMMAR IN SCOPE: everything from B2, plus the passé simple in reading,
participle and absolute clauses, inversion after ainsi, sans doute and à
peine, the subjunctive in relative clauses and after quel que and quoi que,
conditions without si (à moins que, pourvu que, inversion), hearsay with the
conditional, the ne explétif, cleft sentences and emphasis, reduced and
combined negation, advanced connectors (néanmoins, quand bien même, d'autant
plus que), collocation, idioms and register.
C1 VOCABULARY IN SCOPE: any word that is genuinely C1 level or below,
including collocations and idioms. Do not work from a topic list; the only
test is whether a C1 learner would know the word.`,
  },
  rubric: {
    a1: `A1 expectations: the present tense, être and avoir, articles, gender and number agreement, ne … pas, common everyday vocabulary. Focus feedback on these basics. Be lenient and encouraging: short, simple, correct sentences should score high (80-100). Do not expect connectors or subordinate clauses.`,
    a2: `A2 expectations: the passé composé and the imperfect, avoir or être as the helping verb, object pronouns, reflexive verbs, au/du and other joined prepositions, basic connectors (et, mais, parce que, quand). Check tense consistency, agreement, verb endings and accents that change the meaning. Expect 2-4 connected sentences.`,
    b1: `B1 expectations: a range of tenses, the subjunctive after wishes, feelings and doubt, conditionals, relative clauses, richer connectors and vocabulary, expressing opinions with reasons. In informal texts accept a missing ne. Check the choice of mood, prepositions, word choice and collocation, and coherence. Expect a short connected paragraph; mark more strictly.`,
  },
};
