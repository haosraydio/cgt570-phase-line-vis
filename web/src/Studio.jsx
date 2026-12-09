import React, { useMemo } from "react";
import { clock, lineNames } from "./data";
import "./charts.css";
import {
  Button,
  Chip,
  IconButton,
  Legend,
  SectionHeading,
  Select,
  Slider,
  Tooltip,
} from "./ui";
import { geometry } from "./Metrics";
import Card from "./Card";
import DirectoryMark from "./DirectoryMark";

export const speeds = [0.25, 0.5, 1, 1.5, 2, 3, 4];

function eventSymbol(text) {
  if (/largest/i.test(text)) return "turn";
  if (/shot|^goal$/i.test(text)) return "shot";
  if (/pass/i.test(text)) return "pass";
  return "event";
}
const symbolLabels = {
  event: "Other event",
  pass: "Pass",
  shot: "Shot / goal",
  turn: "Back-line step",
};

function laneData(c) {
  const marks = c.events.map((e) => ({
    t: (e.f - c.startFrame) / c.hz,
    text: e.type,
  }));
  const hasPass = c.events.some((e) => /pass/i.test(e.type));
  const teams = new Map(c.players.map((p) => [p.id, p.team]));
  // Each run is independent. Missing ball positions break both stroke and fill.
  const runs = [];
  let run = [],
    previous,
    biggest = 0,
    turn;
  for (const f of c.frames) {
    const t = (f.id - c.startFrame) / c.hz;
    if (f.b) run.push([(100 * t) / c.duration, 20 - (36 * f.b[0]) / c.size[0]]);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
    if (previous) {
      if (
        !hasPass &&
        f.carrier &&
        previous.carrier &&
        f.carrier !== previous.carrier &&
        teams.has(f.carrier) &&
        teams.get(f.carrier) === teams.get(previous.carrier)
      ) {
        marks.push({ t, text: "Possible pass · inferred from carrier change" });
      }
      for (const field of ["possession", "carrier"]) {
        if (f[field] && previous[field] && f[field] !== previous[field]) {
          marks.push({
            t,
            text:
              field === "possession"
                ? "Possession change"
                : "Carrier change" + (f.estimated ? " · inferred" : ""),
          });
        }
      }
      const players = c.groups[0].filter((i) => f.p[i] && previous.p[i]);
      if (players.length) {
        const shift = Math.abs(
          players.reduce((s, i) => s + f.p[i][0] - previous.p[i][0], 0) /
            players.length,
        );
        if (shift > biggest) {
          biggest = shift;
          turn = t;
        }
      }
    }
    previous = f;
  }
  if (run.length) runs.push(run);
  if (turn != null)
    marks.push({ t: turn, text: "Largest back-line step · inferred" });
  return { runs, marks: marks.sort((a, b) => a.t - b.t) };
}
const pathFor = (points) =>
  "M" + points.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join(" L");
