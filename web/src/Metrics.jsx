export function geometry(frame, clip) {
  const groups = clip.groups.map((indices) =>
    indices.map((i) => frame.p[i]).filter(Boolean),
  );
  const heights = groups.map(
    (g) => g.reduce((sum, p) => sum + p[0], 0) / g.length + clip.size[0] / 2,
  );
  const widths = groups.map((g) =>
    g.length
      ? Math.max(...g.map((p) => p[1])) - Math.min(...g.map((p) => p[1]))
      : NaN,
  );
  const all = groups.flat(),
    centroid = [0, 1].map(
      (axis) => all.reduce((s, p) => s + p[axis], 0) / all.length,
    );
  const radius = Math.sqrt(
    all.reduce(
      (s, p) => s + (p[0] - centroid[0]) ** 2 + (p[1] - centroid[1]) ** 2,
      0,
    ) / all.length,
  );
  return [
    heights,
    widths,
    [radius],
    heights.slice(1).map((h, i) => h - heights[i]),
  ];
}
