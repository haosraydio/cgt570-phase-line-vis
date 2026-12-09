import React, { useState } from "react";

const matchDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function Club({ name, file, away }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={"score-club" + (away ? " away" : "")}>
      <span className="crest-well" aria-hidden="true">
        {file && !failed ? (
          <img
            src={import.meta.env.BASE_URL + "logos/" + file + ".png"}
            alt=""
            onError={() => setFailed(true)}
          />
        ) : (
          name
            ?.split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
        )}
      </span>
      <span className="club-name" title={name}>
        {name}
      </span>
    </span>
  );
}

export default function Scoreboard({ fixture }) {
  const home = fixture?.home || fixture?.teams[0];
  const away = fixture?.away || fixture?.teams[1];
  const file = (name) =>
    fixture?.source !== "Metrica" && fixture?.teamKeys?.[name];
  return (
    <div className="scoreboard">
      <h1 aria-label={fixture?.match || "Match analysis"}>
        <Club key={home || "home"} name={home} file={file(home)} />
        <span
          className={"score-box" + (fixture?.score ? "" : " versus")}
          aria-label={
            fixture?.score
              ? "Final score " + fixture.score.join(" to ")
              : "Versus"
          }
        >
          {fixture?.score?.join(" – ") || "vs"}
        </span>
        <Club key={away || "away"} name={away} file={file(away)} away />
      </h1>
      <p className="match-meta">
        <span>
          {fixture?.competition || fixture?.match || "Match analysis"}
        </span>
        {fixture?.date && <time dateTime={fixture.date}>{matchDate.format(new Date(fixture.date))}</time>}
      </p>
    </div>
  );
}
