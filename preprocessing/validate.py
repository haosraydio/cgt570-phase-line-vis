"""Validate the released data offline. Add --with-raw to audit extraction coverage."""

import argparse
import gzip
import json
import math
from collections import Counter, defaultdict
from datetime import date, datetime
from itertools import pairwise

from download import OUT, RAW
from download_idsse import MATCHES as IDSSE
from download_skillcorner import MATCHES as SKILLCORNER
from match_metadata import FIELDS, match_info


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def validate_metadata(match, team_names, team_ids):
    key, teams = match["key"], match["teams"]
    for field in ("competition", "season", "home", "away", "group"):
        if field in match:
            value = match[field]
            assert isinstance(value, str) and value.strip(), (key, field)
    if "date" in match:
        value = match["date"]
        assert isinstance(value, str) and date.fromisoformat(value).isoformat() == value, key
    if "kickoff" in match:
        value = match["kickoff"]
        assert isinstance(value, str) and "T" in value, key
        assert datetime.fromisoformat(value).date().isoformat() == match["date"], key
    for side in ("home", "away"):
        if side in match:
            assert match[side] in teams, (key, side)
    if "home" in match and "away" in match:
        assert match["home"] != match["away"], key
        if match["source"] != "Metrica":
            assert match["match"] == f"{match['home']} vs {match['away']}", key
    if "score" in match:
        goals = match["score"]
        assert "home" in match and "away" in match, key
        assert isinstance(goals, list) and len(goals) == 2, key
        assert all(type(g) is int and g >= 0 for g in goals), key
    anonymous = match["source"] == "Metrica"
    if "anonymized" in match:
        assert match["anonymized"] is anonymous, key
    if "group" in match:
        assert match["group"] == ("Anonymized" if anonymous else match["source"]), key
    if "teamKeys" in match:
        ids = match["teamKeys"]
        assert isinstance(ids, dict) and set(ids) == set(teams), key
        prefix = key if anonymous else key.split("-")[0]
        for name, team_id in ids.items():
            assert isinstance(team_id, str) and team_id.startswith(prefix + "-"), key
            assert len(team_id) > len(prefix) + 1, key
            assert team_names.setdefault(team_id, name) == name, (key, team_id)
            assert team_ids.setdefault((prefix, name), team_id) == team_id, (key, name)


def validate_match_stats(manifests):
    from match_stats import ORDER, shares

    folder = OUT / "stats"
    index = load(folder / "index.json")
    assert set(index) == set(manifests)
    assert {p.stem for p in folder.glob("*.json")} == {*index, "index"}
    totals = Counter()
    for key, expected in index.items():
        match = manifests[key]
        data = load(folder / (key + ".json"))
        assert data["match"] == key and data["teams"] == [match["home"], match["away"]], key
        rows = data["rows"]
        names = [r["stat"] for r in rows]
        assert type(expected) is int and len(rows) == expected, key
        assert names == [name for name in ORDER if name in names], key
        values = {}
        for row in rows:
            stat = row["stat"]
            pair = row["values"]
            assert isinstance(pair, list) and len(pair) == 2, (key, stat)
            assert all(type(v) in (int, float) and math.isfinite(v) and v >= 0 for v in pair), (key, stat)
            if stat in ("possession", "accuracy"):
                assert max(pair) <= 100, (key, stat)
            elif stat != "xg":
                assert all(type(v) is int for v in pair), (key, stat)
            if stat == "possession":
                assert abs(sum(pair) - 100) <= 0.01, key
            assert row["shares"] == shares(*pair), (key, stat)
            if row["shares"] is not None:
                assert math.isclose(sum(row["shares"]), 100), (key, stat)
            origin = row["origin"]
            assert origin in ("official", "computed")
            prefix = {"SkillCorner":"https://aleagues.com.au/match/", "IDSSE":"https://www.bundesliga.com/"}
            if origin == "official":
                assert row["source"].startswith(prefix[match["source"]]), key
            else:
                assert row["source"].startswith("data/raw/" + match["source"].lower() + "/"), key
            values[stat] = pair
            totals[origin] += 1
        if "onTarget" in values:
            assert all(a <= b for a, b in zip(values["onTarget"], values["shots"])), key
    print(f"Match stats: {len(index)} fixtures, {totals['official']} published and {totals['computed']} computed rows.")


