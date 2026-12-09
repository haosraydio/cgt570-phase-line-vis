import React, { useMemo, useRef, useState } from "react";
import { clock } from "./data";

const sorted = (xs) =>
  [...new Set(xs)].filter(Boolean).sort((a, b) => a.localeCompare(b, "en"));
const league = (m) =>
  m.competition || (m.source === "Metrica" ? "Anonymized" : m.source);
const fold = (text) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export function comparisonIndex(matches, rows) {
  const fixtures = new Map(matches.map((m) => [m.key, m]));
  const bySource = new Map();
  for (const m of matches) {
    if (!bySource.has(m.source))
      bySource.set(m.source, { matches: [], rows: [] });
    bySource.get(m.source).matches.push(m);
  }
  const byId = new Map(),
    byMatch = new Map(matches.map((m) => [m.key, []]));
  for (const row of rows) {
    byId.set(row.id, row);
    bySource.get(row.source).rows.push(row);
    if (!fixtures.get(row.matchKey).unavailable?.includes(row.id))
      byMatch.get(row.matchKey).push(row);
  }
  return { matches, fixtures, bySource, byId, byMatch };
}

function recommend(anchor, index) {
  const groups = [[], [], []];
  if (!anchor) return groups;
  const anchorTeam = index.fixtures.get(anchor.matchKey).teamKeys[anchor.team];
  for (const [key, rows] of index.byMatch) {
    const fixture = index.fixtures.get(key);
    for (const row of rows) {
      if (row.id === anchor.id) continue;
      const sameTeam = fixture.teamKeys[row.team] === anchorTeam;
      const group = key === anchor.matchKey ? 0 : sameTeam ? 1 : 2;
      const samePhase = row.label === anchor.label;
      const rank =
        samePhase && sameTeam && anchor.half !== row.half
          ? 0
          : samePhase && !sameTeam
            ? 1
            : samePhase
              ? 2
              : 3;
      const reason =
        rank === 0
          ? "Same team and phase in the other half"
          : rank === 1 && group === 0
            ? "Opponent in the same phase"
            : samePhase
              ? "Same phase type"
              : "Similar playing time";
      groups[group].push({
        row,
        rank,
        reason,
        gap: Math.abs(row.duration - anchor.duration),
      });
    }
  }
  return groups.map((items) =>
    items
      .sort(
        (a, b) =>
          a.rank - b.rank ||
          a.gap - b.gap ||
          a.row.start - b.row.start ||
          a.row.id.localeCompare(b.row.id),
      )
      .slice(0, 3),
  );
}

function ClipChoice({ row, reason, match, pick }) {
  return (
    <button type="button" className="pick-row" onClick={() => pick(row)}>
      <span>
        <strong>{row.team}</strong>
        <span className="pick-phase">{row.label}</span>
      </span>
      <span className="clip-stamp">
        H{row.half} · {clock(row.start)} · {row.duration.toFixed(1)} s
      </span>
      {(reason || match) && (
        <small>{[match, reason].filter(Boolean).join(" · ")}</small>
      )}
    </button>
  );
}

