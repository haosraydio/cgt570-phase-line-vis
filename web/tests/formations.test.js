import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  formationCounts,
  groupClip,
  readFormation,
  templates,
  forNewClip,
} from "../src/formations.js";

const clip = (id) =>
  JSON.parse(
    readFileSync(
      new URL("../../data/processed/" + id + ".json", import.meta.url),
    ),
  );
const fixtures = [
  ["idsse-J03WMX-75094", [2, 4, 40, 5, 6, 38, 10, 25, 11, 7]],
  ["sc-1925299-10437", [12, 4, 17, 8, 26, 21, 43, 10, 23, 16]],
  ["metrica-1789", [4, 2, 7, 1, 3, 5, 10, 9, 8, 6]],
];

test("all presets slice the three source start frames, without changing Auto membership", () => {
  assert.equal(new Set(templates).size, 13);
  for (const [id, shirts] of fixtures) {
    const c = clip(id);
    for (const mode of templates) {
      const groups = groupClip(c, { mode }, 3).groups;
      assert.deepEqual(
        groups.map((g) => g.length),
        mode.split("-").map(Number),
      );
      assert.deepEqual(
        groups.flat().map((i) => c.players[i].no),
        shirts,
      );
    }
    for (const count of [3, 4]) {
      assert.equal(groupClip(c, undefined, count).groups, c.lines[count]);
      assert.equal(
        groupClip(c, { mode: "auto" + count }, 3).groups,
        c.lines[count],
      );
    }
  }
});

test("custom counts fit the observed roster and missing reference samples use Auto", () => {
  for (const bad of [
    "",
    "10",
    "0-10",
    "-4-6",
    "4--6",
    "1.5-8.5",
    "2-2-2-2-1-1",
    "4-4-1",
  ])
    assert.equal(formationCounts(bad, 10), null);
  assert.deepEqual(formationCounts(" 4 – 4 – 2 ", 10), [4, 4, 2]);
  const c = clip("idsse-J03WQQ-163780");
  assert.deepEqual(
    groupClip(c, { mode: "custom", pattern: "5-4" }, 3).groups.map(
      (g) => g.length,
    ),
    [5, 4],
  );
  assert.equal(groupClip(c, { mode: "4-3-3" }, 4).groups, c.lines[4]);
  const incomplete = clip(fixtures[0][0]);
  incomplete.frames[0].p[0] = null;
  assert.equal(
    groupClip(incomplete, { mode: "4-4-2" }, 3).groups,
    incomplete.lines[3],
  );
});

test("URL assignments require a complete outfield permutation and stay clip-local", () => {
  const c = clip(fixtures[0][0]);
  const base = { mode: "custom", pattern: "6-4" };
  const automatic = groupClip(c, base, 3).groups.flat();
  const order = automatic.slice().reverse();
  const parsed = readFormation(JSON.parse(JSON.stringify({ ...base, order })));
  assert.deepEqual(groupClip(c, parsed, 3).groups.flat(), order);
  assert.deepEqual(forNewClip(parsed), base);
  assert.deepEqual(readFormation({ ...base, order: Array(10).fill(0) }), base);
  assert.equal(
    readFormation({ mode: "custom", pattern: "2-2-2-2-2-2" }),
    undefined,
  );
  const invalidRoster = [...order.slice(1), 60];
  assert.deepEqual(
    groupClip(c, { ...base, order: invalidRoster }, 3).groups.flat(),
    automatic,
  );
});

import { detectFormation, assignmentCost } from "../src/detectFormation.js";

test("minimum-cost role assignment resolves competing nearest roles", () => {
  assert.equal(assignmentCost([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), 5);
  assert.ok(assignmentCost([[0, 0], [0, 0]]) === 0);
});

test("recovers translated and stretched templates through shirt swaps; rejects insufficient coverage", () => {
  for (const label of templates) {
    const points = label.split("-").flatMap((size, line) =>
      Array.from({ length: +size }, (_, j) => [22 + line * 17, 4 + 32 * (j + 0.5) / size]),
    );
    const clip = {
      lines: { 3: [Array.from({length: 10}, (_, i) => i)] },
      frames: [{p: points}, {p: points.toReversed()}, {p: points.map(([x,y]) => [x + 8, -y])}],
    };
    assert.equal(detectFormation(clip), label);
    clip.frames[0] = {p: []};
    assert.equal(detectFormation(clip), label);
    clip.frames[1] = {p: []};
    assert.equal(detectFormation(clip), null);
  }
  assert.equal(detectFormation(clip("idsse-J03WQQ-163780")), null);
});
