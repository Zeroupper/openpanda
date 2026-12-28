import { useEffect, useRef, useState, type Ref } from "react";
import { Animated, PanResponder, View, type ViewInstance } from "react-native";
import { placeAt } from "../core/place-at";
import { differences, sentenceTiles } from "../core/task";
import { speak } from "../device/speech";
import { showWord } from "../state/shown-word";
import { Row } from "../ui/card";
import { SpeakButton } from "../ui/icon";
import { Text } from "../ui/text";
import { raised, useTheme } from "../ui/theme";
import { Words } from "./words";

type Props = {
  tiles: string[];
  /** Indexes into `tiles`, in the order of the sentence. */
  picked: number[];
  /** Without it the tiles are locked. */
  onChange?: (picked: number[]) => void;
  /** The right words in order, once the sentence was wrong: marks the mistakes. */
  answer?: string[];
};

/** Word tiles to make a sentence from. Tap one to add or remove it, or hold it to
 * translate it. An added one is said, and can be dragged to another place, also
 * among the words that are left. */
export function SentenceBuilder({ tiles, picked, onChange, answer }: Props) {
  const theme = useTheme();
  const whole = useRef<ViewInstance>(null);
  const sentence = useRef<ViewInstance>(null);
  const rest = useRef<ViewInstance>(null);
  const views = useRef(new Map<number, ViewInstance>());
  /** All the tiles, in the order they have when they are not picked. */
  const [order, setOrder] = useState(() => [...tiles.keys()]);
  const unpicked = order.filter((tile) => !picked.includes(tile));
  /** The line where a dragged tile would go. Animated, as a render would end the
   * drag. */
  const [caret] = useState(() => ({
    left: new Animated.Value(0),
    top: new Animated.Value(0),
    height: new Animated.Value(0),
  }));

  const without = (tile: number) => picked.filter((p) => p !== tile);
  const keep = (tile: number) => (view: ViewInstance | null) => {
    if (view) views.current.set(tile, view);
    else views.current.delete(tile);
  };

  const built = picked.map((i) => tiles[i]);
  const extra = answer && differences(built, answer).extra;
  // Right words that were left among the others, as often as they are needed.
  const left = answer?.map((word) => word.toLowerCase()) ?? [];
  const take = (word: string) => {
    const at = left.indexOf(word.toLowerCase());
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  };
  built.forEach(take);
  const missed = new Set([...tiles.keys()].filter((i) => !picked.includes(i) && take(tiles[i])));

  /** Where a tile dragged to a point belongs. */
  function target(tile: number, { x, y }: Point) {
    const inSentence = y <= sentence.current!.getBoundingClientRect().bottom;
    const others = inSentence ? without(tile) : unpicked;
    const boxes = others.map((other) => views.current.get(other)!.getBoundingClientRect());
    return { inSentence, others, boxes, place: placeAt(boxes, x, y) };
  }

  function showCaret(tile: number, point: Point | null) {
    if (!point) return caret.height.setValue(0);
    const { inSentence, boxes, place } = target(tile, point);
    const previous = boxes.at(place - 1);
    const from = whole.current!.getBoundingClientRect();
    const area = (inSentence ? sentence : rest).current!.getBoundingClientRect();
    // Beside the word before it, unless the finger is already on the next row.
    const isAfter = place > 0 && previous && (point.y <= previous.bottom || !boxes[place]);
    const box = isAfter ? previous : boxes[place];
    const left = isAfter ? previous.right + 2 : box ? box.left - 6 : area.left + 10;
    caret.left.setValue(left - from.left);
    caret.top.setValue((box?.top ?? area.top + 10) - from.top);
    caret.height.setValue(box ? box.bottom - box.top : 48);
  }

  function drop(tile: number, point: Point) {
    const { inSentence, others, place } = target(tile, point);
    if (inSentence) return onChange?.([...others.slice(0, place), tile, ...others.slice(place)]);
    const next = order.filter((other) => other !== tile);
    next.splice(place < others.length ? next.indexOf(others[place]) : next.length, 0, tile);
    setOrder(next);
    onChange?.(without(tile));
  }

  return (
    <View ref={whole} style={{ gap: 16 }}>
      <View
        ref={sentence}
        style={{
          // A tile dragged out of it stays above the others.
          zIndex: 1,
          minHeight: 120,
          padding: 8,
          borderWidth: 2,
          borderColor: theme.outline,
          borderRadius: 18,
          flexDirection: "row",
          flexWrap: "wrap",
          alignContent: "flex-start",
          gap: 8,
        }}
      >
        {picked.map((tile, place) => (
          <Tile
            key={tile}
            ref={keep(tile)}
            text={tiles[tile]}
            mark={extra?.has(place) ? "extra" : undefined}
            locked={!onChange}
            onTap={() => onChange?.(without(tile))}
            onDrag={(point) => showCaret(tile, point)}
            onDrop={onChange && ((point) => drop(tile, point))}
          />
        ))}
      </View>
      <View ref={rest} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {unpicked.map((tile) => (
          <Tile
            key={tile}
            ref={keep(tile)}
            text={tiles[tile]}
            mark={missed.has(tile) ? "missed" : undefined}
            locked={!onChange}
            onTap={() => {
              if (!onChange) return;
              speak(tiles[tile]);
              onChange([...picked, tile]);
            }}
          />
        ))}
      </View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          zIndex: 2,
          width: 4,
          borderRadius: 2,
          backgroundColor: theme.primary,
          ...caret,
        }}
      />
    </View>
  );
}

