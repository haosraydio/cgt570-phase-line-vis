import Card from "./Card";
import React, { useLayoutEffect, useState } from "react";
import { matches, catalog } from "./data";

import { stories, storyView } from "./stories";

function keyForTeam(match, name) {
  return (
    match.teamKeys?.[name] ||
    (match.source === "Metrica" ? match.key : match.source) + "/" + name
  );
}

const groups = new Map();
const teamsByKey = new Map();
for (const match of matches) {
  const anonymous = match.source === "Metrica";
  const label = anonymous
    ? "Anonymized"
    : [match.competition, match.source].filter(Boolean).join(" · ");
  if (!groups.has(label)) groups.set(label, new Map());
  for (const name of match.teams) {
    const key = keyForTeam(match, name);
    const team = teamsByKey.get(key) || {
      key,
      name,
      label: anonymous ? match.match + " · " + name : name,
      fixtures: [],
    };
    team.fixtures.push(match);
    teamsByKey.set(key, team);
    groups.get(label).set(key, team);
  }
}

// Keep both DFL competitions together, followed by SkillCorner and anonymous samples.
const leagueMarks = new Map([
  ["2. Bundesliga · IDSSE", "bundesliga-2"],
  ["Bundesliga · IDSSE", "bundesliga"],
  ["A-League · SkillCorner", "a-league"],
]);
const order = [...leagueMarks.keys()];
function groupRank(label) {
  if (label === "Anonymized") return Infinity;
  const index = order.indexOf(label);
  return index < 0 ? order.length : index;
}

const directory = [...groups]
  .sort(([a], [b]) => groupRank(a) - groupRank(b) || a.localeCompare(b, "en"))
  .map(([label, teams]) => [
    label,
    [...teams.values()].sort((a, b) => a.label.localeCompare(b.label, "en")),
  ]);

function DirectoryMark({ file, name, tone = "neutral" }) {
  const [status, setStatus] = useState("pending");
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <span className={"directory-mark " + tone} aria-hidden="true">
      {status !== "loaded" && <span className="mark-initials">{initials}</span>}
      {file && status !== "failed" && (
        <img
          alt=""
          src={import.meta.env.BASE_URL + "logos/" + file + ".png"}
          width="18"
          height="18"
          loading="lazy"
          decoding="async"
          style={{ visibility: status === "loaded" ? "visible" : "hidden" }}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
        />
      )}
    </span>
  );
}

function TeamMark({ team }) {
  const match = team.fixtures[0];
  const anonymous = match.source === "Metrica";
  return (
    <DirectoryMark
      key={team.key}
      name={team.name}
      file={anonymous ? null : match.teamKeys?.[team.name]}
      tone={anonymous ? "neutral" : match.home === team.name ? "home" : "away"}
    />
  );
}

function comparison(match, team) {
  const rows = catalog.filter(
    (r) => r.matchKey === match.key && !match.unavailable?.includes(r.id),
  );
  const own = rows.filter((r) => r.team === team);
  // Search all labels before settling for a same-half pair.
  for (const oppositeHalf of [true, false]) {
    for (const a of own) {
      const b = own.find(
        (r) =>
          r.id !== a.id &&
          r.label === a.label &&
          (!oppositeHalf || r.half !== a.half),
      );
      if (b) return [a, b];
    }
  }
  const ranked = [...own, ...rows.filter((r) => r.team !== team)];
  return ranked.slice(0, 2);
}

export function Brand({ onHome }) {
  return (
    <a
      className="brand"
      href={location.pathname}
      aria-label="Phase Line home"
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onHome();
      }}
    >
      Phase Line
    </a>
  );
}

