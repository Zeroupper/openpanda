/** What a panda can look like. The first of each is how it comes. Ids are saved and
 * sent to friends: never rename one. */
export const wardrobe = {
  fur: ["classic", "red", "brown", "polar", "grey", "golden", "pink", "blue", "mint", "purple"],
  hat: [
    "none",
    "bamboo",
    "crown",
    "party",
    "top",
    "chef",
    "cap",
    "beanie",
    "cowboy",
    "wizard",
    "pirate",
    "viking",
    "headphones",
    "flowers",
    "graduate",
    "santa",
    "mohawk",
  ],
  eyes: ["none", "sun", "round", "heart", "star", "patch", "monocle", "mask", "paint"],
  beard: ["none", "full", "moustache", "goatee", "master", "braids"],
  outfit: [
    "none",
    "jacket",
    "suit",
    "karate",
    "sailor",
    "football",
    "hoodie",
    "dungarees",
    "cape",
  ],
  neck: ["none", "scarf", "bow", "tie", "chain", "medal", "bandana", "garland"],
  wrist: ["none", "rock", "watch", "friends", "sweat"],
  hand: ["none", "bamboo", "guitar", "microphone", "tea", "balloon", "book", "wand"],
  build: ["normal", "slim", "chubby"],
  size: ["normal", "small", "large"],
} as const;

export type Slot = keyof typeof wardrobe;
export type Look = { [S in Slot]: (typeof wardrobe)[S][number] };

export const slots = Object.keys(wardrobe) as Slot[];

const each = (choose: (slot: Slot) => string) =>
  Object.fromEntries(slots.map((s) => [s, choose(s)])) as Look;

export const plainLook = each((slot) => wardrobe[slot][0]);
/** Earned with the first words. */
export const scarfLook: Look = { ...plainLook, neck: "scarf" };

/** `fur:red,hat:crown`: only what is not plain. */
export const writeLook = (look: Look) =>
  slots
    .filter((s) => look[s] !== plainLook[s])
    .map((s) => `${s}:${look[s]}`)
    .join(",");

/** What this version does not know, from a friend with a newer one, stays plain. */
export function readLook(text = ""): Look {
  const worn = new Map(text.split(",").map((part) => part.split(":") as [string, string]));
  return each((slot) => {
    const id = worn.get(slot) ?? "";
    return (wardrobe[slot] as readonly string[]).includes(id) ? id : plainLook[slot];
  });
}

const chance = 0.55;

/** Not everything at once: that hides the panda. */
export const surpriseLook = (random = Math.random): Look =>
  each((slot) => {
    const all = wardrobe[slot];
    const isDressed = slot === "fur" || slot === "hat" || random() < chance;
    return isDressed ? all[Math.floor(random() * all.length)] : all[0];
  });
