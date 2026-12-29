import { useState } from "react";
import { useLastAnswer } from "../ai/chat";
import { sendReport } from "../data/friends-server";
import { toast } from "../device/dialogs";
import { trKnown } from "../languages/tr";
import { IconButton } from "../ui/icon";
import { confirm } from "./confirm";
import { errorMessage } from "./use-request";

/** Reports the last answer of the AI to us. Only on a screen that got one. */
export function ReportButton() {
  const last = useLastAnswer((s) => s.last);
  const [before] = useState(last);
  if (!last || last === before) return null;

  async function report() {
    const sure = await confirm({
      title: trKnown("Report this AI answer?"),
      message: trKnown(
        "If it is offensive or harmful, send it to us. We get the last answer of the AI, which can repeat what you wrote, but not who you are.",
      ),
      yes: trKnown("Report"),
    });
    if (!sure) return;
    try {
      await sendReport(last!);
      toast(trKnown("Thanks! We’ll look at it."));
    } catch (e) {
      toast(errorMessage(e));
    }
  }
  return <IconButton name="outlined-flag" label={trKnown("Report this AI answer?")} onPress={report} />;
}
