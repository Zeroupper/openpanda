import { wordCount } from "../core/word-count";
import { tr } from "../languages/tr";
import { Text } from "../ui/text";

/** How much has been written so far. */
export const WordCounter = ({ text }: { text: string }) => (
  <Text variant="small">{tr("Words: {0}", wordCount(text))}</Text>
);