def validate_card(card, targets):
    full = card["full"]
    assert len(full) == 7 and len(full[6]) == 48
    assert all(v >= 0 for v in full[:5]) and (full[5] is None or full[4] <= full[5])
    absolute = [0] * 7
    heat = [0] * 48
    found = set()
    for row in card["samples"]:
        assert len(row) >= 7 and len(row) % 2 == 1 and row[0] > 0
        assert all(isinstance(v, int) and v >= 0 for v in row)
        absolute = [a + b for a, b in zip(absolute, row)]
        found.add(absolute[0])
        for i in range(7, len(row), 2):
            cell, increase = row[i : i + 2]
            assert cell < 48 and increase > 0
            heat[cell] += increase
        assert full[5] is None or absolute[5] <= absolute[6]
    assert found == targets
    assert all(
        a <= b
        for a, b in zip(
            absolute[1:], [*full[:2], round(full[2] * 10), *full[3:5], full[5] or 0]
        )
    )
    assert all(0 <= a <= b for a, b in zip(heat, full[6]))


def validate_clip(clip, match, row):
    cid, team, label, half, start, duration = row
    assert [clip[k] for k in ("id", "team", "label", "half", "start", "duration")] == [
        cid,
        match["teams"][team],
        match["labels"][label],
        half,
        start,
        duration,
    ]
    assert (
        clip["source"] == match["source"]
        and clip["match"] == match["match"]
        and clip["statsKey"] == match["key"]
    )
    assert 10 <= duration <= 30 and half in (1, 2) and clip["sign"] in (-1, 1)
    frames = clip["frames"]
    ids = [f["id"] for f in frames]
    assert len(ids) == 51 and all(a < b for a, b in pairwise(ids))
    assert clip["startFrame"] <= ids[0] <= ids[-1] <= clip["endFrame"]
    assert all(clip["startFrame"] <= e["f"] <= clip["endFrame"] for e in clip["events"])
    players = clip["players"]
    assert len({p["id"] for p in players}) == len(players)
    observed = {
        i for f in frames for i, p in enumerate(f["p"]) if p and players[i]["own"]
    }
    for k in ("3", "4"):
        lines = clip["lines"][k]
        members = [i for line in lines for i in line]
        assert len(lines) == int(k) and len(members) == len(set(members))
        assert set(members) <= observed
        if observed:
            assert len(members) == len(observed) - 1
        else:
            assert not members
    for f in frames:
        assert len(f["p"]) == len(players)
        assert all(
            p is None or len(p) == 2 and all(math.isfinite(v) for v in p)
            for p in [*f["p"], f["b"]]
        )
        assert all(p is None or abs(p[0]) < 65 and abs(p[1]) < 45 for p in f["p"])
        if match["source"] == "SkillCorner":
            assert len(f["det"]) == len(players) and all(
                d in (True, False, None) for d in f["det"]
            )
    if clip["source"] == "IDSSE":
        assert (
            clip["events"][-1]["type"] == "SHOT"
            and clip["events"][-1]["f"] == clip["endFrame"]
        )
    return ids


