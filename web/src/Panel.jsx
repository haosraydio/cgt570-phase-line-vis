import React from "react";
import { clock } from "./data";
import { StateReadout } from "./Timeline";
import Pitch from "./Pitch";
import Metrics from "./Metrics";

export default function Panel({
  side,
  clip,
  cursor,
  clockRef,
  options,
  activeLine,
  selected,
  bounds,
  disclosure,
  status,
  onPlayer,
  onLine,
  onBoundary,
  remove,
  seek,
}) {
  const frame = clip?.frames[Math.round(cursor * (clip.frames.length - 1))];
  const direction = clip
    ? "Attack ↑" +
      (!frame.p.some(Boolean) ? " · Tracking unavailable at this time" : "")
    : "";
  const phase = side + " / " + (clip?.label || "—");
  const valid = selected.filter((i) => clip?.players[i]);
  return (
    <article aria-label={"Pitch " + side} className="match-panel">
      <div className="sectionhead panel-head">
        <div>
          <small title={phase}>{phase}</small>
          <h2 title={clip?.team}>{clip?.team || "—"}</h2>
        </div>
        <output>
          {clip
            ? "H" + clip.half + " " + clock(clip.start + cursor * clip.duration)
            : "—"}
        </output>
      </div>
      <StateReadout {...{ clip, cursor }} />
      <div className="direction" title={direction}>
        {direction}
      </div>
      <div className="pitch-slot">
        {clip ? (
          <Pitch
            {...{ clip, options, activeLine, selected, onPlayer, onLine }}
            clock={clockRef}
          />
        ) : (
          <div className="pitch-placeholder" role="status">
            {status}
          </div>
        )}
      </div>
      {clip ? (
        <Metrics {...{ clip, cursor, options, activeLine }} setCursor={seek} />
      ) : (
        <div className="charts placeholders" aria-hidden="true">
          {["Height", "Width", "Compactness", "Spacing"].map((k) => (
            <div key={k} />
          ))}
        </div>
      )}
      <footer>
        <span className="attribution" title={disclosure}>
          {disclosure}
        </span>
        <span>{clip ? clip.duration.toFixed(1) + " s" : "—"}</span>
      </footer>
      <label className="playerselect">
        Player{" "}
        <select
          aria-label={"Inspect player " + side}
          value=""
          disabled={!clip?.players.length}
          onChange={(e) => {
            if (e.target.value !== "") onPlayer(+e.target.value);
          }}
        >
          <option value="">Inspect player…</option>
          {clip?.players.map((p, j) => (
            <option key={p.id} value={j}>
              {p.team} · #{p.no} {p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="selected-roster">
        {valid.length > 0 ? (
          <>
            <span>Selected</span>
            {valid.map((j) => (
              <button
                key={j}
                title={
                  "Remove " + (clip.players[j].name || "#" + clip.players[j].no)
                }
                onClick={() => remove(j)}
              >
                #{clip.players[j].no} ×
              </button>
            ))}
          </>
        ) : (
          (options.playerHeat || (options.trails && options.selectedOnly)) && (
            <span title="Choose a player to display their layer.">
              Choose a player to display their layer.
            </span>
          )
        )}
      </div>
      <details className="bounds">
        <summary>Clip boundaries</summary>
        <div>
          {["Start", "End"].map((s, j) => (
            <label key={s}>
              {s}
              <input
                aria-label={side + " " + s}
                type="range"
                min="0"
                max="50"
                value={bounds[j]}
                disabled={!clip}
                onChange={(e) => onBoundary(j, +e.target.value)}
              />
              <output>
                {clip ? clock(clip.start + (j ? clip.duration : 0)) : "—"}
              </output>
            </label>
          ))}
        </div>
      </details>
    </article>
  );
}
