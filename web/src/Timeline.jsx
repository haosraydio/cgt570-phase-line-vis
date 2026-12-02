import React from "react";
import { scrub } from "./Metrics";
import { scaleLinear } from "d3-scale";

export function phaseAt(clip, cursor) {
  const frame = clip.frames[Math.round(cursor * (clip.frames.length - 1))];
  const phase = clip.phases.findLast((p) => p.a <= frame.id && p.b >= frame.id);
  const player = clip.players.find((p) => p.id === frame.carrier);
  return {
    phase: phase?.name || clip.label,
    team: frame.possession || phase?.team || player?.team || "Unresolved",
    player,
    estimated: frame.estimated,
  };
}
const shades = {
  "BUILD UP": "#d5e5ed",
  CREATE: "#cee2d6",
  FINISH: "#dfdaf1",
  "MEDIUM BLOCK": "#ded9e7",
};
export function Timeline({
  clips,
  cursor,
  setCursor,
  recovery,
  phases: showPhases,
  playing,
  speed,
  setSpeed,
  play,
}) {
  const seconds = +(cursor * 20 - 5).toFixed(1);
  const timeText = (seconds > 0 ? "+" : "") + seconds + " s";
  return (
    <section className="time">
      <div className="sectionhead">
        <div className="transport">
          <button onClick={play}>{playing ? "Pause" : "Play"}</button>
          <label className="speed">
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => setSpeed(+e.target.value)}
            >
              {[0.5, 1, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
          <strong title={recovery ? "Shared seconds before and after each team wins the ball. Green marks zero." : "Both clips move through the same percentage of their own duration."}>Shared timeline</strong>
        </div>
        <output>{recovery ? timeText : Math.round(cursor * 100) + "%"}</output>
      </div>
      {[clips[0], clips[1]].map((c, i) => {
        if (!c)
          return (
            <div
              className="trackrow"
              key={i}
              style={{ visibility: i >= clips.length ? "hidden" : "visible" }}
            >
              <b>{i ? "B" : "A"}</b>
              <div className="track" />
            </div>
          );
        const scale = scaleLinear()
          .domain([c.startFrame, c.endFrame])
          .range([0, 100])
          .clamp(true);
        const phases = c.phases.length
          ? c.phases
          : [{ a: c.startFrame, b: c.endFrame, name: c.label, team: null }];
        return (
          <div className="trackrow" key={i}>
            <b>{i ? "B" : "A"}</b>
            <div
              className="track"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                scrub(e, setCursor);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) scrub(e, setCursor);
              }}
            >
              {!recovery &&
                showPhases &&
                phases.map((p) => (
                  <div
                    className="band"
                    key={p.a}
                    style={{
                      left: scale(p.a) + "%",
                      width: scale(p.b) - scale(p.a) + "%",
                      background: shades[p.name] || "#e9eef2",
                      borderBottomColor:
                        p.team === c.team ? "#477855" : "#786889",
                    }}
                    title={p.name + " · " + (p.team || "Manual window")}
                  >
                    {p.name}
                  </div>
                ))}
              {c.events.map((e, j) => (
                <i
                  className="tick"
                  key={j}
                  title={e.type + " · " + e.team + ". Recorded event. Taller ticks mark shots."}
                  style={{
                    left: scale(e.f) + "%",
                    height: /SHOT/i.test(e.type) ? "100%" : "30%",
                  }}
                />
              ))}
              {recovery && (
                <>
                  <i
                    className="recovery-anchor"
                    style={{ left: "25%" }}
                    title={c.anchor.kind + " · " + c.anchor.team}
                  />
                  <span className="recovery-scale">
                    <span>−5 s</span>
                    <span>0 · Recovery</span>
                    <span>+5</span>
                    <span>+10</span>
                    <span>+15 s</span>
                  </span>
                </>
              )}
              <i className="hair" style={{ left: cursor * 100 + "%" }} />
            </div>
          </div>
        );
      })}
      <input
        aria-label="Shared time"
        title={recovery ? "Seconds from the recovery. Zero marks the event." : "Progress through both clips, from start to finish."}
        type="range"
        min={recovery ? -5 : 0}
        max={recovery ? 15 : 100}
        step={recovery ? 0.1 : 1}
        aria-valuetext={recovery ? timeText : undefined}
        value={recovery ? seconds : Math.round(cursor * 100)}
        onChange={(e) =>
          setCursor(
            recovery ? (+e.target.value + 5) / 20 : +e.target.value / 100,
          )
        }
      />
    </section>
  );
}
export function StateReadout({ clip, cursor }) {
  const state = clip ? phaseAt(clip, cursor) : {};
  const labels = [
    state.phase || "—",
    "Possession · " + (state.team || "—"),
    "Carrier · " +
      (state.player
        ? "#" + state.player.no + (state.estimated ? " (near ball)" : "")
        : "—"),
  ];
  return (
    <div className="states">
      {labels.map((s, i) => (
        <span key={i} title={s + ". " + ["Phase at the cursor, or the clip label when no finer phase is available.", "Recorded possession, or the phase owner when the frame has no flag.", "Recorded carrier. Near ball means the nearest teammate within 2 m when no carrier was supplied."][i]}>
          {s}
        </span>
      ))}
    </div>
  );
}
