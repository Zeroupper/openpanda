import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { Platform } from "react-native";

// An iPhone on silent would leave the listening exercises without a sound.
if (Platform.OS === "ios") setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});

const sources = {
  correct: require("../../assets/audio/correct.mp3"),
  wrong: require("../../assets/audio/wrong.mp3"),
  tick: require("../../assets/audio/tick.mp3"),
  go: require("../../assets/audio/go.mp3"),
};
const players: Partial<Record<keyof typeof sources, AudioPlayer>> = {};

/** `correct` is confirmation_001 of Interface Sounds by Kenney (CC0). */
export function playSound(sound: keyof typeof sources) {
  const player = (players[sound] ??= createAudioPlayer(sources[sound]));
  player.seekTo(0);
  player.play();
}

export const playVerdict = (right: boolean) => playSound(right ? "correct" : "wrong");
