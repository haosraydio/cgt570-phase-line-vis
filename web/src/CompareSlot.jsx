import {Button, Chip, IconButton, Dialog, Select, TabViews, SectionHeading} from "./ui";
import DirectoryMark from "./DirectoryMark";
import "./compare.css";
import React, { useMemo, useRef, useState } from "react";
import { clock } from "./data";

const clipCount = n => n + (n === 1 ? " clip" : " clips");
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

function recommend(anchor, index, excludeId) {
  const groups = [[], [], []];
  if (!anchor) return groups;
  const anchorTeam = index.fixtures.get(anchor.matchKey).teamKeys[anchor.team];
  for (const [key, rows] of index.byMatch) {
    const fixture = index.fixtures.get(key);
    for (const row of rows) {
      if (row.id === anchor.id || row.id === excludeId) continue;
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
          ? "Same team · other half"
          : rank === 1 && group === 0
            ? "Opponent · same phase"
            : samePhase
              ? "Same phase"
              : "Similar duration";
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

function ClipChoice({ row, fixture, reason, showFixture, pick }) {
  const anonymous = fixture.source === "Metrica";
  const file = anonymous ? null : fixture.teamKeys?.[row.team];
  const tone = anonymous ? "neutral" : row.team === fixture.home ? "home" : "away";
  return (
    <Button className="pick-row" onClick={() => pick(row)}>
      <DirectoryMark key={file || row.team} file={file} name={row.team} tone={tone} />
      <span className="pick-identity">
        <strong>{row.team}</strong>
        <span className="pick-context">
          <span className="pick-phase">{row.label}</span>
          <span className="clip-stamp">
            H{row.half} · {clock(row.start)} · {row.duration.toFixed(1)} s
          </span>
        </span>
        {showFixture && <small className="pick-fixture">{fixture.match}</small>}
      </span>
      {reason && <Chip className="clip-reason">{reason}</Chip>}
      <svg className="pick-arrow" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Button>
  );
}

function Browser({ index, excludeId, pick }) {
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
          r.id !== excludeId &&
          (!team || r.team === team) &&
          (!phase || r.label === phase) &&
          (fixtureHit || fold(r.label + " " + r.team).includes(term)),
      );
    return rows.length ? [{ m, rows }] : [];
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
              <Select
                aria-label={name}
                value={value}
                onChange={(e) => change(e.target.value)}
              >
                <option value="">All</option>
                {choices.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </Select>
            </label>
          ))}
        </div>
      </div>
      <p className="result-count" role="status">
        {results.length} {results.length === 1 ? "match" : "matches"} ·{" "}
        {clipCount(results.reduce((n, r) => n + r.rows.length, 0))}
      </p>
      {results.map(({ m, rows }) => (
        <div className="fixture-choice" key={m.key}>
          <Button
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
            <span>{clipCount(rows.length)}</span>
          </Button>
          <div id={"clips-" + m.key} hidden={expanded !== m.key}>
            {expanded === m.key &&
              rows.map((row) => <ClipChoice key={row.id} row={row} fixture={m} pick={pick} />)}
          </div>
        </div>
      ))}
      {!results.length && <p>Try another team, phase or competition.</p>}
    </>
  );
}

export default function CompareSlot({ index, anchor, pick, pro }) {
  const [tab, launch] = useState(null);
  const groups = useMemo(() => recommend(anchor, index), [anchor, index]);
  const first = groups.find(group => group.length)?.[0];
  return (
    <div className="compare-empty">
      <svg className="vacant-field" viewBox="0 0 68 105" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" strokeWidth=".35">
          <rect x="1" y="1" width="66" height="103" />
          <path d="M1 52.5h66 M14 1v16h40V1 M25 1v5h18V1 M14 104V88h40v16 M25 104v-5h18v5" />
          <circle cx="34" cy="52.5" r="9" />
        </g>
      </svg>
      <div className="comparison-invite">
        <div className="compare-slot-heading"><span className="empty-pitch-key" aria-hidden="true">B</span><SectionHeading>Comparison</SectionHeading></div>
        {first && <div className="recommend-preview">
          <p className="recommend-label">Recommended clip</p>
          <h3>{first.row.team}</h3>
          <p>{first.row.label}</p>
          <div className="recommend-times"><span>Half {first.row.half}</span><span>{clock(first.row.start)}–{clock(first.row.start+first.row.duration)}</span><span>{first.row.duration.toFixed(1)} s</span></div>
          <small>{first.reason}</small>
        </div>}
        <div className="compare-slot-actions">
          <Button disabled={!first} onClick={() => pro ? launch("suggested") : pick(first.row)}>+ Add comparison</Button>
          <Button className="browse-link" onClick={() => launch("browse")}>Browse all matches</Button>
        </div>
      </div>
      {tab && <ClipPicker {...{index,anchor,groups}} excludeId={anchor?.id} initialTab={tab}
        title="Compare clips" onClose={() => launch(null)} pick={row => {launch(null); pick(row);}}/>}

    </div>
  );
}

export function ClipPicker({index, anchor, excludeId, groups: suggested, title, initialTab = "suggested", pick, onClose}) {
  const searchPanel = useRef(null);
  const [tab, setTab] = useState(initialTab);
  const groups = useMemo(() => suggested ?? recommend(anchor, index, excludeId), [suggested, anchor, index, excludeId]);
  return (
      <Dialog className="clip-picker" aria-labelledby="compare-heading" onDismiss={onClose}>
        <div className="picker-heading"><SectionHeading id="compare-heading" tabIndex={-1} autoFocus>{title}</SectionHeading>
          <IconButton aria-label="Close clip browser" onClick={onClose}>×</IconButton></div>
        <TabViews className="picker-tabs" label="Clip browser views" value={tab} onChange={setTab} items={[
          {id:"suggested",label:"Recommended",content:<div className="picker-content">
                {groups.map(
                  (group, i) =>
                    group.length > 0 && (
                      <section className="suggested-group" key={i}>
                        <h3>
                          {["Same match", "Same team", "Other matches"][i]}
                        </h3>
                        <div className="suggestion-list">
                        {group.map(({ row, reason }) => (
                          <ClipChoice
                            key={row.id}
                            {...{ row, reason }}
                            fixture={index.fixtures.get(row.matchKey)}
                            showFixture={i !== 0}
                            pick={pick}
                          />
                        ))}
                        </div>
                      </section>
                    ),
                )}

            <Button className="browse-footer" onClick={()=>{ setTab("browse"); requestAnimationFrame(()=>searchPanel.current?.querySelector("input")?.focus()); }}>Browse all matches</Button>
          </div>},
          {id:"browse",label:"All matches",content:<div className="picker-content" ref={searchPanel}><Browser {...{index,excludeId}} pick={pick}/></div>}
        ]}/>
      </Dialog>
  );
}
