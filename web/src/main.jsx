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

import Controls from "./Controls";
import PlayerCard from "./PlayerCard";
import {
  defaults,
  examples,
  filtersFor,
  readView,
  storeView,
  urlView,
} from "./view";
import { forNewClip, groupClip, requestedCount } from "./formations";
import { stories } from "./stories";
import LineLegend from "./LineLegend";
import FormationEditor from "./FormationEditor";
import Panel from "./Panel";
import Landing from "./Landing";
import Tutorial from "./Tutorial";
import Card from "./Card";
import {
  CompareSlot,
  Measures,
  Transport,
  recommendations,
  speeds,
} from "./Studio";
import "./tokens.css";
import "./style.css";
import "./layout.css";
import "./entry.css";
import "./studio.css";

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
  const source = initial.source;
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
  const matchKeys = ids.map((id, i) => rows.find((r) => r.id === id)?.matchKey || slots[i].filters.match);
  const [dual, setDual] = useState(initial.dual);
  const [activeDepth, setLine] = useState(initial.activeDepth);
  const [editing, setEditing] = useState(null);
  const [selection, setSelection] = useState(null);
  const [settings, setOptions] = useState(initial.options);
  const [pro, setPro] = useState(
    () =>
      (new URLSearchParams(location.search).get("mode") ||
        localStorage.getItem("phase.mode")) === "pro",
  );
  const [normalized, setNormalized] = useState(
    !recovery && input.align !== "start",
  );
  const percent = pro && normalized && !recovery;
  const [isolated, setIsolated] = useState(false);
  const options = pro ? settings : defaults;
  function switchMode(next) {
    setPro(next);
    localStorage.setItem("phase.mode", next ? "pro" : "simple");
    const url = new URL(location.href);
    url.searchParams.set("mode", next ? "pro" : "simple");
    history.replaceState(null, "", url);
  }
  const story = stories.find(
    (s) =>
      s.key === input.story &&
      s.source === source &&
      Boolean(s.recovery) === Boolean(recovery) &&
      dual &&
      options.count === 3 &&
      slots.every(
        (slot, i) =>
          slot.id === s.ids[i] &&
          !slot.formation &&
          slot.bounds[0] === 0 &&
          slot.bounds[1] === lastSample,
      ),
  );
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
          groupClip(clip, pro ? slots[i].formation : undefined, options.count),
          slots[i].bounds,
        ),
      ),
    [first, second, slots, options.count, pro],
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
  const spans = clips.map((c) =>
    percent || !c ? 1 : c.duration / maxDuration,
  );
  const clocks = useMemo(
    () =>
      spans.map((span) => {
        const handlers = new Map();
        return {
          get value() {
            return Math.min(1, playback.value / span);
          },
          listeners: {
            add(draw) {
              const fn = (t) => draw(Math.min(1, t / span));
              handlers.set(draw, fn);
              playback.listeners.add(fn);
            },
            delete(draw) {
              playback.listeners.delete(handlers.get(draw));
              handlers.delete(draw);
            },
          },
        };
      }),
    [playback, spans[0], spans[1]],
  );
  const anchor = rows.find((r) => r.id === ids[0]);
  const suggestions = useMemo(
    () => recommendations(anchor, rows, fixtures[0]?.unavailable),
    [anchor, rows, fixtures[0]],
  );
  const shown = clips.slice(0, visible);
  const colors = shown.map(
    (c, i) => inks[fixtures[i]?.teamKeys?.[c?.team]] || "#275949",
  );
  const focus = counts.map((n) =>
    Math.max(0, depths[n]?.indexOf(activeDepth) ?? 0),
  );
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
    seek(recovery ? 0.25 : 0);
    setSelection(null);
  }, [seek, recovery]);
  function openPlayer(side, index) {
    seek(playback.value);
    setSlots((old) =>
      old.map((s, i) =>
        i === side
          ? { ...s, selected: [index] }
          : s.selected.length
            ? { ...s, selected: [] }
            : s,
      ),
    );
    setLine(playerDepth(clips[side], index));
    if (selection?.[0] === side && selection[1] === index) {
      closePlayer();
      return;
    }
    setIsolated(false);
    setSelection([side, index]);
  }
  function closePlayer() {
    if (selection) removePlayer(...selection);
    setIsolated(false);
    setSelection(null);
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
  useEffect(() => {
    if (!playing && !loading)
      storeView(
        {
          source,
          slots,
          options: settings,
          dual,
          cursor,
          speed,
          activeDepth,
          story: story?.key,
          mode: pro ? "pro" : "simple",
          align: normalized ? "phase" : "start",
        },
        library,
      );
  }, [
    source,
    slots,
    settings,
    dual,
    cursor,
    speed,
    activeDepth,
    playing,
    normalized,
    loading,
    pro,
  ]);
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
            (f) =>
              (spans[0] * (f.id - clip.startFrame)) /
              (clip.endFrame - clip.startFrame),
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
              speeds[
                Math.max(
                  0,
                  Math.min(
                    speeds.length - 1,
                    speeds.indexOf(v) + (e.key === "]" ? 1 : -1),
                  ),
                )
              ],
          );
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
  const alignment = (
    <div className="alignment" id="alignment">
      <span>Align</span>
      {["Start", "Recovery", ...(pro ? ["Normalized %"] : [])].map(
        (label, i) => (
          <button
            key={label}
            disabled={i === 1 && source === "Metrica"}
            aria-pressed={i === (recovery ? 1 : percent ? 2 : 0)}
            onClick={() => {
              if (Boolean(recovery) !== (i === 1))
                changeAlign(
                  i === 1 ? "recovery" : i === 2 ? "phase" : "start",
                  source,
                  slots,
                  settings,
                  dual,
                );
              else setNormalized(i === 2);
            }}
          >
            {label}
          </button>
        ),
      )}
    </div>
  );
  return (
    <main className={"studio " + (pro ? "pro" : "simple")}>
      <header className="studio-header">
        <button className="back" onClick={onMatches}>
          ← Matches
        </button>
        <div className="fixture-id">
          <div className="fixture-crests">
            {[fixtures[0]?.home, fixtures[0]?.away]
              .filter(Boolean)
              .map(
                (team) =>
                  fixtures[0].source !== "Metrica" && (
                    <img
                      key={team}
                      width="28"
                      height="28"
                      alt=""
                      src={
                        import.meta.env.BASE_URL +
                        "logos/" +
                        fixtures[0].teamKeys[team] +
                        ".png"
                      }
                      onError={(e) => (e.currentTarget.hidden = true)}
                    />
                  ),
              )}
          </div>
          <div>
            <small>
              {[fixtures[0]?.competition, fixtures[0]?.date]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <h1>{fixtures[0]?.match || "Match analysis"}</h1>
          </div>
        </div>
        <div className="mode-switch">
          {["Simple", "Pro"].map((m, i) => (
            <button
              key={m}
              aria-pressed={pro === Boolean(i)}
              onClick={() => switchMode(Boolean(i))}
            >
              {m}
            </button>
          ))}
        </div>
        <button
          ref={helpButton}
          className="guide-button"
          aria-label="Open tutorial"
          onClick={() => {
            seek(playback.value);
            setGuide(true);
          }}
        >
          ?
        </button>
      </header>
      {alignment}
      <div className="pitch-grid">
        {clips.slice(0, visible).map((clip, i) => (
          <Card
            key={i}
            className="pitch-card"
            title={"Pitch " + (i ? "B" : "A")}
            actions={
              dual && (
                <button
                  aria-label={"Remove pitch " + (i ? "B" : "A")}
                  onClick={() => {
                    closePlayer();
                    if (i === 0) setSlots(([a, b]) => [b, a]);
                    setDual(false);
                  }}
                >
                  ×
                </button>
              )
            }
          >
            <Panel
              side={i ? "B" : "A"}
              clip={clip}
              cursor={Math.min(1, cursor / spans[i])}
              options={options}
              isolate={isolated && selection?.[0] === i}
              seek={(t) => seek(t * spans[i])}
              activeLine={
                depths[counts[i]].includes(activeDepth)
                  ? depths[counts[i]].indexOf(activeDepth)
                  : null
              }
              clockRef={clocks[i]}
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
          </Card>
        ))}
        {!dual && (
          <CompareSlot
            items={suggestions}
            pro={pro}
            pick={(row) => {
              setSlot(1, row.id, filtersFor(row.id, catalog));
              setDual(true);
              seek(0);
            }}
          />
        )}
      </div>
      <LineLegend
        counts={counts.slice(0, visible)}
        activeDepth={activeDepth}
        choose={chooseLine}
      />
      {story && (
        <p
          className="story-caption"
          style={{ visibility: clips.every(Boolean) ? "visible" : "hidden" }}
        >
          {story.takeaway}
        </p>
      )}
      <Transport
        phases={options.phases}
        clips={shown}
        {...{
          spans,
          cursor,
          seek,
          pro,
          colors,
          playing,
          toggle,
          speed,
          setSpeed,
          recovery,
          percent,
        }}
        duration={maxDuration}
      />
      <Measures
        clips={shown}
        {...{ spans, cursor, seek, pro, colors, focus }}
        delta={recovery && options.changeSinceEvent}
        more={() => {
          switchMode(true);
          requestAnimationFrame(() =>
            document
              .getElementById("metrics")
              .scrollIntoView({ block: "center" }),
          );
        }}
      />
      {!pro &&
        (JSON.stringify(settings) !== JSON.stringify(defaults) ||
          slots.some((s) => s.formation)) && (
          <p>Simple uses the default display. Your Pro settings are saved.</p>
        )}
      {pro && (
        <Card title="Display settings" className="display-card">
          <Card title="Alignment" initialOpen={false}>
            <p>
              Start compares elapsed seconds. Recovery puts both possession wins
              at zero. Normalized compares the same fraction of each clip.
            </p>
            <a href="#alignment">Change alignment</a>
          </Card>
          <Card title="Clip selection" initialOpen={false}>
            <div className="selectors grid">
              {ids.slice(0, visible).map((id, i) => (
                <Selector
                  key={i}
                  matches={sourceMatches}
                  side={i ? "B" : "A"}
                  {...{ rows, id, recovery }}
                  filters={slots[i].filters}
                  select={setSlot}
                  index={i}
                />
              ))}
            </div>
          </Card>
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
        </Card>
      )}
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
          pro={pro}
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
          isolate={isolated}
          toggleIsolate={() => setIsolated(!isolated)}
          cursor={Math.min(1, cursor / spans[selection[0]])}
          focusLayer={focusLayer}
          onClose={closePlayer}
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

  function changeAlign(mode, source, slots, options, dual) {
    if (!recovery || library)
      previous.current[recovery ? "recovery" : "phase"] = urlView();
    setError("");
    const saved = previous.current[mode];
    // Keep a selected match and focal team where the other library has coverage.
    originIds.current = saved ? null : slots.map((s) => s.id);
    const next = saved
      ? {
          ...saved,
          dual,
          align: mode,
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
          dual,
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
    else {
      url.searchParams.delete("view");
      url.searchParams.delete("mode");
    }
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
        navigate({
          source,
          dual: false,
          cursor: 0,
          align: "start",
          slots: pair.map(({ id }) => ({ id })),
        })
      }
    />
  );
}
createRoot(document.getElementById("root")).render(<App />);
