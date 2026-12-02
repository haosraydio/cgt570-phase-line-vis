import React, { useMemo } from "react";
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
  recovery,
  disclosure,
  fixture,
  inks,
  status,
  onPlayer,
  onLine,
  onBoundary,
  remove,
  seek,
}) {
  const frame = clip?.frames[Math.round(cursor * (clip.frames.length - 1))];
  const opponent = clip?.players.find((p) => !p.own)?.team;
  const focalInk = inks[fixture?.teamKeys[clip?.team]];
  const opponentInk = inks[fixture?.teamKeys[opponent]];
  const paint = useMemo(
    () => ({ ...options, homeColor: focalInk, awayColor: opponentInk }),
    [options, focalInk, opponentInk],
  );
  const teamInk = (p) => (p.own ? paint.homeColor : paint.awayColor);
  const visible =
    clip?.players.map((p) => p.own || options.opponent !== "Hide") || [];
  const drawn = (i) => options.players && visible[i] && frame?.p[i];
  const missing = frame?.p.filter((p, i) => !p && visible[i]).length || 0;
  const direction = clip
    ? "Attack ↑" +
      (clip.groupNote ? " · " + clip.groupNote : "") +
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
        <output title="Half and match recording time at the current cursor.">
          {clip
            ? "H" + clip.half + " " + clock(clip.start + cursor * clip.duration)
            : "—"}
        </output>
      </div>
      <div className="team-key" aria-label={"Team colors " + side}>
        {[
          [clip?.team, paint.homeColor, true],
          [opponent, paint.awayColor, false],
        ].map(
          ([name, color, own]) =>
            name &&
            (own || options.opponent !== "Hide") && (
              <span
                key={name}
                title={(own ? "Focal team · " : "Opponent · ") + name}
                style={{ "--team-ink": color }}
              >
                <i
                  className={
                    !own && options.opponent === "Fade" ? "outlined" : ""
                  }
                />
                {name}
              </span>
            ),
        )}
      </div>
      <StateReadout {...{ clip, cursor }} />
      <div className="direction" title={direction + ". The focal team attacks toward the top on this pitch."}>
        {direction}
      </div>
      <div className="formation-estimate" aria-label={"Estimated clip shape " + side}
        title="Closest standard formation across this full clip, using ten outfield positions. Auto and manual lines can group players differently.">
        <span>Est. shape</span>
        <strong>{clip ? clip.detectedFormation || "Unresolved" : "—"}</strong>
      </div>
      <div className="pitch-slot">
        {clip ? (
          <Pitch
            {...{ clip, activeLine, selected, onPlayer, onLine }}
            options={paint}
            clock={clockRef}
          />
        ) : (
          <div className="pitch-placeholder" role="status">
            {status}
          </div>
        )}
      </div>
      <div className="marker-key" aria-label={"Marker legend " + side}>
        {clip?.players.some((p, i) => p.keeper && drawn(i)) && (
          <span title="The square marks the goalkeeper.">
            <i className="keeper-symbol" />
            Keeper
          </span>
        )}
        {clip?.players.some((p, i) => p.id === frame.carrier && drawn(i)) && (
          <span title="The pennant marks the player carrying the ball.">
            <i className="carrier-symbol" />
            Carrier
          </span>
        )}
        {frame?.det?.some((d, i) => d === false && drawn(i)) && (
          <span title="Broadcast-extrapolated player position">
            <i className="estimate-symbol" />
            Estimated
          </span>
        )}
        {options.ball && frame?.b && (
          <span title="Current ball position">
            <i className="ball-symbol" />
            Ball
          </span>
        )}
        {valid.some(drawn) && (
          <span title="A ring marks the selected player">
            <i className="selected-symbol" />
            Selected
          </span>
        )}
        {options.players && missing > 0 && (
          <span
            className="missing"
            title="Players without a position at this time"
          >
            {missing} missing
          </span>
        )}
      </div>
      {clip ? (
        <Metrics
          changeSinceEvent={recovery && options.changeSinceEvent}
          subdued={selected.length > 0 && activeLine == null}
          {...{ clip, cursor, activeLine }}
          setCursor={seek}
        />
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
        <span title="Duration of the visible clip in seconds">{clip ? clip.duration.toFixed(1) + " s" : "—"}</span>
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
              {frame.p[j] ? "" : " · No position"}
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
                style={{ borderLeft: "4px solid " + teamInk(clip.players[j]) }}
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
      {recovery ? (
        <small aria-description="Event type, half and time when this team won the ball." className="bounds recovery-note" title={clip?.anchor.source}>
          {clip &&
            `Recovery · ${clip.anchor.kind.replaceAll("_", " ")} · H${clip.half} ${clock(clip.start + clip.anchor.t)}`}
        </small>
      ) : (
        <details className="bounds">
          <summary title="Trim the phase clip at either end. Line membership stays fixed.">Clip boundaries</summary>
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
                <output title="Half and match recording time at the current cursor.">
                  {clip ? clock(clip.start + (j ? clip.duration : 0)) : "—"}
                </output>
              </label>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}
