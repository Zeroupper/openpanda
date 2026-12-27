import * as Haptics from "expo-haptics";
import { router, Stack } from "expo-router";
import { memo, useEffect, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Mascot } from "../components/mascot";
import { PandaPicture } from "../components/panda-picture";
import { plainLook, slots, surpriseLook, wardrobe, type Look, type Slot } from "../core/look";
import { tr } from "../languages/tr";
import { myLook, setLook, useApp } from "../state/app";
import { syncFriends } from "../state/friends";
import { Button } from "../ui/button";
import { Chips } from "../ui/choice";
import { Bottom, Screen } from "../ui/screen";
import { useTheme } from "../ui/theme";

const titles = (): Record<Slot, string> => ({
  fur: tr("Fur"),
  hat: tr("Hat"),
  eyes: tr("Glasses"),
  beard: tr("Beard"),
  outfit: tr("Clothes"),
  neck: tr("Neck"),
  wrist: tr("Wrist"),
  hand: tr("Paw"),
  build: tr("Shape"),
  size: tr("Size"),
});

/** Worn on the head: a close look shows more. */
const onFace: Slot[] = ["fur", "hat", "eyes", "beard"];

const columns = 3;
const gap = 12;
const happyMs = 2000;

/** Dresses my panda. */
export default function PandaScreen() {
  const [look, setTried] = useState(useApp(myLook));
  const [slot, setSlot] = useState<Slot>("hat");
  const [changes, setChanges] = useState(0);
  const [isHappy, setIsHappy] = useState(false);
  const { width, height } = useWindowDimensions();
  const { field } = useTheme();
  const tile = Math.floor((width - 40 - gap * (columns - 1)) / columns);

  useEffect(() => {
    if (changes === 0) return;
    const timer = setTimeout(() => setIsHappy(false), happyMs);
    return () => clearTimeout(timer);
  }, [changes]);

  function wear(next: Look) {
    Haptics.selectionAsync();
    setTried(next);
    setIsHappy(true);
    setChanges(changes + 1);
  }

  function save() {
    setLook(look);
    syncFriends();
    router.back();
  }

  const all = titles();
  return (
    <Screen
      scrollKey={slot}
      top={
        <View style={{ gap: 14, paddingBottom: 4 }}>
          <View
            style={{
              alignItems: "center",
              marginHorizontal: 20,
              paddingTop: 26,
              paddingBottom: 6,
              borderRadius: 28,
              backgroundColor: field,
            }}
          >
            <Mascot
              pose={isHappy ? "excited" : "waving"}
              look={look}
              size={Math.min(210, height * 0.23)}
              playing
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingHorizontal: 20 }}
          >
            <Chips
              options={slots.map((value) => ({ value, label: all[value] }))}
              selected={[slot]}
              onPress={setSlot}
            />
          </ScrollView>
        </View>
      }
    >
      <Stack.Screen options={{ title: tr("My panda") }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
        {wardrobe[slot].map((id, i) => (
          <Item
            key={id}
            slot={slot}
            id={id}
            fur={look.fur}
            label={`${all[slot]} ${i + 1}`}
            isOn={look[slot] === id}
            size={tile}
            onPress={() => wear({ ...look, [slot]: id })}
          />
        ))}
      </View>
      <Bottom>
        <View style={{ flexDirection: "row", gap }}>
          <Button
            kind="outlined"
            label={tr("Surprise me")}
            style={{ flex: 1 }}
            onPress={() => wear(surpriseLook())}
          />
          <Button label={tr("Save")} style={{ flex: 1 }} onPress={save} />
        </View>
      </Bottom>
    </Screen>
  );
}

type ItemProps = {
  slot: Slot;
  id: string;
  fur: Look["fur"];
  label: string;
  isOn: boolean;
  size: number;
  onPress: () => void;
};

/** My panda with only this on. */
function Item({ slot, id, fur, label, isOn, size, onPress }: ItemProps) {
  const { card, primary, line } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isOn }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 22,
        borderWidth: isOn ? 4 : 2,
        borderColor: isOn ? primary : line,
        backgroundColor: card,
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      <Preview slot={slot} id={id} fur={fur} size={size - 14} />
    </Pressable>
  );
}

type PreviewProps = Pick<ItemProps, "slot" | "id" | "fur" | "size">;

/** Drawn once: trying something on changes none of the others. */
const Preview = memo(({ slot, id, fur, size }: PreviewProps) => (
  <PandaPicture
    look={{ ...plainLook, fur, [slot]: id }}
    size={size}
    isFace={onFace.includes(slot)}
  />
));
Preview.displayName = "Preview";
