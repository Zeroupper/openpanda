import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";
import { AddKey } from "../../components/add-key";
import { HeartsCard } from "../../components/hearts-card";
import { skillLabel } from "../../components/skills";
import { Teacher } from "../../components/teacher";
import { TroubleCard } from "../../components/trouble-card";
import { minutesToday, plannedLabel, startPlanned, WeekCard } from "../../components/week-card";
import { mistakeWindow } from "../../core/days";
import { mistakeAreas, openMistakes } from "../../core/record";
import { tr } from "../../languages/tr";
import { refreshIfNeeded, useApp } from "../../state/app";
import { allChecks } from "../../state/checks";
import { mistakeToShow, todayLesson } from "../../state/today";
import { weekPlan } from "../../state/week";
import { Button } from "../../ui/button";
import { Card } from "../../ui/card";
import { Group, ListRow } from "../../ui/list";
import { Bottom, Screen } from "../../ui/screen";
import { Text } from "../../ui/text";

function read() {
  const { answers, hasKey } = useApp.getState();
  const checks = allChecks();
  const open = openMistakes(answers);
  const now = Date.now();
  return {
    open,
    areas: mistakeAreas(open, now - mistakeWindow),
    mistake: hasKey ? mistakeToShow(open) : undefined,
    plan: checks.length ? weekPlan(now, checks) : undefined,
  };
}

/** The lesson of today, and below it what else there is. */
export default function Home() {
  const [next, setNext] = useState(read);
  // The initial render is also the first focus.
  const first = useRef<typeof next | null>(next);
  const hasKey = useApp((s) => s.hasKey);
  const { learned, words } = useApp((s) => s.stats);
  useFocusEffect(
    useCallback(() => {
      let pending: number | undefined;
      const refresh = () => {
        if (pending !== undefined) cancelIdleCallback(pending);
        refreshIfNeeded();
        const home = first.current ?? read();
        first.current = null;
        setNext(home);
        // Only the optional quote needs the full offline lesson. Paint Home first.
        if (!hasKey && home.areas.length) {
          pending = requestIdleCallback(() => {
            setNext({ ...home, mistake: mistakeToShow(home.open, todayLesson()) });
          });
        }
      };
      refresh();
      const opened = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => {
        if (pending !== undefined) cancelIdleCallback(pending);
        opened.remove();
      };
    }, [hasKey]),
  );
  const { areas, mistake, plan } = next;
  const isDone = plan?.isDone ?? false;
  const skill = plan?.planned.skill ?? "lesson";
  const needsPlan = plan !== undefined && !plan.week.seen;
  return (
    <Screen>
      <Teacher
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
      <HeartsCard />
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
