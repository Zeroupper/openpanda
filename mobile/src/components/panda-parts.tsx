import { Circle, Ellipse, G, Path } from "react-native-svg";
import type { Look } from "../core/look";
import type { Mood } from "../core/mascot";
import { useTheme } from "../ui/theme";
import { beards, eyewear, hats, held, neckwear, outfits, Sleeve, wristwear } from "./panda-clothes";

/** `flat` is knocked out, lying on its side; `pointing` is at what it stands on;
 * `falling` and `flat` are without colour. */
export type Pose = Mood | "pointing" | "falling" | "flat" | "clapping" | "running";

/** Everything is drawn on a square of this size. */
export const canvas = 200;

/** The head as in `assets/icon.svg`, wide at the cheeks. */
export const headShape =
  "M100 34C130 34 150 50 157 76C166 108 146 142 100 142C54 142 34 108 43 76C50 50 70 34 100 34Z";
/** Fits it on the neck. */
export const onNeck = "translate(100 134) scale(0.94) translate(-100 -142)";

const pale = "#d3d6dd";
const ink = "#33364a";
const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

export type Fur = {
  /** Ears, arms, feet and around the eyes. */
  dark: string;
  light: string;
  edge: string;
  cheek: string;
  /** The dot in the eye. */
  shine: string;
};

const fur = (dark: string, light: string, edge: string, cheek = "#ffb3c1"): Fur => ({
  dark,
  light,
  edge,
  cheek,
  shine: "#ffffff",
});

export const furs: Record<Look["fur"], Fur> = {
  classic: fur(ink, "#ffffff", "#dfe5f1"),
  red: fur("#7d2f17", "#f6a05f", "#dd8242", "#ffd9b8"),
  brown: fur("#5f3719", "#cb935f", "#ad7643", "#f0b48c"),
  polar: { ...fur("#c5d9f0", "#ffffff", "#d5e1f0"), shine: ink },
  grey: fur("#596276", "#ccd3df", "#aeb7c7", "#f3b9c6"),
  golden: fur("#a86400", "#ffdf7e", "#eebe45", "#ffb48f"),
  pink: fur("#d13f7b", "#ffe1ec", "#f7bdd3", "#ff9dbd"),
  blue: fur("#2559bd", "#dce9ff", "#b3ccf5"),
  mint: fur("#0d7f65", "#d9f7ec", "#a8e3cf"),
  purple: fur("#5232b0", "#e6dcff", "#c8b6f8"),
};

export function useFur(look: Look): Fur {
  // The black parts must stand out from a dark screen too.
  const { dark } = useTheme();
  const own = furs[look.fur];
  return dark && look.fur === "classic" ? { ...own, dark: "#4a5070" } : own;
}

const mouths: Record<Pose, string> = {
  waving: "M94 106Q100 113 106 106",
  excited: "M91 105H109Q108 119 100 119Q92 119 91 105Z",
  worried: "M91 110Q94 105 97 109Q100 113 103 109Q106 105 109 110",
  sad: "M94 112Q100 105 106 112",
  sleepy: "M97 110A3 3 0 0 0 103 110A3 3 0 0 0 97 110Z",
  pointing: "M94 106Q100 113 106 106",
  falling: "M92 113A8 9 0 0 0 108 113A8 9 0 0 0 92 113Z",
  flat: "M91 110Q94 105 97 109Q100 113 103 109Q106 105 109 110",
  clapping: "M91 105H109Q108 119 100 119Q92 119 91 105Z",
  running: "M91 105H109Q108 119 100 119Q92 119 91 105Z",
};
const open: Pose[] = ["excited", "falling", "clapping", "running"];

type HeadProps = { pose: Pose; fur: Fur; beard?: Look["beard"] };

export const Head = ({ pose, fur: { dark, light, edge, cheek }, beard = "none" }: HeadProps) => {
  const tongue = pose === "falling" ? "#8a8e98" : "#f0577a";
  return (
    <G transform={onNeck}>
      <Circle cx={55} cy={45} r={20} fill={dark} />
      <Circle cx={145} cy={45} r={20} fill={dark} />
      <Path d={headShape} fill={light} stroke={edge} strokeWidth={2.5} />
      <Circle cx={55} cy={109} r={8.5} fill={cheek} />
      <Circle cx={145} cy={109} r={8.5} fill={cheek} />
      {beard !== "none" && beards[beard]}
      <Ellipse cx={100} cy={95} rx={8.5} ry={5.5} fill={ink} />
      <Path
        d={mouths[pose]}
        {...line}
        fill={open.includes(pose) ? tongue : pose === "sleepy" ? ink : "none"}
        stroke={ink}
        strokeWidth={3.2}
      />
    </G>
  );
};

