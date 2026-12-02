import { catalog, matches } from "./data";

import { forNewClip, readFormation } from "./formations";
import { depths } from "./markers";

export const examples = {
  IDSSE: ["idsse-J03WMX-75094", "idsse-J03WMX-136121"],
  SkillCorner: ["sc-1925299-10437", "sc-1925299-15041"],
  Metrica: ["metrica-1789", "metrica-89505"],
};
export const defaults = {
  changeSinceEvent: false,
  interval: 6,
  count: 3,
  decay: 1.5,
  history: 9,
  formation: true,
  exposure: "fade",
  currentOrder: false,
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
  homeColor: "#15557d",
  awayColor: "#98420f",
  players: true,
  ball: true,
  opponent: "Fade",
  phases: true,
  pressure: false,
};
const ranges = {
  interval: [1, 16, 1],
  decay: [0, 4, 0.25],
  history: [1, 16, 1],
  bandwidth: [1, 8, 0.5],
  heatOpacity: [0.1, 1, 0.05],
  trailWidth: [0.16, 0.96, 0.08],
};
const choices = {
  count: [3, 4],
  exposure: ["current", "fade", "persist"],
  opponent: ["Fade", "Emphasize", "Hide"],
};
function validSetting(key, v) {
  if (choices[key]) return choices[key].includes(v);
  if (ranges[key]) {
    const [lo, hi, step] = ranges[key],
      n = (v - lo) / step;
    return (
      Number.isFinite(v) &&
      v >= lo &&
      v <= hi &&
      Math.abs(n - Math.round(n)) < 1e-7
    );
  }
  return typeof defaults[key] === "boolean"
    ? typeof v === "boolean"
    : typeof v === "string" && /^#[\da-f]{6}$/i.test(v);
}
export function filtersFor(id, rows = catalog) {
  return {
    match: rows.find((c) => c.id === id)?.matchKey || "",
    team: "",
    half: "",
    label: "",
  };
}
export function accepts(row, filters) {
  return (
    (!filters.match || row.matchKey === filters.match) &&
    (!filters.team || row.team === filters.team) &&
    (!filters.half || String(row.half) === filters.half) &&
    (!filters.label || row.label === filters.label)
  );
}
export function urlView() {
  const params = new URLSearchParams(location.search);
  let input = {};
  try {
    input = JSON.parse(params.get("view")) || {};
  } catch {
    /* Use defaults for incomplete links. */
  }
  return input;
}

export function readView(library, input = urlView()) {
  const { catalog, matches, examples, recovery } = library;
  const source = Object.hasOwn(examples, input.source) ? input.source : "IDSSE";
  const rows = catalog.filter((r) => r.source === source),
    ms = matches.filter((m) => m.source === source);
  const options = { ...defaults };
  for (const k of Object.keys(defaults))
    if (validSetting(k, input.options?.[k])) options[k] = input.options[k];
  if (!recovery) options.changeSinceEvent = false;
  const slots = examples[source].map((fallback, i) => {
    const saved = input.slots?.[i],
      filters = filtersFor(saved?.id ?? fallback, catalog);
    const f = saved?.filters;
    if (f) {
      for (const [k, values] of Object.entries({
        match: ms.map((m) => m.key),
        half: ["1", "2"],
        team: ms.flatMap((m) => m.teams),
        label: ms.flatMap((m) => m.labels),
      })) {
        if (f[k] === "" || values.includes(f[k])) filters[k] = f[k];
      }
    }
    const available = rows.filter((r) => accepts(r, filters));
    const row =
      available.find((r) => r.id === (saved?.id ?? fallback)) || available[0];
    let bounds = [0, recovery ? 200 : 50];
    const b = saved?.bounds;
    if (
      !recovery &&
      Array.isArray(b) &&
      b.length === 2 &&
      b.every(Number.isInteger) &&
      b[0] >= 0 &&
      b[1] <= 50 &&
      b[0] < b[1]
    )
      bounds = b;
    const selected = Array.isArray(saved?.selected)
      ? [
          ...new Set(
            saved.selected.filter(
              (n) => Number.isInteger(n) && n >= 0 && n < 64,
            ),
          ),
        ]
      : [];
    const formation = readFormation(saved?.formation);
    return {
      id: row?.id || "",
      filters,
      bounds,
      selected,
      formation:
        row?.id === (saved?.id ?? fallback) ? formation : forNewClip(formation),
    };
  });
  return {
    source,
    slots,
    options,
    dual: input.dual !== false,
    speed: [0.5, 1, 2].includes(input.speed) ? input.speed : 1,
    cursor: Number.isFinite(input.cursor)
      ? Math.max(0, Math.min(1, input.cursor))
      : recovery
        ? 0.25
        : 1,
    activeDepth:
      slots.some((s) => s.formation) &&
      Number.isInteger(input.activeDepth) &&
      input.activeDepth >= 0 &&
      input.activeDepth <= 4
        ? input.activeDepth
        : Number.isInteger(input.activeLine) &&
            input.activeLine >= 0 &&
            input.activeLine < options.count
          ? depths[options.count][input.activeLine]
          : null,
  };
}
export function storeView(view, library) {
  const { catalog, examples, recovery } = library;
  const url = new URL(location.href);
  const options = Object.fromEntries(
    Object.entries(view.options).filter(([k, v]) => defaults[k] !== v),
  );
  const slots = view.slots.map((s, i) => {
    const stored = {},
      baseline = filtersFor(s.id, catalog);
    if (recovery || s.id !== examples[view.source][i]) stored.id = s.id;
    const filters = Object.fromEntries(
      Object.entries(s.filters).filter(
        ([key, value]) => baseline[key] !== value,
      ),
    );
    if (Object.keys(filters).length) stored.filters = filters;
    if (s.formation) stored.formation = s.formation;
    if (s.selected.length) stored.selected = s.selected;
    if (!recovery && (s.bounds[0] !== 0 || s.bounds[1] !== 50))
      stored.bounds = s.bounds;
    return stored;
  });
  const saved = recovery ? { align: "recovery" } : {};
  if (view.source !== "IDSSE") saved.source = view.source;
  if (slots.some((s) => Object.keys(s).length)) saved.slots = slots;
  if (Object.keys(options).length) saved.options = options;
  if (!view.dual) saved.dual = false;
  if (view.speed !== 1) saved.speed = view.speed;
  if (view.cursor !== (recovery ? 0.25 : 1))
    saved.cursor = +view.cursor.toFixed(5);
  if (view.activeDepth != null) {
    if (view.slots.some((s) => s.formation))
      saved.activeDepth = view.activeDepth;
    else {
      const line = depths[view.options.count].indexOf(view.activeDepth);
      if (line >= 0) saved.activeLine = line;
    }
  }
  url.searchParams.set("view", JSON.stringify(saved));
  if (url.href !== location.href) history.replaceState(history.state, "", url);
}
export function otherHalf(row, rows) {
  if (!row) return null;
  const candidates = rows.filter(
    (c) => c.matchKey === row.matchKey && c.half !== row.half,
  );
  const score = (c) =>
    (c.team === row.team ? 2 : 0) + (c.label === row.label ? 1 : 0);
  return candidates.sort(
    (a, b) =>
      score(b) - score(a) ||
      Math.abs(a.duration - row.duration) -
        Math.abs(b.duration - row.duration) ||
      a.start - b.start,
  )[0];
}
