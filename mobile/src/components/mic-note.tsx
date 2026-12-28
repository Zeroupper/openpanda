import { useEffect, useState } from "react";
import { mayListen, micWorks } from "../device/microphone";
import { tr } from "../languages/tr";
import { Text } from "../ui/text";

/** Says why the phone is about to ask for the microphone. Gone once it may be
 * used. */
export function MicNote() {
  const [isNeeded, setIsNeeded] = useState(false);
  useEffect(() => {
    let gone = false;
    mayListen().then((may) => !gone && setIsNeeded(!may && micWorks()));
    return () => {
      gone = true;
    };
  }, []);
  if (!isNeeded) return null;
  return (
    <Text variant="small" center>
      {tr("Your phone will ask to use the microphone, so that the app can hear you say the answer.")}
    </Text>
  );
}
