import React, { useEffect, useMemo, useRef, useState } from "react";
import { colors, lineNames } from "./data";
import { marker, contrastText, dash } from "./markers";
import { segmentDistance } from "./hit";
import {
  WIDTH,
  HEIGHT,
  field,
  surface,
  dot,
  indexClip,
  interpolate,
} from "./field";
import { allHistory, exposureSamples, fadedOpacity } from "./exposures";
import { heatmaps } from "./overlays";
import { trajectoryLayer } from "./trajectories";

function linePoints(group, positions, currentOrder) {
  const points = group.map((i) => positions[i]).filter(Boolean);
  return currentOrder ? points.sort((a, b) => a[0] - b[0]) : points;
}
function lines(
  g,
  groups,
  positions,
  paint,
  active,
  opacity,
  width,
  currentOrder,
  ringRadius,
  minOpacity = 0,
) {
  g.lineJoin = "round";
  g.lineCap = "round";
  g.lineWidth = width;
  groups.forEach((group, k) => {
    const points = linePoints(group, positions, currentOrder);
    const singleton =
      ringRadius > 0 && group.length === 1 && points.length === 1;
    if (!singleton && points.length < 2) return;
    g.globalAlpha = Math.max(
      minOpacity,
      opacity * (active != null && active !== k ? 0.18 : 1),
    );
    g.setLineDash(dash(groups.length, k));
    g.beginPath();
    g.strokeStyle = paint[k];
    if (singleton) g.arc(...points[0], ringRadius, 0, Math.PI * 2);
    else {
      g.moveTo(...points[0]);
      for (let j = 1; j < points.length; j++) g.lineTo(...points[j]);
    }
    g.stroke();
  });
  g.setLineDash([]);
  g.globalAlpha = 1;
}

