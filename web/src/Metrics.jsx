import { dash } from "./markers";
import React from "react";
import { scaleLinear } from "d3-scale";
import { colors } from "./data";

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
const measures = [
  ["Line height", "Average distance of the line’s tracked players from their own goal line. Higher means farther upfield.", 110],
  ["Line width", "Distance across the pitch between the line’s widest two players. Larger values mean a wider line.", 72],
  ["Compactness", "Typical distance from the team center, measured as the root mean square for all grouped outfield players. Smaller means tighter.", 55],
  ["Line spacing", "Difference in average depth between neighboring lines. Larger values leave more space between units. A negative gap means their centers have crossed.", 65],
];
export function scrub(e, update) {
  const rect = e.currentTarget.getBoundingClientRect();
  update(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
}
export default function Metrics({
  clip,
  activeLine,
  cursor,
  setCursor,
  subdued = false,
  changeSinceEvent = false,
}) {
  const values = React.useMemo(() => {
    const series = clip.frames.map((f) => geometry(f, clip));
    if (!changeSinceEvent) return series;
    const reference = series[clip.anchor.t * clip.hz];
    return series.map((row) =>
      row.map((lines, m) => lines.map((v, i) => v - reference[m][i])),
    );
  }, [clip, changeSinceEvent]);
  const row = Math.round(cursor * (values.length - 1)),
    paint = colors(clip.groups.length);
  const x = scaleLinear()
    .domain([0, values.length - 1])
    .range([0, 200]);
  return (
    <div className="charts">
      {measures.map(([name, meaning, max], m) => {
        const focus = Math.min(activeLine ?? 0, values[row][m].length - 1);
        const description = meaning + (m === 2 ? "" : " The readout follows the selected line, starting with the back line or its first gap.") +
          (changeSinceEvent ? " Δ measures change from the recovery at zero seconds." : "");
        const y = scaleLinear()
          .domain([changeSinceEvent ? -max : 0, max])
          .range([33, 2])
          .clamp(true);
        return (
          <div className="chart" key={name} tabIndex={0} title={description} aria-description={description}>
            <div>
              <span>{changeSinceEvent ? "Δ " + name : name}</span>
              <output>
                {Number.isFinite(values[row][m][focus])
                  ? values[row][m][focus].toFixed(1) + " m"
                  : "Unavailable"}
              </output>
            </div>
            <svg
              viewBox="0 0 200 35"
              preserveAspectRatio="none"
              role="img"
              aria-label={
                name +
                (clip.anchor
                  ? " in seconds from recovery"
                  : " over normalized time")
              }
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                scrub(e, setCursor);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) scrub(e, setCursor);
              }}
            >
              {[0, 0.5, 1].map((frac) => (
                <line
                  key={frac}
                  x1="0"
                  x2="200"
                  y1={y((changeSinceEvent ? 2 * frac - 1 : frac) * max)}
                  y2={y((changeSinceEvent ? 2 * frac - 1 : frac) * max)}
                  stroke="#e4ebeb"
                  strokeWidth=".6"
                />
              ))}
              {clip.anchor && (
                <line x1="50" x2="50" y1="0" y2="35" stroke="#477855" />
              )}
              {values[0][m].map((_, k) => (
                <path
                  key={k}
                  d={values
                    .map((v, i) =>
                      Number.isFinite(v[m][k])
                        ? (i && Number.isFinite(values[i - 1][m][k])
                            ? "L"
                            : "M") +
                          x(i) +
                          "," +
                          y(v[m][k])
                        : "",
                    )
                    .join(" ")}
                  fill="none"
                  stroke={m === 2 ? "#46554b" : paint[k]}
                  strokeDasharray={
                    m === 2 ? undefined : dash(clip.groups.length, k).join(" ")
                  }
                  opacity={
                    subdued
                      ? 0.35
                      : activeLine == null || k === focus
                        ? 1
                        : 0.22
                  }
                  strokeWidth={k === focus ? 1.7 : 1.1}
                />
              ))}
              <line
                x1={cursor * 200}
                x2={cursor * 200}
                y1="0"
                y2="35"
                stroke="#464840"
                strokeDasharray="2 2"
              />
            </svg>
          </div>
        );
      })}
    </div>
  );
}
