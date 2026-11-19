import React, { useState } from "react";
import { clock } from "./data";

const empty = { match: "", team: "", half: "", label: "" };
function accepts(row, filters) {
  return Object.entries(filters).every(
    ([k, v]) => !v || String(k === "match" ? row.matchKey : row[k]) === v,
  );
}
function Selector({ index, side, id, matches, rows, select }) {
  const [filters, setFilters] = useState(() => ({
    ...empty,
    match: rows.find((r) => r.id === id)?.matchKey || "",
  }));
  const filtered = rows.filter((r) => accepts(r, filters));
  const update = (key, value) => {
    const next = { ...filters, [key]: value };
    setFilters(next);
    const choices = rows.filter((r) => accepts(r, next));
    select(index, choices.some((r) => r.id === id) ? id : choices[0]?.id || "");
  };
  const control = (key, label, choices, all) => (
    <label>
      {label}
      <select
        aria-label={label + " " + side}
        value={filters[key]}
        onChange={(e) => update(key, e.target.value)}
      >
        <option value="">{all}</option>
        {choices.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const countRows = rows.filter((r) => accepts(r, { ...filters, match: "" }));
  const matchChoices = matches.map((m) => [
    m.key,
    m.match + " · " + countRows.filter((r) => r.matchKey === m.key).length,
  ]);
  const inScope = matches.filter(
    (m) => !filters.match || m.key === filters.match,
  );
  function choices(items) {
    return [...new Set(items)].sort().map((v) => [v, v]);
  }
  return (
    <section className="selector" aria-label={"Segment selection " + side}>
      <b>{side}</b>
      <div className="selection-fields">
        {control("match", "Match", matchChoices, "All matches")}
        <div className="facets">
          {control(
            "team",
            "Team",
            choices(
              inScope
                .flatMap((m) => m.teams)
                .concat(filters.team || [])
                .filter(Boolean),
            ),
            "All teams",
          )}
          {control(
            "half",
            "Half",
            [
              ["1", "First"],
              ["2", "Second"],
            ],
            "Both halves",
          )}
          {control(
            "label",
            "Type",
            choices(
              inScope
                .flatMap((m) => m.labels)
                .concat(filters.label || [])
                .filter(Boolean),
            ),
            "All types",
          )}
        </div>
        <label>
          Clip · {filtered.length}{" "}
          {filtered.length === 1 ? "segment" : "segments"}
          <select
            aria-label={"Clip " + side}
            value={id}
            disabled={!filtered.length}
            onChange={(e) => select(index, e.target.value)}
          >
            {!filtered.length && <option value="">No matching segments</option>}
            {inScope.map((m) => {
              const segments = filtered.filter((r) => r.matchKey === m.key);
              return (
                segments.length > 0 && (
                  <optgroup label={m.match} key={m.key}>
                    {segments.map((c) => (
                      <option key={c.id} value={c.id}>
                        H{c.half} {clock(c.start)} · {c.label} · {c.team}
                      </option>
                    ))}
                  </optgroup>
                )
              );
            })}
          </select>
        </label>
      </div>
    </section>
  );
}

export default React.memo(Selector);
