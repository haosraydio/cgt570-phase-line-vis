import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import "./fonts.css";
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
import FormationEditor from "./FormationEditor";
import Panel from "./Panel";
import Landing, { Brand } from "./Landing";
import Tutorial from "./Tutorial";
import Card, { Disclosure } from "./Card";
import CompareSlot, { ClipPicker, comparisonIndex } from "./CompareSlot";
import Scoreboard from "./Scoreboard";
import MatchStats, { useMatchStats } from "./MatchStats";
import { Measures, Transport, speeds } from "./Studio";
import { Button, IconButton, SegmentedControl, TooltipProvider } from "./ui";
import "./tokens.css";
import "./base.css";
import "./interface.css";
import "./field-layout.css";
import "./match-stats.css";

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
  clearAlignmentHistory,
  loading,
  loadError,
}) {
  const { catalog, matches, readClip, recovery } = library;
  const lastSample = recovery ? 200 : 50;
  const helpButton = useRef(null);
  const [initial] = useState(() => readView(library, input));
  const [slots, setSlots] = useState(initial.slots);
  const ids = slots.map((s) => s.id);
  const index = useMemo(
    () => comparisonIndex(matches, catalog),
    [matches, catalog],
  );
  const matchKeys = ids.map(
    (id, i) => index.byId.get(id)?.matchKey || slots[i].filters.match,
  );
  const slotSources = matchKeys.map(
    (key) => index.fixtures.get(key)?.source || initial.source,
  );
  const source = slotSources[0];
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
  const [changingSide, setChangingSide] = useState(null);
  const [modeChosen, setModeChosen] = useState(false);
  function switchMode(next) {
    setModeChosen(true);
    setOverrides({});
    setChangingSide(null);
    setPro(next);
    localStorage.setItem("phase.mode", next ? "pro" : "simple");
    const url = new URL(location.href);
    url.searchParams.delete("panels");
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
        index.fixtures.get(key),
      ),
    [index, matchKeys[0], matchKeys[1], dual],
  );
  const inks = useMemo(
    () => fixtureColors(fixtures, options.teamColors),
    [fixtures, options.teamColors],
  );
  const [overrides, setOverrides] = useState(() => {
    const tokens = new URLSearchParams(location.search).get("panels")?.split(",") || [];
    return Object.fromEntries(tokens.filter(t => /^-?(stats|pitchA|pitchB|timeline|metrics|settings)$/.test(t))
      .map(t => [t.replace(/^-/, ""), !t.startsWith("-")]));
  });
  function panel(key, fallback) {
    return {open: overrides[key] ?? fallback, onOpenChange: open => {
      const next = {...overrides, [key]:open};
      setOverrides(next);
      const url = new URL(location.href);
      url.searchParams.set("panels", Object.entries(next).map(([name,on]) => (on ? "" : "-")+name).join(","));
      history.replaceState(history.state, "", url);
    }};
  }
  const statsPanel = panel("stats", !pro);
  const stats = useMatchStats(fixtures[0]?.key, statsPanel.open);
  const pitchDefault = pro || (!modeChosen && (stats === null || stats?.rows.length === 0));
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
  const anchor = index.byId.get(ids[0]);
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
    if (selection?.[0] === side && selection[1] === index) {
      closePlayer();
      return;
    }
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
    setIsolated(false);
    setSelection([side, index]);
  }
  function closePlayer() {
    if (selection) removePlayer(...selection);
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
    if (selection?.[0] === side && (index === undefined || selection[1] === index)) {
      setSelection(null);
      setIsolated(false);
    }
    const next = slots.map((s, i) =>
      i === side
        ? { ...s, selected: index === undefined ? [] : s.selected.filter((n) => n !== index) }
        : s,
    );
    setSlots(next);
    const focusSide = next[side].selected.length ? side : 1 - side;
    setLine(playerDepth(clips[focusSide], next[focusSide].selected.at(-1)));
  }
  const setSlot = useCallback(
    (index, id, filters) => {
      clearAlignmentHistory();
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
    [reset, clearAlignmentHistory, lastSample],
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
        e.target.closest("dialog,input,select,textarea,[contenteditable=true]")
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
      <strong>Line up by</strong>
      <SegmentedControl label="Time alignment" value={recovery ? 1 : percent ? 2 : 0}
        options={["Phase start", "Ball won", ...(pro ? ["% of clip"] : [])].map((label,i) => ({
          label,value:i,disabled:i === 1 && slotSources.slice(0,visible).includes("Metrica"),
          title:["Compare real seconds from the start of each clip.",slotSources.slice(0,visible).includes("Metrica") ? "No recovery windows in this sample match." : "Zero marks the moment possession was won.","Compare the same percentage of each clip’s duration."][i]
        }))} onChange={i => {
          if (Boolean(recovery) !== (i === 1)) changeAlign(i === 1 ? "recovery" : i === 2 ? "phase" : "start", source, slots, settings, dual);
          else setNormalized(i === 2);
        }}/>
    </div>
  );
  return (
    <main className={"studio " + (pro ? "pro" : "simple")}>
      <header className="studio-header">
        <nav className="workspace-nav" aria-label="Analysis navigation">
          <Button className="back" onClick={onMatches}>
            ← Matches
          </Button>
          <Brand onHome={onMatches} />
          <SegmentedControl className="mode-switch" label="Workspace mode" value={pro} onChange={switchMode}
            options={[{value:false,label:"Simple"},{value:true,label:"Pro"}]} />
          <IconButton
            ref={helpButton}
            className="guide-button"
            aria-label="Open tutorial"
            onClick={() => {
              seek(playback.value);
              setGuide(true);
            }}
          >
            ?
          </IconButton>
        </nav>
        <Scoreboard fixture={fixtures[0]} />
      </header>
      <MatchStats fixture={fixtures[0]} data={stats} inks={inks} panel={statsPanel}/>
      <div className="pitch-grid" data-collapsed={!panel("pitchA", pitchDefault).open}>
        {clips.slice(0, visible).map((clip, i) => (
          <Panel
              key={i}
              onChangeClip={() => { seek(playback.value); setChangingSide(i); }}
              panel={panel(i ? "pitchB" : "pitchA", pitchDefault)}
              row={index.byId.get(ids[i])}
              lineCount={counts[i]}
              activeDepth={activeDepth}
              chooseLine={chooseLine}
              onRemove={dual ? () => {
                closePlayer();
                clearAlignmentHistory();
                if (i === 0) setSlots(([a, b]) => [b, a]);
                setDual(false);
              } : undefined}
              side={i ? "B" : "A"}
              clip={clip}
              cursor={Math.min(1, cursor / spans[i])}
              options={options}
              isolate={isolated && selection?.[0] === i}
              cardOpen={selection?.[0] === i}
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
              disclosure={disclosures[slotSources[i]]}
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
        {!dual && (
          <CompareSlot
            index={index}
            anchor={anchor}
            pro={pro}
            pick={(row) => {
              setSlot(1, row.id, filtersFor(row.id, catalog));
              setDual(true);
              seek(0);
            }}
          />
        )}
      </div>
      {changingSide !== null && <ClipPicker
        title={"Change clip " + (changingSide ? "B" : "A")}
        index={index}
        anchor={index.byId.get(dual ? ids[1-changingSide] : ids[changingSide])}
        excludeId={ids[changingSide]}
        onClose={() => setChangingSide(null)}
        pick={row => {
          setSlot(changingSide, row.id, filtersFor(row.id, catalog));
          setChangingSide(null);
        }}
      />}
      {story && (
        <p
          className="story-caption"
          style={{ visibility: clips.every(Boolean) ? "visible" : "hidden" }}
        >
          {story.takeaway}
        </p>
      )}
      <Transport
        panel={panel("timeline", pro)}
        alignment={alignment}
        fixtures={fixtures}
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
        panel={panel("metrics", pro)}
        duration={maxDuration}
        percent={percent}
        recovery={recovery}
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
      <Card title="Display settings" className="display-card" {...panel("settings", pro)}>
        {pro ? <>
          <Disclosure className="settings-section" title="Clip selection" initialOpen={false}>
            <div className="settings-selectors">
              {ids.slice(0, visible).map((id, i) => (
                <Selector
                  key={i}
                  matches={index.bySource.get(slotSources[i])?.matches || []}
                  side={i ? "B" : "A"}
                  rows={index.bySource.get(slotSources[i])?.rows || []}
                  {...{ id, recovery }}
                  filters={slots[i].filters}
                  select={setSlot}
                  index={i}
                />
              ))}
            </div>
          </Disclosure>
          <Controls
            {...{ options, patch, recovery, fixtures, inks }}
            groupControls={slots.map((slot, i) => (
              <Button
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
              </Button>
            ))}
            reset={() => {
              setOptions(defaults);
              const next = slots.map((s) => ({ ...s, formation: undefined }));
              setSlots(next);
              restoreFocusedLine(defaults.count, next);
            }}
          />
        </> : <Button onClick={() => switchMode(true)}>Open Pro display settings</Button>}
      </Card>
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
  const clearAlignmentHistory = useCallback(() => {
    previous.current = {};
  }, []);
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
    const saved = previous.current[mode === "recovery" ? "recovery" : "phase"];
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
      clearAlignmentHistory={clearAlignmentHistory}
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
    url.searchParams.delete("panels");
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
createRoot(document.getElementById("root")).render(<TooltipProvider delayDuration={300}><App /></TooltipProvider>);
