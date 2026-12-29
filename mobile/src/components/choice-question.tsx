import { View } from "react-native";
import type { Language } from "../languages";
import { Row } from "../ui/card";
import { Icon, SpeakButton } from "../ui/icon";
import { Pressable } from "../ui/pressable";
import { Text } from "../ui/text";
import { raised, useTheme } from "../ui/theme";
import { Flag } from "./flags";
import { useShuffled } from "./use-shuffled";
import { Words } from "./words";

type Props = {
  question: string;
  options: string[];
  correctIndex: number;
  /** Undefined until answered. */
  chosen: number | undefined;
  onChoose: (option: number) => void;
  /** One word, asked as large as on a card. */
  isWord?: boolean;
  /** Shown as a flag, where the question could be in either. */
  language?: Language;
  /** Whether the question is said out loud on a tap. */
  isSpoken?: boolean;
  /** Holding a word would give the answer away. */
  isSecret?: boolean;
};

/** A question with large options. Once answered, the right one gets a tick and
 * a wrong choice a cross, not just a colour. */
export function ChoiceQuestion(props: Props) {
  const { question, options, correctIndex, chosen, onChoose } = props;
  const { isWord, language, isSpoken, isSecret } = props;
  const theme = useTheme();
  const shuffled = useShuffled(options);
  const answered = chosen !== undefined;
  const Question = isSecret && !answered ? Text : Words;
  return (
    <View style={{ gap: 10 }}>
      <Row gap={8} style={{ justifyContent: "center", marginVertical: 12 }}>
        {language && <Flag emoji={language.flag} size={28} />}
        <Question
          isSecret
          variant={isWord ? "word" : "headline"}
          center
          style={{ flexShrink: 1 }}
        >
          {question}
        </Question>
        {isSpoken && <SpeakButton text={question} size={32} />}
      </Row>
      {shuffled.map(({ option, index: i }) => {
        const verdict =
          answered && i === correctIndex ? "correct" : answered && i === chosen ? "wrong" : null;
        const tint = verdict && theme.verdicts[verdict];
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            disabled={answered}
            onPress={() => onChoose(i)}
            style={({ pressed }) => [
              {
                minHeight: 60,
                flexDirection: "row",
                alignItems: "center",
                padding: 16,
                borderRadius: 18,
                borderWidth: 2,
                borderColor: tint?.text ?? theme.outline,
                backgroundColor: tint?.background ?? theme.card,
              },
              raised({ edge: tint?.text ?? theme.line }, pressed),
            ]}
          >
            {isSecret && !answered ? (
              <Text isSecret variant="label" style={{ flex: 1 }}>
                {option}
              </Text>
            ) : (
              <Words
                variant="label"
                color={tint?.text}
                style={{ flex: 1 }}
                onPress={answered ? undefined : () => onChoose(i)}
              >
                {option}
              </Words>
            )}
            {verdict && (
              <Icon name={verdict === "correct" ? "check" : "close"} color={tint?.text} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
