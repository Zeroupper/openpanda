import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { Pressable as NativePressable, type PressableProps } from "react-native";
import { isFixed, isFixedInKnown } from "../languages/tr";
import { showText } from "../state/shown-word";

type Held = { text: string; isKnown: boolean };

/** Tells what can be pressed which text is on it, until the returned is called. */
const AddText = createContext<((held: Held) => () => void) | undefined>(undefined);

/** What translates `children` when held, if it is a text of the app itself. On
 * something to press, that is held instead, as the text would take its taps. */
export function useHold(children: ReactNode) {
  const add = useContext(AddText);
  const parts = [children].flat().filter((part) => typeof part !== "boolean" && part != null);
  const text =
    parts.some(isFixed) && parts.every((part) => typeof part !== "object")
      ? parts.join("")
      : undefined;
  const isKnown = parts.some(isFixedInKnown);
  useLayoutEffect(() => (text && add ? add({ text, isKnown }) : undefined), [text, isKnown, add]);
  return text && !add ? () => showText(text, isKnown) : undefined;
}

/** Holding it translates the texts of the app that are on it. While disabled it
 * takes no touches, so then each text is held itself. */
export function Pressable(props: PressableProps) {
  const [texts, setTexts] = useState<Held[]>([]);
  const add = useCallback((held: Held) => {
    setTexts((all) => [...all, held]);
    return () => setTexts((all) => all.filter((other) => other !== held));
  }, []);
  return (
    <AddText value={props.disabled ? undefined : add}>
      <NativePressable
        // A slow tap would be lost with one that does nothing.
        onLongPress={
          texts.length > 0
            ? () => showText(texts.map((t) => t.text).join(" – "), texts[0].isKnown)
            : undefined
        }
        {...props}
      />
    </AddText>
  );
}
