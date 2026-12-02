import { WIDTH, HEIGHT } from "./field";

function rasterHeat(g, data, indices, color, sigma, opacity) {
  if (!indices.length || !opacity) return;
  const bins = new Float32Array(WIDTH * HEIGHT);
  for (let f = 0; f < data.frames.length; f++) {
    // Trapezoidal residence weights give both clip durations the same normalized scale.
    const weight =
      ((data.times[f + 1] ?? data.times[f]) -
        (data.times[f - 1] ?? data.times[f])) *
      0.5;
    for (const i of indices) {
      const point = data.frames[f][i];
      if (!point) continue;
      const x = Math.floor(point[0]),
        y = Math.floor(point[1]);
      if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT)
        bins[y * WIDTH + x] += weight;
    }
  }
  const radius = Math.ceil(3 * sigma),
    kernel = Array.from({ length: radius * 2 + 1 }, (_, i) =>
      Math.exp(-0.5 * ((i - radius) / sigma) ** 2),
    );
  const sum = kernel.reduce((a, b) => a + b, 0);
  const smooth = new Float32Array(bins.length);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      let value = 0;
      for (
        let j = Math.max(0, x - radius);
        j <= Math.min(WIDTH - 1, x + radius);
        j++
      )
        value += kernel[j - x + radius] * bins[y * WIDTH + j];
      smooth[y * WIDTH + x] = value / sum;
    }
  const raster = document.createElement("canvas");
  raster.width = WIDTH;
  raster.height = HEIGHT;
  const ctx = raster.getContext("2d"),
    image = ctx.createImageData(WIDTH, HEIGHT),
    rgb = parseInt(color.slice(1), 16);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      let value = 0;
      for (
        let j = Math.max(0, y - radius);
        j <= Math.min(HEIGHT - 1, y + radius);
        j++
      )
        value += kernel[j - y + radius] * smooth[j * WIDTH + x];
      const k = 4 * (y * WIDTH + x);
      image.data[k] = rgb >> 16;
      image.data[k + 1] = (rgb >> 8) & 255;
      image.data[k + 2] = rgb & 255;
      image.data[k + 3] = Math.round(
        255 * opacity * (1 - Math.exp((-220 * value) / sum)),
      );
    }
  ctx.putImageData(image, 0, 0);
  g.drawImage(raster, 0, 0);
}
function trajectory(g, data, index, color, width, fade, strength) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  for (let j = 1; j < data.frames.length; j++) {
    const a = data.frames[j - 1][index],
      b = data.frames[j][index];
    if (!a || !b) continue;
    g.globalAlpha = strength * (fade ? 0.12 + 0.88 * data.times[j] : 1);
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
  }
  g.globalAlpha = 1;
}
export function overlays(g, clip, data, options, selected) {
  const [length, width] = clip.size,
    own = [],
    away = [];
  clip.players.forEach((p, i) => {
    if (p.own) own.push(i);
    else if (options.opponent !== "Hide") away.push(i);
  });
  g.save();
  g.beginPath();
  g.rect((WIDTH - width) / 2, (HEIGHT - length) / 2, width, length);
  g.clip();
  for (const [indices, color] of [
    [away, options.awayColor],
    [own, options.homeColor],
  ]) {
    if (options.teamHeat)
      rasterHeat(
        g,
        data,
        indices,
        color,
        options.bandwidth,
        options.heatOpacity,
      );
    const chosen = indices.filter((i) => selected.includes(i));
    if (options.playerHeat)
      rasterHeat(
        g,
        data,
        chosen,
        color,
        options.bandwidth,
        options.heatOpacity,
      );
    if (options.trails)
      for (const i of options.selectedOnly ? chosen : indices)
        trajectory(
          g,
          data,
          i,
          color,
          options.trailWidth,
          options.fadeTrail,
          clip.players[i].own ? 0.8 : 0.46,
        );
  }
  if (options.ballTrail) {
    const i = clip.players.length;
    if (options.ballHighlight)
      trajectory(
        g,
        data,
        i,
        "#ffffff",
        options.trailWidth + 1,
        options.fadeTrail,
        0.95,
      );
    trajectory(
      g,
      data,
      i,
      options.ballHighlight ? "#602b91" : "#34483f",
      options.trailWidth + 0.18,
      options.fadeTrail,
      0.95,
    );
  }
  g.restore();
}
