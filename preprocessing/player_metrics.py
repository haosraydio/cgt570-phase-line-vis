"""Compute player cards from full match feeds. Geometry remains a separate clip asset."""

import argparse
import json
import math
from bisect import bisect_left, bisect_right
from collections import defaultdict
from functools import partial
from xml.etree.ElementTree import parse

from clips import write_json
from download import OUT, RAW
from idsse_clips import actions, ball_clock, event_log, sets
from metrica_clips import load_game
from skillcorner_clips import read_rows

HZ = 5
SPRINT = 25 / 3.6
MAX_SPEED = 12


class Player:
    def __init__(self, targets):
        self.targets = sorted(targets)
        self.index = 0
        self.snapshots = {}
        self.distance = self.peak = self.bouts = self.streak = 0
        self.heat = [0] * 48
        self.last = None

    def snapshot(self):
        return [
            round(self.distance),
            self.bouts,
            round(self.peak * 3.6, 1),
            self.heat.copy(),
        ]

    def capture_before(self, frame):
        while self.index < len(self.targets) and self.targets[self.index] < frame:
            self.snapshots[self.targets[self.index]] = self.snapshot()
            self.index += 1

    def add(self, frame, half, x, y, sign, length, width, rate):
        self.capture_before(frame)
        if self.last and self.last[1] == half and frame - self.last[0] == rate // HZ:
            dist = math.hypot(x - self.last[2], y - self.last[3])
            speed = dist * HZ
            if speed <= MAX_SPEED:
                self.distance += dist
                self.peak = max(self.peak, speed)
            self.streak = self.streak + 1 if SPRINT <= speed <= MAX_SPEED else 0
            if self.streak == HZ:
                self.bouts += 1
        else:
            self.streak = 0
        self.last = (frame, half, x, y)
        # Eight lengthwise rows and six lateral columns, attacking upward.
        r = max(0, min(7, int((0.5 - x * sign / length) * 8)))
        c = max(0, min(5, int((0.5 - y * sign / width) * 6)))
        self.heat[r * 6 + c] += 1


def metrica_data(game, players, events):
    data, log, signs = load_game(game)
    for frame in data.records:
        if not frame.period:
            continue
        half = frame.period.id
        for p, track in frame.players_data.items():
            xy = track.coordinates
            if not xy or not math.isfinite(xy.x + xy.y):
                continue
            players[p.player_id].add(
                frame.frame_id,
                half,
                (xy.x - 0.5) * 105,
                (xy.y - 0.5) * 68 * (-1 if game == 3 else 1),
                signs[p.team.name, half],
                105,
                68,
                25,
            )
    for e in log:
        kind = e["Type"]
        if kind in {"PASS", "SHOT", "RECOVERY", "BALL LOST"}:
            events[e["From"]].append(
                (int(e["Start Frame"]), kind == "PASS", kind == "PASS")
            )
    return {}


def skillcorner_data(match, players, events):
    base = RAW / "skillcorner" / match
    m = json.loads((base / "match.json").read_text(encoding="utf-8"))
    roster = {str(p["id"]): p for p in m["players"]}
    with (base / "tracking_extrapolated.jsonl").open("rb") as stream:
        for line in stream:
            row = json.loads(line)
            half = row["period"]
            n = row["frame"]
            if half not in (1, 2) or n % 2:
                continue
            home_sign = 1 if m["home_team_side"][half - 1] == "left_to_right" else -1
            for p in row["player_data"]:
                pid = str(p["player_id"])
                if p["x"] is not None and p["y"] is not None:
                    sign = (
                        home_sign
                        if roster[pid]["team_id"] == m["home_team"]["id"]
                        else -home_sign
                    )
                    players[pid].add(
                        n,
                        half,
                        p["x"],
                        p["y"],
                        sign,
                        m["pitch_length"],
                        m["pitch_width"],
                        10,
                    )
    for e in read_rows(base / "dynamic_events.csv"):
        if e["event_type"] == "player_possession":
            # Count engagement on receipt; count the pass when the possession ends.
            events[e["player_id"]].append((int(e["frame_start"]), False, False, 1))
            if e["end_type"] == "pass":
                events[e["player_id"]].append(
                    (int(e["frame_end"]), True, e["pass_outcome"] == "successful", 0)
                )
    return {pid: p["player_role"]["name"] for pid, p in roster.items()}