function fillFor(points, bottom) {
  return pathFor(points) + " V" + bottom + " H" + points[0][0] + " Z";
}
const BallProfile = React.memo(function BallProfile({ runs, dashed }) {
  return (
    <svg
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      role="img"
      aria-label="Ball position along the pitch, with the attacking goal at the top"
    >
      {runs.map((points, i) => (
        <g key={i}>
          <path d={fillFor(points, 40)} className="profile-fill" />
          <path
            d={pathFor(points)}
            className="profile-stroke"
            strokeWidth="2.5"
            strokeDasharray={dashed ? "5 3" : undefined}
            vectorEffect="non-scaling-stroke"
            fill="none"
          />
        </g>
      ))}
    </svg>
  );
});
function stamp(fraction, duration, percent, recovery) {
  if (percent) return Math.round(fraction * 100) + "%";
  const seconds = +(fraction * duration - (recovery ? 5 : 0)).toFixed(1);
  return (
    (recovery && seconds > 0 ? "+" : "") +
    String(seconds).replace("-", "−") +
    " s"
  );
}
function Lane({ clip, fixture, data, span, cursor, seek, pro, color, side, phases, playheadLabel }) {
  const local = Math.min(1, cursor / span);
  return (
    <div className="lane" data-side={side}
      style={{ "--clip-color": color, "--playhead": 100 * cursor + "%" }}>
      <div className="lane-meta">
        <Chip className="clip-letter">{side}</Chip>
        <DirectoryMark key={fixture?.key + clip.team} name={clip.team}
          file={fixture?.source !== "Metrica" && fixture?.teamKeys?.[clip.team]} />
        <strong title={clip.team}>{clip.team}</strong>
        <span className="lane-phase">{clip.label}</span>
        {pro && data.marks.length > 0 && (
          <Select
            className="event-jump"
            aria-label={"Jump to event on pitch " + side}
            value=""
            onChange={(e) => {
              if (e.target.value !== "")
                seek(
                  (span * data.marks[Number(e.target.value)].t) / clip.duration,
                );
            }}
          >
            <option value="">Events ({data.marks.length})</option>
            {data.marks.map((mark, i) => (
              <option value={i} key={i}>
                {clock(clip.start + mark.t)} · {mark.text}
              </option>
            ))}
          </Select>
        )}
        <span className="lane-clock">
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
          <BallProfile runs={data.runs} dashed={side === "B"} />
          {pro &&
            phases &&
            !clip.anchor &&
            clip.phases.map((phase, i) => (
              <span
                key={i}
                className="phase-span"
                style={{
                  left:
                    100 *
                      Math.max(
                        0,
                        (phase.a - clip.startFrame) /
                          (clip.endFrame - clip.startFrame),
                      ) +
                    "%",
                  width:
                    (100 *
                      (Math.min(phase.b, clip.endFrame) -
                        Math.max(phase.a, clip.startFrame))) /
                      (clip.endFrame - clip.startFrame) +
                    "%",
                  background:
                    phase.team === clip.team ? "currentColor" : "#655974",
                }}
                title={phase.name + " · " + (phase.team || clip.team)}
              />
            ))}
          {pro &&
            data.marks.map(({ t, text }, i) => {
              const position = (100 * t) / clip.duration + "%";
              return (
                <i
                  key={i}
                  className={"lane-mark event-" + eventSymbol(text)}
                  style={{ left: position, "--mark-at": position }}
                  title={clock(clip.start + t) + " · " + text}
                />
              );
            })}
          {clip.anchor && (
            <b
              className="anchor-mark"
              style={{ left: (100 * clip.anchor.t) / clip.duration + "%" }}
              title={clip.anchor.kind + " · " + clip.team}
            >
              0
            </b>
          )}
        </div>
        <i className="cursor-mark" aria-hidden="true" />
        {playheadLabel != null && (
          <output className="playhead-label" aria-label="Playback position" aria-live="off">
            {playheadLabel}
          </output>
        )}
      </div>
    </div>
  );
}

export function Transport({
  panel,
  clips,
  fixtures,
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
  alignment,
}) {
  const lanes = useMemo(
    () => clips.map((c) => c && laneData(c)),
    [clips[0], clips[1]],
  );
  const symbols = useMemo(
    () =>
      new Set(
        lanes.flatMap(
          (data) => data?.marks.map((m) => eventSymbol(m.text)) || [],
        ),
      ),
    [lanes],
  );
  const firstLane = clips.findIndex(Boolean);
  const playheadLabel = percent
    ? Math.round(cursor * 100) + "%"
    : (cursor * duration - (recovery ? 5 : 0)).toFixed(1) + " s";
  function step(direction) {
    if (!clips.some(Boolean)) return;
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
    <Card {...panel} title="Timeline" className="time studio-time">
      <div className="time-tools">
        <div className="transport">
          <Button
            className="transport-toggle"
            aria-label={playing ? "Pause" : "Play"}
            disabled={firstLane < 0}
            onClick={toggle}
          >
            <svg width="16" height="16" aria-hidden="true" viewBox="0 0 16 16">
              {playing
                ? <path fill="currentColor" d="M3 2h4v12H3zm6 0h4v12H9z" />
                : <path fill="currentColor" d="M4 2.2v11.6L13 8z" />}
            </svg>
            {playing ? "Pause" : "Play"}
          </Button>
          {pro && (
            <>
              <div className="transport-group step-group">
                <IconButton
                  aria-label="Previous frame"
                  title="Previous frame"
                  onClick={() => step(-1)}
                >
                  ‹
                </IconButton>
                <IconButton
                  aria-label="Next frame"
                  title="Next frame"
                  onClick={() => step(1)}
                >
                  ›
                </IconButton>
              </div>
              <label className="speed-control">
                <span className="speed-label">Speed</span>
                <Slider
                  aria-label="Playback speed"
                  min="0"
                  max={speeds.length - 1}
                  value={speeds.indexOf(speed)}
                  onChange={(e) => setSpeed(speeds[e.target.value])}
                />
                <b>{speed}×</b>
              </label>
            </>
          )}
        </div>
        {alignment}
      </div>
      <div className="timeline-board">
        {clips.map((c, i) =>
          c ? (
            <Lane
              key={i}
              clip={c}
              fixture={fixtures[i]}
              playheadLabel={i === firstLane ? playheadLabel : null}
              data={lanes[i]}
              span={spans[i]}
              side={i ? "B" : "A"}
              {...{ cursor, seek, pro, phases }}
              color={colors[i]}
            />
          ) : (
            <div key={i} className="lane-skeleton" aria-hidden="true" />
          ),
        )}
        <div className="axis-labels" aria-hidden="true">
          {[0, 0.25, 0.5, 0.75, 1].map((p) => (
            <span key={p} style={{ left: p * 100 + "%" }}>{stamp(p, duration, percent, recovery)}</span>
          ))}
        </div>
        <Slider
          aria-label="Shared time"
          aria-valuetext={stamp(cursor, duration, percent, recovery)}
          min="0"
          max="1"
          step="any"
          value={cursor}
          onChange={(e) => seek(+e.target.value)}
        />
      </div>
      <Legend className="timeline-key" aria-label="Timeline legend" style={{ "--clip-color": colors[firstLane] || "#426a54" }}>
        <Tooltip text="Each filled strip tracks the ball along the pitch. A higher line is closer to the attacking goal.">
          <span tabIndex={0}>
            <i className="progression-mark" aria-hidden="true" />
            Ball progression
          </span>
        </Tooltip>
        {pro &&
          symbols.size > 0 &&
          Object.entries(symbolLabels)
            .filter(([id]) => symbols.has(id))
            .map(([id, label]) => (
              <span key={id}>
                <i className={"lane-mark event-" + id} />
                {label}
              </span>
            ))}
      </Legend>
    </Card>
  );
}

