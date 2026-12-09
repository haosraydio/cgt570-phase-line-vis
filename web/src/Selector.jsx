import React from "react";
import { SectionHeading, Select } from "./ui";
import SettingRow from "./SettingRow";
import { accepts } from "./view";
import { clock } from "./data";

function Selector({
  index,
  side,
  id,
  matches,
  rows,
  select,
  filters,
  recovery,
}) {
  const filtered = rows.filter((r) => accepts(r, filters));
  const row = filtered.find((r) => r.id === id);
  const clipClock = (c) => clock(c.start + (recovery ? 5 : 0));
  const unit = recovery ? "window" : "segment";
  const description =
    row &&
    "H" +
      row.half +
      " " +
      clipClock(row) +
      " · " +
      row.label +
      " · " +
      row.team;
  const update = (key, value) => {
    const next = { ...filters, [key]: value };
    const choices = rows.filter((r) => accepts(r, next));
    select(
      index,
      choices.some((r) => r.id === id) ? id : choices[0]?.id || "",
      next,
    );
  };
  const control = (key, label, choices, all) => (
    <SettingRow title={label} htmlFor={key + "-" + side}>
      <Select
        id={key + "-" + side}
        aria-label={label + " " + side}
        value={filters[key]}
        title={choices.find(([v]) => v === filters[key])?.[1] || all}
        onChange={(e) => update(key, e.target.value)}
      >
        <option value="">{all}</option>
        {choices.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </Select>
    </SettingRow>
  );
  const countRows = rows.filter((r) => accepts(r, { ...filters, match: "" }));
  const matchChoices = matches.map((m) => [
    m.key,
    [m.match, m.date, countRows.filter((r) => r.matchKey === m.key).length]
      .filter((value) => value != null)
      .join(" · "),
  ]);
  const inScope = matches.filter(
    (m) => !filters.match || m.key === filters.match,
  );
  function choices(items) {
    return [...new Set(items)].sort().map((v) => [v, v]);
  }
  return (
    <section
      className="settings-selector"
      aria-label={"Segment selection " + side}
    >
      <SectionHeading as="h3">Pitch {side}</SectionHeading>
      <div className="filter-rows">
        {control("match", "Match", matchChoices, "All matches")}
        <>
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
        </>
        <SettingRow
          htmlFor={"clip-" + side}
          title={`Clip · ${filtered.length} ${unit}${filtered.length === 1 ? "" : "s"}`}
        >
          <Select
            id={"clip-" + side}
            aria-label={"Clip " + side}
            value={id}
            title={description || "No matching segments"}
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
                        H{c.half} {clipClock(c)} · {c.label} · {c.team}
                      </option>
                    ))}
                  </optgroup>
                )
              );
            })}
          </Select>
        </SettingRow>
      </div>
    </section>
  );
}

export default React.memo(Selector);
