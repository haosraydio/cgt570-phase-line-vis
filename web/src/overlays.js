import { WIDTH, HEIGHT } from "./field.js";

// Allocate elapsed time to each metre cell crossed by the interpolated track.
export function visitCells(a, b, fraction, duration, add) {
  if (!a || !b || fraction <= 0) return;
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  let x = Math.floor(a[0]),
    y = Math.floor(a[1]);
  const stepX = Math.sign(dx),
    stepY = Math.sign(dy);
  let nextX = dx ? (x + (dx > 0 ? 1 : 0) - a[0]) / dx : Infinity;
  let nextY = dy ? (y + (dy > 0 ? 1 : 0) - a[1]) / dy : Infinity;
  let at = 0;
  while (at < fraction) {
    const end = Math.min(nextX, nextY, fraction);
    if (end > at && x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT)
      add(x, y, (end - at) * duration);
    if (nextX === end) {
      x += stepX;
      nextX += 1 / Math.abs(dx);
    }
    if (nextY === end) {
      y += stepY;
      nextY += 1 / Math.abs(dy);
    }
    at = end;
  }
}

function gaussian(sigma) {
  const radius = Math.ceil(3 * sigma);
  const weights = Array.from({ length: 2 * radius + 1 }, (_, i) =>
    Math.exp(-0.5 * ((i - radius) / sigma) ** 2),
  );
  const sum = weights.reduce((a, b) => a + b);
  return weights.map((v) => v / sum);
}

function heatLayer(data, indices, color, weights, opacity) {
  const raster = document.createElement("canvas");
  raster.width = WIDTH;
  raster.height = HEIGHT;
  const ctx = raster.getContext("2d");
  const image = ctx.createImageData(WIDTH, HEIGHT);
  const rgb = parseInt(color.slice(1), 16);
  const complete = new Float64Array(WIDTH * HEIGHT);
  const partial = new Float64Array(complete.length);
  const radius = (weights.length - 1) / 2;
  for (let i = 0; i < complete.length; i++) {
    image.data[4 * i] = rgb >> 16;
    image.data[4 * i + 1] = (rgb >> 8) & 255;
    image.data[4 * i + 2] = rgb & 255;
  }
  function accumulate(target, j, fraction) {
    const dt = data.times[j] - data.times[j - 1];
    for (const index of indices) {
      visitCells(
        data.frames[j - 1][index],
        data.frames[j][index],
        fraction,
        dt,
        (x, y, mass) => {
          for (
            let row = Math.max(0, y - radius);
            row <= Math.min(HEIGHT - 1, y + radius);
            row++
          ) {
            const weight = mass * weights[row - y + radius];
            for (
              let col = Math.max(0, x - radius);
              col <= Math.min(WIDTH - 1, x + radius);
              col++
            )
              target[row * WIDTH + col] += weight * weights[col - x + radius];
          }
        },
      );
    }
  }
  let through = 0,
    lastTime = -1;
  return (g, time, frame) => {
    if (time !== lastTime) {
      if (frame < through) {
        complete.fill(0);
        through = 0;
      }
      while (through < frame) accumulate(complete, ++through, 1);
      let density = complete;
      if (time > data.times[frame] && frame + 1 < data.times.length) {
        partial.set(complete);
        const fraction =
          (time - data.times[frame]) /
          (data.times[frame + 1] - data.times[frame]);
        accumulate(partial, frame + 1, fraction);
        density = partial;
      }
      for (let i = 0; i < density.length; i++)
        image.data[4 * i + 3] =
          255 * opacity * (1 - Math.exp(-220 * density[i]));
      ctx.putImageData(image, 0, 0);
      lastTime = time;
    }
    g.drawImage(raster, 0, 0);
  };
}

export function heatmaps(clip, data, options, selected) {
  if (!options.teamHeat && !options.playerHeat) return () => {};
  const weights = gaussian(options.bandwidth);
  const layers = [];
  for (const own of [false, true]) {
    if (!own && options.opponent === "Hide") continue;
    const indices = clip.players.flatMap((player, i) =>
      player.own === own ? [i] : [],
    );
    const add = (players) => {
      if (players.length)
        layers.push(
          heatLayer(
            data,
            players,
            own ? options.homeColor : options.awayColor,
            weights,
            options.heatOpacity,
          ),
        );
    };
    if (options.teamHeat) add(indices);
    if (options.playerHeat) add(indices.filter((i) => selected.includes(i)));
  }
  const [length, width] = clip.size;
  return (g, time, nearest) => {
    if (time <= 0) return;
    const frame = data.times[nearest] > time ? nearest - 1 : nearest;
    g.save();
    g.beginPath();
    g.rect((WIDTH - width) / 2, (HEIGHT - length) / 2, width, length);
    g.clip();
    for (const draw of layers) draw(g, time, frame);
    g.restore();
  };
}
