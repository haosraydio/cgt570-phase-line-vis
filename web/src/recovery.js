import { detectFormation } from "./detectFormation.js";
// Geometry and cumulative player measures travel in separate per-match packs.
const base = import.meta.env.BASE_URL + "segments/recovery/";
const pending = new Map();
const recent = new Map();

export function readRecoveryPack(key, cards = false) {
  const file = key + (cards ? ".cards" : "") + ".json.gz";
  if (recent.has(file)) return Promise.resolve(recent.get(file));
  if (!pending.has(file)) {
    const request = fetch(base + file)
      .then(async (response) => {
        if (!response.ok)
          throw Error("Could not load the recovery window data.");
        // Some static hosts set Content-Encoding for .gz and fetch already decodes it.
        const bytes = new Uint8Array(await response.arrayBuffer());
        const body =
          bytes[0] === 0x1f && bytes[1] === 0x8b
            ? new Blob([bytes])
                .stream()
                .pipeThrough(new DecompressionStream("gzip"))
            : bytes;
        const pack = await new Response(body).json();
        recent.set(file, pack);
        if (recent.size > 4) recent.delete(recent.keys().next().value);
        return pack;
      })
      .finally(() => pending.delete(file));
    pending.set(file, request);
  }
  return pending.get(file);
}

export async function recoveryLibrary(phaseMatches) {
  const response = await fetch(base + "index.json");
  if (!response.ok) throw Error("Could not load the recovery index.");
  const index = await response.json();
  const matches = phaseMatches
    .filter((m) => index[m.key]?.length)
    .map((m) => ({ ...m, labels: ["Ball recovery"] }));
  const catalog = matches.flatMap((m) =>
    index[m.key].map(([id, team, half, start]) => ({
      id,
      matchKey: m.key,
      source: m.source,
      match: m.match,
      team: m.teams[team],
      label: "Ball recovery",
      half,
      start,
      duration: 20,
    })),
  );
  const keys = new Map(catalog.map((r) => [r.id, r.matchKey]));
  const examples = {};
  for (const source of new Set(catalog.map((r) => r.source))) {
    const first = catalog.find((r) => r.source === source);
    const second =
      catalog.find(
        (r) =>
          r.matchKey === first.matchKey &&
          r.team === first.team &&
          r.half !== first.half,
      ) || catalog.find((r) => r.source === source && r.id !== first.id);
    examples[source] = [first.id, second?.id || first.id];
  }
  async function readClip(id) {
    const pack = await readRecoveryPack(keys.get(id));
    if (!pack[id]) throw Error("Recovery window unavailable.");
    const clip = { ...pack[id], detectedFormation: detectFormation(pack[id]) };
    if (clip.source !== "IDSSE") return clip;
    return {
      ...clip,
      players: clip.players.map((p) => ({
        ...p,
        role: p.keeper ? "Goalkeeper" : p.role && "DFL role " + p.role,
      })),
    };
  }
  return { matches, catalog, examples, readClip, recovery: true };
}
