// Both panels reuse these depth codes. Stroke pattern is independent of team hue.
export const depthInk = [
  "#164f86", // Defense
  "#986000", // Midfield or deep midfield
  "#7445a1", // High midfield
  "#ac2842", // Attack
  "#006254", // Holding, in five-line groupings
];
const depthPatterns = [
  [],
  [2.6, 1.1],
  [2.6, 1, 0.5, 1],
  [0.5, 1.1],
  [4, 1, 1, 1, 1, 1],
];
export const depths = {
  2: [0, 3],
  3: [0, 1, 3],
  4: [0, 1, 2, 3],
  5: [0, 4, 1, 2, 3],
};
export function depthIndex(count, i) {
  return depths[count][i];
}
export function dash(count, i) {
  return depthPatterns[depthIndex(count, i)];
}
export function teamAssignments(matches, first, second) {
  const result = new Map();
  // Anchor the common team across two fixtures, independently of panel order.
  for (const m of matches
    .filter((m) => m.key === first || m.key === second)
    .sort((a, b) => a.key.localeCompare(b.key))) {
    const [a, b] = m.teams;
    if (!result.has(a)) result.set(a, result.has(b) ? 1 - result.get(b) : 0);
    if (!result.has(b)) result.set(b, 1 - result.get(a));
  }
  return result;
}
export function contrastText(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#13171c" : "#ffffff";
}
function shape(g, x, y, r, keeper) {
  g.beginPath();
  if (keeper) g.roundRect(x - r, y - r, 2 * r, 2 * r, r * 0.27);
  else g.arc(x, y, r, 0, Math.PI * 2);
}
export function marker(
  g,
  x,
  y,
  {
    r,
    keeper,
    number,
    ink,
    numberInk,
    subtle,
    extrapolated,
    selected,
    hovered,
    carrier,
  },
) {
  // Selection has a dark halo and a white separator. The carrier has a top pennant.
  if (selected || hovered) {
    shape(g, x, y, r * 1.39, keeper);
    g.lineWidth = r * 0.36;
    g.strokeStyle = selected ? "#112b28" : "white";
    g.stroke();
    shape(g, x, y, r * 1.18, keeper);
    g.lineWidth = r * 0.19;
    g.strokeStyle = selected ? "white" : "#112b28";
    g.stroke();
  }
  shape(g, x, y, r, keeper);
  g.fillStyle = extrapolated ? "#eaf4e8" : subtle ? "#fff" : ink;
  g.fill();
  g.lineWidth = r * (extrapolated ? 0.25 : 0.18);
  g.strokeStyle = extrapolated || subtle ? ink : "#fff";
  if (extrapolated) g.setLineDash([r * 0.43, r * 0.25]);
  g.stroke();
  if (extrapolated) g.setLineDash([]);
  g.fillStyle = extrapolated || subtle ? "#1b292c" : numberInk;
  g.fillText(number ?? "—", x, y + r * 0.035);
  if (carrier) {
    const top = y - r * (selected || hovered ? 1.57 : 1.12);
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x - r * 0.68, top - r * 0.82);
    g.lineTo(x + r * 0.68, top - r * 0.82);
    g.closePath();
    g.fillStyle = "#162324";
    g.fill();
    g.strokeStyle = "white";
    g.lineWidth = r * 0.13;
    g.stroke();
  }
}
