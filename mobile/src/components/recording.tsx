import { useRef } from "react";
import { speak } from "../device/speech";
import { tr } from "../languages/tr";
import { Button } from "../ui/button";

export const maxPlays = 2;
/** Taps closer together than this are one. */
const doubleTapMs = 1000;

type Props = {
  text: string;
  plays: number;
  onPlay: () => void;
  rate?: number;
  say?: typeof tr;
};

/** Plays `text` a few times at most. */
export function Recording({ text, plays, onPlay, rate, say = tr }: Props) {
  const playedAt = useRef(0);
  const left = maxPlays - plays;

  function play() {
    if (Date.now() - playedAt.current < doubleTapMs) return;
    playedAt.current = Date.now();
    speak(text, { rate });
    onPlay();
  }

  return (
    <Button
      hue="blue"
      icon="volume-up"
      label={left > 0 ? say("Play ({0} left)", left) : say("No plays left")}
      disabled={left <= 0}
      onPress={play}
    />
  );
}
