import React, { useMemo, useRef } from "react";
import { clock } from "./data";
import { geometry } from "./Metrics";
import Card from "./Card";

export const speeds = [0.25, 0.5, 1, 1.5, 2, 3, 4];
export function recommendations(anchor, rows, unavailable) {
  if (!anchor) return [];
  return rows
    .filter(
      (r) =>
        r.matchKey === anchor.matchKey &&
        r.id !== anchor.id &&
        !unavailable?.includes(r.id),
    )
    .map((row) => {
      const same = row.label === anchor.label;
      const rank =
        same && row.team === anchor.team && row.half !== anchor.half
          ? 0
          : same && row.team !== anchor.team
            ? 1
            : 2;
      return {
        row,
        rank,
        reason: [
          "Same team and phase in the other half",
          "Opponent in the same phase",
          "Closest available duration",
        ][rank],
      };
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        Math.abs(a.row.duration - anchor.duration) -
          Math.abs(b.row.duration - anchor.duration) ||
        a.row.start - b.row.start,
    );
}
export function CompareSlot({ items, pick, pro }) {
  const dialog = useRef(null);
  const first = items[0];
  return (
    <div className="compare-empty">
      <div>
        <h2>Add a comparison</h2>
        {first && (
          <>
            <p>
              {first.row.team} · {first.row.label}
            </p>
            <small>
              H{first.row.half} {clock(first.row.start)} · {first.reason}
            </small>
          </>
        )}
        <button
          disabled={!first}
          onClick={() => (pro ? dialog.current.showModal() : pick(first.row))}
        >
          + Add comparison
        </button>
        {!first && <small>No second clip in this fixture.</small>}
      </div>
      <dialog ref={dialog} className="clip-picker">
        <div className="surface-head">
          <h2>Compare clips</h2>
          <button onClick={() => dialog.current.close()}>Close</button>
        </div>
        {items.map(({ row, reason }) => (
          <button
            key={row.id}
            className="pick-row"
            onClick={() => {
              dialog.current.close();
              pick(row);
            }}
          >
            <strong>
              {row.team} · {row.label}
            </strong>
            <span>
              H{row.half} {clock(row.start)} · {row.duration.toFixed(1)} s
            </span>
            <small>{reason}</small>
          </button>
        ))}
      </dialog>
    </div>
  );
}
function laneData(c) {
  const marks = c.events.map((e) => ({
    t: (e.f - c.startFrame) / c.hz,
    text: e.type,
  }));
  const hasPass = c.events.some((e) => /pass/i.test(e.type));
  const teams = new Map(c.players.map((p) => [p.id, p.team]));
  const paths = [];
  let line = "",
    previous,
    biggest = 0,
    turn;
  for (const f of c.frames) {
    const t = (f.id - c.startFrame) / c.hz;
    if (f.b)
      line +=
        (line ? " L" : "M") +
        (100 * t) / c.duration +
        "," +
        (20 - (34 * f.b[0]) / c.size[0]);
    else if (line) {
      paths.push(line);
      line = "";
    }
    if (previous) {
      if (
        !hasPass &&
        f.carrier &&
        previous.carrier &&
        f.carrier !== previous.carrier &&
        teams.get(f.carrier) &&
        teams.get(f.carrier) === teams.get(previous.carrier)
      ) {
        marks.push({ t, text: "Possible pass · inferred from carrier change" });
      }
      for (const field of ["possession", "carrier"])
        if (f[field] && previous[field] && f[field] !== previous[field])
          marks.push({
            t,
            text:
              field === "carrier"
                ? "Carrier change" + (f.estimated ? " · inferred" : "")
                : "Possession change",
          });
      const players = c.groups[0].filter((i) => f.p[i] && previous.p[i]);
      const shift = Math.abs(
        players.reduce((sum, i) => sum + f.p[i][0] - previous.p[i][0], 0) /
          players.length,
      );
      if (shift > biggest) {
        biggest = shift;
        turn = t;
      }
    }
    previous = f;
  }
  if (line) paths.push(line);
  if (turn != null)
    marks.push({ t: turn, text: "Largest back-line step · inferred" });
  if (c.anchor) marks.push({ t: c.anchor.t, text: "Recovery" });
  return { paths, marks };
}
function Lane({ clip, span, cursor, seek, pro, color, side, phases }) {
  const data = useMemo(() => laneData(clip), [clip]);
  const local = Math.min(1, cursor / span);
  return (
    <div className="lane">
      <b>{side}</b>
      <div>
        <div className="lane-meta">
          <span>{clip.label}</span>
          <span>
            H{clip.half} {clock(clip.start + local * clip.duration)} ·{" "}
            {clip.duration.toFixed(1)} s
          </span>
        </div>
        <div className="lane-rail">
          <div
            className="lane-active"
            style={{ width: span * 100 + "%", color }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              seek((span * (e.clientX - r.left)) / r.width);
            }}
          >
            <svg
              viewBox="0 0 100 40"
              preserveAspectRatio="none"
              aria-label="Ball progression toward the attacking goal"
            >
              {data.paths.map((p, i) => (
                <path
                  key={i}
                  d={p}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {pro &&
              phases &&
              !clip.anchor &&
              clip.phases.map((phase, i) => (
                <span
                  key={i}
                  className="phase-span"
                  style={{
                    left:
                      Math.max(
                        0,
                        (phase.a - clip.startFrame) /
                          (clip.endFrame - clip.startFrame),
                      ) *
                        100 +
                      "%",
                    width:
                      ((Math.min(phase.b, clip.endFrame) -
                        Math.max(phase.a, clip.startFrame)) /
                        (clip.endFrame - clip.startFrame)) *
                        100 +
                      "%",
                    background:
                      phase.team === clip.team ? "#477855" : "#786889",
                  }}
                  title={phase.name + " · " + (phase.team || clip.team)}
                />
              ))}
            {pro &&
              data.marks.map(({ t, text }, i) => (
                <i
                  key={i}
                  className={
                    "lane-mark" +
                    (text.includes("Largest")
                      ? " turning-point"
                      : /shot/i.test(text)
                        ? " shot-mark"
                        : "")
                  }
                  style={{ left: (100 * t) / clip.duration + "%" }}
                  title={clock(clip.start + t) + " · " + text}
                />
              ))}
            {clip.anchor && (
              <b
                className="anchor-mark"
                title={clip.anchor.kind + " · " + clip.team}
              >
                0
              </b>
            )}
            <i className="cursor-mark" style={{ left: local * 100 + "%" }} />
          </div>
        </div>
      </div>
    </div>
  );
}
export function Transport({
  clips,
  spans,
  cursor,
  seek,
  pro,
  colors,
  playing,
  toggle,
  speed,
  setSpeed,
  duration,
  recovery,
  percent,
  phases,
}) {
  const first = clips[0];
  function step(direction) {
    if (!first) return;
    const times = clips
      .flatMap((c, i) =>
        c
          ? c.frames.map(
              (f) =>
                ((f.id - c.startFrame) / (c.endFrame - c.startFrame)) *
                spans[i],
            )
          : [],
      )
      .sort((a, b) => a - b);
    seek(
      direction < 0
        ? (times.findLast((t) => t < cursor - 1e-6) ?? 0)
        : (times.find((t) => t > cursor + 1e-6) ?? 1),
    );
  }
  return (
    <Card title="Timeline" className="time studio-time">
      <div className="transport">
        <button disabled={playing || !first} onClick={toggle}>
          Play
        </button>
        <button disabled={!playing} onClick={toggle}>
          Pause
        </button>
        {pro && (
          <>
            <button aria-label="Previous frame" onClick={() => step(-1)}>
              ‹
            </button>
            <button aria-label="Next frame" onClick={() => step(1)}>
              ›
            </button>
            <label>
              Speed{" "}
              <input
                type="range"
                aria-label="Playback speed"
                min="0"
                max={speeds.length - 1}
                value={speeds.indexOf(speed)}
                onChange={(e) => setSpeed(speeds[e.target.value])}
              />
              {speed}×
            </label>
          </>
        )}
        <output>
          {percent
            ? Math.round(cursor * 100) + "%"
            : (cursor * duration - (recovery ? 5 : 0)).toFixed(1) + " s"}
        </output>
      </div>
      {clips.map((c, i) =>
        !c ? (
          <div key={i} className="lane-skeleton" aria-hidden="true" />
        ) : (
          <Lane
            key={i}
            clip={c}
            span={spans[i]}
            side={i ? "B" : "A"}
            {...{ cursor, seek, pro, phases }}
            color={colors[i]}
          />
        ),
      )}
      <div className="axis-labels">
        <span>{recovery ? "−5 s" : percent ? "0%" : "0 s"}</span>
        <span>
          {recovery ? "+15 s" : percent ? "100%" : duration.toFixed(1) + " s"}
        </span>
      </div>
      <input
        type="range"
        aria-label="Shared time"
        min="0"
        max="1"
        step="any"
        value={cursor}
        onChange={(e) => seek(+e.target.value)}
      />
    </Card>
  );
}
const names = ["Line height", "Line width", "Compactness", "Spacing"];
const help = [
  "Mean distance of the focused line from its own goal",
  "Distance between its widest players",
  "Spread around the outfield center. Smaller is tighter.",
  "Distance to the next line center",
];
export function Measures({
  clips,
  spans,
  colors,
  cursor,
  seek,
  pro,
  more,
  focus,
  delta,
}) {
  const series = useMemo(
    () =>
      clips.map((c, i) =>
        c?.frames.map((f) =>
          geometry(f, c).map(
            (vs, m) => vs[Math.min(focus[i] ?? 0, vs.length - 1)],
          ),
        ),
      ),
    [clips[0], clips[1], focus[0], focus[1]],
  );
  function value(i, m, t) {
    const vs = series[i];
    if (!vs || t > spans[i] + 1e-8) return NaN;
    const j = Math.min(
      vs.length - 1,
      Math.round((t / spans[i]) * (vs.length - 1)),
    );
    return (
      vs[j][m] -
      (delta && clips[i].anchor ? vs[clips[i].anchor.t * clips[i].hz][m] : 0)
    );
  }
  const diff = value(0, 0, cursor) - value(1, 0, cursor),
    height = value(0, 0, cursor);
  const summary = Number.isFinite(diff)
    ? Math.abs(diff) < 0.05
      ? "Both lines are level."
      : `The line on pitch A is ${Math.abs(diff).toFixed(1)} m ${diff > 0 ? "higher" : "deeper"} than on B.`
    : Number.isFinite(height)
      ? `The line on pitch A sits ${height.toFixed(1)} m from its goal.`
      : "No line height at this moment.";
  return (
    <Card
      title="Shape metrics"
      id="metrics"
      actions={!pro && <button onClick={more}>More detail</button>}
    >
      <p className="difference">
        {delta ? "Change since recovery. " : null}
        {delta
          ? "Values are relative to the moment the ball was won."
          : summary}
      </p>
      <div className="metric-grid">
        {names.slice(0, pro ? 4 : 3).map((name, m) => {
          const samples = Array.from({ length: 101 }, (_, j) => [
            value(0, m, j / 100),
            value(1, m, j / 100),
          ]);
          const numbers = samples.flat().filter(Number.isFinite),
            lo = Math.min(0, ...numbers),
            hi = Math.max(lo + 1, ...numbers);
          const y = (v) => 48 - (44 * (v - lo)) / (hi - lo);
          return (
            <div className="metric-cell" key={name} title={help[m]}>
              <h3>{name}</h3>
              <div className="readings">
                {clips.map((c, i) => (
                  <strong key={i} style={{ color: colors[i] }}>
                    <small>{i ? "B" : "A"}</small>{" "}
                    {Number.isFinite(value(i, m, cursor))
                      ? value(i, m, cursor).toFixed(1)
                      : "—"}
                    <small> m</small>
                  </strong>
                ))}
              </div>
              {pro && (
                <svg
                  aria-label={name + " comparison"}
                  viewBox="0 0 100 52"
                  preserveAspectRatio="none"
                  onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    seek(
                      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
                    );
                  }}
                >
                  {samples.slice(1).map(
                    ([a, b], j) =>
                      [a, b, ...samples[j]].every(Number.isFinite) && (
                        <polygon
                          key={j}
                          points={[
                            [j, y(samples[j][0])],
                            [j + 1, y(a)],
                            [j + 1, y(b)],
                            [j, y(samples[j][1])],
                          ].join(" ")}
                          fill="#dce7df"
                        />
                      ),
                  )}
                  {clips.map((c, i) => (
                    <path
                      key={i}
                      d={samples
                        .map((s, j) =>
                          Number.isFinite(s[i])
                            ? (j && Number.isFinite(samples[j - 1][i])
                                ? "L"
                                : "M") +
                              j +
                              "," +
                              y(s[i])
                            : "",
                        )
                        .join(" ")}
                      stroke={colors[i]}
                      fill="none"
                      strokeDasharray={i ? "4 2" : undefined}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  <line
                    x1={cursor * 100}
                    x2={cursor * 100}
                    y2="52"
                    stroke="#455"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
