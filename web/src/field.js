export const WIDTH = 76,
  HEIGHT = 114;
export const grass = "#bcdabc";
export function project([x, y]) {
  return [WIDTH / 2 - y, HEIGHT / 2 - x];
}

export function surface(width, height) {
  const node = document.createElement("canvas");
  node.width = width;
  node.height = height;
  const ctx = node.getContext("2d");
  ctx.setTransform(width / WIDTH, 0, 0, height / HEIGHT, 0, 0);
  return { node, ctx };
}
export function dot(g, x, y, r, fill) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) g.fill();
  else g.stroke();
}
export function field(g, [length, width]) {
  const left = (WIDTH - width) / 2,
    top = (HEIGHT - length) / 2;
  g.fillStyle = "white";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.fillStyle = grass;
  g.fillRect(left, top, width, length);
  g.strokeStyle = "#fcfffc";
  g.lineWidth = 0.33;
  g.strokeRect(left, top, width, length);
  g.beginPath();
  g.moveTo(left, HEIGHT / 2);
  g.lineTo(left + width, HEIGHT / 2);
  g.stroke();
  dot(g, WIDTH / 2, HEIGHT / 2, 9.15, false);
  g.fillStyle = "white";
  dot(g, WIDTH / 2, HEIGHT / 2, 0.28, true);
  for (const sign of [1, -1]) {
    const edge = (HEIGHT - sign * length) / 2;
    for (const [w, d] of [
      [40.32, 16.5],
      [18.32, 5.5],
    ])
      g.strokeRect((WIDTH - w) / 2, edge, w, sign * d);
    g.strokeStyle = "#8eb49a";
    g.strokeRect((WIDTH - 7.32) / 2, edge, 7.32, -sign * 1.4);
    g.strokeStyle = "#fcfffc";
    dot(g, WIDTH / 2, edge + sign * 11, 0.28, true);
    const center = sign === 1 ? Math.PI / 2 : -Math.PI / 2;
    const angle = Math.acos(5.5 / 9.15);
    g.beginPath();
    g.arc(WIDTH / 2, edge + sign * 11, 9.15, center - angle, center + angle);
    g.stroke();
  }
}
export function indexClip(clip) {
  const frames = clip.frames.map((f) =>
    [...f.p, f.b].map((p) => (p ? project(p) : null)),
  );
  const times = clip.frames.map(
    (f) => (f.id - clip.startFrame) / (clip.endFrame - clip.startFrame),
  );
  const ids = new Map(clip.players.map((p, i) => [p.id, i]));
  const carriers = clip.frames.map((f) => ids.get(f.carrier) ?? -1);
  return { frames, times, carriers };
}

// Keep gaps empty. Actual sample timestamps can differ from an evenly spaced display grid.
export function interpolate(data, t, positions) {
  const times = data.times;
  let low = 0,
    high = times.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (times[mid] < t) low = mid + 1;
    else high = mid;
  }
  const end = low,
    start = Math.max(0, end - 1);
  const mix =
    end === start
      ? 0
      : Math.max(
          0,
          Math.min(1, (t - times[start]) / (times[end] - times[start])),
        );
  const a = data.frames[start],
    b = data.frames[end];
  for (let i = 0; i < a.length; i++) {
    if (a[i] && b[i]) {
      const p = positions[i] ?? [0, 0];
      p[0] = a[i][0] + mix * (b[i][0] - a[i][0]);
      p[1] = a[i][1] + mix * (b[i][1] - a[i][1]);
      positions[i] = p;
    } else
      positions[i] =
        mix === 0 && a[i]
          ? a[i].slice()
          : mix === 1 && b[i]
            ? b[i].slice()
            : null;
  }
  return mix < 0.5 ? start : end;
}
