import { useEffect, useRef, useState } from "react";
import { spellNumbers } from "../core/numbers";
import { addHeard, matchedWords } from "../core/spoken";
import { toast } from "../device/dialogs";
import { canListen, cannotListen, hasSpeech, listen, type Listening } from "../device/microphone";
import { stopSpeaking } from "../device/speech";
import { tr } from "../languages/tr";
import { useApp } from "../state/app";

/** Hears the learner speak. `expected` is the sentence to say, or empty when
 * they say their own; it ends by itself once all of it was said. */
export function useSpeech(
  expected: string,
  onSaid?: (heard: string, lastWordAt: number) => void,
  pauseMs?: number,
) {
  const { target } = useApp((s) => s.course);
  const [heard, setHeard] = useState("");
  const [listening, setListening] = useState(false);
  const round = useRef<Listening>(null);

  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      round.current?.cancel();
    };
  }, []);

  function reset() {
    round.current?.cancel();
    round.current = null;
    setListening(false);
    setHeard("");
  }

  async function toggle() {
    if (listening) return round.current?.stop();
    const can = await canListen();
    if (gone.current) return;
    if (!can) return toast(cannotListen());
    // A second tap may have come in the meantime.
    round.current?.cancel();
    stopSpeaking();
    setHeard("");
    setListening(true);
    let segments: string[] = [];
    let latest = "";
    let lastWordAt = performance.now();
    const end = () => {
      round.current = null;
      setListening(false);
    };
    round.current = listen(target.locale, {
      pauseMs,
      onHeard: ([best], endAt) => {
        segments = addHeard(segments, best);
        const text = spellNumbers(segments.join(" "), target, expected).trim();
        // Fall back to the last transcript change on recognizers without timing.
        if (endAt !== undefined) lastWordAt = Math.min(endAt, performance.now());
        else if (text !== latest) lastWordAt = performance.now();
        latest = text;
        setHeard(latest);
        if (expected && matchedWords(latest, expected).every(Boolean)) {
          round.current?.cancel();
          end();
          onSaid?.(latest, lastWordAt);
        }
      },
      onEnd: (error) => {
        end();
        if (!error) return onSaid?.(latest, lastWordAt);
        // Not the learner's fault, so it is no attempt.
        toast(tr("Speech recognition error ({0}).", error));
      },
    });
  }

  return { heard, listening, available: hasSpeech(), toggle, reset };
}