def audit_raw(match, actual):
    source = match["source"]
    key = match["key"].split("-", 1)[1]
    released = {k: match[k] for k in FIELDS if k in match}
    assert released == match_info(match["key"], match["teams"]), match["key"]
    if source == "SkillCorner":
        from skillcorner_clips import read_rows, recommendations

        phases = read_rows(RAW / "skillcorner" / key / "phases_of_play.csv")
        expected = [
            (
                int(chain[0]["period"]),
                int(chain[0]["frame_start"]),
                int(chain[-1]["frame_end"]),
                "Medium block" if defending else "BUILD UP–FINISH",
            )
            for chain, defending in recommendations(phases)
        ]
    elif source == "IDSSE":
        from idsse_clips import candidates

        _, options = candidates(RAW / "idsse" / key)
        expected = [
            (
                c["half"],
                c["start"],
                c["end"],
                "Buildup to shot" if c["rear"] else "Possession to shot",
            )
            for c in options
        ]
    else:
        from metrica_clips import load_game

        data, events, _ = load_game(int(key))
        expected = []
        for half in (1, 2):
            first = min(
                f.frame_id for f in data.records if f.period and f.period.id == half
            )
            for e in events:
                if e["Type"] == "SHOT" and int(e["Period"]) == half:
                    end = int(e["Start Frame"])
                    start = max(first, end - 500)
                    if end - start >= 250:
                        expected.append((half, start, end, "Shot approach"))
    assert Counter(expected) == Counter(actual), match["key"]


def validate_recoveries(manifests, with_raw):
    from recovery_clips import FOLDER, KEYS, match_windows

    index = load(FOLDER / "index.json")
    assert set(index) == set(KEYS)
    assert {p.name for p in FOLDER.iterdir()} == {
        "index.json",
        *(key + suffix for key in KEYS for suffix in (".json.gz", ".cards.json.gz")),
    }
    counts = Counter()
    for key, rows in index.items():
        match = manifests[key]
        optical = match["source"] == "IDSSE"
        rate = 25 if optical else 10
        with gzip.open(FOLDER / (key + ".json.gz")) as stream:
            windows = json.load(stream)
        assert len(rows) == len(windows) and set(windows) == {r[0] for r in rows}
        buckets = Counter()
        targets = defaultdict(set)
        if with_raw:
            expected = {clip["id"]: clip for clip in match_windows(match)}
            assert windows == expected, f"Recovery extraction differs from raw for {key}"
        for cid, team, half, start in rows:
            c = windows[cid]
            a = c["anchor"]
            assert cid == c["id"] == f"{key}-r-{a['id']}"
            assert c["statsKey"] == key and c["source"] == match["source"]
            assert c["match"] == match["match"] and c["label"] == "Ball recovery"
            assert c["team"] == a["team"] == match["teams"][team]
            assert c["half"] == half in (1, 2) and c["start"] == start >= 0
            assert c["duration"] == 20 and c["hz"] == 10 and c["sign"] in (-1, 1)
            assert (c["startFrame"], c["endFrame"]) == (0, 200)
            assert a["t"] == 5 and a["sourceHz"] == rate
            assert all(
                isinstance(a[k], str) and a[k] for k in ("kind", "source", "id", "time")
            )
            assert a["source"] == (
                "DFL event.xml" if optical else "SkillCorner dynamic_events.csv"
            )
            if optical:
                datetime.fromisoformat(a["time"])
                assert abs(a["offsetMs"]) <= 21
            frames, players = c["frames"], c["players"]
            assert [f["id"] for f in frames] == list(range(201))
            source_ids = [f["sourceFrame"] for f in frames]
            assert (
                source_ids[50] == a["frame"]
                and source_ids[-1] - source_ids[0] == 20 * rate
            )
            assert all(
                abs((n - a["frame"]) / rate - (j - 50) / 10) <= 0.020001
                for j, n in enumerate(source_ids)
            )
            assert {p["team"] for p in players} == set(match["teams"])
            assert len({p["id"] for p in players}) == len(players)
            assert {p["team"] for p, xy in zip(players, frames[50]["p"]) if xy} == set(
                match["teams"]
            )
            for p in players:
                assert p["own"] == (p["team"] == a["team"])
                targets[p["id"]].update(source_ids)
            for count in (3, 4):
                lines = c["lines"][str(count)]
                members = [i for group in lines for i in group]
                assert (
                    len(lines) == count
                    and all(lines)
                    and len(set(members)) == len(members)
                )
                assert all(
                    players[i]["own"] and not players[i]["keeper"] for i in members
                )
            for f in frames:
                assert len(f["p"]) == len(players)
                assert not f.get("possession") or f["possession"] in match["teams"]
                assert all(
                    xy is None or len(xy) == 2 and all(math.isfinite(v) for v in xy)
                    for xy in [*f["p"], f["b"]]
                )
                if not optical:
                    assert len(f["det"]) == len(players) and all(
                        x in (True, False, None) for x in f["det"]
                    )
            assert all(
                0 <= e["f"] <= 200 and e["team"] in match["teams"] for e in c["events"]
            )
            assert any(
                e["f"] == 50 and e["team"] == a["team"] and e["type"] == a["kind"]
                for e in c["events"]
            )
            buckets[team, half] += 1
        assert all(n <= 4 for n in buckets.values())
        with gzip.open(FOLDER / (key + ".cards.json.gz")) as stream:
            cards = json.load(stream)
        assert set(targets) == set(cards)
        for pid, card in cards.items():
            validate_card(card, targets[pid])
        counts[match["source"]] += len(rows)
    for source in sorted({m["source"] for m in manifests.values()}):
        print(f"{source}: {counts[source]} recovery windows.")


