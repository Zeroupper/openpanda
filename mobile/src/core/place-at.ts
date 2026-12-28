type Box = { left: number; right: number; top: number; bottom: number };

/** How many of the words come before a point, when they are laid out in rows. */
export const placeAt = (words: Box[], x: number, y: number) =>
  words.filter((w) => y > w.bottom || (y >= w.top && x > (w.left + w.right) / 2)).length;
