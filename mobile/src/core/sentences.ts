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
