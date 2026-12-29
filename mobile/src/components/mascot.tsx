import { useEffect, useState, type ReactNode, useLayoutEffect } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Ellipse, Path } from "react-native-svg";
import type { Look } from "../core/look";
import { myLook, useApp } from "../state/app";
import {
  Arm,
  Body,
  canvas,
  Eyes,
  Foot,
  Head,
  Held,
  OnHead,
  paw,
  shape,
  shoulders,
  SideArm,
  SideBody,
  SideLeg,
  useFur,
  type Pose,
} from "./panda-parts";

const cycleMs = 4000;
const ground = 185;

/** Where something is at a moment of the cycle, from 0 to 1. A cycle ends as it
 * starts. */
export type Motion = (t: number) => number;

export const wave =
  (times: number, size: number, middle = 0): Motion =>
  (t) =>
    middle + size * Math.sin(2 * Math.PI * times * t);

const hops = 4;
/** Off the ground in the middle of a hop, from 0 to 1. */
const air: Motion = (t) => {
  const p = ((t * hops) % 1) / 0.7;
  return p < 1 ? 4 * p * (1 - p) : 0;
};
/** Lands heavily and springs back. */
const landing: Motion = (t) => {
  const p = ((t * hops) % 1) - 0.7;
  return p > 0 ? Math.sin((p / 0.3) * Math.PI) : 0;
};
export const blink: Motion = (t) => 1 - 0.9 * Math.max(0, 1 - Math.abs(t - 0.9) / 0.025);

type Moves = {
  y: Motion;
  stretch: Motion;
  /** Degrees up from hanging; below zero, in front of the chest. On its side
   * these turn the arm and the leg. */
  leftArm: Motion;
  rightArm: Motion;
};

const hangs = 10;
const hanging: Motion = () => hangs;

const clap: Motion = (t) => -35 - 52 * Math.cos(2 * Math.PI * 10 * t);
const still: Motion = () => 0;
/** Swings down from where it was, a bit too far, and settles. */
const flop =
  (from: number): Motion =>
  (t) =>
    from * Math.exp(-35 * t) * Math.cos(45 * t);

const moves: Record<Pose, Moves> = {
  waving: {
    y: still,
    stretch: wave(1, 0.015, 1),
    leftArm: hanging,
    rightArm: wave(5, 14, 140),
  },
  excited: {
    y: (t) => -26 * air(t),
    stretch: (t) => 1 + 0.04 * air(t) - 0.1 * landing(t),
    leftArm: (t) => 120 + 25 * air(t),
    rightArm: (t) => 120 + 25 * air(t),
  },
  worried: {
    y: still,
    stretch: wave(4, 0.012, 1),
    leftArm: wave(8, 4, -75),
    rightArm: wave(8, -4, -75),
  },
  sad: { y: still, stretch: wave(1, 0.015, 0.98), leftArm: hanging, rightArm: hanging },
  sleepy: { y: still, stretch: wave(1, 0.025, 0.98), leftArm: hanging, rightArm: hanging },
  pointing: {
    y: still,
    stretch: wave(1, 0.015, 1),
    leftArm: hanging,
    rightArm: wave(4, 9, 48),
  },
  falling: {
    y: still,
    stretch: () => 1,
    leftArm: wave(16, 15, -145),
    rightArm: wave(16, -15, -140),
  },
  flat: { y: still, stretch: () => 1, leftArm: flop(-145), rightArm: flop(-140) },
  clapping: {
    y: (t) => -5 * Math.abs(Math.sin(2 * Math.PI * 5 * t)),
    stretch: wave(10, 0.02, 1),
    leftArm: clap,
    rightArm: clap,
  },
  running: {
    y: (t) => -9 * Math.abs(Math.sin(2 * Math.PI * 4 * t)),
    stretch: wave(8, 0.03, 1),
    leftArm: wave(4, 50, 30),
    rightArm: wave(4, -50, 30),
  },
};

/** Of a run, in one cycle. */
const strides = 4;
const stride = wave(strides, 1);

const samples = Array.from({ length: 121 }, (_, i) => i / 120);

type Clock = Animated.AnimatedInterpolation<number>;

/** The native side only knows straight lines, so a motion becomes many short
 * ones. */
export const along = (clock: Clock, motion: Motion) =>
  clock.interpolate({ inputRange: samples, outputRange: samples.map(motion) });
export const turning = (clock: Clock, motion: Motion) =>
  clock.interpolate({ inputRange: samples, outputRange: samples.map((t) => `${motion(t)}deg`) });

