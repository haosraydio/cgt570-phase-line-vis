import React, { useEffect, useRef, useState } from "react";
import { assetUrl, lineNames } from "./data";

import { help } from "./help";

function unpack(card) {
  const totals = Array(7).fill(0),
    heat = Array(48).fill(0),
    frames = {};
  for (const row of card.samples) {
    for (let i = 0; i < 7; i++) totals[i] += row[i];
    for (let i = 7; i < row.length; i += 2) heat[row[i]] += row[i + 1];
    frames[totals[0]] = [
      totals[1],
      totals[2],
      totals[3] / 10,
      totals[4],
      totals[5],
      card.full[5] === null ? null : totals[6],
      heat.slice(),
    ];
  }
  return { role: card.role, full: card.full, frames };
}

export default function PlayerCard({
  clip,
  playerIndex,
  teamColor,
  cursor,
  onClose,
  onMatches,
  pro,
  isolate,
  toggleIsolate,
  focusLayer,
}) {
  const p = clip.players[playerIndex],
    dialog = useRef(null);
  const [full, setFull] = useState(false),
    [data, setData] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node.show();
    return () => node.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    async function read() {
      if (clip.anchor) {
        const { readRecoveryPack } = await import("./recovery");
        const pack = await readRecoveryPack(clip.statsKey, true);
        if (!controller.signal.aborted) setData(unpack(pack[p.id]));
        return;
      }
      const response = await fetch(
        assetUrl("players/" + clip.statsKey + "/" + p.id),
        { signal: controller.signal },
      );
      if (!response.ok) throw Error("Could not load player measures.");
      const card = await response.json();
      if (!controller.signal.aborted) setData(unpack(card));
    }
    read().catch((e) => {
      if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, [clip.statsKey, clip.anchor, p.id]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const frame = clip.frames[Math.round(cursor * (clip.frames.length - 1))];
  const stats =
    data && (full ? data.full : data.frames[frame.sourceFrame ?? frame.id]);
  const line = clip.groups.findIndex((indices) =>
    indices.includes(playerIndex),
  );
  const position = [
    p.role,
    line >= 0 ? lineNames(clip.groups.length)[line] : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <dialog
      ref={dialog}
      className="drawer"
      aria-label="Player card"
      onCancel={onClose}
      onClick={(e) => {
        if (
          e.target === dialog.current &&
          e.clientX < dialog.current.getBoundingClientRect().left
        )
          onClose();
      }}
    >
      <div className="sectionhead">
        <small>Player card</small>
        <button onClick={onMatches}>Matches</button>
        <button className="icon-close" onClick={onClose} autoFocus aria-label="Close player card">
          ×
        </button>
      </div>
      <p
        className="shirt"
        style={{ borderLeft: "5px solid " + teamColor, paddingLeft: 8 }}
      >
        #{p.no ?? "—"}
      </p>
      <h2>{p.name || "No. " + p.no}</h2>
      <p>
        {p.team}
        {position ? " · " + position : ""}
      </p>
      <div className="card-layers">
        <button aria-pressed={isolate} onClick={toggleIsolate}>
          Isolate
        </button>
        {pro && (
          <>
            <button onClick={() => focusLayer("heat")}>Map this player</button>
            <button onClick={() => focusLayer("trail")}>
              Trace this player
            </button>
          </>
        )}
      </div>
      <div className="scope">
        {["To cursor", "Full match"].map((s, i) => (
          <button
            key={s}
            title={help[s]}
            aria-description={help[s]}
            aria-pressed={full === Boolean(i)}
            onClick={() => setFull(Boolean(i))}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="card-measures" aria-busy={!stats && !error}>
        {stats ? (
          <>
            <dl>
              {[
                ["Distance", (stats[0] / 1000).toFixed(2) + " km"],
                ["Sprints", stats[1]],
                ["Top speed", stats[2].toFixed(1) + " km/h"],
                ["Event touches", stats[3]],
                ["Passes completed", stats[4]],
                ["Pass attempts", stats[5] ?? "Unavailable"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt tabIndex={0} title={help[k]} aria-description={help[k]}>
                    {k}
                  </dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <h3
              tabIndex={0}
              title={help["Position density"]}
              aria-description={help["Position density"]}
            >
              Position density
            </h3>
            <div
              className="heat"
              role="img"
              aria-label="Player position density, attacking up"
            >
              {stats[6].map((v, i) => (
                <i
                  key={i}
                  style={{
                    backgroundColor:
                      teamColor +
                      Math.round(
                        (v
                          ? 0.09 +
                            0.85 * Math.sqrt(v / Math.max(...stats[6], 1))
                          : 0) * 255,
                      )
                        .toString(16)
                        .padStart(2, "0"),
                  }}
                />
              ))}
            </div>
            <p className="note">↑ Own attack · darker cells show more time.</p>
          </>
        ) : (
          <p>{error || "Loading player measures…"}</p>
        )}
      </div>
      <p className="note">
        {full ? "Across both halves." : "From kickoff to the selected frame."}{" "}
        Movement sampled at 5 Hz. Sprints ≥25 km/h for 1 s. Event touches count
        recorded actions.
      </p>
      {clip.source === "SkillCorner" && (
        <p className="note">
          Broadcast-derived distances and speeds include extrapolated positions.
        </p>
      )}
    </dialog>
  );
}
