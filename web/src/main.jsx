import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import { catalog, readClip, clock, colors, lineNames } from "./data";
import { usePlayback } from "./usePlayback";
import Pitch from "./Pitch";
import Metrics from "./Metrics";
import { Timeline, StateReadout } from "./Timeline";
import Controls from "./Controls";
import PlayerCard from "./PlayerCard";
import "./style.css";

const disclosures = {
  IDSSE: "Official optical tracking · 25 Hz · DFL / CC BY 4.0",
  SkillCorner: "Broadcast extrapolation · 10 Hz · hollow = is_detected false",
  Metrica: "Anonymous tracking · Metrica Sports",
};
function useClip(id) {
  const [state, set] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    readClip(id, controller.signal)
      .then((clip) => {
        if (!controller.signal.aborted) set({ id, clip });
      })
      .catch((e) => {
        if (!controller.signal.aborted) set({ id, error: e.message });
      });
    return () => controller.abort();
  }, [id]);
  return state.id === id ? state : {};
}
function trim(clip, [lo, hi]) {
  if (!clip || (lo === 0 && hi === 50)) return clip;
  const frames = clip.frames.slice(lo, hi + 1),
    startFrame = frames[0].id,
    endFrame = frames.at(-1).id;
  return {
    ...clip,
    frames,
    startFrame,
    endFrame,
    start: clip.start + (startFrame - clip.startFrame) / clip.hz,
    duration: (endFrame - startFrame) / clip.hz,
    events: clip.events.filter((e) => e.f >= startFrame && e.f <= endFrame),
    phases: clip.phases
      .filter((p) => p.b >= startFrame && p.a <= endFrame)
      .map((p) => ({
        ...p,
        a: Math.max(startFrame, p.a),
        b: Math.min(endFrame, p.b),
      })),
  };
}
function Selector({ side, id, rows, select }) {
  const row = rows.find((c) => c.id === id);
  return (
    <div className="selector">
      <b>{side}</b>
      <div>
        <label>
          Match{" "}
          <select
            aria-label={"Match " + side}
            value={row.match}
            onChange={(e) =>
              select(rows.find((c) => c.match === e.target.value).id)
            }
          >
            {[...new Set(rows.map((c) => c.match))].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          Clip{" "}
          <select
            aria-label={"Clip " + side}
            value={id}
            onChange={(e) => select(e.target.value)}
          >
            {rows
              .filter((c) => c.match === row.match)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  H{c.half} {clock(c.start)} · {c.label} · {c.team}
                </option>
              ))}
          </select>
        </label>
      </div>
    </div>
  );
}
function App() {
  const [source, setSource] = useState(
    catalog.some((c) => c.source === "IDSSE") ? "IDSSE" : catalog[0].source,
  );
  const rows = catalog.filter((c) => c.source === source);
  const [ids, setIds] = useState(() => rows.slice(0, 2).map((c) => c.id));
  const [dual, setDual] = useState(true);
  const [selected, setSelected] = useState([[], []]);
  const [activeLine, setLine] = useState(null),
    [selection, setSelection] = useState(null);
  const [bounds, setBounds] = useState([
    [0, 50],
    [0, 50],
  ]);
  const [options, setOptions] = useState({
    interval: 6,
    count: 3,
    decay: 1.5,
    history: 9,
    formation: true,
    exposure: true,
    teamHeat: false,
    playerHeat: false,
    bandwidth: 3,
    heatOpacity: 0.65,
    trails: false,
    ballTrail: false,
    selectedOnly: false,
    ballHighlight: true,
    fadeTrail: true,
    trailWidth: 0.32,
    homeColor: "#2174aa",
    awayColor: "#a64b87",
    players: true,
    ball: true,
    opponent: "Fade",
    phases: true,
    pressure: false,
  });
  const states = [useClip(ids[0]), useClip(ids[1])];
  const first = states[0].clip,
    second = states[1].clip;
  const clips = useMemo(
    () => [trim(first, bounds[0]), trim(second, bounds[1])],
    [first, second, bounds],
  );
  const visible = dual ? 2 : 1,
    maxDuration = Math.max(
      ...clips.slice(0, visible).map((c) => c?.duration || 1),
    );
  const {
    clock: playback,
    cursor,
    playing,
    speed,
    setSpeed,
    seek,
    toggle,
  } = usePlayback(maxDuration);
  function reset() {
    seek(1);
    setSelection(null);
  }
  function openPlayer(side, index) {
    seek(playback.value);
    setSelected((current) =>
      current.map((list, i) =>
        i === side && !list.includes(index) ? [...list, index] : list,
      ),
    );
    setSelection([side, index]);
  }
  function focusLayer(kind) {
    const [side, index] = selection;
    setSelected((current) =>
      current.map((list, i) => (i === side ? [index] : list)),
    );
    setOptions((current) => ({
      ...current,
      ...(kind === "heat"
        ? { playerHeat: true }
        : { trails: true, selectedOnly: true }),
    }));
    setSelection(null);
  }
  function selectSource(value) {
    reset();
    setSelected([[], []]);
    setSource(value);
    setBounds([
      [0, 50],
      [0, 50],
    ]);
    setIds(
      catalog
        .filter((c) => c.source === value)
        .slice(0, 2)
        .map((c) => c.id),
    );
  }
  function setSlot(i, id) {
    reset();
    setSelected((current) => current.map((list, j) => (i === j ? [] : list)));
    setIds(ids.map((v, j) => (j === i ? id : v)));
    setBounds(bounds.map((v, j) => (j === i ? [0, 50] : v)));
  }
  function patch(key, value) {
    if (value && (key === "playerHeat" || key === "selectedOnly")) {
      setSelected((current) =>
        current.map((list, i) =>
          list.length || !clips[i]
            ? list
            : [clips[i].lines[options.count][0][0]],
        ),
      );
    }
    setOptions((old) => ({ ...old, [key]: value }));
    if (key === "count") setLine(null);
  }
  function setBoundary(i, j, index) {
    const raw = states[i].clip,
      next = bounds[i].slice();
    next[j] = index;
    if (
      next[1] <= next[0] ||
      (raw.frames[next[1]].id - raw.frames[next[0]].id) / raw.hz < 10
    )
      return;
    reset();
    setBounds(bounds.map((b, k) => (k === i ? next : b)));
  }
  return (
    <main>
      <header>
        <div className="brand">
          <span className="mark" aria-hidden="true">
            ≋
          </span>{" "}
          Phase Line
        </div>
        <div className="layout" aria-label="Pitch layout">
          {[1, 2].map((n) => (
            <button
              key={n}
              aria-pressed={n === visible}
              onClick={() => {
                setDual(n === 2);
                setSelection(null);
              }}
            >
              {n} {n === 1 ? "pitch" : "pitches"}
            </button>
          ))}
        </div>
      </header>
      <section className="title">
        <h1>Phase comparison</h1>
        <label>
          Source{" "}
          <select value={source} onChange={(e) => selectSource(e.target.value)}>
            {[...new Set(catalog.map((c) => c.source))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </section>
      <div className={"selectors grid " + (!dual ? "single" : "")}>
        {ids.slice(0, visible).map((id, i) => (
          <Selector
            key={i}
            side={i ? "B" : "A"}
            {...{ rows, id }}
            select={(id) => setSlot(i, id)}
          />
        ))}
      </div>
      <Timeline
        clips={clips.slice(0, visible)}
        cursor={cursor}
        setCursor={seek}
        phases={options.phases}
        playing={playing}
        play={toggle}
        speed={speed}
        setSpeed={setSpeed}
      />
      <div className="legend">
        <span className="legend-title">Formation lines</span>
        {lineNames(options.count).map((s, i) => (
          <button
            key={s}
            aria-pressed={activeLine === i}
            onClick={() => setLine(activeLine === i ? null : i)}
          >
            <i style={{ background: colors(options.count)[i] }} />
            {s}
          </button>
        ))}
        <a className="settings-link" href="#layers">
          Display settings ↓
        </a>
      </div>
      <div className={"grid " + (!dual ? "single" : "")}>
        {clips.slice(0, visible).map((clip, i) => (
          <article key={i}>
            {clip ? (
              <>
                <div className="sectionhead">
                  <div>
                    <small>
                      {i ? "B" : "A"} / {clip.label}
                    </small>
                    <h2>{clip.team}</h2>
                  </div>
                  <output>
                    H{clip.half} {clock(clip.start + cursor * clip.duration)}
                  </output>
                </div>
                <StateReadout {...{ clip, cursor }} />
                <div className="direction">Attack ↑</div>
                <Pitch
                  {...{ clip, options, activeLine }}
                  clock={playback}
                  selected={selected[i]}
                  onLine={setLine}
                  onPlayer={(index) => openPlayer(i, index)}
                />
                <Metrics
                  {...{ clip, cursor, options, activeLine }}
                  setCursor={seek}
                />
                <footer>
                  {disclosures[clip.source]}{" "}
                  <span>{clip.duration.toFixed(1)} s</span>
                </footer>
                <label className="playerselect">
                  Player{" "}
                  <select
                    aria-label={"Inspect player " + (i ? "B" : "A")}
                    value=""
                    onChange={(e) => {
                      if (e.target.value !== "") {
                        openPlayer(i, Number(e.target.value));
                      }
                    }}
                  >
                    <option value="">Inspect player…</option>
                    {clip.players.map((p, j) => (
                      <option key={p.id} value={j}>
                        {p.team} · #{p.no} {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                {selected[i].length > 0 && (
                  <div className="selected-roster">
                    <span>Selected</span>
                    {selected[i].map((j) => (
                      <button
                        key={j}
                        title={
                          "Remove " +
                          (clip.players[j].name || "#" + clip.players[j].no)
                        }
                        onClick={() =>
                          setSelected((current) =>
                            current.map((list, k) =>
                              k === i ? list.filter((n) => n !== j) : list,
                            ),
                          )
                        }
                      >
                        #{clip.players[j].no} ×
                      </button>
                    ))}
                  </div>
                )}
                {!selected[i].length &&
                  (options.playerHeat ||
                    (options.trails && options.selectedOnly)) && (
                    <p className="note">
                      Choose a player to display their layer.
                    </p>
                  )}
                <details>
                  <summary>Clip boundaries</summary>
                  {["Start", "End"].map((s, j) => (
                    <label key={s}>
                      {s}{" "}
                      <input
                        aria-label={(i ? "B" : "A") + " " + s}
                        type="range"
                        min="0"
                        max="50"
                        value={bounds[i][j]}
                        onChange={(e) => setBoundary(i, j, +e.target.value)}
                      />
                      <output>
                        {clock(clip.start + (j ? clip.duration : 0))}
                      </output>
                    </label>
                  ))}
                </details>
              </>
            ) : (
              <p>{states[i].error || "Loading clip…"}</p>
            )}
          </article>
        ))}
      </div>
      <Controls {...{ options, patch }} />
      {selection && clips[selection[0]] && (
        <PlayerCard
          clip={clips[selection[0]]}
          playerIndex={selection[1]}
          cursor={cursor}
          count={options.count}
          focusLayer={focusLayer}
          onClose={() => setSelection(null)}
        />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