export function useClock(pose: string, playing: boolean) {
  const [clock] = useState(() => new Animated.Value(0));
  // Before it is drawn, or a new pose flashes where the last one stopped.
  useLayoutEffect(() => {
    if (!playing) return;
    clock.setValue(0);
    const loop = Animated.loop(
      Animated.timing(clock, {
        toValue: 1,
        duration: cycleMs,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    let stopped = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (stopped) return;
      // The end of a motion is where it comes to rest.
      if (reduced) clock.setValue(1);
      else loop.start();
    });
    return () => {
      stopped = true;
      loop.stop();
    };
  }, [clock, pose, playing]);
  return clock;
}

type Props = {
  pose: Pose;
  /** Of a friend's panda. Mine without it. */
  look?: Look;
  size: number;
  playing: boolean;
  /** Moves it instead of the time: goes from 0 to 1 again and again. */
  clock?: Clock;
};

/** A little panda, drawn in layers that each move on their own. */
export function Mascot({ pose, look: theirs, size, playing, clock: given }: Props) {
  const own = useClock(pose, playing && !given);
  const clock = given ?? own;
  const mine = useApp(myLook);
  const look = theirs ?? mine;
  const fur = useFur(look);
  const { wide, tall } = shape(look);
  const isRunning = pose === "running";
  const sideways = pose === "falling" || pose === "flat";
  const move = moves[pose];
  const unit = size / canvas;
  const headY = pose === "sad" || pose === "pointing" ? 6 : 0;
  // Close enough for the paws to meet.
  const shoulder = pose === "clapping" ? 28 : shoulders.x * wide;
  const arm = (side: number): Motion => {
    const up = side < 0 ? move.leftArm : move.rightArm;
    return (t) => -side * up(t);
  };
  return (
    // Its turning layers reach far outside it and would catch taps meant for others.
    <View pointerEvents="none" style={{ width: size, height: size }}>
      {!sideways && (
        <Layer
          origin={[100, ground]}
          style={{ transform: [{ scale: along(clock, (t) => 1 + move.y(t) / 60) }] }}
        >
          <Ellipse cx={100} cy={ground} rx={42} ry={5} fill="#000000" opacity={0.15} />
        </Layer>
      )}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transformOrigin: origin(100, ground),
            transform: [
              { scale: sideways ? 1 : tall },
              { rotate: isRunning ? "9deg" : "0deg" },
              { translateY: along(clock, (t) => unit * move.y(t)) },
              { scaleX: along(clock, (t) => 2 - move.stretch(t)) },
              { scaleY: along(clock, move.stretch) },
            ],
          },
        ]}
      >
        {sideways ? (
          // Draped over an edge: the other arm and leg are behind it. Lowered to
          // where the feet are when it sits, so both rest on the same line.
          <View style={[StyleSheet.absoluteFill, { transform: [{ translateY: unit * 36 }] }]}>
            <Layer>
              <SideBody pose={pose} scarf={look.neck === "scarf"} />
            </Layer>
            <Layer
              origin={[94, 120]}
              style={{ transform: [{ rotate: turning(clock, move.leftArm) }] }}
            >
              <SideArm />
            </Layer>
            <Layer
              origin={[160, 116]}
              style={{ transform: [{ rotate: turning(clock, move.rightArm) }] }}
            >
              <SideLeg />
            </Layer>
          </View>
        ) : (
          <>
            <Layer style={{ transform: [{ scaleX: wide }] }}>
              <Body look={look} fur={fur} hasFeet={!isRunning} />
            </Layer>
            {isRunning &&
              [-1, 1].map((side) => (
                <Layer
                  key={side}
                  style={{
                    transform: [
                      { scaleX: wide },
                      { translateX: along(clock, (t) => unit * 16 * side * stride(t)) },
                      {
                        translateY: along(
                          clock,
                          (t) => unit * -16 * Math.max(0, side * stride(t + 1 / 4 / strides)),
                        ),
                      },
                    ],
                  }}
                >
                  <Foot side={side} fur={fur} />
                </Layer>
              ))}
            <View style={[StyleSheet.absoluteFill, { transform: [{ translateY: unit * headY }] }]}>
              <Layer>
                <Head pose={pose} fur={fur} beard={look.beard} />
              </Layer>
              <Layer origin={[100, 76]} style={{ transform: [{ scaleY: along(clock, blink) }] }}>
                <Eyes pose={pose} fur={fur} />
              </Layer>
              {pose === "sad" && (
                <Layer
                  style={{
                    opacity: along(clock, (t) => Math.min(1, 6 * t, 4 * (1 - t))),
                    transform: [{ translateY: along(clock, (t) => unit * 26 * t * t) }],
                  }}
                >
                  <Path d="M131 95Q137 104 131 107Q125 104 131 95Z" fill="#5cc3ff" />
                </Layer>
              )}
              <Layer>
                <OnHead look={look} />
              </Layer>
            </View>
            {[-1, 1].map((side) => (
              <Animated.View
                key={side}
                style={[
                  StyleSheet.absoluteFill,
                  {
                    transformOrigin: origin(100 + side * shoulders.x, shoulders.y),
                    transform: [
                      { translateX: unit * side * (shoulder - shoulders.x) },
                      { rotate: turning(clock, arm(side)) },
                    ],
                  },
                ]}
              >
                {side < 0 && look.hand !== "none" && (
                  // Stays upright, however the arm moves.
                  <Layer
                    origin={[100 - shoulders.x, paw]}
                    style={{
                      transform: [{ rotate: turning(clock, (t) => hangs - arm(side)(t)) }],
                    }}
                  >
                    <Held look={look} />
                  </Layer>
                )}
                <Layer>
                  <Arm side={side} look={look} fur={fur} />
                </Layer>
              </Animated.View>
            ))}
          </>
        )}
      </Animated.View>
      {pose === "sleepy" && (
        <Layer
          style={{
            opacity: along(clock, (t) => Math.sin(Math.PI * t)),
            transform: [
              { translateX: along(clock, (t) => unit * 12 * t) },
              { translateY: along(clock, (t) => unit * -24 * t) },
            ],
          }}
        >
          <Path
            d="M168 34H179L168 47H179"
            fill="none"
            stroke="#8b9be0"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Layer>
      )}
    </View>
  );
}

const origin = (x: number, y: number) => `${(x / canvas) * 100}% ${(y / canvas) * 100}%`;

type LayerProps = {
  /** What it turns and stretches around. */
  origin?: [x: number, y: number];
  style?: Animated.WithAnimatedValue<{ opacity?: number; transform?: object[] }>;
  children: ReactNode;
};

export const Layer = ({ origin: around = [100, 100], style, children }: LayerProps) => (
  <Animated.View
    style={[StyleSheet.absoluteFill, { transformOrigin: origin(...around) }, style as object]}
  >
    <Svg width="100%" height="100%" viewBox={`0 0 ${canvas} ${canvas}`}>
      {children}
    </Svg>
  </Animated.View>
);