/** The patches are the eyes, with a dot of light or closed. */
export const Eyes = ({ pose, fur: { dark, shine } }: { pose: Pose; fur: Fur }) => {
  const eyes = [-1, 1].map((side) => {
    const x = 100 + side * 26;
    const tilt = -side * (pose === "sad" || pose === "worried" ? 48 : 32);
    const closed = {
      excited: "M-6 2Q0 -7 6 2",
      clapping: "M-6 2Q0 -7 6 2",
      sleepy: "M-6 0Q0 6 6 0",
      flat: "M-6 0Q0 6 6 0",
    }[pose as string];
    return [
      <Ellipse
        key={`patch${side}`}
        cx={x}
        cy={80}
        rx={16}
        ry={20}
        fill={dark}
        transform={`rotate(${tilt} ${x} 80)`}
      />,
      closed ? (
        <Path
          key={side}
          d={closed}
          {...line}
          stroke={shine}
          strokeWidth={3.5}
          transform={`translate(${x} 80)`}
        />
      ) : (
        <Circle
          key={side}
          cx={pose === "pointing" ? x + 4 : pose === "running" ? x + 5 : x - side * 2}
          cy={pose === "pointing" ? 86 : 76}
          r={6}
          fill={shine}
        />
      ),
    ];
  });
  return <G transform={onNeck}>{eyes}</G>;
};

/** Glasses and hat. */
export const OnHead = ({ look: { eyes, hat } }: { look: Look }) => (
  <G transform={onNeck}>
    {hat !== "none" && hats[hat]}
    {eyes !== "none" && eyewear[eyes]}
  </G>
);

export const Foot = ({ side, fur }: { side: number; fur: Fur }) => (
  <Ellipse cx={100 + side * 24} cy={174} rx={16} ry={11} fill={fur.dark} />
);

type BodyProps = { look: Look; fur: Fur; hasFeet?: boolean };

export const Body = ({ look, fur, hasFeet = true }: BodyProps) => {
  const { light, edge } = fur;
  const outfit = look.outfit === "none" ? undefined : outfits[look.outfit];
  return (
    <>
      {outfit?.back}
      <Ellipse cx={100} cy={150} rx={37} ry={32} fill={light} stroke={edge} strokeWidth={2.5} />
      {outfit?.body}
      {hasFeet && (
        <>
          <Foot side={-1} fur={fur} />
          <Foot side={1} fur={fur} />
        </>
      )}
      {look.neck !== "none" && neckwear[look.neck]}
    </>
  );
};

/** Where the paws are when the arms hang. */
export const shoulders = { y: 140, x: 36 };
export const paw = 168;

type ArmProps = { side: number; look: Look; fur: Fur };

/** The left one on the picture is -1, the right one 1. That one wears something. */
export const Arm = ({ side, look, fur: { dark } }: ArmProps) => {
  const sleeve = look.outfit === "none" ? undefined : outfits[look.outfit].sleeve;
  return (
    <G transform={`translate(${100 + side * shoulders.x} 0)`}>
      <Ellipse cx={0} cy={153} rx={9.5} ry={17} fill={dark} />
      {sleeve && <Sleeve color={sleeve} />}
      {side > 0 && look.wrist !== "none" && (
        <G transform="translate(0 158) scale(1.25) translate(0 -158)">{wristwear[look.wrist]}</G>
      )}
    </G>
  );
};

/** In the left paw. */
export const Held = ({ look: { hand } }: { look: Look }) => (
  <G transform={`translate(${100 - shoulders.x} 0)`}>{hand !== "none" && held[hand]}</G>
);

const wide: Record<Look["build"], number> = { slim: 0.8, normal: 1, chubby: 1.32 };
const tall: Record<Look["size"], number> = { small: 0.8, normal: 1, large: 1.12 };
export const shape = ({ build, size }: Look) => ({ wide: wide[build], tall: tall[size] });

const grey = furs.classic;

export const SideBody = ({ pose, scarf }: { pose: Pose; scarf: boolean }) => (
  <>
    <Circle cx={180} cy={108} r={9} fill={grey.light} stroke={grey.edge} strokeWidth={2.5} />
    <Ellipse
      cx={132}
      cy={116}
      rx={50}
      ry={29}
      fill={grey.light}
      stroke={grey.edge}
      strokeWidth={2.5}
    />
    {scarf && <Path d="M92 92Q106 118 90 142L104 144Q122 118 106 90Z" fill="#9a9ea8" />}
    <G transform="translate(64 106) rotate(-40) scale(0.78) translate(-100 -86)">
      <Head pose={pose} fur={{ ...grey, cheek: pale }} />
      <Eyes pose={pose} fur={grey} />
    </G>
  </>
);

export const SideLeg = () => (
  <G transform="rotate(8 160 137)">
    <Ellipse cx={160} cy={137} rx={17} ry={24} fill={grey.dark} />
    <Ellipse cx={162} cy={149} rx={7} ry={6} fill={pale} />
    <Circle cx={154} cy={156} r={2.4} fill={pale} />
    <Circle cx={161} cy={158} r={2.4} fill={pale} />
    <Circle cx={168} cy={156} r={2.4} fill={pale} />
  </G>
);

export const SideArm = () => (
  <Ellipse cx={92} cy={140} rx={12} ry={21} fill={grey.dark} transform="rotate(-8 92 140)" />
);
