import React, { useEffect, useRef } from "react";
import { colors } from "./data";
import { segmentDistance } from "./hit";

// The same isotropic metric projection drives field markings, data and hit testing.
export function project([x, y]) {
  return [38 - y, 57 - x];
}
export default function Pitch({
  clip,
  cursor,
  options,
  onPlayer,
  onLine,
  activeLine,
}) {
  const canvas = useRef(null);
  const index = Math.round(cursor * (clip.frames.length - 1));
  useEffect(() => {
    const node = canvas.current;
    function draw() {
      const width = Math.round(node.clientWidth * devicePixelRatio);
      if (!width) return;
      node.width = width;
      node.height = Math.round((width * 114) / 76);
      const g = node.getContext("2d");
      g.setTransform(width / 76, 0, 0, width / 76, 0, 0);
      const [length, w] = clip.size;
      const x = 38 - w / 2,
        y = 57 - length / 2;
      g.fillStyle = "#f3f5ee";
      g.fillRect(x, y, w, length);
      g.strokeStyle = "#b5bfae";
      g.lineWidth = 0.19;
      g.strokeRect(x, y, w, length);
      function stroke(points) {
        if (!points.length) return;
        g.beginPath();
        points.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
        g.stroke();
      }
      stroke([
        [x, 57],
        [x + w, 57],
      ]);
      function circle(a, b, r, fill = false) {
        g.beginPath();
        g.arc(a, b, r, 0, 2 * Math.PI);
        fill ? g.fill() : g.stroke();
      }
      circle(38, 57, 9.15);
      for (const dir of [1, -1]) {
        const edge = 57 - (dir * length) / 2;
        for (const [box, depth] of [
          [40.32, 16.5],
          [18.32, 5.5],
          [7.32, -1.4],
        ]) {
          g.strokeRect(38 - box / 2, edge, box, dir * depth);
        }
        g.fillStyle = "#b5bfae";
        circle(38, edge + dir * 11, 0.25, true);
      }
      const paint = colors(options.count),
        groups = clip.lines[options.count];
      const stride = options.interval;
      function formation(n, current) {
        const frame = clip.frames[n];
        groups.forEach((group, k) => {
          const points = group
            .map((i) => frame.p[i])
            .filter(Boolean)
            .sort((a, b) => b[1] - a[1])
            .map(project);
          g.globalAlpha =
            (activeLine != null && activeLine !== k ? 0.2 : 1) *
            (current ? 1 : 0.5 * Math.exp((-(index - n) / 50) * options.decay));
          g.strokeStyle = paint[k];
          g.lineWidth = current ? 0.62 : 0.35;
          g.lineJoin = "round";
          stroke(points);
        });
      }
      for (
        let n = Math.max(index % stride, index - options.history * stride);
        n < index;
        n += stride
      )
        formation(n, false);
      formation(index, true);
      g.globalAlpha = 1;
      const f = clip.frames[index];
      if (options.players)
        f.p.forEach((p, i) => {
          if (!p || (!clip.players[i].own && options.opponent === "Hide"))
            return;
          const [a, b] = project(p),
            k = groups.findIndex((group) => group.includes(i));
          g.fillStyle = clip.players[i].own ? paint[k] || "#394a43" : "#aeb4a9";
          g.globalAlpha = clip.players[i].own ? 1 : 0.55;
          circle(a, b, clip.players[i].own ? 0.9 : 0.63, true);
          if (f.det && f.det[i] === false) {
            g.fillStyle = "#f3f5ee";
            circle(a, b, 0.47, true);
          }
        });
      g.globalAlpha = 1;
      const carrier = clip.players.findIndex((p) => p.id === f.carrier);
      if (carrier >= 0 && f.p[carrier] && options.players) {
        const [a, b] = project(f.p[carrier]);
        g.strokeStyle = "#37423b";
        g.lineWidth = 0.23;
        if (clip.players[carrier].own || options.opponent !== "Hide")
          circle(a, b, 1.38);
        if (options.pressure) {
          const defendersAreFocal = !clip.players[carrier].own;
          const depths = f.p
            .flatMap((p, i) =>
              p && clip.players[i].own === defendersAreFocal
                ? [length / 2 + p[0] * (defendersAreFocal ? 1 : -1)]
                : [],
            )
            .sort((a, b) => a - b);
          // Median of the three deepest outfielders after excluding the deepest player.
          const advanced = depths.length >= 5 && depths[2] >= 35;
          if (advanced)
            f.p.forEach((p, i) => {
              if (
                !p ||
                clip.players[i].own === clip.players[carrier].own ||
                Math.hypot(p[0] - f.p[carrier][0], p[1] - f.p[carrier][1]) > 3
              )
                return;
              if (!clip.players[i].own && options.opponent === "Hide") return;
              const [x, y] = project(p);
              g.strokeStyle = "#973f36";
              g.lineWidth = 0.36;
              circle(x, y, 1.75);
            });
        }
      }
      if (f.b && options.ball) {
        const [a, b] = project(f.b);
        g.fillStyle = "#202c25";
        g.strokeStyle = "white";
        g.lineWidth = 0.34;
        circle(a, b, 0.78, true);
        circle(a, b, 0.78);
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(node);
    draw();
    return () => observer.disconnect();
  }, [clip, index, options, activeLine]);
  function pick(e) {
    if (!onPlayer) return;
    const box = canvas.current.getBoundingClientRect();
    const a = ((e.clientX - box.left) * 76) / box.width,
      b = ((e.clientY - box.top) * 114) / box.height;
    let nearest = null,
      distance = 2.5;
    clip.frames[index].p.forEach((p, i) => {
      if (!p || (!clip.players[i].own && options.opponent === "Hide")) return;
      const [x, y] = project(p),
        d = Math.hypot(a - x, b - y);
      if (d < distance) {
        nearest = i;
        distance = d;
      }
    });
    if (options.players && nearest !== null) {
      onPlayer(nearest);
      return;
    }
    for (const [k, line] of clip.lines[options.count].entries()) {
      const points = line
        .map((i) => clip.frames[index].p[i])
        .filter(Boolean)
        .sort((p, q) => p[1] - q[1])
        .map(project);
      if (
        points.some(
          (q, j) => j > 0 && segmentDistance(points[j - 1], q, [a, b]) < 1.3,
        )
      ) {
        onLine(k === activeLine ? null : k);
        return;
      }
    }
  }
  return (
    <canvas
      ref={canvas}
      className="pitch"
      aria-label={clip.team + " attacking upward"}
      onClick={pick}
    />
  );
}
