// Counts run from the focal team's own goal toward the opponent's goal.
export const templates = [
  "4-3-3",
  "4-4-2",
  "4-2-3-1",
  "4-1-4-1",
  "4-4-1-1",
  "4-3-2-1",
  "4-1-2-1-2",
  "3-5-2",
  "3-4-3",
  "3-4-2-1",
  "3-4-1-2",
  "5-3-2",
  "5-4-1",
];

export function formationCounts(text, total) {
  if (typeof text !== "string") return null;
  const normalized = text.trim().replace(/[–—]/g, "-");
  if (!/^[1-9](?:\s*-\s*[1-9]){1,4}$/.test(normalized)) return null;
  const counts = normalized.split("-").map(Number);
  const size = counts.reduce((a, b) => a + b);
  return size <= 10 && (total === undefined || size === total) ? counts : null;
}

export function readFormation(value) {
  if (["auto3", "auto4", ...templates].includes(value?.mode))
    return { mode: value.mode };
  if (value?.mode !== "custom") return undefined;
  // Roster size is checked again when the source clip arrives.
  const counts = formationCounts(value.pattern);
  if (!counts) return undefined;
  const result = { mode: "custom", pattern: counts.join("-") };
  if (
    Array.isArray(value.order) &&
    value.order.length === counts.reduce((a, b) => a + b) &&
    new Set(value.order).size === value.order.length &&
    value.order.every((i) => Number.isInteger(i) && i >= 0 && i < 64)
  )
    result.order = value.order;
  return result;
}

export function forNewClip(config) {
  // Counts travel with a pitch. Player indices belong to one source clip.
  return config?.order
    ? { mode: config.mode, pattern: config.pattern }
    : config;
}

export function requestedCount(config, sharedCount) {
  if (!config) return sharedCount;
  if (config.mode === "auto3") return 3;
  if (config.mode === "auto4") return 4;
  return (config.pattern || config.mode).split("-").length;
}

export function groupClip(clip, config, sharedCount) {
  if (!clip) return clip;
  const mode = config?.mode;
  const count = mode === "auto3" ? 3 : mode === "auto4" ? 4 : sharedCount;
  const auto = { ...clip, groups: clip.lines[count] };
  if (!mode || mode.startsWith("auto")) return auto;

  // The preprocessing partition already excludes the provider or estimated keeper.
  const roster = clip.lines[3].flat();
  const start = clip.frames[clip.anchor ? clip.anchor.t * clip.hz : 0].p;
  const outfield = roster.filter((i) => start[i]);
  const pattern = mode === "custom" ? config.pattern : mode;
  const counts = formationCounts(pattern, outfield.length);
  if (!counts || outfield.length !== roster.length) {
    return {
      ...auto,
      groupNote: clip.anchor
        ? "Auto lines · Recovery positions do not fit this grouping"
        : "Auto lines · Start positions do not fit this grouping",
    };
  }
  const byDepth = outfield.sort(
    (a, b) => start[a][0] - start[b][0] || start[a][1] - start[b][1] || a - b,
  );
  const manual =
    config.order?.length === byDepth.length &&
    new Set(config.order).size === byDepth.length &&
    config.order.every((i) => byDepth.includes(i));
  const order = manual ? config.order : byDepth;
  let offset = 0;
  const groups = counts.map((size) => {
    const line = order.slice(offset, offset + size);
    offset += size;
    return line;
  });
  return {
    ...clip,
    groups,
    grouped: true,
    groupNote: manual
      ? "Custom player assignments"
      : clip.anchor
        ? "Grouped at recovery"
        : "Grouped by start position",
  };
}
