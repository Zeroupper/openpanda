import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Keyboard, View } from "react-native";
import { toast } from "../device/dialogs";
import {
  canListen,
  cannotListen,
  hasSpeech,
  listen,
  mayListen,
  micWorks,
  type Listening,
} from "../device/microphone";
import { tr } from "../languages/tr";
import { Text } from "../ui/text";
import { MicButton } from "./mic-button";
import { MicNote } from "./mic-note";

/** The engine gives up after a few silent seconds, while the learner may still
 * be thinking. */
const silentRestarts = 5;

export type Dictation = { start: () => void; cancel: () => void };

type Props = {
  ref: Ref<Dictation>;
  locale: string;
  /** The answers to listen for. */
  expected: string[];
  /** Whether to start by itself, asked once it can. */
  isAuto: () => boolean;
  onAutoChange: (auto: boolean) => void;
  /** Every guess at what was said so far, the best first. */
  onHeard: (guesses: string[]) => void;
  /** The learner has to type: no speech recognition, or it is not wanted. */
  onUnavailable: () => void;
};

/** A microphone button. Renders nothing when speech cannot be recognized. */
export function DictationButton(props: Props) {
  const { ref, locale, expected, isAuto, onAutoChange, onHeard, onUnavailable } = props;
  const allowed = useRef(false);
  const gone = useRef(false);
  const [listening, setListening] = useState(false);
  const round = useRef<Listening>(null);
  const heard = useRef(false);

  function start(restarts = silentRestarts) {
    round.current?.cancel();
    heard.current = false;
    setListening(true);
    round.current = listen(locale, {
      expected,
      onHeard: (guesses) => {
        heard.current = true;
        onHeard(guesses);
      },
      onEnd: (error) => {
        round.current = null;
        if (!heard.current && !error && restarts > 0) start(restarts - 1);
        else setListening(false);
        if (error === "language-not-supported") onUnavailable();
      },
    });
  }

  function cancel() {
    round.current?.cancel();
    round.current = null;
    setListening(false);
  }

  async function toggle() {
    if (!listening) {
      Keyboard.dismiss();
      allowed.current = await canListen();
      if (gone.current) return;
      if (!allowed.current) {
        toast(cannotListen());
        return onUnavailable();
      }
      onAutoChange(true);
      start();
    } else if (heard.current) {
      round.current?.stop();
    } else {
      // Stopped before a word was said: the learner would rather type.
      onAutoChange(false);
      cancel();
    }
  }

  useImperativeHandle(ref, () => ({ start: () => allowed.current && start(), cancel }));

  useEffect(() => {
    gone.current = false;
    mayListen().then((may) => {
      if (gone.current) return;
      allowed.current = may;
      if (may && isAuto()) start();
      else if (!isAuto() || !micWorks()) onUnavailable();
    });
    return () => {
      gone.current = true;
      round.current?.cancel();
    };
    // Once per word: the button is built again for the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!hasSpeech()) return null;
  return (
    <View style={{ alignItems: "center", gap: 8, marginTop: 12 }}>
      <MicButton listening={listening} onPress={toggle} />
      {!listening && <MicNote />}
      <Text>{listening ? tr("Listening… say it") : tr("Tap to say it")}</Text>
    </View>
  );
}
