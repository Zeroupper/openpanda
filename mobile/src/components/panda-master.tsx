import { Animated, StyleSheet, View } from "react-native";
import { Circle, Ellipse, G, Path } from "react-native-svg";
import { plainLook } from "../core/look";
import { along, blink, Layer, turning, useClock, wave, type Motion } from "./mascot";
import { Sleeve } from "./panda-clothes";
import { canvas, Eyes, Foot, Head, onNeck, paw, shoulders, useFur, type Fur } from "./panda-parts";

export const masterPoses = ["teaching", "balancing", "meditating"] as const;
type MasterPose = (typeof masterPoses)[number];

const ground = 185;
const robe = "#a87b4f";
const fold = "#8a6039";
const lining = "#f1e2c4";
const hair = { fill: "#ffffff", stroke: "#cfd6e4", strokeWidth: 2.5, strokeLinejoin: "round" } as const;
const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

type Moves = {
  /** Off the ground. */
  y: Motion;
  /** Degrees to the side, on its feet. */
  lean: Motion;
  /** Degrees up from hanging. */
  leftArm: Motion;
  rightArm: Motion;
};

const still: Motion = () => 0;

const moves: Record<MasterPose, Moves> = {
  teaching: { y: still, lean: wave(1, 1), leftArm: () => 34, rightArm: wave(3, 7, 128) },
  balancing: {
    y: still,
    lean: (t) => wave(1, 5)(t) + wave(3, 1.5)(t),
    leftArm: wave(2, 14, 88),
    rightArm: wave(2, -14, 88),
  },
  meditating: { y: wave(1, 5, -14), lean: still, leftArm: () => 40, rightArm: () => 40 },
};

/** Floats around it while it meditates. */
const stones = [
  { x: 24, y: 118, r: 8, times: 1 },
  { x: 178, y: 96, r: 6.5, times: 2 },
  { x: 172, y: 146, r: 9, times: 1 },
];

type Props = { pose: MasterPose; size: number; playing: boolean };

/** The old teacher, in a robe. Not the learner's own panda, and never dressed up. */
export function PandaMaster({ pose, size, playing }: Props) {
  const clock = useClock(pose, playing);
  const fur = useFur(plainLook);
  const unit = size / canvas;
  const { y, lean, leftArm, rightArm } = moves[pose];
  const isBalancing = pose === "balancing";
  const isMeditating = pose === "meditating";
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Layer
        origin={[100, ground]}
        style={{ transform: [{ scale: along(clock, (t) => 1 + y(t) / 60) }] }}
      >
        <Ellipse cx={100} cy={ground} rx={isBalancing ? 16 : 46} ry={5} fill="#000000" opacity={0.15} />
      </Layer>
      {isMeditating &&
        stones.map(({ x, y: top, r, times }) => (
          <Layer
            key={x}
            style={{ transform: [{ translateY: along(clock, (t) => unit * wave(times, 7)(t)) }] }}
          >
            <Ellipse cx={x} cy={top} rx={r * 1.25} ry={r} fill="#a5adbd" />
            <Ellipse cx={x - r * 0.3} cy={top - r * 0.35} rx={r * 0.5} ry={r * 0.25} fill="#c9cfdb" />
          </Layer>
        ))}
      {isBalancing && (
        <Layer>
          <Pole />
        </Layer>
      )}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transformOrigin: `50% ${(ground / canvas) * 100}%`,
            transform: [
              { translateY: unit * (isBalancing ? poleTop - ground : 0) },
              { scale: isBalancing ? 0.78 : 1 },
              { translateY: along(clock, (t) => unit * y(t)) },
              { rotate: turning(clock, lean) },
            ],
          },
        ]}
      >
        {pose === "teaching" && (
          <Layer>
            <Stick />
          </Layer>
        )}
        <Layer>{isMeditating ? <Sitting fur={fur} /> : <Standing fur={fur} onOne={isBalancing} />}</Layer>
        {[-1, 1].map((side) => (
          <Layer
            key={side}
            origin={[100 + side * shoulders.x, shoulders.y]}
            style={{
              transform: [
                { rotate: turning(clock, (t) => -side * (side < 0 ? leftArm : rightArm)(t)) },
              ],
            }}
          >
            <G transform={`translate(${100 + side * shoulders.x} 0)`}>
              {pose === "teaching" && side > 0 && (
                <Path d={`M-2 ${paw - 3}V${paw + 11}`} {...line} stroke={fur.dark} strokeWidth={6.5} />
              )}
              <Ellipse cx={0} cy={153} rx={9.5} ry={17} fill={fur.dark} />
              <Sleeve color={fold} />
            </G>
          </Layer>
        ))}
        <Layer>
          <Head pose="waving" fur={fur} beard="master" />
        </Layer>
        <Layer
          origin={[100, 76]}
          style={isMeditating ? undefined : { transform: [{ scaleY: along(clock, blink) }] }}
        >
          <Eyes pose={isMeditating ? "sleepy" : "waving"} fur={fur} />
        </Layer>
        <Layer
          style={{ transform: [{ translateY: along(clock, (t) => unit * wave(2, 1.2)(t)) }] }}
        >
          <Brows />
        </Layer>
      </Animated.View>
    </View>
  );
}