function Browser({ index, anchor, pick }) {
  const [query, search] = useState(""),
    [competition, setCompetition] = useState("");
  const [team, setTeam] = useState(""),
    [phase, setPhase] = useState("");
  const [expanded, expand] = useState(null);
  const criteria = [
    [
      competition,
      setCompetition,
      "Competition",
      sorted(index.matches.map(league)),
    ],
    [team, setTeam, "Team", sorted(index.matches.flatMap((m) => m.teams))],
    [
      phase,
      setPhase,
      "Phase type",
      sorted(index.matches.flatMap((m) => m.labels)),
    ],
  ];
  const term = fold(query);
  const results = index.matches.flatMap((m) => {
    if (competition && competition !== league(m)) return [];
    const fixtureHit = fold(
      [m.match, m.date, league(m), m.source, ...m.teams].join(" "),
    ).includes(term);
    const rows = index.byMatch
      .get(m.key)
      .filter(
        (r) =>
          r.id !== anchor?.id &&
          (!team || r.team === team) &&
          (!phase || r.label === phase) &&
          (fixtureHit || fold(r.label + " " + r.team).includes(term)),
      );
    return rows.length || (!phase && !team && fixtureHit) ? [{ m, rows }] : [];
  });
  return (
    <>
      <div className="catalog-tools">
        <label className="search-label">
          Search matches or clips
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Club, fixture or phase"
          />
        </label>
        <div className="catalog-filters">
          {criteria.map(([value, change, name, choices]) => (
            <label key={name}>
              {name}
              <select
                aria-label={name}
                value={value}
                onChange={(e) => change(e.target.value)}
              >
                <option value="">All</option>
                {choices.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>
      <p className="result-count" role="status">
        {results.length} {results.length === 1 ? "match" : "matches"} ·{" "}
        {results.reduce((n, r) => n + r.rows.length, 0)} clips
      </p>
      {results.map(({ m, rows }) => (
        <div className="fixture-choice" key={m.key}>
          <button
            type="button"
            disabled={!rows.length}
            aria-expanded={expanded === m.key}
            aria-controls={"clips-" + m.key}
            onClick={() => expand(expanded === m.key ? null : m.key)}
          >
            <span>
              <strong>{m.match}</strong>
              <small>{[league(m), m.date].filter(Boolean).join(" · ")}</small>
            </span>
            <span>{rows.length} clips</span>
          </button>
          <div id={"clips-" + m.key} hidden={expanded !== m.key}>
            {expanded === m.key &&
              rows.map((row) => <ClipChoice key={row.id} {...{ row, pick }} />)}
          </div>
        </div>
      ))}
      {!results.length && <p>Try another team, phase or competition.</p>}
    </>
  );
}

export default function CompareSlot({ index, anchor, pick, pro }) {
  const dialog = useRef(null),
    results = useRef(null);
  const [tab, setTab] = useState("suggested"),
    [open, setOpen] = useState(false);
  const groups = useMemo(() => recommend(anchor, index), [anchor, index]);
  const first = groups.find((group) => group.length)?.[0];
  function launch(tab) {
    setTab(tab);
    setOpen(true);
    dialog.current.showModal();
  }
  function choose(row) {
    dialog.current.close();
    pick(row);
  }
  function changeTab(next) {
    setTab(next);
    results.current.scrollTop = 0;
  }
  return (
    <div className="compare-empty">
      <div className="comparison-invite">
        <span className="empty-pitch-key" aria-hidden="true">
          B
        </span>
        <h2>Add a comparison</h2>
        {first && (
          <>
            <p>
              {first.row.team} · {first.row.label}
            </p>
            <small>
              H{first.row.half} {clock(first.row.start)} · {first.reason}
            </small>
          </>
        )}
        <button
          disabled={!first}
          onClick={() => (pro ? launch("suggested") : pick(first.row))}
        >
          + Add comparison
        </button>
        <button className="browse-link" onClick={() => launch("browse")}>
          Browse all matches
        </button>
      </div>
      <dialog
        aria-labelledby="compare-heading"
        ref={dialog}
        className="clip-picker"
        onClose={() => setOpen(false)}
      >
        <div className="picker-heading">
          <h2 id="compare-heading">Compare clips</h2>
          <button
            className="icon-close"
            aria-label="Close clip browser"
            onClick={() => dialog.current.close()}
          >
            ×
          </button>
        </div>
        <div
          className="picker-tabs"
          role="group"
          aria-label="Clip browser views"
        >
          {[
            ["suggested", "Recommended"],
            ["browse", "All matches"],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-pressed={tab === id}
              onClick={() => changeTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="picker-content" ref={results}>
          {open &&
            (tab === "browse" ? (
              <Browser {...{ index, anchor }} pick={choose} />
            ) : (
              <>
                {groups.map(
                  (group, i) =>
                    group.length > 0 && (
                      <section className="suggested-group" key={i}>
                        <h3>
                          {["Same match", "Same team", "Other matches"][i]}
                        </h3>
                        {group.map(({ row, reason }) => (
                          <ClipChoice
                            key={row.id}
                            {...{ row, reason }}
                            match={row.match}
                            pick={choose}
                          />
                        ))}
                      </section>
                    ),
                )}
                <button
                  className="browse-footer"
                  onClick={() => {
                    changeTab("browse");
                    requestAnimationFrame(() =>
                      dialog.current.querySelector("input")?.focus(),
                    );
                  }}
                >
                  Browse all matches
                </button>
              </>
            ))}
        </div>
      </dialog>
    </div>
  );
}
