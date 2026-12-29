import { useState } from "react";
import { saveCode } from "../device/progress-file";
import { toast } from "../device/dialogs";
import { tr, trKnown } from "../languages/tr";
import { confirmCodeSaved, useFriends } from "../state/friends";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { ErrorBox } from "../ui/feedback";
import { Sheet } from "../ui/sheet";
import { Text } from "../ui/text";
import { useRequest } from "./use-request";

/** The only way back to the profile, and what it is for. */
export function RecoveryCode({ code }: { code: string }) {
  const { busy, error, run } = useRequest();
  return (
    <>
      <Text variant="title">{tr("Recovery code")}</Text>
      <Card>
        <Text variant="heading" selectable>
          {code}
        </Text>
      </Card>
      <Text>
        {trKnown(
          "Keep these 8 words somewhere safe. If you delete the app or change phones, they bring back your friends and your progress. Without them nobody can, not even we. Never share them.",
        )}
      </Text>
      {error && <ErrorBox message={error} />}
      <Button
        kind="outlined"
        icon="download"
        label={tr("Save to a file")}
        busy={busy}
        onPress={() =>
          run(
            () => saveCode(code),
            (saved) => saved && toast(tr("Saved")),
          )
        }
      />
    </>
  );
}

/** Comes back with the next start of the app until the code is saved. */
export function RecoverySheet() {
  const profile = useFriends((s) => s.profile);
  const [closed, setClosed] = useState(false);
  if (!profile || profile.codeSaved || closed) return null;
  return (
    <Sheet onClose={() => setClosed(true)}>
      <RecoveryCode code={profile.code} />
      <Button label={tr("I saved it")} onPress={confirmCodeSaved} />
    </Sheet>
  );
}
