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
import { depths, depthIndex } from "./markers";
import { fixtureColors } from "./teamColors";
import Selector from "./Selector";
import { matches, catalog, readClip } from "./data";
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
  urlView,
} from "./view";
import { forNewClip, groupClip, requestedCount } from "./formations";
import { stories } from "./stories";
import LineLegend from "./LineLegend";
import FormationEditor from "./FormationEditor";
import Panel from "./Panel";
import Landing, { Brand } from "./Landing";
import Tutorial from "./Tutorial";
import "./tokens.css";
import "./style.css";
import "./layout.css";
import "./entry.css";

const disclosures = {
  IDSSE: "Official optical tracking · 25 Hz · DFL / CC BY 4.0",
  SkillCorner:
    "Broadcast extrapolation · 10 Hz · dashed border = is_detected false",
  Metrica: "Anonymous tracking · Metrica Sports",
};
function useClip(id, load) {
  const [state, set] = useState({});
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    load(id, controller.signal)
      .then((clip) => {
        if (!controller.signal.aborted) set({ id, clip });
      })
      .catch((e) => {
        if (!controller.signal.aborted) set({ id, error: e.message });
      });
    return () => controller.abort();
  }, [id, load]);
  return state.id === id ? state : {};
}
function trim(clip, [lo, hi]) {
  if (!clip || (lo === 0 && hi === clip.frames.length - 1)) return clip;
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
function playerDepth(clip, player) {
  if (!clip) return null;
  const line = clip.groups.findIndex((group) => group.includes(player));
  return depthIndex(clip.groups.length, line) ?? null;
}

const phaseLibrary = { matches, catalog, examples, readClip };
const pendingRecovery = {
  recovery: true,
  matches: [],
  catalog: [],
  examples: { IDSSE: ["", ""] },
  readClip: async () => null,
};

function Analysis({
  onMatches,
  guide,
  setGuide,
  library,
  input,
  changeAlign,
  loading,
  loadError,
}) {
  const { catalog, matches, examples, readClip, recovery } = library;
  const lastSample = recovery ? 200 : 50;
  const helpButton = useRef(null);
  const [initial] = useState(() => readView(library, input));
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
  const [dual, setDual] = useState(initial.dual);
  const [activeDepth, setLine] = useState(initial.activeDepth);
  const [editing, setEditing] = useState(null);
  const [selection, setSelection] = useState(null);
  const [options, setOptions] = useState(initial.options);
  const story = stories.find(s => s.key === input.story && s.source === source &&
    Boolean(s.recovery) === Boolean(recovery) && dual && options.count === 3 &&
    slots.every((slot, i) => slot.id === s.ids[i] && !slot.formation &&
      slot.bounds[0] === 0 && slot.bounds[1] === lastSample));
  const fixtures = useMemo(
    () =>
      [matchKeys[0], dual && matchKeys[1]].map((key) =>
        sourceMatches.find((m) => m.key === key),
      ),
    [sourceMatches, matchKeys[0], matchKeys[1], dual],
  );
  const inks = useMemo(
    () => fixtureColors(fixtures, options.teamColors),
    [fixtures, options.teamColors],
  );
  const states = [
    useClip(ids[0], readClip),
    useClip(dual ? ids[1] : null, readClip),
  ];
  const first = states[0].clip,
    second = states[1].clip;
  const clips = useMemo(
    () =>
      [first, second].map((clip, i) =>
        trim(
          groupClip(clip, slots[i].formation, options.count),
          slots[i].bounds,
        ),
      ),
    [first, second, slots, options.count],
  );
  const visible = dual ? 2 : 1,
    maxDuration = recovery
      ? 20
      : Math.max(...clips.slice(0, visible).map((c) => c?.duration || 1));
  const counts = clips.map(
    (c, i) =>
      c?.groups.length ?? requestedCount(slots[i].formation, options.count),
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
          (a !== 0 || b !== lastSample);
        const selected = s.selected.filter((n) => n < c.players.length);
        if (!badTrim && selected.length === s.selected.length) return s;
        changed = true;
        return { ...s, bounds: badTrim ? [0, lastSample] : s.bounds, selected };
      });
      return changed ? next : old;
    });
  }, [first, second]);
  const reset = useCallback(() => {
    seek(recovery ? 0.25 : 1);
    setSelection(null);
  }, [seek, recovery]);
  function openPlayer(side, index) {
    seek(playback.value);
    setSlots((old) =>
      old.map((s, i) =>
        i === side && !s.selected.includes(index)
          ? { ...s, selected: [...s.selected, index] }
          : s,
      ),
    );
    setLine(playerDepth(clips[side], index));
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
    setLine(playerDepth(clips[focusSide], next[focusSide].selected.at(-1)));
  }
  function selectSource(value) {
    reset();
    setLine(null);
    setSource(value);
    setSlots(
      examples[value].map((id, i) => ({
        id,
        filters: filtersFor(id, catalog),
        formation: forNewClip(slots[i].formation),
        selected: [],
        bounds: [0, lastSample],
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
                ...(id !== s.id
                  ? {
                      bounds: [0, lastSample],
                      selected: [],
                      formation: forNewClip(s.formation),
                    }
                  : {}),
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
            : { ...s, selected: clips[i].groups[0].slice(0, 1) },
        ),
      );
    }
    setOptions((old) => ({ ...old, [key]: value }));
    if (key === "count") restoreFocusedLine(value);
    if (
      value &&
      (key === "playerHeat" || key === "selectedOnly") &&
      !slots.some((s) => s.selected.length) &&
      clips.some((c) => c?.groups[0].length)
    )
      setLine(0);
  }
  function restoreFocusedLine(count, nextSlots = slots, preferredSide) {
    const side = nextSlots[preferredSide]?.selected.length
      ? preferredSide
      : nextSlots.findIndex(
          (slot, i) => slot.selected.length && states[i].clip,
        );
    const slot = nextSlots[side];
    setLine(
      slot
        ? playerDepth(
            groupClip(states[side].clip, slot.formation, count),
            slot.selected.at(-1),
          )
        : null,
    );
  }
  function changeFormation(formation) {
    const next = slots.map((slot, i) =>
      i === editing ? { ...slot, formation } : slot,
    );
    setSlots(next);
    restoreFocusedLine(options.count, next, editing);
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
    setSlot(1, counterpart.id, filtersFor(counterpart.id, catalog));
    changeLayout(2);
  }
  useEffect(() => {
    if (!playing && !loading)
      storeView(
        { source, slots, options, dual, cursor, speed, activeDepth, story: story?.key },
        library,
      );
  }, [source, slots, options, dual, cursor, speed, activeDepth, playing]);
  useEffect(() => {
    function shortcut(e) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        selection ||
        guide ||
        editing != null ||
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
  }, [
    selection,
    guide,
    editing,
    clips,
    visible,
    playback,
    seek,
    toggle,
    setSpeed,
  ]);
  return (
    <main>
      <header>
        <Brand onHome={onMatches} />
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
                {catalog.filter((c) => c.source === s).length}{" "}
                {recovery ? "windows" : "segments"}
              </option>
            ))}
          </select>
        </label>
      </section>
      <div className="compare-actions">
        <label className="align-control" title="Compare the same fraction of two clips or the same seconds before and after winning the ball.">
          Align
          <select
            aria-label="Align"
            value={recovery ? "recovery" : "phase"}
            onChange={(e) =>
              changeAlign(e.target.value, source, slots, options)
            }
          >
            <option value="phase">Phase (% of duration)</option>
            <option value="recovery" disabled={source === "Metrica"}>
              {source === "Metrica"
                ? "Recovery unavailable for Metrica"
                : "Recovery (seconds from event)"}
            </option>
          </select>
        </label>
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
            {...{ rows, id, recovery }}
            filters={slots[i].filters}
            select={setSlot}
            index={i}
          />
        ))}
      </div>
      <Timeline
        recovery={recovery}
        clips={clips.slice(0, visible)}
        cursor={cursor}
        setCursor={seek}
        phases={options.phases}
        playing={playing}
        play={toggle}
        speed={speed}
        setSpeed={setSpeed}
      />
      <LineLegend
        counts={counts.slice(0, visible)}
        activeDepth={activeDepth}
        choose={chooseLine}
      />
      <div className={"grid " + (!dual ? "single" : "")}>
        {clips.slice(0, visible).map((clip, i) => (
          <Panel
            key={i}
            side={i ? "B" : "A"}
            {...{ clip, cursor, options, seek }}
            activeLine={
              depths[counts[i]].includes(activeDepth)
                ? depths[counts[i]].indexOf(activeDepth)
                : null
            }
            clockRef={playback}
            selected={slots[i].selected}
            bounds={slots[i].bounds}
            recovery={recovery}
            fixture={fixtures[i]}
            inks={inks}
            disclosure={disclosures[source]}
            status={
              loading
                ? loadError || "Loading recovery index…"
                : !ids[i]
                  ? "No segments match these filters."
                  : states[i].error || "Loading clip…"
            }
            onPlayer={(j) => openPlayer(i, j)}
            onLine={(line) => chooseLine(depthIndex(counts[i], line) ?? null)}
            onBoundary={(j, n) => setBoundary(i, j, n)}
            remove={(j) => removePlayer(i, j)}
          />
        ))}
      </div>
      {story && <p className="story-caption" style={{ visibility: clips.every(Boolean) ? "visible" : "hidden" }}>{story.takeaway}</p>}
      <Controls
        {...{ options, patch, recovery, fixtures, inks }}
        groupControls={slots.map((slot, i) => (
          <button
            type="button"
            key={i}
            title="Auto groups by depth. Templates and custom sizes group by starting position and keep membership fixed."
            disabled={i >= visible || !clips[i]}
            aria-label={"Edit lines " + (i ? "B" : "A")}
            onClick={() => {
              seek(playback.value);
              setEditing(i);
            }}
          >
            {(i ? "B" : "A") +
              " · " +
              (slot.formation?.mode === "custom"
                ? slot.formation.pattern
                : slot.formation?.mode.replace("auto", "Auto ") || "Auto")}
          </button>
        ))}
        reset={() => {
          setOptions(defaults);
          const next = slots.map((s) => ({ ...s, formation: undefined }));
          setSlots(next);
          restoreFocusedLine(defaults.count, next);
        }}
      />
      {editing != null && clips[editing] && (
        <FormationEditor
          onMatches={onMatches}
          side={editing ? "B" : "A"}
          clip={clips[editing]}
          config={slots[editing].formation}
          change={changeFormation}
          close={() => setEditing(null)}
        />
      )}
      {guide && (
        <Tutorial
          recovery={recovery}
          onClose={() => {
            setGuide(false);
            helpButton.current.focus({ preventScroll: true });
          }}
        />
      )}
      {selection && clips[selection[0]] && (
        <PlayerCard
          onMatches={onMatches}
          clip={clips[selection[0]]}
          playerIndex={selection[1]}
          teamColor={
            inks[
              fixtures[selection[0]].teamKeys[
                clips[selection[0]].players[selection[1]].team
              ]
            ]
          }
          cursor={cursor}
          focusLayer={focusLayer}
          onClose={() => setSelection(null)}
        />
      )}
    </main>
  );
}
function Workspace(props) {
  const [input, setInput] = useState(urlView);
  const [library, setLibrary] = useState(null);
  const [error, setError] = useState("");
  const previous = useRef({});
  const originIds = useRef(null);
  const recovery = input.align === "recovery";
  useEffect(() => {
    if (!recovery || library) return;
    let active = true;
    import("./recovery")
      .then((module) => module.recoveryLibrary(matches))
      .then((data) => {
        if (active) setLibrary(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [recovery, library]);

  function changeAlign(mode, source, slots, options) {
    if (!recovery || library)
      previous.current[recovery ? "recovery" : "phase"] = urlView();
    setError("");
    const saved = previous.current[mode];
    // Keep a selected match and focal team where the other library has coverage.
    originIds.current = saved ? null : slots.map((s) => s.id);
    const next = saved
      ? {
          ...saved,
          options: {
            ...options,
            changeSinceEvent:
              mode === "recovery" && !!saved.options?.changeSinceEvent,
          },
        }
      : {
          source,
          options,
          align: mode,
        };

    setInput(next);
  }
  const data = recovery ? library || pendingRecovery : phaseLibrary;
  let initial = input;
  if (originIds.current && data !== pendingRecovery) {
    const from = recovery ? phaseLibrary : library;
    const chosen = [];
    for (const id of originIds.current) {
      const row = from?.catalog.find((r) => r.id === id);
      const candidates = data.catalog.filter(
        (r) => r.matchKey === row?.matchKey && !chosen.includes(r.id),
      );
      const best = candidates.sort(
        (a, b) =>
          Number(b.team === row.team) - Number(a.team === row.team) ||
          Number(b.half === row.half) - Number(a.half === row.half) ||
          Math.abs(a.start - row.start) - Math.abs(b.start - row.start),
      )[0];
      chosen.push(best?.id);
    }
    initial = { ...input, slots: chosen.map((id) => ({ id })) };
  }
  return (
    <Analysis
      {...props}
      key={recovery ? (library ? "recovery" : "pending") : "phase"}
      input={initial}
      library={data}
      changeAlign={changeAlign}
      loading={data === pendingRecovery}
      loadError={error}
    />
  );
}
const isAnalysis = () => new URLSearchParams(location.search).has("view");

function App() {
  const [analysis, setAnalysis] = useState(isAnalysis);
  const [teamKey, setTeamKey] = useState("");
  const [guide, setGuide] = useState(true);
  useEffect(() => {
    const restore = () => {
      setTeamKey("");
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
    if (view) setGuide(true);
    if (!view) {
      setTeamKey("");
      if (analysis) setGuide(false);
    }
    setAnalysis(Boolean(view));
    window.scrollTo(0, 0);
  }
  return analysis ? (
    <Workspace onMatches={() => navigate(null)} {...{ guide, setGuide }} />
  ) : (
    <Landing
      {...{ teamKey, setTeamKey }}
      onHome={() => {
        setTeamKey("");
        window.scrollTo(0, 0);
      }}
      onDive={(source, pair) =>
        navigate({ source, slots: pair.map(({ id }) => ({ id })) })
      }
    />
  );
}
createRoot(document.getElementById("root")).render(<App />);
