"""Recommend contiguous, same-possession A-League phases."""

import csv
import io
import itertools
import json
from types import SimpleNamespace

from clips import build, catalog, write_json
from download import OUT, RAW
from download_skillcorner import MATCHES
from kloppy import skillcorner
from match_metadata import match_info


def read_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def recommendations(rows):
    for a, b, c in zip(rows, rows[1:], rows[2:]):
        chain = [a, b, c]
        if [r["team_in_possession_phase_type"] for r in chain] != [
            "build_up",
            "create",
            "finish",
        ]:
            continue
        if len({(r["period"], r["team_in_possession_id"]) for r in chain}) != 1:
            continue
        if any(
            u["frame_end"] != v["frame_start"]
            or u["team_possession_loss_in_phase"] == "True"
            for u, v in itertools.pairwise(chain)
        ):
            continue
        if 100 <= int(c["frame_end"]) - int(a["frame_start"]) <= 300:
            yield chain, False
    for r in rows:
        if (
            r["team_out_of_possession_phase_type"] == "medium_block"
            and 100 <= int(r["frame_end"]) - int(r["frame_start"]) <= 300
        ):
            yield [r], True


def prepare(match):
    base = RAW / "skillcorner" / match
    meta = json.loads((base / "match.json").read_text(encoding="utf-8"))
    events = read_rows(base / "dynamic_events.csv")
    options = list(recommendations(read_rows(base / "phases_of_play.csv")))
    wanted = {
        round(
            int(chain[0]["frame_start"])
            + j * (int(chain[-1]["frame_end"]) - int(chain[0]["frame_start"])) / 50
        )
        for chain, _ in options
        for j in range(51)
    }
    raw_frames = {}
    lines = []
    with (base / "tracking_extrapolated.jsonl").open("rb") as raw:
        for line in raw:
            frame = json.loads(line)
            if frame["frame"] in wanted:
                raw_frames[frame["frame"]] = frame
                lines.append(line)
    data = skillcorner.load(
        str(base / "match.json"),
        io.BytesIO(b"".join(lines)),
        coordinates="kloppy",
        data_version="V3",
        include_empty_frames=True,
    )
    records = {f.frame_id: f for f in data.records}
    periods = {p.id: p for p in data.metadata.periods}
    detected = {
        n: {str(p["player_id"]): p["is_detected"] for p in f["player_data"]}
        for n, f in raw_frames.items()
    }
    teams = {str(meta[k]["id"]): meta[k]["name"] for k in ("home_team", "away_team")}
    rows = []
    used = set()
    for chain, defending in options:
        first = chain[0]
        start = int(first["frame_start"])
        end = int(chain[-1]["frame_end"])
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
            and e["period"] == first["period"]
            and start <= int(e["frame_end"]) <= end
        ]
        minute, sec = first["time_start"].split(":")
        clip_id = f"sc-{match}-{start}"
        if clip_id in used:
            clip_id += "-block"
        used.add(clip_id)
        half = int(first["period"])
        samples = []
        for j in range(51):
            n = round(start + j * (end - start) / 50)
            f = records.get(n)
            if f is None or f.period.id != half:
                f = SimpleNamespace(
                    frame_id=n,
                    period=periods[half],
                    players_data={},
                    ball_coordinates=None,
                )
            samples.append(f)
        row = build(
            samples,
            clip_id=clip_id,
            source="SkillCorner",
            match=" vs ".join(teams.values()),
            team_id=focal,
            team_name=teams[focal],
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
        for f in clip["frames"]:
            raw = raw_frames.get(f["id"])
            carrier = (
                raw["possession"]["player_id"]
                if raw and raw["period"] == half
                else None
            )
            if raw is None or raw["period"] != half:
                f["det"] = [None] * len(f["p"])
            f["carrier"] = str(carrier) if carrier is not None else None
        write_json(path, clip)
        rows.append(row)
    key = "sc-" + match
    catalog(
        key, "SkillCorner", " vs ".join(teams.values()), teams.values(), rows,
        info=match_info(key, teams.values()),
    )
    return rows


if __name__ == "__main__":
    for match in MATCHES:
        prepare(match)
