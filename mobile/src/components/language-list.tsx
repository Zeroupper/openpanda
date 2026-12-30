import { useState } from "react";
import { fold } from "../core/fold";
import { ownName, phoneLanguage, spokenLanguages } from "../languages/spoken";
import type { Spoken } from "../languages/types";
import { Group, ListRow } from "../ui/list";
import { Input } from "../ui/text";

const byName = [...spokenLanguages].sort((a, b) => ownName(a).localeCompare(ownName(b)));

type Props = {
  search: string;
  selected?: string;
  /** Not in the list. */
  without?: string;
  onPick: (language: Spoken) => void;
};

/** Every language the menus can be in, by its own name. That of the phone is first. */
export function LanguageList({ search, selected, without, onPick }: Props) {
  const [query, setQuery] = useState("");
  const [first] = useState(phoneLanguage);
  const wanted = fold(query.trim().toLowerCase());
  const found = [...new Set([...(first ? [first] : []), ...byName])].filter(
    (l) =>
      l.name !== without &&
      [ownName(l), l.name].some((name) => fold(name.toLowerCase()).includes(wanted)),
  );
  return (
    <>
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder={search}
        accessibilityLabel={search}
        autoCorrect={false}
      />
      <Group>
        {found.map((language) => (
          <ListRow
            key={language.name}
            title={ownName(language)}
            about={language.name === ownName(language) ? undefined : language.name}
            selected={selected === undefined ? undefined : selected === language.name}
            onPress={() => onPick(language)}
          />
        ))}
      </Group>
    </>
  );
}
