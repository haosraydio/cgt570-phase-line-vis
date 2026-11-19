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
export const assetUrl = (name) =>
  import.meta.env.BASE_URL + "segments/" + name + ".json";
const rosters = import.meta.glob("../../data/processed/rosters/*.json", {
  import: "default",
});
export async function readClip(id, signal) {
  const response = await fetch(assetUrl(id), { signal });
  if (!response.ok) throw Error("Could not open the selected clip.");
  const clip = await response.json();
  const roles =
    await rosters["../../data/processed/rosters/" + clip.statsKey + ".json"]();
  clip.players = clip.players.map((p) => ({ ...p, role: roles[p.id] || null }));
  return clip;
}
export const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
export const palette = ["#0072B2", "#009E73", "#CC79A7", "#D55E00"];
export const colors = (k) =>
  k === 3 ? [palette[0], palette[1], palette[3]] : palette;
export const lineNames = (k) =>
  k === 3
    ? ["Defense", "Midfield", "Attack"]
    : ["Defense", "Deep midfield", "High midfield", "Attack"];
