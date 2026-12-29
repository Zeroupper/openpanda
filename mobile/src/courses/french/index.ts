import type { CourseContent } from "../types";
import gendersLesson from "./grammar/01_genders.json";
import pluralsLesson from "./grammar/02_plurals.json";
import aAnLesson from "./grammar/03_a_an.json";
import etreLesson from "./grammar/04_etre.json";
import presentErLesson from "./grammar/05_present_er.json";
import avoirLesson from "./grammar/06_avoir.json";
import negationLesson from "./grammar/07_negation.json";
import questionsLesson from "./grammar/08_questions.json";
import possessivesLesson from "./grammar/09_possessives.json";
import adjectivesLesson from "./grammar/10_adjectives.json";
import likesLesson from "./grammar/11_likes.json";
import thereIsLesson from "./grammar/12_there_is.json";
import irregularLesson from "./grammar/13_irregular.json";
import presentIrReLesson from "./grammar/14_present_ir_re.json";
import placesLesson from "./grammar/15_places.json";
import modalsLesson from "./grammar/16_modals.json";
import reflexiveLesson from "./grammar/17_reflexive.json";
import goingToLesson from "./grammar/18_going_to.json";
import thisThatLesson from "./grammar/19_this_that.json";
import quantitiesLesson from "./grammar/20_quantities.json";
import perfectLesson from "./grammar/21_perfect.json";
import perfectEtreLesson from "./grammar/22_perfect_etre.json";
import irregularParticiplesLesson from "./grammar/23_irregular_participles.json";
import imperfectLesson from "./grammar/24_imperfect.json";
import twoPastsLesson from "./grammar/25_two_pasts.json";
import directObjectLesson from "./grammar/26_direct_object.json";
import indirectObjectLesson from "./grammar/27_indirect_object.json";
import yEnLesson from "./grammar/28_y_en.json";
import comparisonLesson from "./grammar/29_comparison.json";
import commandsLesson from "./grammar/30_commands.json";
import knowLesson from "./grammar/31_know.json";
import futureLesson from "./grammar/32_future.json";
import conditionalLesson from "./grammar/33_conditional.json";
import subjunctiveLesson from "./grammar/34_subjunctive.json";
import opinionsLesson from "./grammar/35_opinions.json";
import beforeSoThatLesson from "./grammar/36_before_so_that.json";
import pastPerfectLesson from "./grammar/37_past_perfect.json";
import ifSentencesLesson from "./grammar/38_if_sentences.json";
import relativeLesson from "./grammar/39_relative.json";
import onPassiveLesson from "./grammar/40_on_passive.json";
import doublePronounsLesson from "./grammar/41_double_pronouns.json";
import sinceLesson from "./grammar/42_since.json";
import whileDoingLesson from "./grammar/43_while_doing.json";
import connectorsLesson from "./grammar/44_connectors.json";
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
    etreLesson,
    presentErLesson,
    avoirLesson,
    negationLesson,
    questionsLesson,
    possessivesLesson,
    adjectivesLesson,
    likesLesson,
    thereIsLesson,
    irregularLesson,
    presentIrReLesson,
    placesLesson,
    modalsLesson,
    reflexiveLesson,
    goingToLesson,
    thisThatLesson,
    quantitiesLesson,
    perfectLesson,
    perfectEtreLesson,
    irregularParticiplesLesson,
    imperfectLesson,
    twoPastsLesson,
    directObjectLesson,
    indirectObjectLesson,
    yEnLesson,
    comparisonLesson,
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
    onPassiveLesson,
    doublePronounsLesson,
    sinceLesson,
    whileDoingLesson,
    connectorsLesson,
  ],
} as CourseContent;
