import type { CourseContent } from "../types";
import gendersLesson from "./grammar/01_genders.json";
import pluralsLesson from "./grammar/02_plurals.json";
import aAnLesson from "./grammar/03_a_an.json";
import essereLesson from "./grammar/04_essere.json";
import presentAreLesson from "./grammar/05_present_are.json";
import avereLesson from "./grammar/06_avere.json";
import presentEreIreLesson from "./grammar/07_present_ere_ire.json";
import negationLesson from "./grammar/08_negation.json";
import questionsLesson from "./grammar/09_questions.json";
import possessivesLesson from "./grammar/10_possessives.json";
import adjectivesLesson from "./grammar/11_adjectives.json";
import piacereLesson from "./grammar/12_piacere.json";
import thereIsLesson from "./grammar/13_there_is.json";
import irregularLesson from "./grammar/14_irregular.json";
import placesLesson from "./grammar/15_places.json";
import modalsLesson from "./grammar/16_modals.json";
import reflexiveLesson from "./grammar/17_reflexive.json";
import prepositionsLesson from "./grammar/18_prepositions.json";
import perfectLesson from "./grammar/19_perfect.json";
import perfectEssereLesson from "./grammar/20_perfect_essere.json";
import irregularParticiplesLesson from "./grammar/21_irregular_participles.json";
import imperfectLesson from "./grammar/22_imperfect.json";
import twoPastsLesson from "./grammar/23_two_pasts.json";
import directObjectLesson from "./grammar/24_direct_object.json";
import indirectObjectLesson from "./grammar/25_indirect_object.json";
import neCiLesson from "./grammar/26_ne_ci.json";
import comparisonLesson from "./grammar/27_comparison.json";
import progressiveLesson from "./grammar/28_progressive.json";
import commandsLesson from "./grammar/29_commands.json";
import knowLesson from "./grammar/30_know.json";
import futureLesson from "./grammar/31_future.json";
import conditionalLesson from "./grammar/32_conditional.json";
import subjunctiveLesson from "./grammar/33_subjunctive.json";
import opinionsLesson from "./grammar/34_opinions.json";
import beforeSoThatLesson from "./grammar/35_before_so_that.json";
import pastPerfectLesson from "./grammar/36_past_perfect.json";
import ifSentencesLesson from "./grammar/37_if_sentences.json";
import relativeLesson from "./grammar/38_relative.json";
import siLesson from "./grammar/39_si.json";
import doublePronounsLesson from "./grammar/40_double_pronouns.json";
import sinceLesson from "./grammar/41_since.json";
import connectorsLesson from "./grammar/42_connectors.json";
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
    pluralsLesson,
    aAnLesson,
    essereLesson,
    presentAreLesson,
    avereLesson,
    presentEreIreLesson,
    negationLesson,
    questionsLesson,
    possessivesLesson,
    adjectivesLesson,
    piacereLesson,
    thereIsLesson,
    irregularLesson,
    placesLesson,
    modalsLesson,
    reflexiveLesson,
    prepositionsLesson,
    perfectLesson,
    perfectEssereLesson,
    irregularParticiplesLesson,
    imperfectLesson,
    twoPastsLesson,
    directObjectLesson,
    indirectObjectLesson,
    neCiLesson,
    comparisonLesson,
    progressiveLesson,
    commandsLesson,
    knowLesson,
    futureLesson,
    conditionalLesson,
    subjunctiveLesson,
    opinionsLesson,
    beforeSoThatLesson,
    pastPerfectLesson,
    ifSentencesLesson,
    relativeLesson,
    siLesson,
    doublePronounsLesson,
    sinceLesson,
    connectorsLesson,
  ],
} as CourseContent;