export default function Pitch({
  clip,
  clock,
  options,
  onPlayer,
  onLine,
  activeLine,
  selected,
}) {
  const node = useRef(null),
    live = useRef([]);
  const hitRadius = useRef(2.5);
  const redraw = useRef(null);
  const pointer = useRef(null);
  const [hovered, setHovered] = useState(-1);
  const lastHover = useRef(-1);
  function updateHover(index) {
    if (index !== lastHover.current) {
      lastHover.current = index;
      setHovered(index);
    }
  }
  function nearestPlayer(target, positions) {
    if (!options.players || !target) return -1;
    let nearest = -1,
      distance = hitRadius.current;
    clip.players.forEach((p, i) => {
      if (!positions[i] || (!p.own && options.opponent === "Hide")) return;
      const d = Math.hypot(
        positions[i][0] - target[0],
        positions[i][1] - target[1],
      );
      if (d < distance) {
        nearest = i;
        distance = d;
      }
    });
    return nearest;
  }
  const data = useMemo(() => indexClip(clip), [clip]);
  const samples = useMemo(
    () => exposureSamples(data, clip.duration, options.spacingSeconds),
    [data, clip.duration, options.spacingSeconds],
  );
  const groups = useMemo(() => {
    const anchor = clip.players.map(
      (_, i) => data.frames.find((frame) => frame[i])?.[i][0] ?? Infinity,
    );
    return clip.groups.map((line) =>
      [...line].sort((a, b) => anchor[a] - anchor[b] || a - b),
    );
  }, [clip, data]);
  useEffect(() => {
    const canvas = node.current,
      g = canvas.getContext("2d", { alpha: false });
    const paint = colors(clip.groups.length);
    const shirtFont = getComputedStyle(canvas).fontFamily;
    const memberships = clip.players.map((_, i) =>
      groups.findIndex((line) => line.includes(i)),
    );
    const visible = clip.players.map(
      (p) => p.own || options.opponent !== "Hide",
    );
    const inks = clip.players.map((p) =>
      p.own ? options.homeColor : options.awayColor,
    );
    const numberInks = inks.map(contrastText);
    const order = clip.players
      .map((_, i) => i)
      .sort(
        (a, b) =>
          Number(selected.includes(a)) - Number(selected.includes(b)) ||
          Number(clip.players[a].own) - Number(clip.players[b].own),
      );
    const lineFocus = activeLine ?? (selected.length ? -1 : null);
    let radius = 1.55;
    const positions = new Array(clip.players.length + 1);
    live.current = positions;
    const drawHeat = heatmaps(clip, data, options, selected);
    let base,
      drawTrails,
      history,
      bucket = -2;

    function render(t) {
      if (!base) return;
      const idx = interpolate(data, t, positions);
      // Exposure sampling stays anchored to clip start as the cursor moves.
      const elapsed = t * clip.duration;
      const count = Math.min(
        samples.length,
        Math.ceil(elapsed / options.spacingSeconds - 1e-9),
      );
      const fade = options.exposure === "fade";
      // Refresh fading at 10 Hz; live markers still follow every playback draw.
      const tick = Math.floor(elapsed * 10 + 1e-9);
      const group = fade ? count + ":" + tick : count;
      if (bucket !== group) {
        bucket = group;
        const h = history.ctx;
        h.clearRect(0, 0, WIDTH, HEIGHT);
        if (options.exposure !== "current") {
          const start =
            fade && options.history !== allHistory
              ? Math.max(0, count - options.history)
              : 0;
          for (let j = start; j < count; j++) {
            const sample = samples[j];
            const age = Math.max(0, tick / 10 - sample.seconds);
            const relativeAge =
              (samples[count - 1].seconds - sample.seconds) / clip.duration;
            lines(
              h,
              groups,
              sample.positions,
              paint,
              lineFocus,
              fade
                ? fadedOpacity(age, options.fadeSeconds, options.opacityFloor)
                : 0.14 + 0.4 * (1 - relativeAge),
              fade ? 0.33 : 0.12 + 0.3 * (1 - relativeAge),
              options.currentOrder,
              clip.grouped ? hitRadius.current + 0.5 : 0,
              fade ? options.opacityFloor : 0,
            );
          }
        }
      }
      g.drawImage(base.node, 0, 0, WIDTH, HEIGHT);
      drawHeat(g, t, idx);
      drawTrails(g, t, idx, positions);
      if (options.exposure !== "current")
        g.drawImage(history.node, 0, 0, WIDTH, HEIGHT);
      if (options.formation)
        lines(
          g,
          groups,
          positions,
          paint,
          lineFocus,
          1,
          0.57,
          options.currentOrder,
          clip.grouped ? hitRadius.current + 0.5 : 0,
        );
      if (pointer.current)
        updateHover(nearestPlayer(pointer.current, positions));
      const frame = clip.frames[idx],
        carrier = data.carriers[idx];
      if (options.players) {
        g.font = "600 " + radius * 1.3 + "px " + shirtFont;
        g.textAlign = "center";
        g.textBaseline = "middle";
        const drawPlayer = (i) => {
          if (!visible[i] || !positions[i]) return;
          const p = clip.players[i],
            chosen = selected.includes(i),
            hot = lastHover.current === i;
          if (options.isolate && selected.length && !chosen) return;
          const muted = selected.length
            ? false
            : activeLine != null && memberships[i] !== activeLine;
          g.globalAlpha = hot || chosen ? 1 : muted ? 0.46 : 1;
          marker(g, ...positions[i], {
            r: radius,
            keeper: p.keeper,
            number: p.no,
            ink: inks[i],
            numberInk: numberInks[i],
            subtle: !p.own && options.opponent === "Fade",
            extrapolated: frame.det?.[i] === false,
            selected: chosen,
            hovered: hot,
            carrier: carrier === i,
          });
        };
        for (const i of order) if (i !== lastHover.current) drawPlayer(i);
        if (lastHover.current >= 0 && lastHover.current < clip.players.length)
          drawPlayer(lastHover.current);
        g.globalAlpha = 1;
        if (options.pressure && carrier >= 0 && positions[carrier]) {
          const defending = !clip.players[carrier].own;
          const depths = clip.players
            .flatMap((p, i) =>
              p.own === defending && positions[i]
                ? [
                    clip.size[0] / 2 +
                      (HEIGHT / 2 - positions[i][1]) * (defending ? 1 : -1),
                  ]
                : [],
            )
            .sort((a, b) => a - b);
          if (depths.length >= 5 && depths[2] >= 35)
            clip.players.forEach((p, i) => {
              if (p.own !== defending || !visible[i] || !positions[i]) return;
              const [x, y] = positions[i],
                [a, b] = positions[carrier];
              if (Math.hypot(x - a, y - b) <= 3) {
                g.strokeStyle = "#9a343e";
                g.lineWidth = 0.32;
                dot(g, x, y, 1.8, false);
              }
            });
        }
      }
      const ball = positions[clip.players.length];
      if (ball && options.ball) {
        g.fillStyle = "#ffffff";
        g.strokeStyle = "#142526";
        g.lineWidth = radius * 0.2;
        dot(g, ...ball, radius * 0.55, true);
        dot(g, ...ball, radius * 0.55, false);
        g.fillStyle = "#142526";
        dot(g, ...ball, radius * 0.19, true);
      }
    }
    function resize() {
      const width = Math.round(
        canvas.getBoundingClientRect().width * devicePixelRatio,
      );
      if (!width || (base && width === canvas.width)) return;
      radius = Math.max(1.5, (8.3 * WIDTH) / canvas.clientWidth);
      hitRadius.current = Math.max(2.5, radius * 1.12);
      canvas.width = width;
      canvas.height = Math.round((width * HEIGHT) / WIDTH);
      g.setTransform(width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
      base = surface(width, canvas.height);
      drawTrails = trajectoryLayer(
        width,
        canvas.height,
        clip,
        data,
        options,
        selected,
      );
      history = surface(width, canvas.height);
      bucket = -2;
      field(base.ctx, clip.size);
      render(clock.value);
    }
    redraw.current = () => render(clock.value);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    clock.listeners.add(render);
    return () => {
      clock.listeners.delete(render);
      observer.disconnect();
      redraw.current = null;
    };
  }, [clip, clock, data, samples, groups, options, activeLine, selected]);
  function coordinates(e) {
    const rect = node.current.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) * WIDTH) / rect.width,
      ((e.clientY - rect.top) * HEIGHT) / rect.height,
    ];
  }
  function pick(e) {
    const target = coordinates(e),
      pts = live.current,
      nearest = nearestPlayer(target, pts);
    if (options.players && nearest >= 0) {
      onPlayer(nearest);
      return;
    }
    if (options.formation)
      for (const [k, group] of groups.entries()) {
        const line = linePoints(group, pts, options.currentOrder);
        if (
          (clip.grouped &&
            group.length === 1 &&
            line.length &&
            Math.hypot(target[0] - line[0][0], target[1] - line[0][1]) <=
              hitRadius.current + 1.8) ||
          line.some(
            (p, j) => j > 0 && segmentDistance(line[j - 1], p, target) < 1.3,
          )
        ) {
          onLine(activeLine === k ? null : k);
          return;
        }
      }
  }
  const player = clip.players[hovered];
  const line = groups.findIndex((g) => g.includes(hovered));
  return (
    <>
      <canvas
        ref={node}
        className="pitch"
        aria-label={clip.team + " attacking upward"}
        onPointerMove={(e) => {
          pointer.current = coordinates(e);
          updateHover(nearestPlayer(pointer.current, live.current));
          redraw.current?.();
        }}
        onPointerLeave={() => {
          pointer.current = null;
          updateHover(-1);
          redraw.current?.();
        }}
        onClick={pick}
      />
      {player &&
        options.players &&
        (player.own || options.opponent !== "Hide") && (
          <div role="tooltip" className="player-tip">
            <strong>
              #{player.no ?? "—"} {player.name || player.team}
            </strong>
            <span>
              {player.role || "Role unavailable"} ·{" "}
              {line >= 0
                ? lineNames(clip.groups.length)[line]
                : "Outside focal lines"}
            </span>
          </div>
        )}
    </>
  );
}
