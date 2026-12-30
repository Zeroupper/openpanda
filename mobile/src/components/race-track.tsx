import { useEffect, useState } from "react";
import { Animated, Easing, useWindowDimensions, View } from "react-native";
import type { Look } from "../core/look";
import { distance, finishMs, readRun, speed } from "../core/race";
import { useApp } from "../state/app";
import { Text } from "../ui/text";
import { Mascot } from "./mascot";
import type { Pose } from "./panda-parts";
import { useCountPassed, usePassed } from "./use-passed";

const headerHeight = 38;
const laneHeight = 88;
const pandaSize = 74;
const finishWidth = 24;
const square = finishWidth / 3;
const dash = 32;
/** How much of the ground goes by on the whole way, in dashes and gaps. */
const groundLength = 95;
/** How often the panda goes through its steps. */
const stepsLength = 38;
const jumpMs = 600;
const jumpHeight = 34;
/** From no right answers to many. */
const heat = ["#ffffff", "#fff07a", "#ffd23e", "#ffab3d", "#ff8a5c"];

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

type TrackProps = {
  runners: Runner[];
  /** How many right answers it is to the finish, if each is a jump. They run
   * without it. */
  jumps?: number;
};

/** The whole way to the finish, with a lane for each. */
export const RaceTrack = ({ runners, jumps }: TrackProps) => (
  <View
    style={{ backgroundColor: "#4f9a35", paddingBottom: 8, overflow: "hidden", direction: "ltr" }}
  >
    {runners.map((runner, i) =>
      jumps ? <Jumping key={i} {...runner} jumps={jumps} /> : <Running key={i} {...runner} />,
    )}
  </View>
);

/** When the right answers were, on the clock of this phone. */
const momentsOf = ({ run, startAt }: Runner) =>
  startAt === undefined ? [] : readRun(run).map((at) => startAt + at);

function Running(runner: Runner) {
  const { run, startAt, pose = "waving" } = runner;
  const [far] = useState(() => new Animated.Value(0));
  const right = useCountPassed(momentsOf(runner));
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

  const isRunning = hasStarted && !hasFinished;
  return (
    <Lane
      {...runner}
      right={right}
      badge={`×${speed(right).toFixed(1)}`}
      far={far}
      ground={Animated.modulo(Animated.multiply(far, groundLength), 1)}
      pose={isRunning ? "running" : hasFinished ? "excited" : pose}
      steps={isRunning ? Animated.modulo(Animated.multiply(far, stepsLength), 1) : undefined}
    />
  );
}

function Jumping({ jumps, ...runner }: Runner & { jumps: number }) {
  const moments = momentsOf(runner);
  const right = useCountPassed(moments);
  // Back in the middle of it, there is nothing to jump over again.
  const [first] = useState(right);
  const [far] = useState(() => new Animated.Value(first / jumps));
  const [up] = useState(() => new Animated.Value(0));
  const hasLanded = usePassed(right ? moments[right - 1] + jumpMs : 0);

  useEffect(() => {
    if (right === first) return;
    const half = { duration: jumpMs / 2, useNativeDriver: true };
    const jump = Animated.parallel([
      Animated.timing(far, {
        toValue: right / jumps,
        duration: jumpMs,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(up, { ...half, toValue: -jumpHeight, easing: Easing.out(Easing.quad) }),
        Animated.timing(up, { ...half, toValue: 0, easing: Easing.in(Easing.quad) }),
      ]),
    ]);
    jump.start();
    return () => jump.stop();
  }, [far, up, right, first, jumps]);

  return (
    <Lane
      {...runner}
      right={right}
      badge={`✓ ${right}`}
      far={far}
      up={up}
      pose={hasLanded ? runner.pose : "excited"}
    />
  );
}

type LaneProps = Runner & {
  /** Right answers so far. */
  right: number;
  /** What they are worth. */
  badge: string;
  /** From 0 to 1. */
  far: Animated.Value;
  up?: Animated.Value;
  /** How far the ground has gone by, from 0 to 1 again and again. */
  ground?: Animated.AnimatedInterpolation<number>;
  steps?: Animated.AnimatedInterpolation<number>;
};

function Lane(props: LaneProps) {
  const { name, look, startAt, pose = "waving", right, badge, far, up = 0, ground, steps } = props;
  const { width } = useWindowDimensions();
  const textScale = useApp((s) => s.textScale);
  return (
    <>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 12,
          height: headerHeight * textScale,
          // Whoever jumps goes behind it.
          zIndex: 1,
        }}
      >
        <Text
          variant="small"
          weight={800}
          color="#ffffff"
          numberOfLines={1}
          style={{ flexShrink: 1 }}
        >
          {name}
        </Text>
        {startAt !== undefined && <Badge right={right}>{badge}</Badge>}
      </View>
      <View style={{ height: laneHeight, backgroundColor: "#e98a5b" }}>
        <Animated.View
          style={{
            position: "absolute",
            bottom: 8,
            flexDirection: "row",
            gap: dash,
            transform: [
              {
                translateX:
                  ground?.interpolate({ inputRange: [0, 1], outputRange: [0, -2 * dash] }) ?? 0,
              },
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
              { translateY: up },
            ],
          }}
        >
          <Mascot pose={pose} look={look} size={pandaSize} playing clock={steps} />
        </Animated.View>
      </View>
    </>
  );
}

/** Pops, grows and gets hotter with every right answer. */
function Badge({ right, children }: { right: number; children: string }) {
  const [size] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const grown = Math.min(1.8, 1 + 0.08 * right);
    size.setValue(right ? 1.5 * grown : 1);
    const pop = Animated.spring(size, { toValue: grown, bounciness: 16, useNativeDriver: true });
    pop.start();
    return () => pop.stop();
  }, [size, right]);
  return (
    <Animated.View
      style={{
        paddingHorizontal: 7,
        borderRadius: 20,
        backgroundColor: heat[Math.min(heat.length - 1, Math.ceil(right / 3))],
        transformOrigin: "left center",
        transform: [{ scale: size }],
      }}
    >
      <Text variant="small" weight={800} color="#26283a">
        {children}
      </Text>
    </Animated.View>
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
