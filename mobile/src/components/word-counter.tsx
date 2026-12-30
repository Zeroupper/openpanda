import { wordCount } from "../core/word-count";
import { tr } from "../languages/tr";
import { Text } from "../ui/text";

type Props = { text: string; minimum: number; say?: typeof tr };

/** How much has been written so far, of what is asked. */
export const WordCounter = ({ text, minimum, say = tr }: Props) => (
  <Text variant="small">{say("Words: {0} / {1}", wordCount(text), minimum)}</Text>
);
