"""Recommend contiguous, same-possession A-League phases."""

import csv
import io
import itertools
import json

from clips import build, catalog, write_json
from download import OUT, RAW
from download_skillcorner import MATCHES
from kloppy import skillcorner


def read_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def recommendations(rows):
    seen = set()
    for a, b, c in zip(rows, rows[1:], rows[2:]):
        chain = [a, b, c]
        if [r["team_in_possession_phase_type"] for r in chain] != [
            "build_up",
            "create",
            "finish",
        ]:
            continue
        team = a["team_in_possession_id"]
        if (
            team in seen
            or len({(r["period"], r["team_in_possession_id"]) for r in chain}) != 1
        ):
            continue
        if any(
            u["frame_end"] != v["frame_start"]
            or u["team_possession_loss_in_phase"] == "True"
            for u, v in itertools.pairwise(chain)
        ):
            continue
        if 100 <= int(c["frame_end"]) - int(a["frame_start"]) <= 300:
            seen.add(team)
            yield chain, False
    for r in rows:
        if (
            r["team_out_of_possession_phase_type"] == "medium_block"
            and 100 <= int(r["frame_end"]) - int(r["frame_start"]) <= 300
        ):
            yield [r], True
            break


def prepare(match):
    base = RAW / "skillcorner" / match
    meta = json.loads((base / "match.json").read_text(encoding="utf-8"))
    events = read_rows(base / "dynamic_events.csv")
    options = list(recommendations(read_rows(base / "phases_of_play.csv")))
    spans = {
        int(chain[0]["frame_start"]): int(chain[-1]["frame_end"])
        for chain, _ in options
    }
    chunks = {a: [] for a in spans}
    with (base / "tracking_extrapolated.jsonl").open("rb") as raw:
        for line in raw:
            row = json.loads(line)
            for a, b in spans.items():
                if a <= row["frame"] <= b:
                    chunks[a].append(line)
    teams = {str(meta[k]["id"]): meta[k]["name"] for k in ("home_team", "away_team")}
    rows = []
    for chain, defending in options:
        first = chain[0]
        start = int(first["frame_start"])
        end = spans[start]
        data = skillcorner.load(
            str(base / "match.json"),
            io.BytesIO(b"".join(chunks[start])),
            coordinates="kloppy",
            data_version="V3",
        )
        raw_frames = [json.loads(line) for line in chunks[start]]
        detected = {
            f["frame"]: {
                str(p["player_id"]): p["is_detected"] for p in f["player_data"]
            }
            for f in raw_frames
        }
        possession = first["team_in_possession_id"]
        focal = next(t for t in teams if t != possession) if defending else possession
        sign = 1 if first["attacking_side"] == "left_to_right" else -1
        phases = [
            {
                "a": int(r["frame_start"]),
                "b": int(r["frame_end"]),
                "name": r[
                    "team_out_of_possession_phase_type"
                    if defending
                    else "team_in_possession_phase_type"
                ]
                .replace("_", " ")
                .upper(),
                "team": teams[possession],
            }
            for r in chain
        ]
        ticks = [
            {
                "f": int(e["frame_end"]),
                "type": (e["end_type"] or "possession").upper(),
                "player": e["player_id"],
                "team": teams.get(e["team_id"], "Unknown"),
            }
            for e in events
            if e["event_type"] == "player_possession"
            and start <= int(e["frame_end"]) <= end
        ]
        minute, sec = first["time_start"].split(":")
        row = build(
            data.records,
            clip_id=f"sc-{match}-{start}",
            source="SkillCorner",
            match=" vs ".join(teams.values()),
            team_id=focal,
            label="Medium block" if defending else "BUILD UP–FINISH",
            start=start,
            end=end,
            clock=60 * int(minute) + float(sec),
            hz=10,
            length=meta["pitch_length"],
            width=meta["pitch_width"],
            sign=-sign if defending else sign,
            events=ticks,
            phases=phases,
            detected=detected,
            keepers={
                str(p["id"])
                for p in meta["players"]
                if p["player_role"]["acronym"] == "GK"
            },
        )
        path = OUT / (row["id"] + ".json")
        clip = json.loads(path.read_text(encoding="utf-8"))
        possessions = {f["frame"]: f["possession"]["player_id"] for f in raw_frames}
        for f in clip["frames"]:
            carrier = possessions[f["id"]]
            f["carrier"] = str(carrier) if carrier is not None else None
        write_json(path, clip)
        rows.append(row)
    return rows


if __name__ == "__main__":
    catalog("SkillCorner", [row for match in MATCHES for row in prepare(match)])
