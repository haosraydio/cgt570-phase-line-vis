// Positions are already rotated so increasing x means moving toward the opponent.
import { templates } from "./formations.js";

function normalize(points) {
  const mean = [0, 1].map(axis => points.reduce((s, p) => s + p[axis], 0) / points.length);
  const scale = [0, 1].map(axis => Math.sqrt(
    points.reduce((s, p) => s + (p[axis] - mean[axis]) ** 2, 0) / points.length,
  ));
  if (scale.some(value => !Number.isFinite(value) || value < 1e-6)) return null;
  return points.map(([x, y]) => [(x - mean[0]) / scale[0], (y - mean[1]) / scale[1]]);
}

const candidates = templates.map(label => {
  const lines = label.split("-").map(Number);
  const points = lines.flatMap((count, depth) =>
    Array.from({ length: count }, (_, lateral) => [depth, (2 * lateral + 1 - count) / count]),
  );
  return { label, roles: normalize(points) };
});

// Shortest augmenting path Hungarian algorithm for a square cost matrix.
// Row/column potentials keep reduced costs nonnegative. Column zero seeds each path.
export function assignmentCost(cost) {
  const n = cost.length;
  const rowPrice = new Float64Array(n + 1);
  const columnPrice = new Float64Array(n + 1);
  const owner = new Int32Array(n + 1);
  for (let row = 1; row <= n; row++) {
    owner[0] = row;
    const distance = new Float64Array(n + 1).fill(Infinity);
    const previous = new Int32Array(n + 1);
    const used = new Uint8Array(n + 1);
    let column = 0;
    do {
      used[column] = 1;
      const atRow = owner[column];
      let step = Infinity;
      let next = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const residual = cost[atRow - 1][j - 1] - rowPrice[atRow] - columnPrice[j];
        if (residual < distance[j]) {
          distance[j] = residual;
          previous[j] = column;
        }
        if (distance[j] < step) {
          step = distance[j];
          next = j;
        }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          rowPrice[owner[j]] += step;
          columnPrice[j] -= step;
        } else distance[j] -= step;
      }
      column = next;
    } while (owner[column]);
    while (column) {
      const parent = previous[column];
      owner[column] = owner[parent];
      column = parent;
    }
  }
  return -columnPrice[0];
}

export function detectFormation(clip) {
  const roster = clip.lines[3].flat();
  if (roster.length !== 10 || !clip.frames.length) return null;
  const usable = [];
  for (const frame of clip.frames) {
    const points = roster.map(index => frame.p[index]);
    if (points.every(Boolean)) {
      const normalized = normalize(points);
      if (normalized) usable.push(normalized);
    }
  }
  if (usable.length * 2 < clip.frames.length || !usable.length) return null;
  const count = Math.min(11, usable.length);
  const scores = new Float64Array(candidates.length);
  for (let i = 0; i < count; i++) {
    const points = usable[Math.round(i * (usable.length - 1) / Math.max(1, count - 1))];
    candidates.forEach(({ roles }, k) => {
      const cost = points.map(([x, y]) => roles.map(([a, b]) => (x - a) ** 2 + (y - b) ** 2));
      scores[k] += assignmentCost(cost);
    });
  }
  const ranked = candidates.map(({ label }, i) => ({ label, score: scores[i] }))
    .sort((a, b) => a.score - b.score);
  return ranked[1].score - ranked[0].score > 1e-8 ? ranked[0].label : null;
}
