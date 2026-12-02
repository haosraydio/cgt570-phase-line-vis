import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import { dash, teamAssignments } from "./markers";
import Selector from "./Selector";
import { matches, catalog, readClip, colors, lineNames } from "./data";
import { usePlayback } from "./usePlayback";
import { Timeline } from "./Timeline";
import Controls from "./Controls";
import PlayerCard from "./PlayerCard";
import {
  defaults,
  examples,
  filtersFor,
  otherHalf,
  readView,
  storeView,
} from "./view";
import Panel from "./Panel";
import Landing, { Brand } from "./Landing";
import Tutorial, { firstTutorial } from "./Tutorial";
import "./style.css";
import "./layout.css";
import "./entry.css";

const disclosures = {
  IDSSE: "Official optical tracking · 25 Hz · DFL / CC BY 4.0",
  SkillCorner:
    "Broadcast extrapolation · 10 Hz · dashed border = is_detected false",
  Metrica: "Anonymous tracking · Metrica Sports",
};
function useClip(id) {
  const [state, set] = useState({});
  useEffect(() => {
    if (!id) return;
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
function Analysis({ onMatches, guideOnEntry }) {
  const helpButton = useRef(null);
  const [guide, setGuide] = useState(guideOnEntry);
  const [initial] = useState(readView);
  const [source, setSource] = useState(initial.source);
  const rows = useMemo(
    () => catalog.filter((c) => c.source === source),
    [source],
  );
  const sourceMatches = useMemo(
    () => matches.filter((m) => m.source === source),
    [source],
  );
  const [slots, setSlots] = useState(initial.slots);
  const ids = slots.map((s) => s.id);
  const matchKeys = ids.map((id) => rows.find((r) => r.id === id)?.matchKey);
  const assignments = useMemo(
    () => teamAssignments(sourceMatches, ...matchKeys),
    [sourceMatches, matchKeys[0], matchKeys[1]],
  );
  const [dual, setDual] = useState(initial.dual);
  const [activeLine, setLine] = useState(initial.activeLine);
  const [selection, setSelection] = useState(null);
  const [options, setOptions] = useState(initial.options);
  const states = [useClip(ids[0]), useClip(dual ? ids[1] : null)];
  const first = states[0].clip,
    second = states[1].clip;
  const clips = useMemo(
    () => [trim(first, slots[0].bounds), trim(second, slots[1].bounds)],
    [first, second, slots],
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
  } = usePlayback(maxDuration, initial);
  // Check restored trims against actual sample timestamps once geometry is available.
  useEffect(() => {
    setSlots((old) => {
      let changed = false;
      const next = old.map((s, i) => {
        const c = i ? second : first;
        if (!c) return s;
        const [a, b] = s.bounds;
        const badTrim =
          (c.frames[b].id - c.frames[a].id) / c.hz < 10 &&
          (a !== 0 || b !== 50);
        const selected = s.selected.filter((n) => n < c.players.length);
        if (!badTrim && selected.length === s.selected.length) return s;
        changed = true;
        return { ...s, bounds: badTrim ? [0, 50] : s.bounds, selected };
      });
      return changed ? next : old;
    });
  }, [first, second]);
  const reset = useCallback(() => {
    seek(1);
    setSelection(null);
  }, [seek]);
  function openPlayer(side, index) {
    seek(playback.value);
    setSlots((old) =>
      old.map((s, i) =>
        i === side && !s.selected.includes(index)
          ? { ...s, selected: [...s.selected, index] }
          : s,
      ),
    );
    const line = clips[side].lines[options.count].findIndex((g) =>
      g.includes(index),
    );
    setLine(line < 0 ? null : line);
    setSelection([side, index]);
  }
  function focusLayer(kind) {
    const [side, index] = selection;
    setSlots((old) =>
      old.map((s, i) => (i === side ? { ...s, selected: [index] } : s)),
    );
    setOptions((current) => ({
      ...current,
      ...(kind === "heat"
        ? { playerHeat: true }
        : { trails: true, selectedOnly: true }),
    }));
    setSelection(null);
  }
  function chooseLine(value) {
    setLine(value);
    setSlots((old) =>
      old.map((s) => (s.selected.length ? { ...s, selected: [] } : s)),
    );
  }
  function removePlayer(side, index) {
    const next = slots.map((s, i) =>
      i === side
        ? { ...s, selected: s.selected.filter((n) => n !== index) }
        : s,
    );
    setSlots(next);
    const focusSide = next[side].selected.length ? side : 1 - side;
    const line = clips[focusSide]?.lines[options.count].findIndex((g) =>
      g.includes(next[focusSide].selected.at(-1)),
    );
    setLine(line >= 0 ? line : null);
  }
  function selectSource(value) {
    reset();
    setLine(null);
    setSource(value);
    setSlots(
      examples[value].map((id) => ({
        id,
        filters: filtersFor(id),
        selected: [],
        bounds: [0, 50],
      })),
    );
  }
  const setSlot = useCallback(
    (index, id, filters) => {
      reset();
      setLine(null);
      setSlots((old) =>
        old.map((s, i) =>
          i === index
            ? {
                ...s,
                id,
                filters: filters ?? s.filters,
                ...(id !== s.id ? { bounds: [0, 50], selected: [] } : {}),
              }
            : s,
        ),
      );
    },
    [reset],
  );
  function patch(key, value) {
    if (value && (key === "playerHeat" || key === "selectedOnly")) {
      setSlots((old) =>
        old.map((s, i) =>
          s.selected.length || !clips[i]
            ? s
            : { ...s, selected: clips[i].lines[options.count][0].slice(0, 1) },
        ),
      );
    }
    setOptions((old) => ({ ...old, [key]: value }));
    if (key === "count") restoreFocusedLine(value);
    if (
      value &&
      (key === "playerHeat" || key === "selectedOnly") &&
      !slots.some((s) => s.selected.length) &&
      clips.some((c) => c?.lines[options.count][0].length)
    )
      setLine(0);
  }
  function restoreFocusedLine(count) {
    const side = slots.findIndex((s, i) => s.selected.length && clips[i]);
    const line =
      side < 0
        ? -1
        : clips[side].lines[count].findIndex((g) =>
            g.includes(slots[side].selected.at(-1)),
          );
    setLine(line >= 0 ? line : null);
  }
  function setBoundary(i, j, index) {
    const raw = states[i].clip,
      next = slots[i].bounds.slice();
    next[j] = index;
    if (
      next[1] <= next[0] ||
      (raw.frames[next[1]].id - raw.frames[next[0]].id) / raw.hz < 10
    )
      return;
    reset();
    setSlots((old) =>
      old.map((s, k) => (k === i ? { ...s, bounds: next } : s)),
    );
  }
  const counterpart = useMemo(
    () =>
      otherHalf(
        rows.find((r) => r.id === ids[0]),
        rows,
      ),
    [rows, ids[0]],
  );
  function changeLayout(n) {
    setDual(n === 2);
    setSelection(null);
  }
  function swap() {
    seek(playback.value);
    setSelection(null);
    setSlots(([a, b]) => [b, a]);
  }
  function compareHalf() {
    if (!counterpart) return;
    setSlot(1, counterpart.id, filtersFor(counterpart.id));
    changeLayout(2);
  }
  useEffect(() => {
    if (!playing)
      storeView({ source, slots, options, dual, cursor, speed, activeLine });
  }, [source, slots, options, dual, cursor, speed, activeLine, playing]);
  useEffect(() => {
    function shortcut(e) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        selection ||
        guide ||
        e.target.closest("input,select,textarea,[contenteditable=true]")
      )
        return;
      if (e.key === " " && e.target.closest("button,a,summary")) return;
      switch (e.key) {
        case " ":
          if (clips.slice(0, visible).some(Boolean)) toggle();
          break;
        case "ArrowLeft":
        case "ArrowRight": {
          const clip = clips.slice(0, visible).find(Boolean);
          if (!clip) return;
          const times = clip.frames.map(
            (f) => (f.id - clip.startFrame) / (clip.endFrame - clip.startFrame),
          );
          seek(
            e.key === "ArrowLeft"
              ? (times.findLast((t) => t < playback.value - 0.00001) ?? 0)
              : (times.find((t) => t > playback.value + 0.00001) ?? 1),
          );
          break;
        }
        case "[":
        case "]":
          setSpeed(
            (v) =>
              [0.5, 1, 2][
                Math.max(
                  0,
                  Math.min(
                    2,
                    [0.5, 1, 2].indexOf(v) + (e.key === "]" ? 1 : -1),
                  ),
                )
              ],
          );
          break;
        case "1":
        case "2":
          changeLayout(+e.key);
          break;
        default:
          return;
      }
      e.preventDefault();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [selection, guide, clips, visible, playback, seek, toggle, setSpeed]);
  return (
    <main>
      <header>
        <Brand />
        <div className="analysis-nav">
          <button onClick={onMatches}>Matches</button>
          <button
            ref={helpButton}
            className="guide-button"
            aria-label="Open tutorial"
            title="Open tutorial"
            onClick={() => {
              seek(playback.value);
              setGuide(true);
            }}
          >
            ?
          </button>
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
        </div>
      </header>
      <section className="title">
        <h1>Phase comparison</h1>
        <label>
          Source{" "}
          <select
            aria-label="Source"
            value={source}
            onChange={(e) => selectSource(e.target.value)}
          >
            {[...new Set(catalog.map((c) => c.source))].map((s) => (
              <option key={s} value={s}>
                {s} · {matches.filter((m) => m.source === s).length} matches ·{" "}
                {catalog.filter((c) => c.source === s).length} segments
              </option>
            ))}
          </select>
        </label>
      </section>
      <div className="compare-actions">
        <button
          type="button"
          onClick={swap}
          disabled={!dual}
          title="Exchange both selections, filters and trims"
        >
          Swap A/B
        </button>
        <button
          type="button"
          onClick={compareHalf}
          disabled={!counterpart}
          title={
            counterpart
              ? "Compare A with a segment from the opposite half"
              : "No opposite-half segment for A"
          }
        >
          Same match, other half
        </button>
      </div>
      <div className={"selectors grid " + (!dual ? "single" : "")}>
        {ids.slice(0, visible).map((id, i) => (
          <Selector
            key={source + i}
            matches={sourceMatches}
            side={i ? "B" : "A"}
            {...{ rows, id }}
            filters={slots[i].filters}
            select={setSlot}
            index={i}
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
            title={s}
            aria-label={s}
            style={{
              "--depth-slot": options.count === 3 && i === 2 ? 4 : i + 1,
            }}
            aria-pressed={activeLine === i}
            onClick={() => chooseLine(activeLine === i ? null : i)}
          >
            <svg width="16" height="6" aria-hidden="true">
              <line
                x2="16"
                y1="3"
                y2="3"
                stroke={colors(options.count)[i]}
                strokeWidth="2.4"
                strokeDasharray={dash(options.count, i)
                  .map((x) => x * 1.6)
                  .join(" ")}
              />
            </svg>
            <span>{s}</span>
          </button>
        ))}
        <a className="settings-link" href="#layers">
          Display settings ↓
        </a>
      </div>
      <div className={"grid " + (!dual ? "single" : "")}>
        {clips.slice(0, visible).map((clip, i) => (
          <Panel
            key={i}
            side={i ? "B" : "A"}
            {...{ clip, cursor, options, activeLine, seek }}
            clockRef={playback}
            selected={slots[i].selected}
            bounds={slots[i].bounds}
            assignments={assignments}
            disclosure={disclosures[source]}
            status={
              !ids[i]
                ? "No segments match these filters."
                : states[i].error || "Loading clip…"
            }
            onPlayer={(j) => openPlayer(i, j)}
            onLine={chooseLine}
            onBoundary={(j, n) => setBoundary(i, j, n)}
            remove={(j) => removePlayer(i, j)}
          />
        ))}
      </div>
      <Controls
        {...{ options, patch }}
        reset={() => {
          setOptions(defaults);
          restoreFocusedLine(defaults.count);
        }}
      />
      {guide && (
        <Tutorial
          onClose={() => {
            setGuide(false);
            helpButton.current.focus({ preventScroll: true });
          }}
        />
      )}
      {selection && clips[selection[0]] && (
        <PlayerCard
          clip={clips[selection[0]]}
          playerIndex={selection[1]}
          teamColor={
            assignments.get(clips[selection[0]].players[selection[1]].team)
              ? options.awayColor
              : options.homeColor
          }
          cursor={cursor}
          count={options.count}
          focusLayer={focusLayer}
          onClose={() => setSelection(null)}
        />
      )}
    </main>
  );
}
const isAnalysis = () => new URLSearchParams(location.search).has("view");

function App() {
  const [analysis, setAnalysis] = useState(isAnalysis);
  const [teamKey, setTeamKey] = useState("");
  const [guideOnEntry, setGuideOnEntry] = useState(false);
  useEffect(() => {
    const restore = () => {
      setGuideOnEntry(false);
      setAnalysis(isAnalysis());
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  function navigate(view) {
    const url = new URL(location.href);
    url.hash = "";
    if (view) url.searchParams.set("view", JSON.stringify(view));
    else url.searchParams.delete("view");
    history.pushState(null, "", url);
    setGuideOnEntry(Boolean(view) && firstTutorial());
    setAnalysis(Boolean(view));
    window.scrollTo(0, 0);
  }
  return analysis ? (
    <Analysis onMatches={() => navigate(null)} guideOnEntry={guideOnEntry} />
  ) : (
    <Landing
      {...{ teamKey, setTeamKey }}
      onDive={(source, pair) =>
        navigate({ source, slots: pair.map(({ id }) => ({ id })) })
      }
    />
  );
}
createRoot(document.getElementById("root")).render(<App />);
