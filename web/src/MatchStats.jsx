import React, { useEffect, useState } from "react";
import Card from "./Card";
import { Tooltip } from "./ui";
import { assetUrl } from "./data";
import statsIndex from "../../data/processed/stats/index.json";

const labels = {
  possession: ["Possession", "Share of the time each team controlled the ball."],
  xg: ["Expected goals (xG)", "Sum of the scoring probabilities of the team’s shots."],
  shots: ["Shots", "All attempts to score, including blocked attempts."],
  onTarget: ["Shots on target", "Attempts that scored or would have scored without a save."],
  corners: ["Corners", "Corner kicks awarded to each team."],
  passes: ["Passes", "Pass attempts, including unsuccessful passes."],
  accuracy: ["Pass accuracy", "Completed passes as a percentage of attempts."],
  fouls: ["Fouls", "Fouls committed by each team."],
  yellow: ["Yellow cards", "Cautions issued to players during the match."],
};

const computed = {
  IDSSE: { passes: "Counts passes and crosses in the final DFL event log.", yellow: "Counts caution events in the final DFL feed." },
  SkillCorner: { corners: "Counts possession endings tagged as a corner for either team." },
  Metrica: {
    possession: "Time between recorded actions with a known owner, excluding stoppages and loose balls.",
    corners: "Counts restarts tagged as corner kicks.", shots: "Counts recorded shot events.",
    onTarget: "Counts shots tagged on target or goal.", fouls: "Each foul received counts against the other team.",
    yellow: "Counts card events tagged yellow.",
  },
};

export const statCount = key => statsIndex[key] || 0;
const cache = new Map();
export function useMatchStats(key, open) {
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!key || !open || !statCount(key) || cache.has(key)) return;
    const controller = new AbortController();
    fetch(assetUrl("stats/" + key), {signal: controller.signal})
      .then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(data => {
        if (controller.signal.aborted) return;
        if (data.match !== key || !Array.isArray(data.rows)) throw Error();
        cache.set(key, data);
        setResponse({key, data});
      })
      .catch(() => { if (!controller.signal.aborted) setResponse({key, data: null}); });
    return () => controller.abort();
  }, [key, open]);
  if (!statCount(key)) return null;
  return cache.get(key) ?? (response?.key === key ? response.data : undefined);
}

function format(stat, value) {
  if (stat === "xg") return value.toFixed(1);
  if (stat === "possession" || stat === "accuracy") return Math.round(value) + "%";
  return String(value);
}

export default function MatchStats({ fixture, data, inks, panel }) {
  const provider = fixture?.source;
  const league = provider === "IDSSE" ? "DFL" : "A-Leagues";
  const names = [fixture?.home, fixture?.away];
  const displayNames = provider === "Metrica" ? ["Team A", "Team B"] : names;
  const rows = data?.rows;
  const count = statCount(fixture?.key);
  const empty = data === null || rows?.length === 0;
  const foot = provider === "Metrica" ? "Computed from Metrica events" :
    provider === "IDSSE" ? "DFL match centre and official event feed" : "A-Leagues match centre and SkillCorner events";
  return <Card title="Match stats" className="match-stats" {...panel} triggerLabel="Match stats"
    meta={empty ? "Full match" : provider === "Metrica" ? "Full match · computed" : "Full match · published and computed"}>
    {empty ? <p>Full-match stats are unavailable for this fixture.</p> :
      <div className="stats-table" aria-busy={!rows}>
        <div className="stats-teams">{names.map((name,i) =>
          <span key={i}><i style={{backgroundColor: inks[fixture?.teamKeys?.[name]]}}/>{displayNames[i]}</span>)}</div>
        <div className="stats-rows">{(rows || Array(count).fill(null)).map((row,i) => {
          if (!row) return <div className="stat-row stat-loading" key={i} aria-hidden="true"/>;
          const {stat, values, origin} = row;
          const maximum = stat === "possession" || stat === "accuracy" ? 100 : Math.max(...values);
          const [label, meaning] = labels[stat];
          const hint = meaning + " " + (origin === "official" ? "Published by " + league + "." : computed[provider][stat]);
          const formatted = values.map(v => format(stat,v));
          return <div className="stat-row" key={stat} data-stat={stat}>
            <span className="stat-number" data-lead={parseFloat(formatted[0]) > parseFloat(formatted[1])} aria-label={displayNames[0]+" "+formatted[0]}>{formatted[0]}</span>
            <Tooltip text={hint}><span tabIndex={0} aria-description={hint}>{label}</span></Tooltip>
            <span className="stat-number" data-lead={parseFloat(formatted[1]) > parseFloat(formatted[0])} aria-label={displayNames[1]+" "+formatted[1]}>{formatted[1]}</span>
            <div className="stat-bar" aria-hidden="true">{values.map((value,j) =>
              <span className="stat-track" key={j}>
                <i style={{width:(maximum ? 100 * value / maximum : 0)+"%", backgroundColor:inks[fixture.teamKeys[names[j]]]}}/>
              </span>)}</div>
          </div>;
        })}</div>
        <p className="stats-source">Source: {foot}</p>
      </div>}
  </Card>;
}
