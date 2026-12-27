import Svg, { G } from "react-native-svg";
import type { Look } from "../core/look";
import { Arm, Body, Eyes, Head, Held, OnHead, shape, shoulders, useFur, type Pose } from "./panda-parts";

const wholeBox = "-14 -24 228 214";
const faceBox = "28 0 144 144";
/** Has room for the longest beard. */
const beardBox = "11 0 178 178";

type Props = {
  look: Look;
  size: number;
  /** Only the head, for next to a name. */
  isFace?: boolean;
  pose?: Pose;
};

/** A panda that does not move: many of them cost little. */
export function PandaPicture({ look, size, isFace = false, pose = "waving" }: Props) {
  const fur = useFur(look);
  const { wide, tall } = shape(look);
  const headBox = ["none", "moustache"].includes(look.beard) ? faceBox : beardBox;
  const face = (
    <>
      <Head pose={pose} fur={fur} beard={look.beard} />
      <Eyes pose={pose} fur={fur} />
      <OnHead look={look} />
    </>
  );
  return (
    <Svg width={size} height={size} viewBox={isFace ? headBox : wholeBox}>
      {isFace ? (
        face
      ) : (
        <G transform={`translate(100 185) scale(${tall}) translate(-100 -185)`}>
          <G transform={`translate(100 0) scale(${wide} 1) translate(-100 0)`}>
            <Body look={look} fur={fur} />
          </G>
          {face}
          {[-1, 1].map((side) => {
            const x = 100 + side * shoulders.x;
            const out = side * shoulders.x * (wide - 1);
            return (
              <G
                key={side}
                transform={`translate(${out} 0) rotate(${side * -14} ${x} ${shoulders.y})`}
              >
                {side < 0 && <Held look={look} />}
                <Arm side={side} look={look} fur={fur} />
              </G>
            );
          })}
        </G>
      )}
    </Svg>
  );
}
