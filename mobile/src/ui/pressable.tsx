import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { Pressable as NativePressable, type PressableProps } from "react-native";
import { isFixed } from "../languages/tr";
import { showText } from "../state/shown-word";

/** Tells what can be pressed which text is on it, until the returned is called. */
const AddText = createContext<((text: string) => () => void) | undefined>(undefined);

/** What translates `children` when held, if it is a text of the app itself. On
 * something to press, that is held instead, as the text would take its taps. */
export function useHold(children: ReactNode) {
  const add = useContext(AddText);
  const parts = [children].flat().filter((part) => typeof part !== "boolean" && part != null);
  const text =
    parts.some(isFixed) && parts.every((part) => typeof part !== "object")
      ? parts.join("")
      : undefined;
  useLayoutEffect(() => (text && add ? add(text) : undefined), [text, add]);
  return text && !add ? () => showText(text) : undefined;
}

/** Holding it translates the texts of the app that are on it. While disabled it
 * takes no touches, so then each text is held itself. */
export function Pressable(props: PressableProps) {
  const [texts, setTexts] = useState<string[]>([]);
  const add = useCallback((text: string) => {
    setTexts((all) => [...all, text]);
    return () => setTexts((all) => all.filter((other) => other !== text));
  }, []);
  return (
    <AddText value={props.disabled ? undefined : add}>
      <NativePressable
        // A slow tap would be lost with one that does nothing.
        onLongPress={texts.length > 0 ? () => showText(texts.join(" – ")) : undefined}
        {...props}
      />
    </AddText>
  );
}
