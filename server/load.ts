// Simulated players: `bun load.ts <url> <players> <seconds>`. The server has to
// run with high CALLS_PER_MINUTE and LOGINS_PER_HOUR, as they share an address.
const [url = "http://127.0.0.1:8140", players = "1000", seconds = "20"] = process.argv.slice(2);
const count = Number(players);
const times: number[] = [];
let failed = 0;

async function call(path: string, token = "", json: object = {}) {
  const start = performance.now();
  const response = await fetch(url + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(json),
  }).catch(() => undefined);
  times.push(performance.now() - start);
  if (!response?.ok) {
    failed++;
    return undefined;
  }
  return response.json();
}

function report(what: string, ms: number) {
  times.sort((a, b) => a - b);
  const at = (p: number) => times[Math.floor((times.length - 1) * p)].toFixed(1);
  console.log(
    `${what}: ${times.length} calls, ${Math.round((times.length / ms) * 1000)}/s, ` +
      `half within ${at(0.5)} ms, 99% within ${at(0.99)} ms, ${failed} failed`,
  );
  times.length = 0;
}

let start = performance.now();
const hex = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("hex");
const all = await Promise.all(
  Array.from({ length: count }, async (_, i) => {
    const opened = await call("/profile", "", { name: `Sim${i}`, recovery: hex() });
    return { token: opened.token as string, id: opened.view.me.id, tag: opened.view.me.tag };
  }),
);
report("Joining", performance.now() - start);

start = performance.now();
const friendOf = (i: number) => all[i ^ 1] ?? all[i];
await Promise.all(all.map((p, i) => (i % 2 ? 0 : call("/friends", p.token, { tag: friendOf(i).tag }))));
await Promise.all(all.map((p, i) => (i % 2 ? call("/friends", p.token, { tag: friendOf(i).tag }) : 0)));
report("Making friends", performance.now() - start);

start = performance.now();
const end = start + Number(seconds) * 1000;
const score = { streak: 3, points: 40, week: "2026-12-21", day: "2026-12-27" };
await Promise.all(
  all.map(async (p, i) => {
    for (let round = 0; performance.now() < end; round++) {
      await call("/sync", p.token, score);
      await call(`/friends/${friendOf(i).id}/cheer`, p.token, { kind: "great" });
    }
  }),
);
report("Playing without a pause", performance.now() - start);