const names = ["Line height", "Line width", "Compactness", "Spacing"];
const help = [
  "Mean distance of the focused line from its own goal. A higher value means the line has moved upfield.",
  "Distance between the widest players in the focused line. A higher value means a wider line.",
  "Root-mean-square distance of outfield players from their center. A lower value means a tighter team.",
  "Gap between the focused line and the next line center, or the previous center for the forwards. A larger gap separates the lines more.",
];
function runsOf(samples, valid) {
  const runs = [];
  let current = [];
  samples.forEach((sample, index) => {
    if (valid(sample)) current.push([index, ...sample]);
    else if (current.length) {
      runs.push(current);
      current = [];
    }
  });
  if (current.length) runs.push(current);
  return runs;
}
function buildPlot(samples) {
  const numbers = samples.flat().filter(Number.isFinite);
  const min = Math.min(0, ...numbers),
    max = Math.max(0, ...numbers);
  const tick = max - min > 20 ? 10 : max - min > 8 ? 5 : 1;
  const lo = tick * Math.floor(min / tick),
    hi = Math.max(lo + tick, tick * Math.ceil(max / tick));
  const y = (v) => 50 - (48 * (v - lo)) / (hi - lo);
  const strokes = [0, 1].map((i) =>
    runsOf(samples, (s) => Number.isFinite(s[i])).map((run) =>
      run.map((p) => [p[0], y(p[i + 1])]),
    ),
  );
  const between = runsOf(samples, (s) => s.every(Number.isFinite)).map((run) =>
    [
      ...run.map(([x, a]) => [x, y(a)]),
      ...run
        .slice()
        .reverse()
        .map(([x, , b]) => [x, y(b)]),
    ].join(" "),
  );
  return { lo, hi, strokes, between, zero: y(0), y };
}
const PlotInk = React.memo(function PlotInk({ plot, a, b, dual }) {
  return (
    <>
      {[2, 26, 50].map((y) => (
        <line
          key={y}
          x2="100"
          y1={y}
          y2={y}
          stroke="#d7e0db"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {plot.strokes.map((runs, i) =>
        runs.map((points, j) => (
          <path
            key={i + "-" + j}
            d={fillFor(points, plot.zero)}
            fill={i ? b : a}
            opacity={dual ? ".12" : ".24"}
          />
        )),
      )}
      {dual &&
        plot.between.map((points, i) => (
          <polygon key={i} points={points} fill="#53697d" opacity=".28" />
        ))}
      {plot.strokes.map((runs, i) =>
        runs.map((points, j) => (
          <path
            key={i + "-" + j}
            d={pathFor(points)}
            fill="none"
            stroke={i ? b : a}
            strokeWidth="2"
            strokeDasharray={i ? "5 3" : undefined}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )),
      )}
    </>
  );
});
export function Measures({
  panel,
  clips,
  spans,
  colors,
  cursor,
  seek,
  pro,
  more,
  focus,
  delta,
  duration,
  percent,
  recovery,
}) {
  const model = useMemo(() => {
    const series = clips.map((c, i) =>
      c?.frames.map((f) =>
        geometry(f, c).map((vs) => vs[Math.min(focus[i] ?? 0, vs.length - 1)]),
      ),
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
        (delta && clips[i].anchor
          ? vs[Math.round(clips[i].anchor.t * clips[i].hz)][m]
          : 0)
      );
    }
    return {
      value,
      plots: names.map((_, m) =>
        buildPlot(
          Array.from({ length: 101 }, (_, j) => [
            value(0, m, j / 100),
            value(1, m, j / 100),
          ]),
        ),
      ),
    };
  }, [clips[0], clips[1], spans[0], spans[1], focus[0], focus[1], delta]);
  const { value, plots } = model;
  const line = (side) => {
    const clip = clips[side];
    const label = clip && lineNames(clip.groups.length)?.[focus[side]];
    return (side ? "B’s " : "A’s ") + (label?.toLowerCase() || "line");
  };
  const heights = [value(0, 0, cursor), value(1, 0, cursor)];
  const diff = heights[0] - heights[1];
  let summary = "No line height at this moment.";
  if (delta) {
    const changes = heights.flatMap((h, i) => {
      if (!Number.isFinite(h)) return [];
      if (Math.abs(h) < 0.05) return [line(i) + " is at its recovery height"];
      return [
        `${line(i)} has moved ${Math.abs(h).toFixed(1)} m ${h > 0 ? "upfield" : "downfield"}`,
      ];
    });
    if (changes.length)
      summary = "Since the ball was won, " + changes.join(" and ") + ".";
  } else if (Number.isFinite(diff)) {
    summary =
      Math.abs(diff) < 0.05
        ? `${line(0)} and ${line(1)} are level.`
        : `${line(0)} is ${Math.abs(diff).toFixed(1)} m ${diff > 0 ? "higher" : "deeper"} than ${line(1)}.`;
  } else {
    const side = heights.findIndex(Number.isFinite);
    if (side >= 0)
      summary = `${line(side)} sits ${heights[side].toFixed(1)} m from its goal.`;
  }
  return (
    <Card
      {...panel}
      title="Shape metrics"
      id="metrics"
      actions={!pro && <Button onClick={more}>More detail</Button>}
    >
      <p className="difference">{summary}</p>
      <div className="metric-grid">
        {names.slice(0, pro ? 4 : 3).map((name, m) => {
          const plot = plots[m];
          return (
            <section className="metric-cell" key={name} title={help[m]}>
              <SectionHeading as="h3">
                <Tooltip text={help[m]}>
                  <span tabIndex={0}>{name}</span>
                </Tooltip>
              </SectionHeading>
              <div className="readings">
                {clips.map((c, i) => {
                  const v = value(i, m, cursor);
                  return (
                    <strong key={i} style={{ "--clip-color": colors[i] }}>
                      <Chip className="reading-side">{i ? "B" : "A"}</Chip>
                      <span>{Number.isFinite(v) ? v.toFixed(1) : "—"}</span>
                      <small className="reading-unit">m</small>
                    </strong>
                  );
                })}
              </div>
              <div className={"metric-plot" + (pro ? "" : " mini-plot")}>
                <div className="metric-scale" aria-hidden="true">
                  <span>{plot.hi}</span>
                  <span>{plot.lo}</span>
                </div>
                <svg
                  role="img"
                  aria-label={
                    name +
                    " comparison, " +
                    plot.lo +
                    " to " +
                    plot.hi +
                    " meters"
                  }
                  viewBox="0 0 100 52"
                  preserveAspectRatio="none"
                  onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    seek(
                      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
                    );
                  }}
                >
                  <PlotInk
                    plot={plot}
                    a={colors[0]}
                    b={colors[1]}
                    dual={clips.length === 2}
                  />
                  <line
                    x1={cursor * 100}
                    x2={cursor * 100}
                    y2="52"
                    stroke="#203729"
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <div className="metric-times" aria-hidden="true">
                  {[0, 0.5, 1].map((p) => (
                    <span key={p} style={{ left: p * 100 + "%" }}>{stamp(p, duration, percent, recovery)}</span>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </Card>
  );
}