def main(with_raw=False):
    manifests = {p.stem: load(p) for p in (OUT / "catalog").glob("*.json")}
    expected = {
        *("sc-" + m for m in SKILLCORNER),
        *("idsse-" + m for m in IDSSE),
        *(f"metrica-{i}" for i in (1, 2, 3)),
    }
    assert set(manifests) == expected and len(expected) == 30
    seen = set()
    cards = 0
    team_names = {}
    team_ids = {}
    coverage = defaultdict(Counter)
    for key, match in manifests.items():
        assert match["key"] == key, key
        validate_metadata(match, team_names, team_ids)
        counts = coverage[match["source"]]
        counts["matches"] += 1
        counts["date"] += "date" in match
        counts["score"] += "score" in match
        counts["both"] += "date" in match and "score" in match
        targets = defaultdict(set)
        actual = []
        unavailable = []
        for row in match["segments"]:
            cid = row[0]
            assert cid not in seen
            seen.add(cid)
            clip = load(OUT / (cid + ".json"))
            ids = validate_clip(clip, match, row)
            if not any(clip["lines"]["3"]):
                unavailable.append(cid)
            actual.append(
                (clip["half"], clip["startFrame"], clip["endFrame"], clip["label"])
            )
            for p in clip["players"]:
                targets[p["id"]].update(ids)
        assert match.get("unavailable", []) == unavailable, key
        folder = OUT / "players" / key
        files = {p.stem: p for p in folder.glob("*.json")}
        assert files and set(targets) <= files.keys(), key
        roster = load(OUT / "rosters" / (key + ".json"))
        assert roster.keys() <= files.keys(), key
        for pid, path in files.items():
            card = load(path)
            assert roster.get(pid) == card["role"], (key, pid)
            validate_card(card, targets[pid])
        cards += len(files)
        if with_raw:
            audit_raw(match, actual)
            print("Audited", key, len(actual), flush=True)
    validate_match_stats(manifests)
    validate_recoveries(manifests, with_raw)
    assert seen == {p.stem for p in OUT.glob("*.json")}
    for source, counts in sorted(coverage.items()):
        print(f"{source}: {counts['matches']} matches, {counts['date']} with date, "
              f"{counts['score']} with score, {counts['both']} with both.")
    print(
        f"Validated {len(manifests)} matches, {len(seen)} segments and {cards} player cards."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--with-raw", action="store_true")
    main(parser.parse_args().with_raw)
