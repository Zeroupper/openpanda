import { useEffect, useState } from "react";
import { Animated, Easing, useWindowDimensions, View } from "react-native";
import type { Look } from "../core/look";
import { distance, finishMs, readRun } from "../core/race";
import { Text } from "../ui/text";
import { Mascot } from "./mascot";
import type { Pose } from "./panda-parts";
import { usePassed } from "./use-passed";

const laneHeight = 88;
const pandaSize = 74;
const finishWidth = 24;
const square = finishWidth / 3;
const dash = 32;
/** How much of the ground goes by on the whole way, in dashes and gaps. */
const groundLength = 95;
/** How often the panda goes through its steps. */
const stepsLength = 38;

export type Runner = {
  name: string;
  /** Mine without it. */
  look?: Look;
  /** For `readRun`. */
  run: string;
  /** On the clock of this phone. */
  startAt?: number;
  /** Before it runs. */
  pose?: Pose;
};

/** The whole way to the finish, with a lane for each. */
export const RaceTrack = ({ runners }: { runners: Runner[] }) => (
  <View style={{ backgroundColor: "#4f9a35", paddingBottom: 8, overflow: "hidden" }}>
    {runners.map((runner, i) => (
      <Lane key={i} {...runner} />
    ))}
  </View>
);

function Lane({ name, look, run, startAt, pose = "waving" }: Runner) {
  const { width } = useWindowDimensions();
  const [far] = useState(() => new Animated.Value(0));
  const hasStarted = usePassed(startAt);
  const hasFinished = usePassed(startAt && startAt + finishMs(readRun(run)));

  useEffect(() => {
    if (startAt === undefined) return;
    const answers = readRun(run);
    const end = finishMs(answers);
    const now = Date.now() - startAt;
    far.setValue(distance(answers, now));
    // The speed only changes at an answer.
    const turns = [...answers.filter((at) => at < end), end].filter((at) => at > now);
    const legs = turns.map((at, i) =>
      Animated.timing(far, {
        toValue: distance(answers, at),
        duration: at - (turns[i - 1] ?? Math.max(0, now)),
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const race = Animated.sequence([Animated.delay(Math.max(0, -now)), ...legs]);
    race.start();
    return () => race.stop();
  }, [far, run, startAt]);

  const ground = Animated.modulo(Animated.multiply(far, groundLength), 1);
  const steps = Animated.modulo(Animated.multiply(far, stepsLength), 1);
  const isRunning = hasStarted && !hasFinished;
  return (
    <>
      <Text
        variant="small"
        weight={900}
        color="#ffffff"
        numberOfLines={1}
        style={{ paddingHorizontal: 12, paddingVertical: 2 }}
      >
        {name}
      </Text>
      <View style={{ height: laneHeight, backgroundColor: "#e98a5b" }}>
        <Animated.View
          style={{
            position: "absolute",
            bottom: 8,
            flexDirection: "row",
            gap: dash,
            transform: [
              { translateX: ground.interpolate({ inputRange: [0, 1], outputRange: [0, -2 * dash] }) },
            ],
          }}
        >
          {Array.from({ length: Math.ceil(width / dash / 2) + 1 }, (_, i) => (
            <View
              key={i}
              style={{ width: dash, height: 4, borderRadius: 2, backgroundColor: "#ffffff90" }}
            />
          ))}
        </Animated.View>
        <Finish />
        <Animated.View
          style={{
            position: "absolute",
            bottom: 4,
            transform: [
              {
                translateX: far.interpolate({
                  inputRange: [0, 1],
                  // Its belly on the line.
                  outputRange: [0, width - finishWidth - 12 - pandaSize / 2],
                }),
              },
            ],
          }}
        >
          <Mascot
            pose={isRunning ? "running" : hasFinished ? "excited" : pose}
            look={look}
            size={pandaSize}
            playing
            clock={isRunning ? steps : undefined}
          />
        </Animated.View>
      </View>
    </>
  );
}

const Finish = () => (
  <View
    style={{
      position: "absolute",
      top: 0,
      right: 12,
      width: finishWidth,
      height: laneHeight,
      flexDirection: "row",
      flexWrap: "wrap",
    }}
  >
    {Array.from({ length: 3 * (laneHeight / square) }, (_, i) => (
      <View
        key={i}
        style={{
          width: square,
          height: square,
          backgroundColor: i % 2 ? "#ffffff" : "#26283a",
        }}
      />
    ))}
  </View>
);
