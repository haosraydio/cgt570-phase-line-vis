import { fadedOpacity } from "./exposures.js";
import { WIDTH, HEIGHT, surface } from "./field.js";

export function trailStyles(clip, options, selected) {
  const styles = [];
  if (options.trails) {
    for (const own of [false, true]) {
      if (!own && options.opponent === "Hide") continue;
      const indices = clip.players.flatMap((player, i) =>
        player.own === own && (!options.selectedOnly || selected.includes(i))
          ? [i]
          : [],
      );
      styles.push({
        indices,
        ink: own ? options.homeColor : options.awayColor,
        width: options.trailWidth,
        alpha: own ? 0.54 : 0.32,
      });
    }
  }
  if (options.ballTrail) {
    const indices = [clip.players.length];
    if (options.ballHighlight)
      styles.push({
        indices,
        ink: "#ffffff",
        width: options.trailWidth + 0.7,
        alpha: 0.76,
      });
    styles.push({
      indices,
      ink: options.ballHighlight ? "#602b91" : "#34483f",
      width: options.trailWidth + 0.18,
      alpha: 0.86,
    });
  }
  return styles;
}

// Batch equal-opacity segments. A missing endpoint leaves a gap.
export function drawTrailSegments(
  ctx,
  data,
  styles,
  first,
  last,
  now,
  duration,
  options,
  tip,
) {
  for (const { indices, ink, width, alpha } of styles) {
    if (!indices.length) continue;
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    let previous = -1;
    for (let j = first; j <= last; j++) {
      const age = tip ? 0 : Math.max(0, now - data.times[j] * duration);
      const opacity = options.fadeTrail
        ? fadedOpacity(
            age,
            options.fadeSeconds,
            Math.min(options.opacityFloor, alpha),
            alpha,
          )
        : alpha;
      const bucket = Math.ceil(opacity * 100);
      if (bucket !== previous) {
        if (previous >= 0) ctx.stroke();
        ctx.beginPath();
        ctx.globalAlpha = bucket / 100;
        previous = bucket;
      }
      const from = data.frames[j - 1],
        to = tip ?? data.frames[j];
      for (const i of indices) {
        if (!from[i] || !to[i]) continue;
        ctx.moveTo(...from[i]);
        ctx.lineTo(...to[i]);
      }
    }
    if (previous >= 0) ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function trajectoryLayer(width, height, clip, data, options, selected) {
  const styles = trailStyles(clip, options, selected);
  if (!styles.length) return () => {};
  const cache = surface(width, height);
  const [length, breadth] = clip.size;
  let cachedFrame = -1,
    cachedTick = -1;
  return (ctx, time, nearest, positions) => {
    if (time <= 0) return;
    const frame = data.times[nearest] > time ? nearest - 1 : nearest;
    const elapsed = time * clip.duration;
    const tick = options.fadeTrail ? Math.floor(elapsed * 10) : 0;
    if (frame !== cachedFrame || tick !== cachedTick) {
      cache.ctx.clearRect(0, 0, WIDTH, HEIGHT);
      drawTrailSegments(
        cache.ctx,
        data,
        styles,
        1,
        frame,
        tick / 10,
        clip.duration,
        options,
      );
      cachedFrame = frame;
      cachedTick = tick;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect((WIDTH - breadth) / 2, (HEIGHT - length) / 2, breadth, length);
    ctx.clip();
    ctx.drawImage(cache.node, 0, 0, WIDTH, HEIGHT);
    if (time > data.times[frame] && frame + 1 < data.frames.length)
      drawTrailSegments(
        ctx,
        data,
        styles,
        frame + 1,
        frame + 1,
        elapsed,
        clip.duration,
        options,
        positions,
      );
    ctx.restore();
  };
}
