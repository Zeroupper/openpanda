import type { Teaching } from "./types";

/** What a learner is expected to know at each level: it drives both what the AI
 * writes and how strictly it marks. */
export const teaching: Teaching = {
  syllabus: {
    a1: `Use standard Italian as spoken today.
A1 GRAMMAR IN SCOPE: the genders and the articles il/lo/la/l' and un/uno/una/un',
plurals, dei/delle for "some", adjective agreement and position, the present
tense of regular -are, -ere and -ire verbs (also -isc-) and of common irregular
verbs, essere and avere (also for age, hunger and cold), c'è and ci sono,
dropping the subject pronoun, tu versus Lei, non before the verb and with mai,
niente and nessuno, questions with and without a question word, il mio/la tua,
mi piace/mi piacciono, a, in, da and di with places, numbers and the time.
A1 VOCABULARY IN SCOPE: any word that is genuinely A1 level — the everyday
high-frequency vocabulary a beginner meets first. Do not work from a topic
list and do not restrict yourself to a handful of subjects; the only test is
whether an A1 learner would know the word.
NOT IN SCOPE AT A1: past tenses, object pronouns other than with piacere,
comparatives, commands, the conditional other than vorrei, the subjunctive,
relative clauses.`,
    a2: `Use standard Italian as spoken today.
A2 GRAMMAR IN SCOPE: everything from A1, plus potere, volere, dovere and sapere,
reflexive verbs, prepositions joined with the article, the passato prossimo with
avere and essere and its agreement, irregular participles, the imperfect,
passato prossimo versus imperfect, direct and indirect object pronouns, ne and
ci, comparatives and superlatives, stare + -ndo, commands, connectors (e, ma,
perché, quando, quindi, se + present).
A2 VOCABULARY IN SCOPE: any word that is genuinely A2 level or below. Do not
work from a topic list; the only test is whether an A2 learner would know the
word.
NOT IN SCOPE AT A2: the subjunctive, the conditional other than vorrei, the past
perfect, unreal conditionals, reported speech, the passato remoto.`,
    b1: `Use standard Italian as spoken today.
B1 GRAMMAR IN SCOPE: everything from A2, plus the future and the conditional
(also in the past), the past perfect, the present and past subjunctive after
wishes, opinions, feelings, doubt, impersonal phrases and prima che, benché,
purché and the like, se with the imperfect subjunctive, relative clauses with
che, cui, dove and quello che, si for people in general, the passive with essere
and venire, two object pronouns together (me lo, glielo), sapere versus
conoscere, reported speech, da with the present, a wider set of connectors (però,
invece, siccome, nonostante, tuttavia).
B1 VOCABULARY IN SCOPE: any word that is genuinely B1 level or below,
including common verb phrases and collocations. Do not work from a topic
list; the only test is whether a B1 learner would know the word.
NOT IN SCOPE AT B1: the passato remoto.`,
  },
  rubric: {
    a1: `A1 expectations: the present tense, essere and avere, articles, gender and number agreement, common everyday vocabulary. Focus feedback on these basics. Be lenient and encouraging: short, simple, correct sentences should score high (80-100). Do not expect connectors or subordinate clauses.`,
    a2: `A2 expectations: the passato prossimo and the imperfect, avere or essere as the helping verb, object pronouns, reflexive verbs, prepositions with the article, basic connectors (e, ma, perché, quando). Check tense consistency, agreement, verb endings and accents that change the meaning. Expect 2-4 connected sentences.`,
    b1: `B1 expectations: a range of tenses, the subjunctive after wishes, opinions and doubt, conditionals, relative clauses, richer connectors and vocabulary, expressing opinions with reasons. In informal texts accept the present tense for the future. Check the choice of mood, prepositions, word choice and collocation, and coherence. Expect a short connected paragraph; mark more strictly.`,
  },
};
