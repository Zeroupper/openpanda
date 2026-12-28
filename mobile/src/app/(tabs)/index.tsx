import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";
import { AddKey } from "../../components/add-key";
import { Buddy } from "../../components/buddy";
import { skillLabel } from "../../components/skills";
import { TroubleCard } from "../../components/trouble-card";
import { minutesToday, plannedLabel, startPlanned, WeekCard } from "../../components/week-card";
import { mistakeAreas } from "../../core/record";
import { tr } from "../../languages/tr";
import { refreshProgress, useApp } from "../../state/app";
import { isSetUp } from "../../state/checks";
import { mistakeToShow, todayLesson } from "../../state/today";
import { weekPlan } from "../../state/week";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";
import { Group, ListRow } from "../../ui/list";
import { Bottom, Screen } from "../../ui/screen";
import { Text } from "../../ui/text";

const twoWeeks = 14 * 24 * 60 * 60_000;

function read() {
  const { answers, hasKey } = useApp.getState();
  return {
    areas: mistakeAreas(answers, Date.now() - twoWeeks),
    mistake: mistakeToShow(hasKey ? undefined : todayLesson()),
    plan: isSetUp() ? weekPlan() : undefined,
  };
}

/** The lesson of today, and below it what else there is. */
export default function Home() {
  const [{ areas, mistake, plan }, setNext] = useState(read);
  const isDone = plan?.isDone ?? false;
  const skill = plan?.planned.skill ?? "lesson";
  const needsPlan = plan !== undefined && !plan.week.seen;
  const hasKey = useApp((s) => s.hasKey);
  const { learned, words } = useApp((s) => s.stats);
  // The day may have changed since, and with it what is due.
  useFocusEffect(
    useCallback(() => {
      const refresh = () => {
        refreshProgress();
        setNext(read());
      };
      refresh();
      const opened = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => opened.remove();
    }, []),
  );
  return (
    <Screen>
      <Buddy
        news={
          !isDone && areas.length > 0
            ? tr("Let’s work on this today: {0}", skillLabel(areas[0].skill))
            : undefined
        }
      />
      {plan ? (
        <WeekCard plan={plan} />
      ) : (
        <Card>
          <Text variant="headline">{tr("Today’s lesson")}</Text>
          <Text>{minutesToday()}</Text>
        </Card>
      )}
      <Group>
        <ListRow
          icon="insights"
          hue="green"
          title={tr("Your progress")}
          about={tr("{0} / {1} words learned", learned, words)}
          onPress={() => router.push("/progress")}
        />
        {!plan && (
          <ListRow
            icon="tune"
            hue="blue"
            title={tr("Set up my tutor")}
            about={tr("Then it plans every week for you")}
            onPress={() => router.push({ pathname: "/goals", params: { setup: "1" } })}
          />
        )}
      </Group>
      {areas.length > 0 && <TroubleCard areas={areas} mistake={mistake} />}
      {!hasKey && <AddKey about={tr("Your lessons are then written from your own mistakes")} />}
      <Bottom>
        <Button
          label={
            needsPlan
              ? tr("See my plan for the week")
              : isDone
                ? tr("One more lesson")
                : skill === "lesson"
                  ? tr("Start lesson")
                  : tr("Start: {0}", plannedLabel(skill))
          }
          onPress={() => {
            if (needsPlan) router.push("/week");
            else startPlanned(isDone ? "lesson" : skill);
          }}
        />
      </Bottom>
    </Screen>
  );
}
