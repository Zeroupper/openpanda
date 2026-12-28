import type { CourseContent } from "../types";
import gendersLesson from "./grammar/01_genders.json";
import pluralsLesson from "./grammar/02_plurals.json";
import aAnLesson from "./grammar/03_a_an.json";
import seinLesson from "./grammar/04_sein.json";
import presentLesson from "./grammar/05_present.json";
import habenLesson from "./grammar/06_haben.json";
import stemChangeLesson from "./grammar/07_stem_change.json";
import accusativeLesson from "./grammar/08_accusative.json";
import negationLesson from "./grammar/09_negation.json";
import questionsLesson from "./grammar/10_questions.json";
import possessivesLesson from "./grammar/11_possessives.json";
import wordOrderLesson from "./grammar/12_word_order.json";
import modalsLesson from "./grammar/13_modals.json";
import separableLesson from "./grammar/14_separable.json";
import placesTimesLesson from "./grammar/15_places_times.json";
import perfectHabenLesson from "./grammar/16_perfect_haben.json";
import perfectStrongLesson from "./grammar/17_perfect_strong.json";
import perfectSeinLesson from "./grammar/18_perfect_sein.json";
import wasHadLesson from "./grammar/19_was_had.json";
import dativeLesson from "./grammar/20_dative.json";
import pronounsLesson from "./grammar/21_pronouns.json";
import twoWayLesson from "./grammar/22_two_way.json";
import reflexiveLesson from "./grammar/23_reflexive.json";
import weilDassLesson from "./grammar/24_weil_dass.json";
import comparisonLesson from "./grammar/25_comparison.json";
import adjectivesLesson from "./grammar/26_adjectives.json";
import commandsLesson from "./grammar/27_commands.json";
import connectorsLesson from "./grammar/28_connectors.json";
import timeLesson from "./grammar/29_time.json";
import endingsLesson from "./grammar/30_endings.json";
import relativeLesson from "./grammar/31_relative.json";
import wouldLesson from "./grammar/32_would.json";
import unrealLesson from "./grammar/33_unreal.json";
import passiveLesson from "./grammar/34_passive.json";
import preteriteLesson from "./grammar/35_preterite.json";
import genitiveLesson from "./grammar/36_genitive.json";
import infinitiveLesson from "./grammar/37_infinitive.json";
import indirectLesson from "./grammar/38_indirect.json";
import prepositionsLesson from "./grammar/39_prepositions.json";
import werdenLesson from "./grammar/40_werden.json";
import pastPerfectLesson from "./grammar/41_past_perfect.json";
import pairsLesson from "./grammar/42_pairs.json";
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
    seinLesson,
    presentLesson,
    habenLesson,
    stemChangeLesson,
    accusativeLesson,
    negationLesson,
    questionsLesson,
    possessivesLesson,
    wordOrderLesson,
    modalsLesson,
    separableLesson,
    placesTimesLesson,
    perfectHabenLesson,
    perfectStrongLesson,
    perfectSeinLesson,
    wasHadLesson,
    dativeLesson,
    pronounsLesson,
    twoWayLesson,
    reflexiveLesson,
    weilDassLesson,
    comparisonLesson,
    adjectivesLesson,
    commandsLesson,
    connectorsLesson,
    timeLesson,
    endingsLesson,
    relativeLesson,
    wouldLesson,
    unrealLesson,
    passiveLesson,
    preteriteLesson,
    genitiveLesson,
    infinitiveLesson,
    indirectLesson,
    prepositionsLesson,
    werdenLesson,
    pastPerfectLesson,
    pairsLesson,
  ],
} as CourseContent;