def idsse_data(match, players, events):
    base = RAW / "idsse" / match
    meta = parse(base / "meta.xml")
    env = meta.find(".//Environment")
    log = event_log(base)
    left = {
        e[0].get("GameSection"): e[0].get("TeamLeft")
        for e in log
        if e[0].tag == "KickOff" and e[0].get("GameSection")
    }
    roster = {p.get("PersonId") for p in meta.iter("Player")}
    for group in sets(base / "tracking.xml"):
        pid = group.get("PersonId")
        if pid not in roster:
            continue
        half = group.get("GameSection")
        sign = 1 if left[half] == group.get("TeamId") else -1
        for f in group:
            n = int(f.get("N"))
            if n % 5 == 0:
                players[pid].add(
                    n,
                    half,
                    float(f.get("X")),
                    float(f.get("Y")),
                    sign,
                    float(env.get("PitchX")),
                    float(env.get("PitchY")),
                    25,
                )
    clocks = ball_clock(base)
    for rows in clocks.values():
        times = [r[0] for r in rows]
        for t, kind, action in actions(log):
            if not times[0] - 0.5 <= t <= times[-1] + 0.5:
                continue
            k = bisect_left(times, t)
            k = min(
                range(max(0, k - 1), min(k + 1, len(rows))),
                key=lambda i: abs(times[i] - t),
            )
            # The opening kick can precede the first observed ball frame.
            events[action.get("Player")].append(
                (
                    rows[k][1],
                    kind == "PASS",
                    kind == "PASS"
                    and action.get("Evaluation") == "successfullyCompleted",
                )
            )
    return {p.get("PersonId"): p.get("PlayingPosition") for p in meta.iter("Player")}


def attach_counts(snapshot, counts, frame, source):
    touches, attempts, complete = (bisect_right(a, frame) for a in counts)
    return [
        *snapshot[:3],
        touches,
        complete,
        None if source == "Metrica" else attempts,
        snapshot[3],
    ]


def pack(snapshots):
    """Frame and metric deltas, followed by changes to the 48 density cells."""
    previous = [0] * 7
    heat = [0] * 48
    rows = []
    for frame, values in sorted(snapshots.items()):
        absolute = [
            frame,
            *values[:2],
            round(values[2] * 10),
            *values[3:5],
            values[5] or 0,
        ]
        row = [v - p for v, p in zip(absolute, previous)]
        for cell, (old, new) in enumerate(zip(heat, values[6])):
            if old != new:
                row.extend([cell, new - old])
        rows.append(row)
        previous = absolute
        heat = values[6]
    return rows


def player_cards(targets, source, loader):
    players = defaultdict(
        lambda: Player(()), {pid: Player(frames) for pid, frames in targets.items()}
    )
    events = defaultdict(list)
    roles = loader(players, events)
    for pid, player in players.items():
        player.capture_before(math.inf)
        records = sorted(events[pid])
        counts = [
            [v[0] for v in records if (v[3] if len(v) > 3 else True)],
            [v[0] for v in records if v[1]],
            [v[0] for v in records if v[2]],
        ]
        snapshots = {
            f: attach_counts(v, counts, f, source) for f, v in player.snapshots.items()
        }
        yield pid, {
            "role": roles.get(pid),
            "samples": pack(snapshots),
            "full": attach_counts(player.snapshot(), counts, math.inf, source),
        }


def compute(key, clips, source, loader):
    targets = defaultdict(set)
    for clip in clips:
        for p in clip["players"]:
            targets[p["id"]].update(f["id"] for f in clip["frames"])
    roles = {}
    for pid, card in player_cards(targets, source, loader):
        if card["role"]:
            roles[pid] = card["role"]
        write_json(OUT / "players" / key / (pid + ".json"), card)
    write_json(OUT / "rosters" / (key + ".json"), dict(sorted(roles.items())))
    for c in clips:
        c["statsKey"] = key
        for f in c["frames"]:
            # Prefer the provider carrier; otherwise label a close-ball estimate.
            if f.get("carrier") is not None or not f["b"]:
                continue
            phase = next((p for p in c["phases"] if p["a"] <= f["id"] <= p["b"]), {})
            distances = [
                (math.dist(p, f["b"]), i)
                for i, p in enumerate(f["p"])
                if p
                and (not phase.get("team") or phase["team"] == c["players"][i]["team"])
            ]
            if distances:
                d, i = min(distances)
                if d <= 2:
                    f["carrier"] = c["players"][i]["id"]
                    f["estimated"] = True
        write_json(OUT / (c["id"] + ".json"), c)


def prepare(key):
    manifest = json.loads(
        (OUT / "catalog" / (key + ".json")).read_text(encoding="utf-8")
    )
    source = manifest["source"]
    match = key.split("-", 1)[1]
    clips = [
        json.loads((OUT / (row[0] + ".json")).read_text(encoding="utf-8"))
        for row in manifest["segments"]
    ]
    if source == "Metrica":
        loader = partial(metrica_data, int(match))
    elif source == "IDSSE":
        loader = partial(idsse_data, match)
    else:
        loader = partial(skillcorner_data, match)
    compute(key, clips, source, loader)
    print(key, len(clips), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--match", nargs="+")
    args = parser.parse_args()
    for key in args.match or sorted(p.stem for p in (OUT / "catalog").glob("*.json")):
        prepare(key)