const Brows = () => (
  <G transform={onNeck}>
    {[-1, 1].map((side) => (
      <Path
        key={side}
        d="M10 63Q24 47 44 54Q62 62 66 98Q54 80 42 71Q26 64 10 63Z"
        transform={`translate(100 0) scale(${side} 1)`}
        {...hair}
      />
    ))}
  </G>
);

const Collar = () => (
  <>
    <Path d="M78 124L100 164L122 124Z" fill={lining} />
    <Path d="M76 125L104 170M124 125L100 163" {...line} stroke={fold} strokeWidth={6} />
  </>
);

/** With the other foot up when it is `onOne`. */
const Standing = ({ fur, onOne }: { fur: Fur; onOne: boolean }) => (
  <>
    {onOne ? (
      <>
        <Ellipse cx={100} cy={177} rx={16} ry={10} fill={fur.dark} />
        <Ellipse cx={136} cy={168} rx={15} ry={10} fill={fur.dark} transform="rotate(-28 136 168)" />
      </>
    ) : (
      [-1, 1].map((side) => <Foot key={side} side={side} fur={fur} />)
    )}
    <Path d="M70 126Q100 112 130 126Q144 150 142 171Q100 183 58 171Q56 150 70 126Z" fill={robe} />
    <Collar />
    <Path d="M59 158Q100 172 141 158" {...line} stroke={lining} strokeWidth={5} />
  </>
);

const Sitting = ({ fur }: { fur: Fur }) => (
  <>
    <Path d="M70 126Q100 112 130 126Q142 150 140 176H60Q58 150 70 126Z" fill={robe} />
    <Collar />
    <Path d="M100 164Q134 152 156 168Q162 184 140 186H60Q38 184 44 168Q66 152 100 164Z" fill={robe} />
    <Path d="M66 170Q88 170 112 182M134 170Q120 172 108 176" {...line} stroke={fold} strokeWidth={4} />
    <Ellipse cx={74} cy={182} rx={13} ry={7.5} fill={fur.dark} />
    <Ellipse cx={126} cy={182} rx={13} ry={7.5} fill={fur.dark} />
  </>
);

/** To walk with, in its left paw. */
const Stick = () => (
  <Path
    d="M47 185L43 128Q40 108 28 106Q18 108 22 118"
    {...line}
    stroke="#7a4a24"
    strokeWidth={7}
  />
);

const poleTop = 146;
const Pole = () => (
  <>
    <Path d={`M100 ${ground}V${poleTop}`} stroke="#4fae4b" strokeWidth={13} strokeLinecap="round" />
    <Path d="M94 172H106M94 158H106" {...line} stroke="#2f7d34" strokeWidth={3} />
    <Path d="M106 172Q124 172 130 158Q112 156 106 172Z" fill="#6fce5f" />
    <Circle cx={97} cy={165} r={1.6} fill="#8fe07f" />
  </>
);
