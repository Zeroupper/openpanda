import { useState } from "react";
import { tr } from "../languages/tr";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input, Text } from "../ui/text";
import { InTarget } from "./words";

/** So that it cannot write whole sentences. */
const atMost = 2;

/** Finds a word in the language being learnt. */
export function Dictionary({ say }: { say: typeof tr }) {
  const [text, setText] = useState("");
  const [phrase, setPhrase] = useState("");
  const look = () => setPhrase(text.trim());
  return (
    <Card style={{ gap: 12 }}>
      <Text variant="title">{say("Dictionary")}</Text>
      <Input
        value={text}
        onChangeText={(typed) => setText(typed.trimStart().split(/\s+/).slice(0, atMost).join(" "))}
        onSubmitEditing={look}
        placeholder={say("Look up a word")}
      />
      <Button kind="outlined" label={say("Look up")} disabled={text.trim() === ""} onPress={look} />
      {phrase !== "" && <InTarget key={phrase} phrase={phrase} />}
    </Card>
  );
}
