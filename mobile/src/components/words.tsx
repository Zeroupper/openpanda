import { useEffect, useState, type ComponentProps } from "react";
import { ActivityIndicator, Text as NativeText } from "react-native";
import { isWord, phraseOf, tokensOf, type Place } from "../core/translate";
import { eitherOf, openGoogleTranslate, translate, translateKnown } from "../device/translate";
import { isFixedInKnown, tr } from "../languages/tr";
import { useApp } from "../state/app";
import { showWord, useShown, type Shown } from "../state/shown-word";
import { Button } from "../ui/button";
import { Row } from "../ui/card";
import { SpeakButton } from "../ui/icon";
import { Sheet } from "../ui/sheet";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";

type Props = Omit<ComponentProps<typeof Text>, "children" | "onPress" | "onLongPress"> & {
  children: string;
  /** In the language already known: a held word is translated into the one
   * being learnt. What the app itself says needs no telling. */
  isKnown?: boolean;
  /** Gets the word that is tapped. */
  onPress?: (place: Place) => void;
  onLongPress?: (place: Place) => void;
};

/** Text to hold a word of, to translate it. */
export function Words({ children, onPress, onLongPress = showWord, ...props }: Props) {
  const { isKnown = isFixedInKnown(children), ...style } = props;
  const tokens = tokensOf(children, isKnown);
  return (
    <Text {...style}>
      {tokens.map((token, index) =>
        isWord(token) ? (
          <NativeText
            key={index}
            allowFontScaling={false}
            onPress={onPress && (() => onPress({ tokens, index, isKnown }))}
            onLongPress={() => onLongPress({ tokens, index, isKnown })}
          >
            {token}
          </NativeText>
        ) : (
          token
        ),
      )}
    </Text>
  );
}

/** Shows what `showWord` and `showText` open. Once in the app. */
export function WordSheet() {
  const shown = useShown((s) => s.shown);
  if (!shown) return null;
  return (
    <Sheet onClose={() => useShown.setState({ shown: undefined })}>
      <Selection key={shown.tokens.join("")} {...shown} />
    </Sheet>
  );
}

/** The sentence, starting with the held word selected. Tapping a word outside
 * the selection stretches it that far; one inside starts again from there. */
function Selection({ tokens, index, isKnown, meaning, isWhole }: Shown) {
  const { primary, onPrimary } = useTheme();
  const { course, spoken } = useApp();
  const { target } = course;
  const end = tokens.length - 1;
  const [[from, to], select] = useState(isWhole ? [0, end] : [index, index]);
  const phrase = phraseOf(tokens.slice(from, to + 1));
  const pick = (i: number) => select(i < from ? [i, to] : i > to ? [from, i] : [i, i]);
  return (
    <>
      <Row gap={4}>
        <Text variant="headline" style={{ flexShrink: 1 }}>
          {tokens.map((token, i) => (
            <NativeText
              key={i}
              allowFontScaling={false}
              onPress={isWord(token) ? () => pick(i) : undefined}
              style={
                end > 0 && i >= from && i <= to && { backgroundColor: primary, color: onPrimary }
              }
            >
              {token}
            </NativeText>
          ))}
        </Text>
        {!isKnown && <SpeakButton text={phrase} />}
      </Row>
      {isKnown ? (
        <InTarget key={phrase} phrase={phrase} />
      ) : (
        <Meaning
          key={phrase}
          phrase={phrase}
          meaning={from === index && to === index ? meaning : undefined}
        />
      )}
      {tokens.filter(isWord).length > 1 && (
        <>
          <Text variant="small">{tr("Tap more words to translate them together.")}</Text>
          <Button
            label={tr("Whole sentence")}
            disabled={from === 0 && to === end}
            onPress={() => select([0, end])}
          />
        </>
      )}
      <Button
        kind="outlined"
        icon="g-translate"
        label={tr("Open in Google Translate")}
        onPress={() =>
          isKnown
            ? openGoogleTranslate(phrase, eitherOf(spoken, course), target)
            : openGoogleTranslate(phrase, target, spoken)
        }
      />
    </>
  );
}

/** What `ask` finds; null when it finds nothing. */
function useOnline<T>(ask: () => Promise<T | null>) {
  const [found, setFound] = useState<T | null>();
  useEffect(() => {
    let gone = false;
    ask()
      .catch(() => null)
      .then((result) => {
        if (!gone) setFound(result);
      });
    return () => {
      gone = true;
    };
    // Once: another phrase is another component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return found;
}

/** What is known, in the language being learnt. */
export function InTarget({ phrase }: { phrase: string }) {
  const { course, spoken } = useApp();
  const found = useOnline(() => translateKnown(phrase, course, spoken));
  return (
    <Row gap={4}>
      <Translation text={found && found.text} />
      {found?.target && <SpeakButton text={found.target} />}
    </Row>
  );
}

type MeaningProps = {
  phrase: string;
  meaning?: string;
};

/** From the deck, or else from the internet. The other way round for who does not
 * speak the language of the deck. */
export function Meaning({ phrase, meaning }: MeaningProps) {
  const { book, course, spoken } = useApp();
  const inDeck = meaning ?? book.byTarget(phrase)?.known.join(", ");
  const known = spoken.name === course.known.name ? inDeck : undefined;
  const online = useOnline(async () => known ?? translate(phrase, course.target, spoken));
  return <Translation text={known ?? (online === null ? (inDeck ?? null) : online)} />;
}

/** Not there yet while undefined. */
function Translation({ text }: { text?: string | null }) {
  if (text) return <Text variant="heading" style={{ flexShrink: 1 }}>{text}</Text>;
  if (text === undefined) return <ActivityIndicator style={{ alignSelf: "flex-start" }} />;
  return <Text>{tr("Could not translate it here.")}</Text>;
}
