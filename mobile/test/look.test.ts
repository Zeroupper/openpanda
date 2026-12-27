import { plainLook, readLook, slots, surpriseLook, wardrobe, writeLook } from "../src/core/look";

test("a look is the same after it was sent", () => {
  for (const slot of slots) {
    for (const id of wardrobe[slot]) {
      const look = { ...plainLook, [slot]: id };
      expect(readLook(writeLook(look))).toEqual(look);
    }
  }
  const look = surpriseLook();
  expect(readLook(writeLook(look))).toEqual(look);
  expect(writeLook(plainLook)).toBe("");
});

test("what this version does not know stays plain", () => {
  expect(readLook("hat:crown,fur:neon,tail:long,:,x")).toEqual({ ...plainLook, hat: "crown" });
  expect(readLook(undefined)).toEqual(plainLook);
});

test("the server takes the longest look", () => {
  const longest = slots.map((s) => `${s}:${[...wardrobe[s]].sort((a, b) => b.length - a.length)[0]}`);
  expect(longest.join(",").length).toBeLessThan(300);
  expect(longest.join(",")).toMatch(/^[a-z0-9:,]+$/i);
});