type Point = { x: number; y: number };

const tapDistance = 8;
const holdMs = 500;

type TileProps = {
  ref: Ref<ViewInstance>;
  text: string;
  /** `missed` should have been used, `extra` should not be where it is. */
  mark?: "missed" | "extra";
  locked: boolean;
  onTap: () => void;
  /** Without it the tile can't be dragged, and a swipe on it scrolls. */
  onDrop?: (point: Point) => void;
  /** Where it is while it is dragged, and null once it is let go. */
  onDrag?: (point: Point | null) => void;
};

function Tile({ ref, text, mark, locked, onTap, onDrop, onDrag }: TileProps) {
  const theme = useTheme();
  const [offset] = useState(() => new Animated.ValueXY());
  const [lift] = useState(() => new Animated.Value(0));
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef(false);
  const letGo = () => {
    clearTimeout(hold.current);
    offset.setValue({ x: 0, y: 0 });
    lift.setValue(0);
    onDrag?.(null);
  };
  useEffect(() => () => clearTimeout(hold.current), []);
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => !onDrop,
    onShouldBlockNativeResponder: () => !!onDrop,
    onPanResponderGrant: () => {
      held.current = false;
      if (onDrop) lift.setValue(1);
      hold.current = setTimeout(() => {
        held.current = true;
        letGo();
        showWord({ tokens: [text], index: 0 });
      }, holdMs);
    },
    onPanResponderMove: (_, { dx, dy, moveX, moveY }) => {
      const isDrag = Math.hypot(dx, dy) >= tapDistance;
      if (isDrag) clearTimeout(hold.current);
      if (!onDrop || held.current) return;
      offset.setValue({ x: dx, y: dy });
      onDrag?.(isDrag ? { x: moveX, y: moveY } : null);
    },
    onPanResponderRelease: (_, { dx, dy, moveX, moveY }) => {
      letGo();
      if (locked || held.current) return;
      if (Math.hypot(dx, dy) < tapDistance) onTap();
      else onDrop?.({ x: moveX, y: moveY });
    },
    onPanResponderTerminate: letGo,
  });
  const red = mark === "missed" ? theme.verdicts.wrong : undefined;
  return (
    <Animated.View
      ref={ref}
      {...pan.panHandlers}
      accessible
      accessibilityRole="button"
      accessibilityState={{ disabled: locked }}
      accessibilityActions={[{ name: "activate" }]}
      onAccessibilityAction={onTap}
      style={{
        ...raised({ edge: red ? theme.hues.coral : theme.line }),
        zIndex: lift,
        opacity:
          mark === "extra" ? 0.5 : lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }),
        minHeight: 48,
        justifyContent: "center",
        paddingHorizontal: 14,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: red ? theme.hues.coral : theme.outline,
        backgroundColor: red?.background ?? theme.card,
        transform: offset.getTranslateTransform(),
      }}
    >
      <Text
        isSecret
        size={20}
        weight={700}
        color={red?.text}
        style={mark === "extra" && { textDecorationLine: "line-through" }}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

/** The right sentence, with the words that were missing or elsewhere in red, and a
 * button that says it. */
export function Correction({ sentence, built }: { sentence: string; built: string[] }) {
  const { hues } = useTheme();
  // A mark that stands alone, as in "Bonjour !", stays with its word.
  const words = sentence.split(/\s+(?![.,!?;:"]+(?:\s|$))/);
  const { missed } = differences(built, sentenceTiles(sentence));
  return (
    <Row gap={4}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, flexShrink: 1 }}>
        {words.map((word, i) => (
          <Words
            key={i}
            variant="heading"
            onLongPress={() => showWord({ tokens: words.map((w) => `${w} `), index: i })}
            color={missed.has(i) ? "#ffffff" : undefined}
            style={
              missed.has(i) && {
                backgroundColor: hues.coral,
                borderRadius: 8,
                overflow: "hidden",
                paddingHorizontal: 6,
              }
            }
          >
            {word}
          </Words>
        ))}
      </View>
      <SpeakButton text={sentence} />
    </Row>
  );
}
