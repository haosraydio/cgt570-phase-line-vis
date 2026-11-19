import React, { useEffect, useMemo, useRef, useState } from "react";
import { colors, lineNames } from "./data";
import { segmentDistance } from "./hit";
import {
  WIDTH,
  HEIGHT,
  field,
  grass,
  surface,
  dot,
  indexClip,
  interpolate,
} from "./field";
import { overlays } from "./overlays";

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
) {
  g.lineJoin = "round";
  g.lineCap = "round";
  g.lineWidth = width;
  groups.forEach((group, k) => {
    const points = linePoints(group, positions, currentOrder);
    if (points.length < 2) return;
    g.globalAlpha = opacity * (active != null && active !== k ? 0.18 : 1);
    g.beginPath();
    g.strokeStyle = paint[k];
    g.moveTo(...points[0]);
    for (let j = 1; j < points.length; j++) g.lineTo(...points[j]);
    g.stroke();
  });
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
      distance = 2.5;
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
  const groups = useMemo(() => {
    const anchor = clip.players.map(
      (_, i) => data.frames.find((frame) => frame[i])?.[i][0] ?? Infinity,
    );
    return clip.lines[options.count].map((line) =>
      [...line].sort((a, b) => anchor[a] - anchor[b] || a - b),
    );
  }, [clip, data, options.count]);
  useEffect(() => {
    const canvas = node.current,
      g = canvas.getContext("2d", { alpha: false });
    const paint = colors(options.count);
    const memberships = clip.players.map((_, i) =>
      groups.findIndex((line) => line.includes(i)),
    );
    const visible = clip.players.map(
      (p) => p.own || options.opponent !== "Hide",
    );
    const positions = new Array(clip.players.length + 1);
    live.current = positions;
    let base,
      history,
      bucket = -2;

    function render(t) {
      if (!base) return;
      const idx = interpolate(data, t, positions);
      // Exposure sampling stays anchored to clip start as the cursor moves.
      const last = Math.min(
        data.times.length - 1,
        idx - (data.times[idx] >= t ? 1 : 0),
      );
      const group = Math.floor(last / options.interval);
      if (bucket !== group) {
        bucket = group;
        const h = history.ctx;
        h.clearRect(0, 0, WIDTH, HEIGHT);
        if (options.exposure !== "current") {
          const persistent = options.exposure === "persist";
          for (
            let j = persistent ? 0 : Math.max(0, group - options.history + 1);
            j <= group;
            j++
          ) {
            const sample = j * options.interval;
            const age =
              data.times[group * options.interval] - data.times[sample];
            lines(
              h,
              groups,
              data.frames[sample],
              paint,
              activeLine,
              persistent
                ? 0.14 + 0.4 * (1 - age)
                : 0.48 * Math.exp(-age * options.decay),
              persistent ? 0.12 + 0.3 * (1 - age) : 0.33,
              options.currentOrder,
            );
          }
        }
      }
      g.drawImage(base.node, 0, 0, WIDTH, HEIGHT);
      if (options.exposure !== "current")
        g.drawImage(history.node, 0, 0, WIDTH, HEIGHT);
      if (options.formation)
        lines(
          g,
          groups,
          positions,
          paint,
          activeLine,
          1,
          0.57,
          options.currentOrder,
        );
      if (pointer.current)
        updateHover(nearestPlayer(pointer.current, positions));
      const frame = clip.frames[idx],
        carrier = data.carriers[idx];
      if (options.players) {
        clip.players.forEach((p, i) => {
          if (!visible[i] || !positions[i]) return;
          const [x, y] = positions[i];
          g.fillStyle = p.own ? paint[memberships[i]] || "#293d35" : "#607969";
          g.globalAlpha = p.own ? 1 : 0.62;
          dot(g, x, y, p.own ? 0.88 : 0.6, true);
          if (frame.det?.[i] === false) {
            g.fillStyle = grass;
            dot(g, x, y, 0.43, true);
          }
          if (selected.includes(i)) {
            g.strokeStyle = p.own ? options.homeColor : options.awayColor;
            g.lineWidth = 0.28;
            dot(g, x, y, 1.52, false);
          }
        });
        g.globalAlpha = 1;
        if (carrier >= 0 && visible[carrier] && positions[carrier]) {
          g.strokeStyle = "#253a30";
          g.lineWidth = 0.22;
          dot(g, ...positions[carrier], 1.25, false);
        }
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
        g.fillStyle = "#232f2c";
        g.strokeStyle = "#fff";
        g.lineWidth = 0.3;
        dot(g, ...ball, 0.82, true);
        dot(g, ...ball, 0.82, false);
      }
    }
    function resize() {
      const width = Math.round(
        canvas.clientWidth * Math.min(devicePixelRatio, 2),
      );
      if (!width || (base && width === canvas.width)) return;
      canvas.width = width;
      canvas.height = Math.round((width * HEIGHT) / WIDTH);
      g.setTransform(width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
      base = surface(width, canvas.height);
      history = surface(width, canvas.height);
      bucket = -2;
      field(base.ctx, clip.size);
      overlays(base.ctx, clip, data, options, selected);
      render(clock.value);
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    clock.listeners.add(render);
    return () => {
      clock.listeners.delete(render);
      observer.disconnect();
    };
  }, [clip, clock, data, groups, options, activeLine, selected]);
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
        }}
        onPointerLeave={() => {
          pointer.current = null;
          updateHover(-1);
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
                ? lineNames(options.count)[line]
                : "Outside focal lines"}
            </span>
          </div>
        )}
    </>
  );
}
