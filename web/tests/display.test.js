import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { exposureSamples, fadedOpacity } from "../src/exposures.js";
import {
  clubSwatches,
  fixtureColors,
  pitchContrast,
} from "../src/teamColors.js";

test("exposures interpolate at the same physical times on both sampling grids", () => {
  function samples(duration, steps) {
    const times = Array.from({ length: steps + 1 }, (_, i) => i / steps);
    return exposureSamples(
      { times, frames: times.map((t) => [[duration * t, 0]]) },
      duration,
      0.5,
    );
  }
  const phase = samples(30, 50);
  const recovery = samples(20, 200);
  assert.equal(phase.length, 60);
  assert.equal(recovery.length, 40);
  recovery.forEach(({ seconds, positions }, i) => {
    assert.equal(seconds, i / 2);
    assert.ok(Math.abs(positions[0][0] - seconds) < 1e-10);
    assert.ok(Math.abs(phase[i].positions[0][0] - seconds) < 1e-10);
  });
  assert.equal(fadedOpacity(0, 3, 0.14), 0.48);
  assert.equal(fadedOpacity(3, 3, 0.14), 0.31);
  assert.equal(fadedOpacity(100, 0.5, 0.14), 0.14);
});

const directory = new URL("../../data/processed/catalog/", import.meta.url);
const matches = readdirSync(directory)
  .filter((name) => /^[\w-]+\.json$/.test(name))
  .map((name) => JSON.parse(readFileSync(new URL(name, directory))));

test("every named club has a palette and every fixture has two readable colors", () => {
  const clubs = new Set(
    matches
      .filter((m) => m.source !== "Metrica")
      .flatMap((m) => Object.values(m.teamKeys)),
  );
  assert.deepEqual(new Set(Object.keys(clubSwatches)), clubs);
  for (const match of matches) {
    const colors = fixtureColors([match], {});
    const [home, away] = [match.home, match.away].map(
      (name) => colors[match.teamKeys[name]],
    );
    assert.ok(pitchContrast(home) >= 3 && pitchContrast(away) >= 3, match.key);
    assert.notEqual(home, away);
  }
  const fixture = matches.find((m) => m.key === "idsse-J03WMX");
  const colors = fixtureColors([fixture], {});
  assert.notEqual(
    colors[fixture.teamKeys[fixture.away]],
    clubSwatches[fixture.teamKeys[fixture.away]][0],
  );
  const perth = matches.find((m) => m.key === "sc-1925299");
  assert.equal(fixtureColors([perth], {})["sc-871"], clubSwatches["sc-871"][0]);
});

test("a shared club keeps its ink across fixtures, swaps and manual overrides", () => {
  const pair = matches.filter((m) =>
    ["sc-1874553", "sc-1925299"].includes(m.key),
  );
  const manual = { "sc-1802": "#6600aa" };
  const colors = fixtureColors(pair, manual);
  assert.deepEqual(colors, fixtureColors(pair.reverse(), manual));
  assert.equal(colors["sc-1802"], "#6600aa");
});
