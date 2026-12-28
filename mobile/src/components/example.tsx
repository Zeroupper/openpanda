import type { Word } from "../courses";
import { useApp } from "../state/app";
import { Row } from "../ui/card";
import { SpeakButton } from "../ui/icon";
import { Words } from "./words";

/** The word in a sentence, where the course has one. */
export function Example({ word }: { word: Word }) {
  const text = useApp((s) => s.course).content().examples[word.id];
  if (!text) return null;
  return (
    <Row gap={4}>
      <Words variant="large" style={{ flexShrink: 1 }}>
        {text}
      </Words>
      <SpeakButton text={text} />
    </Row>
  );
}
