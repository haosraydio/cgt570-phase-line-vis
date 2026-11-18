import React, { useEffect, useRef, useState } from "react";
import { lineNames } from "./data";

const files = import.meta.glob("../../data/processed/players/*/*.json", {
  eager: true,
  query: "?url",
  import: "default",
});

export default function PlayerCard({
  clip,
  playerIndex,
  cursor,
  count,
  onClose,
  focusLayer,
}) {
  const p = clip.players[playerIndex],
    dialog = useRef(null);
  const [full, setFull] = useState(false),
    [data, setData] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    const key =
      "../../data/processed/players/" + clip.statsKey + "/" + p.id + ".json";
    async function read() {
      if (!files[key])
        throw Error("Player measures are unavailable for this clip.");
      const response = await fetch(files[key], { signal: controller.signal });
      if (!response.ok) throw Error("Could not load player measures.");
      setData(await response.json());
    }
    read().catch((e) => {
      if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, [clip.statsKey, p.id]);
  const frame = clip.frames[Math.round(cursor * (clip.frames.length - 1))];
  const stats = data && (full ? data.full : data.frames[frame.id]);
  const line = clip.lines[count].findIndex((indices) =>
    indices.includes(playerIndex),
  );
  const position = [data?.role, line >= 0 ? lineNames(count)[line] : null]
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
        <button onClick={onClose} autoFocus aria-label="Close player card">
          Close ×
        </button>
      </div>
      <p className="shirt">#{p.no ?? "—"}</p>
      <h2>{p.name || "No. " + p.no}</h2>
      <p>
        {p.team}
        {position ? " · " + position : ""}
      </p>
      <div className="card-layers">
        <span>Selected clip</span>
        <button onClick={() => focusLayer("heat")}>Map this player</button>
        <button onClick={() => focusLayer("trail")}>Trace this player</button>
      </div>
      <div className="scope">
        {["To cursor", "Full match"].map((s, i) => (
          <button
            key={s}
            aria-pressed={full === Boolean(i)}
            onClick={() => setFull(Boolean(i))}
          >
            {s}
          </button>
        ))}
      </div>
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
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h3>Position density</h3>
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
                    "rgba(0,114,178," +
                    (v
                      ? 0.09 + 0.85 * Math.sqrt(v / Math.max(...stats[6], 1))
                      : 0) +
                    ")",
                }}
              />
            ))}
          </div>
          <p className="note">↑ Own attack · darker cells show more time.</p>
        </>
      ) : (
        <p>{error || "Loading player measures…"}</p>
      )}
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