export default function Landing({ teamKey, setTeamKey, onHome, onDive }) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const [hidden, setHidden] = useState(
    () => sessionStorage.getItem("phase.hideStories") === "1",
  );
  const team = teamsByKey.get(teamKey);
  const fixtures = (team?.fixtures || [])
    .slice()
    .sort(
      (a, b) =>
        (b.date || "").localeCompare(a.date || "") ||
        a.key.localeCompare(b.key),
    );
  return (
    <main className="entry">
      <header>
        <Brand onHome={onHome} />
      </header>
      {!hidden && (
        <Card
          className="stories-card"
          title="See how a team’s shape shifts from one moment to the next."
          actions={
            <button
              aria-label="Close stories for this visit"
              onClick={() => {
                sessionStorage.setItem("phase.hideStories", "1");
                setHidden(true);
              }}
            >
              ×
            </button>
          }
        >
          <p>
            Follow the team attacking up. Choose a story to compare its lines
            across two moments.
          </p>
          <h3>Stories</h3>
          <div className="story-grid">
            {stories.map((story) => (
              <article key={story.key}>
                <h3>{story.title}</h3>
                <p>{story.takeaway}</p>
                <a
                  href={
                    "?" +
                    new URLSearchParams({
                      view: JSON.stringify(storyView(story)),
                    })
                  }
                  aria-label={"Open story: " + story.title}
                >
                  Open story →
                </a>
              </article>
            ))}
          </div>
        </Card>
      )}
      <Card title="Matches">
        <div className="match-browser">
          <section className="team-directory" aria-label="Teams">
            <h2>Teams</h2>
            <select
              aria-label="Team"
              value={teamKey}
              onChange={(e) => setTeamKey(e.target.value)}
            >
              <option value="">Choose a team</option>
              {directory.map(([group, teams]) => (
                <optgroup key={group} label={group}>
                  {teams.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="team-list">
              {directory.map(([group, teams]) => (
                <section key={group}>
                  <h3>
                    <DirectoryMark
                      file={leagueMarks.get(group)}
                      name={group.split(" · ")[0]}
                    />
                    {group}
                  </h3>
                  {teams.map((t) => (
                    <button
                      key={t.key}
                      aria-pressed={t.key === teamKey}
                      onClick={() => setTeamKey(t.key)}
                    >
                      <TeamMark team={t} />
                      {t.label}
                    </button>
                  ))}
                </section>
              ))}
            </div>
          </section>
          <section className="fixtures" aria-label="Available matches">
            {team ? (
              <>
                <div className="fixture-heading">
                  <h2>
                    <TeamMark team={team} />
                    {team.label}
                  </h2>
                  <span>
                    {fixtures.length}{" "}
                    {fixtures.length === 1 ? "match" : "matches"}
                  </span>
                </div>
                <ul>
                  {fixtures.map((m) => {
                    const home = team.name === m.home;
                    const venue = home
                      ? "Home"
                      : team.name === m.away
                        ? "Away"
                        : "";
                    const opponent = m.teams.find((n) => n !== team.name);
                    const pair = comparison(m, team.name);
                    const goals =
                      m.score && (home ? m.score : [...m.score].reverse());
                    return (
                      <li key={m.key}>
                        <div>
                          <h3>
                            <TeamMark
                              team={teamsByKey.get(keyForTeam(m, opponent))}
                            />
                            {opponent}
                          </h3>
                          <div className="fixture-details">
                            {venue && <span>{venue}</span>}
                            {m.date && <time dateTime={m.date}>{m.date}</time>}
                            {m.competition && <span>{m.competition}</span>}
                          </div>
                        </div>
                        {goals && (
                          <span
                            className="fixture-score"
                            title={team.name + " vs " + opponent}
                          >
                            {goals[0] > goals[1]
                              ? "W"
                              : goals[0] < goals[1]
                                ? "L"
                                : "D"}{" "}
                            {goals.join("–")}
                          </span>
                        )}
                        <button
                          disabled={pair.length < 2}
                          onClick={() => onDive(m.source, pair)}
                        >
                          Deep dive
                        </button>
                        {pair.length < 2 && (
                          <span className="no-pair">
                            Too few tracked segments to compare.
                          </span>
                        )}
                        {pair.length === 2 && pair[0].team !== team.name && (
                          <span className="no-pair">
                            Both clips follow {pair[0].team}.
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="choose-team">Select a team to see its matches.</p>
            )}
          </section>
        </div>
      </Card>
    </main>
  );
}
