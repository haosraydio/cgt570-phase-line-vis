import { detectFormation } from "./detectFormation.js";
import { depthIndex, depthInk } from "./markers";
const manifests = import.meta.glob("../../data/processed/catalog/*.json", {
  eager: true,
  import: "default",
});
export const matches = Object.values(manifests);
export const catalog = matches.flatMap((m) =>
  m.segments
    .map(([id, team, label, half, start, duration]) => ({
      id,
      matchKey: m.key,
      source: m.source,
      match: m.match,
      team: m.teams[team],
      label: m.labels[label],
      half,
      start,
      duration,
    }))
    .sort((a, b) => a.half - b.half || a.start - b.start),
);
const matchForClip = new Map(catalog.map((row) => [row.id, row.matchKey]));
export const assetUrl = (name) =>
  import.meta.env.BASE_URL + "segments/" + name + ".json";
const rosters = import.meta.glob("../../data/processed/rosters/*.json", {
  import: "default",
});
export async function readClip(id, signal) {
  const key = matchForClip.get(id);
  const [response, roles] = await Promise.all([
    fetch(assetUrl(id), { signal }),
    rosters["../../data/processed/rosters/" + key + ".json"](),
  ]);
  if (!response.ok) throw Error("Could not open the selected clip.");
  const clip = await response.json();
  const inferred = new Set();
  if (clip.source === "Metrica") {
    for (const own of [true, false]) {
      const depths = clip.players
        .flatMap((p, i) => {
          if (p.own !== own) return [];
          const xs = clip.frames
            .flatMap((f) => (f.p[i] ? [f.p[i][0]] : []))
            .sort((a, b) => a - b);
          return xs.length ? [[p.id, xs[Math.floor(xs.length / 2)]]] : [];
        })
        .sort((a, b) => (own ? a[1] - b[1] : b[1] - a[1]));
      if (depths.length >= 8) inferred.add(depths[0][0]);
    }
  }
  clip.players = clip.players.map((p) => {
    const raw = roles[p.id];
    const keeper = raw === "TW" || raw === "Goalkeeper" || inferred.has(p.id);
    const role = keeper
      ? raw
        ? "Goalkeeper"
        : "Goalkeeper (estimated)"
      : raw && clip.source === "IDSSE"
        ? "DFL role " + raw
        : raw;
    return { ...p, keeper, role };
  });
  return { ...clip, detectedFormation: detectFormation(clip) };
}
export const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
export const colors = (count) =>
  Array.from({ length: count }, (_, i) => depthInk[depthIndex(count, i)]);
const namesByCount = {
  2: ["Defense", "Attack"],
  3: ["Defense", "Midfield", "Attack"],
  4: ["Defense", "Deep midfield", "High midfield", "Attack"],
  5: ["Defense", "Holding", "Midfield", "High midfield", "Attack"],
};
export const lineNames = (count) => namesByCount[count];
