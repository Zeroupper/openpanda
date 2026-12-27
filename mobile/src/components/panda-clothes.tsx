import type { ReactNode } from "react";
import { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import type { Look } from "../core/look";

/** Draws what a panda wears. Hats, glasses and beards are on the square of the head,
 * the rest on that of the body, and what an arm wears has the middle of the arm at 0. */
type Drawings<S extends keyof Look> = Record<Exclude<Look[S], "none">, ReactNode>;

const ink = "#23263a";
const gold = "#ffc93c";
const darkGold = "#c98a00";
const silver = "#d5dbe6";
const red = "#ec3b5c";
const darkRed = "#c4203f";
const white = "#ffffff";
const edge = "#cfd6e4";
const hair = "#6b4226";

const round = { strokeLinecap: "round", strokeLinejoin: "round" } as const;
const line = { fill: "none", ...round } as const;

type Spot = { x: number; y: number; r: number; fill: string };

const Star = ({ x, y, r, fill }: Spot) => {
  const corner = (i: number) => {
    const [far, turn] = [i % 2 ? r * 0.48 : r, (i * Math.PI) / 5];
    return `${(x + far * Math.sin(turn)).toFixed(1)} ${(y - far * Math.cos(turn)).toFixed(1)}`;
  };
  return (
    <Path
      d={`M${Array.from({ length: 10 }, (_, i) => corner(i)).join("L")}Z`}
      fill={fill}
      stroke={fill}
      strokeWidth={r * 0.16}
      strokeLinejoin="round"
    />
  );
};

const Heart = ({ x, y, r, fill }: Spot) => (
  <Path
    d="M0 9C-6 4 -10 1 -10 -4C-10 -10 -2 -11 0 -5C2 -11 10 -10 10 -4C10 1 6 4 0 9Z"
    fill={fill}
    transform={`translate(${x} ${y}) scale(${r / 10})`}
  />
);

const Flower = ({ x, y, r, fill }: Spot) => (
  <>
    {[0, 1, 2, 3, 4].map((i) => (
      <Circle
        key={i}
        cx={x + r * 0.6 * Math.sin((i * 2 * Math.PI) / 5)}
        cy={y - r * 0.6 * Math.cos((i * 2 * Math.PI) / 5)}
        r={r * 0.5}
        fill={fill}
      />
    ))}
    <Circle cx={x} cy={y} r={r * 0.36} fill={fill === gold ? white : gold} />
  </>
);

const petals = ["#ff7aa8", gold, "#ffffff", "#8f7bff", "#ff8a4c"];
const flowersAt = (places: [x: number, y: number][], r: number) =>
  places.map(([x, y], i) => <Flower key={i} x={x} y={y} r={r} fill={petals[i % petals.length]} />);

export const Sunglasses = ({ color = "#1b1e2c" }: { color?: string }) => (
  <>
    <Path
      d="M44 66Q100 60 156 66L154 74Q150 98 128 98Q108 98 104 78Q100 74 96 78Q92 98 72 98Q50 98 46 74Z"
      fill={color}
    />
    <Path d="M58 72L72 71L62 90Q56 84 55 76Z" fill={white} opacity={0.85} />
    <Path d="M114 72L128 71L118 90Q112 84 111 76Z" fill={white} opacity={0.85} />
  </>
);

export const hats: Drawings<"hat"> = {
  bamboo: (
    <>
      <Path d="M100 3L170 50Q100 70 30 50Z" fill="#ecc478" stroke="#b98a3c" strokeWidth={3} {...round} />
      <Path
        d="M100 4L56 56M100 4L85 60M100 4L115 60M100 4L144 56M66 27Q100 38 134 27M48 40Q100 56 152 40"
        {...line}
        stroke="#cf9f50"
        strokeWidth={2.2}
      />
      <Path d="M88 11L100 3L112 11Q100 16 88 11Z" fill={darkRed} />
    </>
  ),
  crown: (
    <>
      <Path
        d="M65 50L56 15L81 31L100 7L119 31L144 15L135 50Q100 60 65 50Z"
        fill={gold}
        stroke={darkGold}
        strokeWidth={3}
        {...round}
      />
      <Path d="M65 42Q100 52 135 42" {...line} stroke={darkGold} strokeWidth={2.5} />
      <Circle cx={56} cy={14} r={5} fill={red} />
      <Circle cx={100} cy={7} r={6} fill="#3aa0ff" />
      <Circle cx={144} cy={14} r={5} fill={red} />
      <Path d="M100 27L106 35L100 43L94 35Z" fill={red} />
    </>
  ),
  party: (
    <>
      <Path d="M100 10L130 46Q100 58 70 46Z" fill="#ff5fa2" />
      <Path d="M90 22L110 22L118 32L82 32Z" fill={gold} />
      <Path d="M74 41L126 41L130 46Q100 58 70 46Z" fill="#48b8ff" />
      <Circle cx={100} cy={9} r={8} fill={gold} />
    </>
  ),
  top: (
    <>
      <Ellipse cx={100} cy={45} rx={50} ry={10} fill={ink} />
      <Path d="M72 44L67 6Q100 -2 133 6L128 44Q100 53 72 44Z" fill="#333750" />
      <Path d="M70 29Q100 38 130 29L128 43Q100 52 72 43Z" fill={red} />
    </>
  ),
  chef: (
    <G stroke={edge} strokeWidth={2.5}>
      <Path
        d="M72 50V32Q54 28 58 14Q64 2 80 7Q90 -2 104 4Q120 -2 130 8Q146 8 142 24Q138 32 128 32V50Q100 58 72 50Z"
        fill={white}
        {...round}
      />
      <Path d="M72 40Q100 48 128 40M88 34V20M112 34V20" {...line} />
    </G>
  ),
  cap: (
    <>
      <Path d="M58 50Q58 8 100 8Q142 8 142 50Q100 60 58 50Z" fill="#2f7de1" />
      <Path d="M100 8Q82 24 82 54Q100 57 118 54Q118 24 100 8Z" fill={white} />
      <Star x={100} y={34} r={9} fill={red} />
      <Path d="M62 50Q100 38 138 50Q150 60 140 63Q100 50 60 63Q50 60 62 50Z" fill="#1c5cb0" />
      <Circle cx={100} cy={8} r={4} fill="#1c5cb0" />
    </>
  ),
  beanie: (
    <>
      <Circle cx={100} cy={11} r={11} fill={white} stroke={edge} strokeWidth={2} />
      <Path d="M59 48Q60 16 100 16Q140 16 141 48Z" fill="#0fa3a3" />
      <Path d="M76 26L82 32L88 26L94 32L100 26L106 32L112 26L118 32L124 26" {...line} stroke={white} strokeWidth={4} />
      <Path d="M54 42Q100 52 146 42Q150 50 146 58Q100 68 54 58Q50 50 54 42Z" fill="#0a7f8c" />
      <Path d="M68 48V59M84 50V61M100 51V62M116 50V61M132 48V59" {...line} stroke="#0fa3a3" strokeWidth={3} />
    </>
  ),
  cowboy: (
    <>
      <Path d="M66 48Q64 12 82 6Q100 16 118 6Q136 12 134 48Z" fill="#a9683a" />
      <Path d="M65 36Q100 46 135 36V48H65Z" fill="#5c3218" />
      <Path
        d="M26 30Q38 46 66 46Q100 52 134 46Q162 46 174 30Q172 62 100 62Q28 62 26 30Z"
        fill="#8d5229"
      />
      <Star x={100} y={41} r={6} fill={gold} />
    </>
  ),
  wizard: (
    <>
      <Path d="M62 48Q86 34 90 12Q104 -4 128 8Q114 10 118 24Q124 40 138 48Z" fill="#5b3fd0" />
      <Ellipse cx={100} cy={49} rx={58} ry={10} fill="#4a2fb5" />
      <Path d="M64 45Q100 56 136 45L133 38Q100 48 69 38Z" fill={gold} />
      <Star x={101} y={23} r={7} fill={gold} />
      <Circle cx={114} cy={33} r={2.4} fill={white} />
      <Circle cx={88} cy={32} r={2} fill={white} />
    </>
  ),
  pirate: (
    <>
      <Path
        d="M34 46Q48 34 56 22Q76 4 100 4Q124 4 144 22Q152 34 166 46Q134 60 100 54Q66 60 34 46Z"
        fill={ink}
        stroke={gold}
        strokeWidth={3}
        {...round}
      />
      <Path d="M86 42L114 20M86 20L114 42" {...line} stroke={white} strokeWidth={4} />
      <Circle cx={100} cy={26} r={10} fill={white} />
      <Rect x={95} y={33} width={10} height={7} rx={2} fill={white} />
      <Circle cx={96} cy={26} r={2.6} fill={ink} />
      <Circle cx={104} cy={26} r={2.6} fill={ink} />
    </>
  ),
  viking: (
    <>
      <Path d="M68 42Q36 46 30 4Q48 24 74 22Z" fill="#fff3d6" stroke="#d9c08a" strokeWidth={2} />
      <Path d="M132 42Q164 46 170 4Q152 24 126 22Z" fill="#fff3d6" stroke="#d9c08a" strokeWidth={2} />
      <Path d="M60 50Q60 8 100 8Q140 8 140 50Q100 60 60 50Z" fill="#9aa6ba" />
      <Path d="M94 8.5H106V54H94Z" fill={gold} />
      <Path d="M57 42Q100 54 143 42V53Q100 65 57 53Z" fill={gold} />
      <Circle cx={74} cy={51} r={2.5} fill={darkGold} />
      <Circle cx={100} cy={54} r={2.5} fill={darkGold} />
      <Circle cx={126} cy={51} r={2.5} fill={darkGold} />
    </>
  ),
  headphones: (
    <>
      <Path d="M42 82Q30 18 100 18Q170 18 158 82" {...line} stroke={ink} strokeWidth={9} />
      <Path d="M60 32Q78 20 100 20" {...line} stroke="#5a6080" strokeWidth={3} />
      <Rect x={28} y={68} width={22} height={38} rx={10} fill={red} />
      <Rect x={150} y={68} width={22} height={38} rx={10} fill={red} />
      <Rect x={44} y={72} width={9} height={30} rx={4.5} fill={ink} />
      <Rect x={147} y={72} width={9} height={30} rx={4.5} fill={ink} />
    </>
  ),
  flowers: (
    <>
      <Path d="M52 56Q100 22 148 56" {...line} stroke="#3f9b4f" strokeWidth={6} />
      <Path d="M68 38L60 30M90 32L88 22M112 32L116 22M134 40L142 32" {...line} stroke="#5fbf63" strokeWidth={6} />
      {flowersAt([[56, 52], [77, 41], [100, 36], [123, 41], [144, 52]], 12)}
    </>
  ),
  graduate: (
    <>
      <Path d="M66 28V47Q100 60 134 47V28Z" fill="#333750" />
      <Path d="M100 4L160 23L100 43L40 23Z" fill={ink} stroke="#454a68" strokeWidth={2} {...round} />
      <Path d="M100 23L149 29V46" {...line} stroke={gold} strokeWidth={3.5} />
      <Path d="M145 44H153L155 60H143Z" fill={gold} />
    </>
  ),
  santa: (
    <>
      <Path d="M60 48Q62 8 108 6Q144 8 156 38Q142 28 134 30Q140 38 140 48Z" fill={red} />
      <Path d="M134 30Q124 20 112 18" {...line} stroke={darkRed} strokeWidth={3} />
      <Circle cx={157} cy={42} r={10} fill={white} stroke={edge} strokeWidth={2} />
      <Path
        d="M56 42Q100 54 144 42Q152 50 145 58Q100 70 55 58Q48 50 56 42Z"
        fill={white}
        stroke={edge}
        strokeWidth={2}
      />
    </>
  ),
  mohawk: (
    <>
      <Path d="M80 46L68 20L84 26L86 4L98 20L108 1L112 22L128 8L122 28L136 26L120 46Q100 54 80 46Z" fill="#e0218a" {...round} />
      <Path d="M88 45L82 28L93 32L98 16L104 32L114 26L112 45Q100 50 88 45Z" fill="#ff8ac6" />
    </>
  ),
};

export const eyewear: Drawings<"eyes"> = {
  sun: <Sunglasses />,
  round: (
    <>
      <Circle cx={73} cy={80} r={20} fill="#bfe3ff" fillOpacity={0.35} stroke={gold} strokeWidth={4.5} />
      <Circle cx={127} cy={80} r={20} fill="#bfe3ff" fillOpacity={0.35} stroke={gold} strokeWidth={4.5} />
      <Path d="M93 78Q100 72 107 78M53 77L43 74M147 77L157 74" {...line} stroke={gold} strokeWidth={4.5} />
    </>
  ),
  heart: (
    <>
      <Path d="M92 76Q100 71 108 76M52 74L43 72M148 74L157 72" {...line} stroke={darkRed} strokeWidth={4} />
      <Heart x={73} y={81} r={24} fill={darkRed} />
      <Heart x={127} y={81} r={24} fill={darkRed} />
      <Heart x={73} y={80.5} r={19} fill="#ff5f8a" />
      <Heart x={127} y={80.5} r={19} fill="#ff5f8a" />
      <Path d="M60 76Q61 70 66 69M114 76Q115 70 120 69" {...line} stroke={white} strokeWidth={3.5} />
    </>
  ),
  star: (
    <>
      <Path d="M90 78Q100 73 110 78" {...line} stroke={darkGold} strokeWidth={4} />
      <Star x={72} y={81} r={27} fill={darkGold} />
      <Star x={128} y={81} r={27} fill={darkGold} />
      <Star x={72} y={81} r={21} fill={gold} />
      <Star x={128} y={81} r={21} fill={gold} />
      <Path d="M65 80L70 74M121 80L126 74" {...line} stroke={white} strokeWidth={3.5} />
    </>
  ),
  patch: (
    <>
      <Path d="M47 60Q90 58 154 90" {...line} stroke={ink} strokeWidth={4.5} />
      <Path d="M106 68Q126 58 146 72Q150 98 128 102Q106 98 106 68Z" fill={ink} stroke="#4a5070" strokeWidth={2.5} />
    </>
  ),
  monocle: (
    <>
      <Path d="M146 86Q160 106 148 128" {...line} stroke={gold} strokeWidth={3} strokeDasharray="1 5" />
      <Circle cx={127} cy={80} r={21} fill="#bfe3ff" fillOpacity={0.35} stroke={gold} strokeWidth={5} />
      <Path d="M117 74Q120 67 127 66" {...line} stroke={white} strokeWidth={3} />
    </>
  ),
  mask: (
    <>
      <Path
        d="M40 78Q42 60 72 60Q90 60 100 68Q110 60 128 60Q158 60 160 78Q156 104 128 102Q110 100 100 88Q90 100 72 102Q44 104 40 78Z"
        fill={red}
      />
      <Path d="M58 74Q74 68 88 82Q74 96 60 88Z" fill={white} />
      <Path d="M142 74Q126 68 112 82Q126 96 140 88Z" fill={white} />
      <Circle cx={76} cy={81} r={5} fill={ink} />
      <Circle cx={124} cy={81} r={5} fill={ink} />
    </>
  ),
  paint: (
    <>
      <Star x={127} y={80} r={31} fill="#e0218a" />
      <Circle cx={126} cy={80} r={12} fill={ink} />
      <Circle cx={124} cy={76} r={6} fill={white} />
      <Path d="M62 98L74 96L69 106L79 105L62 124L66 112L57 113Z" fill="#3aa0ff" />
    </>
  ),
};

/** Below the nose and the mouth. */
export const beards: Drawings<"beard"> = {
  full: (
    <>
      <Path
        d="M39 88Q46 104 62 101Q82 94 100 102Q118 94 138 101Q154 104 161 88Q170 132 142 146Q130 160 116 154Q100 168 84 154Q70 160 58 146Q30 132 39 88Z"
        fill={hair}
      />
      <Path d="M62 118Q66 134 76 142M138 118Q134 134 124 142M100 134V150" {...line} stroke="#8a5a38" strokeWidth={3} />
      <Ellipse cx={100} cy={112} rx={15} ry={10} fill="#ffe3d3" />
    </>
  ),
  moustache: (
    <Path
      d="M100 101Q88 94 76 102Q64 110 52 98Q52 120 74 119Q92 118 100 108Q108 118 126 119Q148 120 148 98Q136 110 124 102Q112 94 100 101Z"
      fill={hair}
    />
  ),
  goatee: (
    <>
      <Path d="M84 118Q100 126 116 118Q118 142 100 156Q82 142 84 118Z" fill={hair} />
      <Path d="M95 130Q96 140 100 146M106 129Q105 136 103 141" {...line} stroke="#8a5a38" strokeWidth={2.5} />
    </>
  ),
  master: (
    <G fill={white} stroke={edge} strokeWidth={2.5} {...round}>
      <Path d="M82 118Q100 126 118 118Q122 152 100 186Q78 152 82 118Z" />
      <Path d="M94 130Q93 150 99 170M107 130Q107 146 103 160" fill="none" />
      <Path d="M97 101Q74 98 66 118Q60 134 62 150Q70 136 74 124Q80 110 97 107Z" />
      <Path d="M103 101Q126 98 134 118Q140 134 138 150Q130 136 126 124Q120 110 103 107Z" />
    </G>
  ),
  braids: (
    <>
      <Path
        d="M42 94Q52 106 66 102Q84 95 100 103Q116 95 134 102Q148 106 158 94Q160 128 132 140Q100 152 68 140Q40 128 42 94Z"
        fill="#d9762b"
      />
      <Ellipse cx={100} cy={112} rx={15} ry={10} fill="#ffe3d3" />
      {[80, 120].map((x) => (
        <G key={x} fill="#d9762b">
          <Circle cx={x} cy={144} r={9} />
          <Circle cx={x} cy={156} r={8} />
          <Path d={`M${x - 6} 166H${x + 6}L${x} 182Z`} />
          <Rect x={x - 8} y={161} width={16} height={6} rx={3} fill={gold} />
          <Path d={`M${x - 5} 141L${x} 147L${x + 5} 141M${x - 5} 153L${x} 159L${x + 5} 153`} {...line} stroke="#a9551a" strokeWidth={2.5} />
        </G>
      ))}
    </>
  ),
};

export const neckwear: Drawings<"neck"> = {
  scarf: (
    <>
      <Rect x={110} y={134} width={13} height={30} rx={5} fill={darkRed} />
      <Path d="M68 126Q100 142 132 126V137Q100 152 68 137Z" fill={red} />
    </>
  ),
  bow: (
    <>
      <Path d="M100 142L78 131Q74 142 78 154ZM100 142L122 131Q126 142 122 154Z" fill={red} stroke={red} strokeWidth={4} {...round} />
      <Rect x={94} y={136} width={12} height={13} rx={4} fill={darkRed} />
    </>
  ),
  tie: (
    <>
      <Path d="M97 143H103L110 166L100 176L90 166Z" fill="#2f7de1" stroke="#2f7de1" strokeWidth={2} {...round} />
      <Path d="M94 158L106 152M92 166L109 158M97 172L109 166" {...line} stroke="#9cc8ff" strokeWidth={2.5} />
      <Path d="M92 134H108L104 144H96Z" fill="#1c5cb0" stroke="#1c5cb0" strokeWidth={2} {...round} />
    </>
  ),
  chain: (
    <>
      <Path d="M70 130Q76 154 100 156Q124 154 130 130" {...line} stroke={darkGold} strokeWidth={7} />
      <Path d="M70 130Q76 154 100 156Q124 154 130 130" {...line} stroke={gold} strokeWidth={5} strokeDasharray="0.5 7" />
      <Circle cx={100} cy={162} r={11} fill={gold} stroke={darkGold} strokeWidth={2.5} />
      <Star x={100} y={162} r={6.5} fill={darkGold} />
    </>
  ),
  medal: (
    <>
      <Path d="M76 128L98 154" stroke="#2f7de1" strokeWidth={9} />
      <Path d="M124 128L102 154" stroke={red} strokeWidth={9} />
      <Circle cx={100} cy={160} r={13} fill={gold} stroke={darkGold} strokeWidth={3} />
      <Path d="M96 156L101 152.5V168" {...line} stroke={darkGold} strokeWidth={3.5} />
    </>
  ),
  bandana: (
    <>
      <Path d="M65 126Q100 146 135 126Q134 136 122 142L100 166L78 142Q66 136 65 126Z" fill={red} stroke={darkRed} strokeWidth={2} {...round} />
      {[[80, 138], [94, 145], [108, 145], [121, 138], [100, 155]].map(([x, y]) => (
        <Circle key={`${x}`} cx={x} cy={y} r={2.2} fill={white} />
      ))}
    </>
  ),
  garland: flowersAt([[66, 133], [78, 143], [92, 149], [108, 149], [122, 143], [134, 133]], 9.5),
};

const shirt = { cx: 100, cy: 150, rx: 38, ry: 33 };

type Outfit = {
  /** Behind the panda. */
  back?: ReactNode;
  body?: ReactNode;
  /** On the arms. */
  sleeve?: string;
};

/** The body as an oval, open at the chest down to its middle. */
const Open = ({ color, inside }: { color: string; inside: string }) => (
  <>
    <Ellipse {...shirt} fill={color} />
    <Path d="M80 122L98 183H102L120 122Z" fill={inside} />
  </>
);

export const outfits: Record<Exclude<Look["outfit"], "none">, Outfit> = {
  jacket: {
    sleeve: ink,
    body: (
      <>
        <Open color={ink} inside="#e0218a" />
        <Path d="M78 124L86 146L95 142L98 183M122 124L114 146L105 142L102 183" {...line} stroke="#565c7c" strokeWidth={3} />
        <Path d="M96 158L104 152L99 162L106 160L96 174L99 165L94 166Z" fill={gold} />
        {[[70, 142], [68, 150], [130, 142], [132, 150]].map(([x, y]) => (
          <Circle key={`${x}`} cx={x} cy={y} r={2.4} fill={silver} />
        ))}
      </>
    ),
  },
  suit: {
    sleeve: "#2c3a63",
    body: (
      <>
        <Open color="#2c3a63" inside={white} />
        <Path d="M78 122L84 150L99 176L88 138ZM122 122L116 150L101 176L112 138Z" fill="#1d2747" />
        <Rect x={117} y={150} width={11} height={5} rx={1.5} fill={red} />
        <Circle cx={100} cy={178} r={2.2} fill={gold} />
      </>
    ),
  },
  karate: {
    sleeve: "#f4f7ff",
    body: (
      <>
        <Ellipse {...shirt} fill="#f4f7ff" stroke={edge} strokeWidth={2.5} />
        <Path d="M78 126L108 160M122 126L92 160" {...line} stroke="#aeb9d0" strokeWidth={4} />
        <Path d="M63 156Q100 168 137 156V165Q100 177 63 165Z" fill={ink} />
        <Path d="M98 168L90 184M102 168L110 184" {...line} stroke={ink} strokeWidth={6} />
        <Rect x={94} y={161} width={12} height={11} rx={3} fill="#454a68" />
      </>
    ),
  },
  sailor: {
    sleeve: "#2b4c9b",
    body: (
      <>
        <Ellipse {...shirt} fill={white} stroke={edge} strokeWidth={2.5} />
        <Path d="M64 143H136M62 154H138M66 165H134M76 176H124" stroke="#2b4c9b" strokeWidth={5.5} />
      </>
    ),
  },
  football: {
    sleeve: "#14804a",
    body: (
      <>
        <Ellipse {...shirt} fill="#1ca45c" />
        <Path d="M78 125V176M122 125V176" stroke={white} strokeWidth={6} />
        <Path d="M90 150L96 146V168M108 146Q102 146 102 157Q102 168 108 168Q114 168 114 157Q114 146 108 146Z" {...line} stroke={white} strokeWidth={4.5} />
      </>
    ),
  },
  hoodie: {
    sleeve: "#e8650a",
    body: (
      <>
        <Ellipse {...shirt} fill="#ff8a2b" />
        <Path d="M66 128Q100 150 134 128V136Q100 160 66 136Z" fill="#e8650a" />
        <Path d="M82 162H118L124 176Q100 184 76 176Z" fill="#e8650a" />
        <Path d="M92 146V160M108 146V160" {...line} stroke={white} strokeWidth={3} />
      </>
    ),
  },
  dungarees: {
    body: (
      <>
        <Path d="M62.5 154H137.5A38 33 0 0 1 62.5 154Z" fill="#3d6fc4" />
        <Path d="M80 128V146M120 128V146" stroke="#3d6fc4" strokeWidth={8} />
        <Rect x={76} y={142} width={48} height={22} rx={5} fill="#3d6fc4" />
        <Rect x={88} y={150} width={24} height={14} rx={4} fill="#2f58a0" />
        <Circle cx={80} cy={146} r={3.6} fill={gold} />
        <Circle cx={120} cy={146} r={3.6} fill={gold} />
      </>
    ),
  },
  cape: {
    back: (
      <>
        <Path d="M70 122Q100 134 130 122Q158 146 168 182Q150 190 134 182Q118 192 100 184Q82 192 66 182Q50 190 32 182Q42 146 70 122Z" fill={darkRed} />
        <Path d="M56 146Q48 162 46 180M144 146Q152 162 154 180" {...line} stroke="#9b1430" strokeWidth={3} />
      </>
    ),
    body: (
      <>
        <Path d="M66 126Q100 146 134 126V134Q100 154 66 134Z" fill={red} />
        <Circle cx={100} cy={146} r={7} fill={gold} stroke={darkGold} strokeWidth={2} />
      </>
    ),
  },
};

export const Sleeve = ({ color }: { color: string }) => (
  <Path d="M-10.3 158A10.3 18 0 1 1 10.3 158Q0 163 -10.3 158Z" fill={color} />
);

export const wristwear: Drawings<"wrist"> = {
  rock: (
    <>
      <Path d="M-9 157L-15 153L-10 151.5ZM9 157L15 153L10 151.5ZM-3 154L0 146L3 154Z" fill={silver} />
      <Rect x={-11} y={153} width={22} height={11} rx={3.5} fill={ink} stroke="#5a6080" strokeWidth={1.5} />
      {[-6.5, 0, 6.5].map((x) => (
        <Path key={x} d={`M${x - 3} 162L${x} 154.5L${x + 3} 162Z`} fill={silver} />
      ))}
    </>
  ),
  watch: (
    <>
      <Rect x={-10.5} y={155} width={21} height={7} rx={3} fill={darkGold} />
      <Circle cx={0} cy={158.5} r={8} fill={white} stroke={gold} strokeWidth={3.2} />
      <Path d="M0 154.5V158.5H3" {...line} stroke={ink} strokeWidth={1.8} />
    </>
  ),
  friends: (
    <>
      <Path d="M-9.5 153.5H9.5" stroke="#ff5fa2" strokeWidth={4} />
      <Path d="M-9.5 157.5H9.5" stroke={gold} strokeWidth={4} />
      <Path d="M-9.5 161.5H9.5" stroke="#3aa0ff" strokeWidth={4} />
      <Heart x={0} y={157.5} r={5.5} fill={white} />
    </>
  ),
  sweat: (
    <>
      <Rect x={-11} y={152} width={22} height={12} rx={4.5} fill={white} stroke={edge} strokeWidth={1.5} />
      <Path d="M-10.5 156.3H10.5" stroke={red} strokeWidth={2.6} />
      <Path d="M-10.5 160.3H10.5" stroke="#2f7de1" strokeWidth={2.6} />
    </>
  ),
};

/** The paw that holds it is at 168. */
export const held: Drawings<"hand"> = {
  bamboo: (
    <>
      <Path d="M4 188L-18 96" stroke="#4fae4b" strokeWidth={9} strokeLinecap="round" />
      <Path d="M-5 161L3 158.5M-10.5 135L-2.5 132M-16 112L-8 110" {...line} stroke="#2f7d34" strokeWidth={3} />
      <Path d="M-14 112Q-36 112 -42 96Q-24 94 -14 112ZM-17 100Q-30 88 -26 72Q-12 82 -17 100ZM-13 108Q0 96 -2 82Q-16 90 -13 108Z" fill="#6fce5f" />
    </>
  ),
  guitar: (
    <G transform="translate(-6 0) rotate(-16 0 168)">
      <Rect x={-3} y={98} width={6} height={56} fill="#7a4a24" />
      <Path d="M-6 100L-5 84L7 88L5 101Z" fill={ink} />
      <Path d="M-3 152L-15 144Q-14 158 -13 164Q-24 174 -14 188Q0 196 14 188Q24 174 13 164Q14 158 17 142L3 152Z" fill={red} stroke={darkRed} strokeWidth={2} {...round} />
      <Rect x={-7} y={162} width={14} height={5} rx={1.5} fill={white} />
      <Rect x={-7} y={176} width={14} height={4} rx={1.5} fill={silver} />
      <Path d="M-1.2 92V177M1.2 92V177" stroke="#f2f5fb" strokeWidth={1} />
    </G>
  ),
  microphone: (
    <G transform="rotate(-38 0 168)">
      <Path d="M-5 146H5L3.5 184H-3.5Z" fill={ink} />
      <Rect x={-7} y={142} width={14} height={6} rx={2} fill={gold} />
      <Circle cx={0} cy={132} r={12} fill="#9aa6ba" />
      <Path d="M-11 128H11M-11 136H11M-4 121V143M4 121V143" {...line} stroke="#6d788c" strokeWidth={1.8} />
    </G>
  ),
  tea: (
    <G transform="translate(-14 0)">
      <Path d="M2 146L10 122" {...line} stroke="#ff5fa2" strokeWidth={5} />
      <Path d="M-14 146H14L10 186H-10Z" fill="#e9c39b" stroke="#c99a68" strokeWidth={2} {...round} />
      <Rect x={-16} y={141} width={32} height={7} rx={3} fill={white} stroke={edge} strokeWidth={1.5} />
      {[[-5, 181], [2, 182], [7, 177], [-7, 174], [0, 175], [5, 170]].map(([x, y]) => (
        <Circle key={`${x}`} cx={x} cy={y} r={3.1} fill="#4a2a18" />
      ))}
    </G>
  ),
  balloon: (
    <>
      <Path d="M0 170Q-26 140 -38 98" {...line} stroke="#8b94a8" strokeWidth={2} />
      <Path d="M-44 104L-33 102L-40 94Z" fill={darkRed} />
      <Ellipse cx={-42} cy={72} rx={20} ry={25} fill={red} transform="rotate(-8 -42 72)" />
      <Path d="M-54 66Q-52 56 -45 53" {...line} stroke={white} strokeWidth={4} opacity={0.8} />
    </>
  ),
  book: (
    <G transform="translate(-14 0) rotate(-10 0 168)">
      <Rect x={-15} y={144} width={30} height={38} rx={3} fill="#2b4c9b" />
      <Path d="M-11 178H15V182H-11Z" fill={white} />
      <Rect x={-11} y={144} width={26} height={34} rx={2} fill="#3f6fd8" />
      <Heart x={2} y={160} r={8} fill={gold} />
    </G>
  ),
  wand: (
    <>
      <Path d="M4 184L-24 122" {...line} stroke="#7a4a24" strokeWidth={6} />
      <Star x={-29} y={110} r={17} fill={darkGold} />
      <Star x={-29} y={110} r={13} fill={gold} />
      <Star x={-52} y={92} r={5} fill="#ff8ac6" />
      <Star x={-8} y={94} r={4} fill="#3aa0ff" />
      <Star x={-53} y={124} r={3.5} fill={gold} />
    </>
  ),
};
