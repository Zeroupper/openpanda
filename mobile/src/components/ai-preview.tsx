import { router } from "expo-router";
import type { Skill } from "../core/answers";
import { tr } from "../languages/tr";
import { Button } from "../ui/button";
import { Sheet } from "../ui/sheet";
import { Text } from "../ui/text";
import { Words } from "./words";

/** What the AI does in each exercise that needs it. */
export const previews = {
  talk: "You talk out loud for up to 3 minutes. Then you see your level, what went well, and a better way to say what went wrong.",
  rolePlay: "The AI plays a waiter, a doctor or a shop assistant, and you answer by putting words in the right order.",
  writing: "You get a topic and write a few sentences. The AI corrects them and explains every mistake.",
  reading: "The AI writes a new text at your level, about a topic you pick, and asks what you understood.",
  listening: "You hear a new text at your level, as often and as slowly as you like, and answer questions about it.",
  exam: "A full exam at your level: grammar, words, reading, listening and writing. Every mistake is explained.",
} satisfies Partial<Record<Skill | "talk", string>>;
export type Preview = keyof typeof previews;

type Props = { title: string; preview: Preview; onClose: () => void };

/** What an exercise is like, before asking for a key. */
export const AiPreview = ({ title, preview, onClose }: Props) => (
  <Sheet onClose={onClose}>
    <Text variant="headline">{title}</Text>
    <Words variant="large">{tr(previews[preview])}</Words>
    <Text>{tr("The AI runs on your own OpenRouter account. There is no subscription: you pay OpenRouter for what you use.")}</Text>
    <Button
      label={tr("Unlock with OpenRouter")}
      onPress={() => {
        onClose();
        router.push("/api-key");
      }}
    />
  </Sheet>
);
