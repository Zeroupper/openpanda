import { Linking } from "react-native";
import { Button } from "../ui/button";

const form = "https://github.com/Zeroupper/openpanda/issues/new?template=language.yml";

/** Opens the form on GitHub to ask for a language that is not here yet. */
export const RequestLanguage = ({ label }: { label: string }) => (
  <Button kind="text" icon="open-in-new" label={label} onPress={() => Linking.openURL(form)} />
);
