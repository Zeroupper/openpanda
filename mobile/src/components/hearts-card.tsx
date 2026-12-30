import { refillHearts, wordsForHeart } from "../core/stats";
import { tr } from "../languages/tr";
import { useApp } from "../state/app";
import { startNewWords } from "../state/cards";
import { Card, Fill, Row } from "../ui/card";
import { Icon } from "../ui/icon";
import { ProgressBar } from "../ui/progress";
import { Text } from "../ui/text";
import { useTheme } from "../ui/theme";

/** Learning new words wins back the hearts that missed days have cost. */
export function HeartsCard() {
  const { hues } = useTheme();
  const { hearts, wordsToNextHeart, learned, words } = useApp((s) => s.stats);
  if (hearts >= refillHearts || learned >= words) return null;
  return (
    <Card onPress={startNewWords} style={{ gap: 12 }}>
      <Row>
        <Fill>
          <Text variant="heading">{tr("Win back your hearts")}</Text>
        </Fill>
        <Row gap={4}>
          {Array.from({ length: refillHearts }, (_, i) => (
            <Icon key={i} name={i < hearts ? "favorite" : "favorite-border"} color={hues.coral} />
          ))}
        </Row>
      </Row>
      <ProgressBar value={1 - wordsToNextHeart / wordsForHeart(hearts, Date.now())} />
      <Text>{tr("New words to the next heart: {0}", wordsToNextHeart)}</Text>
    </Card>
  );
}
