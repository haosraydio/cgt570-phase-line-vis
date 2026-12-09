import React, { useMemo } from "react";
import Card, { Disclosure } from "./Card";
import {
  Button,
  Chip,
  IconButton,
  SectionHeading,
  Select,
  Slider,
  Tooltip,
} from "./ui";
import { clock } from "./data";
import { phaseAt } from "./Timeline";
import LineLegend from "./LineLegend";
import Pitch from "./Pitch";

export default function Panel({
  side,
  row,
  clip,
  cursor,
  clockRef,
  options,
  isolate,
  cardOpen,
  activeLine,
  lineCount,
  activeDepth,
  chooseLine,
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
  onRemove,
  remove,
}) {
  const frame = clip?.frames[Math.round(cursor * (clip.frames.length - 1))];
  const team = clip?.team ?? row?.team;
  const opponent = fixture?.teams.find((name) => name !== team);
  const focalInk = inks[fixture?.teamKeys[team]];
  const opponentInk = inks[fixture?.teamKeys[opponent]];
  const paint = useMemo(
    () => ({
      ...options,
      selectedOnly: isolate || options.selectedOnly,
      isolate,
      homeColor: focalInk,
      awayColor: opponentInk,
    }),
    [options, isolate, focalInk, opponentInk],
  );
  const state = clip && phaseAt(clip, cursor);
  const missing = frame?.p.filter(
    (p, i) => !p && (clip.players[i].own || options.opponent !== "Hide"),
  ).length;
  const valid = selected.filter((i) => clip?.players[i]);
  const inspected = valid.at(-1);
  const trackingUnavailable = frame && !frame.p.some(Boolean);
  const formationHint = [
    "Closest standard shape across the clip, estimated from ten outfield positions.",
    clip?.groupNote,
  ]
    .filter(Boolean)
    .join(" ");
  const phase = clip?.label || row?.label;
  const matchClock = clip ? clock(clip.start + cursor * clip.duration) : null;

  return (
    <Card
      collapsible={false}
      className="pitch-card"
      aria-label={"Pitch " + side}
    >
      <article aria-label={"Pitch " + side} className="match-panel">
        <div className="panel-head">
          <div className="team-key" aria-label={"Team colors " + side}>
            <Chip className="clip-letter" style={{ "--team-ink": focalInk }}>
              {side}
            </Chip>
            <SectionHeading as="h2" className="focal-side">
              {team || "No clip"}
            </SectionHeading>
          </div>
          <div className="pitch-actions">
            <output
              aria-label={"Match clock " + side}
              style={{ visibility: clip ? "visible" : "hidden" }}
            >
              {clip ? `H${clip.half} ${matchClock}` : "—"}
            </output>
            {onRemove && (
              <IconButton
                aria-label={"Remove pitch " + side}
                onClick={onRemove}
              >
                ×
              </IconButton>
            )}
          </div>
        </div>
        <div className="field-meta">
          <span className="phase-name">{phase}</span>
          <Tooltip text={formationHint}>
            <span
              tabIndex="0"
              className="formation-estimate"
              aria-label={"Estimated clip shape " + side}
              aria-description={formationHint}
            >
              Est. shape{" "}
              <strong>
                {clip?.detectedFormation || (clip ? "Unresolved" : "—")}
              </strong>
            </span>
          </Tooltip>
          <span className="direction">Attack ↑</span>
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
          {valid.length > 0 && (
            <div className="selected-roster">
              {valid.map((j) => (
                <Button
                  key={j}
                  aria-label={"Remove " + clip.players[j].name}
                  onClick={() => remove(j)}
                >
                  #{clip.players[j].no} ×
                </Button>
              ))}
            </div>
          )}
          {trackingUnavailable && (
            <p className="tracking-status">Tracking unavailable at this time</p>
          )}
        </div>
        <LineLegend
          {...{ side, activeDepth, state }}
          count={lineCount}
          choose={chooseLine}
        />
        <footer>
          <span className="opponent-key">
            {opponent && options.opponent !== "Hide" && (
              <>
                <i
                  className={options.opponent === "Fade" ? "outlined" : ""}
                  style={{ "--team-ink": opponentInk }}
                />
                <span>vs {opponent}</span>
              </>
            )}
          </span>
          <Tooltip
            text={[
              fixture?.match,
              disclosure,
              missing ? missing + " players without a position." : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          >
            <span
              tabIndex="0"
              className="attribution"
              aria-description={disclosure}
            >
              {disclosure?.split(" · ")[0]}
            </span>
          </Tooltip>
        </footer>
        <dl className="possession-readout">
          <div>
            <dt>Possession</dt>
            <dd>{state?.team || "—"}</dd>
          </div>
          <div>
            <dt>{state?.estimated ? "Est. carrier" : "Carrier"}</dt>
            <dd>{state?.player ? `#${state.player.no} ${state.player.name}` : "Unresolved"}</dd>
          </div>
        </dl>
        <div className="pitch-inspection">
          <label className="playerselect">
            <span>Player</span>
            <Select
              aria-label={"Inspect player " + side}
              value={inspected ?? ""}
              disabled={!clip?.players.length}
              onChange={(e) => {
                if (e.target.value === "") remove();
                else onPlayer(e.target.value === "inspect" ? inspected : Number(e.target.value));
              }}
            >
              <option value="">{inspected === undefined ? "Inspect player…" : "Clear selection"}</option>
              {clip?.players.map((p, j) => (
                <option key={p.id} value={j}>
                  #{p.no} {p.name} · {p.team}
                  {frame.p[j] ? "" : " · No position"}
                </option>
              ))}
              {inspected !== undefined && !cardOpen && <option value="inspect">Open player card</option>}
            </Select>
          </label>
          {recovery ? (
            <span className="recovery-note" title={clip?.anchor.source}>
              {clip &&
                `${clip.anchor.kind.replaceAll("_", " ")} · H${clip.half} ${clock(clip.start + clip.anchor.t)}`}
            </span>
          ) : (
            <Disclosure
              className="trim-control"
              title="Clip boundaries"
              initialOpen={false}
            >
              {["Start", "End"].map((name, j) => (
                <label key={name}>
                  {name}
                  <Slider
                    aria-label={side + " " + name}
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
            </Disclosure>
          )}
        </div>
      </article>
    </Card>
  );
}
