import type { CourseContent } from "../types";
import gendersLesson from "./grammar/01_genders.json";
import definiteLesson from "./grammar/02_definite.json";
import pronounsLesson from "./grammar/03_pronouns.json";
import presentLesson from "./grammar/04_present.json";
import objectPronounsLesson from "./grammar/05_object_pronouns.json";
import negationLesson from "./grammar/06_negation.json";
import wordOrderLesson from "./grammar/07_word_order.json";
import questionsLesson from "./grammar/08_questions.json";
import pluralsLesson from "./grammar/09_plurals.json";
import possessivesLesson from "./grammar/10_possessives.json";
import adjectivesLesson from "./grammar/11_adjectives.json";
import modalsLesson from "./grammar/12_modals.json";
import placesLesson from "./grammar/13_places.json";
import pastLesson from "./grammar/14_past.json";
import irregularPastLesson from "./grammar/15_irregular_past.json";
import perfectLesson from "./grammar/16_perfect.json";
import doubleDefiniteLesson from "./grammar/17_double_definite.json";
import comparisonLesson from "./grammar/18_comparison.json";
import ownPossessiveLesson from "./grammar/19_own_possessive.json";
import reflexiveLesson from "./grammar/20_reflexive.json";
import whenLesson from "./grammar/21_when.json";
import subordinateLesson from "./grammar/22_subordinate.json";
import timeLesson from "./grammar/23_time.json";
import positionLesson from "./grammar/24_position.json";
import likeWantLesson from "./grammar/25_like_want.json";
import relativeLesson from "./grammar/26_relative.json";
import passiveLesson from "./grammar/27_passive.json";
import conditionalLesson from "./grammar/28_conditional.json";
import pastPerfectLesson from "./grammar/29_past_perfect.json";
import infinitiveLesson from "./grammar/30_infinitive.json";
import smallWordsLesson from "./grammar/31_small_words.json";
import connectorsLesson from "./grammar/32_connectors.json";
import phrasalLesson from "./grammar/33_phrasal.json";
import emphasisLesson from "./grammar/34_emphasis.json";
import objectOrderLesson from "./grammar/35_object_order.json";
import hvClausesLesson from "./grammar/36_hv_clauses.json";
import sVerbsLesson from "./grammar/37_s_verbs.json";
import sidderOgLesson from "./grammar/38_sidder_og.json";
import modalPastLesson from "./grammar/39_modal_past.json";
import nogenLesson from "./grammar/40_nogen.json";
import verbPairsLesson from "./grammar/41_verb_pairs.json";
import participlesLesson from "./grammar/42_participles.json";
import fixedPrepositionsLesson from "./grammar/43_fixed_prepositions.json";
import getDoneLesson from "./grammar/44_get_done.json";
import compoundsLesson from "./grammar/45_compounds.json";
import henHenneLesson from "./grammar/46_hen_henne.json";
import wishesLesson from "./grammar/47_wishes.json";
import impersonalPassiveLesson from "./grammar/48_impersonal_passive.json";
import whichClausesLesson from "./grammar/49_which_clauses.json";
import hearsayLesson from "./grammar/50_hearsay.json";
import concessionLesson from "./grammar/51_concession.json";
import formalLinkersLesson from "./grammar/52_formal_linkers.json";
import nounStyleLesson from "./grammar/53_noun_style.json";
import heavyAdjectivesLesson from "./grammar/54_heavy_adjectives.json";
import limitingLesson from "./grammar/55_limiting.json";
import particlesC1Lesson from "./grammar/56_particles_c1.json";
import fixedFormsLesson from "./grammar/57_fixed_forms.json";
import futureLesson from "./grammar/58_future.json";
import pastOrPerfectLesson from "./grammar/59_past_or_perfect.json";
import reportedSpeechLesson from "./grammar/60_reported_speech.json";
import conditionalsMixedLesson from "./grammar/61_conditionals_mixed.json";
import reportingVerbsLesson from "./grammar/62_reporting_verbs.json";
import numbersTimeLesson from "./grammar/63_numbers_time.json";
import detDerLesson from "./grammar/64_det_der.json";
import shortAnswersLesson from "./grammar/65_short_answers.json";
import commandsLesson from "./grammar/66_commands.json";
import adverbsLesson from "./grammar/67_adverbs.json";
import knowGoLesson from "./grammar/68_know_go.json";
import examples from "./examples.json";
import speakingSentences from "./speaking_sentences.json";
import vocabulary from "./vocabulary.json";

export default {
  vocabulary,
  examples,
  speakingSentences,
  /** In the order they are taught. */
  grammar: [
    gendersLesson,
    definiteLesson,
    pronounsLesson,
    presentLesson,
    objectPronounsLesson,
    negationLesson,
    wordOrderLesson,
    questionsLesson,
    numbersTimeLesson,
    pluralsLesson,
    possessivesLesson,
    adjectivesLesson,
    modalsLesson,
    shortAnswersLesson,
    commandsLesson,
    placesLesson,
    detDerLesson,
    pastLesson,
    irregularPastLesson,
    perfectLesson,
    doubleDefiniteLesson,
    comparisonLesson,
    adverbsLesson,
    ownPossessiveLesson,
    reflexiveLesson,
    whenLesson,
    subordinateLesson,
    timeLesson,
    futureLesson,
    positionLesson,
    likeWantLesson,
    knowGoLesson,
    pastOrPerfectLesson,
    relativeLesson,
    passiveLesson,
    conditionalLesson,
    pastPerfectLesson,
    infinitiveLesson,
    smallWordsLesson,
    connectorsLesson,
    phrasalLesson,
    emphasisLesson,
    objectOrderLesson,
    hvClausesLesson,
    reportedSpeechLesson,
    sVerbsLesson,
    sidderOgLesson,
    modalPastLesson,
    nogenLesson,
    verbPairsLesson,
    participlesLesson,
    fixedPrepositionsLesson,
    getDoneLesson,
    compoundsLesson,
    henHenneLesson,
    wishesLesson,
    impersonalPassiveLesson,
    whichClausesLesson,
    hearsayLesson,
    conditionalsMixedLesson,
    reportingVerbsLesson,
    concessionLesson,
    formalLinkersLesson,
    nounStyleLesson,
    heavyAdjectivesLesson,
    limitingLesson,
    particlesC1Lesson,
    fixedFormsLesson,
  ],
} as CourseContent;
