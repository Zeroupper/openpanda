/** Shorter ones, like "Mr." or "Hi!", go with the next. */
const minLength = 8;

export function sentences(text: string): string[] {
  const found: string[] = [];
  let start = "";
  for (const part of text.trim().split(/(?<=[.!?…]["”»)]?)\s+/)) {
    start += (start && " ") + part;
    if (start.length < minLength) continue;
    found.push(start);
    start = "";
  }
  if (start) found.push(start);
  return found;
}

/** Long enough to sound natural on its own. */
const minClause = 15;

/** Sentences to say one after the other. The first is cut at a comma, as nothing
 * is heard until its first part is made. */
export function spokenParts(text: string): string[] {
  const [first, ...rest] = sentences(text);
  if (first === undefined) return [];
  for (const { index } of first.matchAll(/, /g)) {
    const [start, end] = [first.slice(0, index + 1), first.slice(index + 2)];
    if (start.length >= minClause && end.length >= minClause) return [start, end, ...rest];
  }
  return [first, ...rest];
}
