"""Release fixed, event-anchored 10 Hz windows from the two primary providers."""

import gzip
import json
from bisect import bisect_left
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from functools import partial
from statistics import median

from lxml import etree as ET

from clips import lock_lines, write_json
from download import RAW, OUT
from download_idsse import MATCHES as DFL
from download_skillcorner import MATCHES as SC
from idsse_clips import HALVES, ball_clock, event_log, sets
from player_metrics import idsse_data, player_cards, skillcorner_data
from skillcorner_clips import read_rows

FOLDER = OUT / "recovery"
KEYS = [*("sc-" + m for m in SC), *("idsse-" + m for m in DFL)]


def write_pack(path, value):
    data = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(gzip.compress(data.encode(), compresslevel=6, mtime=0))
    tmp.replace(path)


def sample_frames(anchor, hz):
    # At optical half-frame ties use the earlier observation on either side of zero.
    return [anchor + (j * hz + 4) // 10 for j in range(-50, 151)]


def select(events):
    buckets = defaultdict(dict)
    for e in sorted(events, key=lambda e: (e["frame"], e["id"])):
        buckets[e["half"], e["team"]].setdefault(e["frame"], e)
    chosen = []
    for by_frame in buckets.values():
        rows = list(by_frame.values())
        chosen.extend(
            rows
            if len(rows) <= 4
            else [rows[round(i * (len(rows) - 1) / 3)] for i in range(4)]
        )
    return sorted(chosen, key=lambda e: (e["half"], e["frame"], e["id"], e["team"]))


def sc_recovery(e):
    return (
        e["event_type"] == "player_possession"
        and e["start_type"] in {"recovery", "pass_interception"}
        and e["first_player_possession_in_team_possession"] == "True"
        and not e["game_interruption_before"]
    )


def skillcorner_events(base):
    meta = json.loads((base / "match.json").read_bytes())
    teams = {str(meta[k]["id"]): meta[k]["name"] for k in ("home_team", "away_team")}
    periods = {p["period"]: p for p in meta["match_periods"]}
    events, ticks = [], []
    for e in read_rows(base / "dynamic_events.csv"):
        if e["event_type"] != "player_possession":
            continue
        half, frame = int(e["period"]), int(e["frame_start"])
        team = teams[e["team_id"]]
        ticks.append((half, frame, e["start_type"] or "Possession", team))
        period = periods[half]
        if not (
            sc_recovery(e)
            and period["start_frame"] <= frame - 50
            and frame + 150 <= period["end_frame"]
        ):
            continue
        minute, sec = e["time_start"].split(":")
        home = e["team_id"] == str(meta["home_team"]["id"])
        right = meta["home_team_side"][half - 1] == "left_to_right"
        events.append(
            dict(
                id=e["event_id"],
                time=e["time_start"],
                frame=frame,
                half=half,
                team=team,
                kind=e["start_type"],
                sign=1 if home == right else -1,
                clock=60 * int(minute) + float(sec),
                source="SkillCorner dynamic_events.csv",
            )
        )
    return meta, select(events), ticks


def dfl_recovery(action):
    if action.tag == "BallClaiming":
        return action.get("Team"), action.get("Type") or "BallClaiming"
    if (
        action.tag == "TacklingGame"
        and action.get("WinnerRole") == "withoutBallControl"
        and action.get("PossessionChange") == "true"
        and action.get("WinnerResult") == "ballClaimed"
    ):
        return action.get("WinnerTeam"), "TacklingGame"


def dfl_events(base):
    meta = ET.parse(base / "meta.xml")
    teams = {t.get("TeamId"): t.get("TeamName") for t in meta.iter("Team")}
    log = event_log(base)
    clocks = ball_clock(base)
    events, ticks = [], []
    for section, half in HALVES.items():

        def boundary(tag):
            return next(
                e for e in log if e[0].tag == tag and e[0].get("GameSection") == section
            )

        kickoff, whistle = boundary("KickOff"), boundary("FinalWhistle")
        begin, end = [
            datetime.fromisoformat(e.get("EventTime")).timestamp()
            for e in (kickoff, whistle)
        ]
        rows = clocks[half]
        times = [r[0] for r in rows]
        for e in log:
            stamp = e.get("EventTime")
            t = datetime.fromisoformat(stamp).timestamp()
            if not begin <= t <= end or not times[0] <= t <= times[-1]:
                continue
            k = bisect_left(times, t)
            k = min(range(max(0, k - 1), k + 1), key=lambda j: abs(times[j] - t))
            if abs(times[k] - t) > 0.021:
                continue
            frame = rows[k][1]
            action = e[0]
            recovery = dfl_recovery(action)
            team = teams.get(recovery[0] if recovery else action.get("Team"))
            if team:
                ticks.append(
                    (half, frame, recovery[1] if recovery else action.tag, team)
                )
            if not recovery or not team or times[k] - 5 < begin or times[k] + 15 > end:
                continue
            # Require one continuous optical ball clock across the entire window.
            if (
                k < 125
                or k + 375 >= len(rows)
                or rows[k - 125][1] != frame - 125
                or rows[k + 375][1] != frame + 375
                or abs(times[k + 375] - times[k - 125] - 20) > 0.001
            ):
                continue
            events.append(
                dict(
                    id=e.get("EventId"),
                    time=stamp,
                    frame=frame,
                    half=half,
                    team=team,
                    kind=recovery[1],
                    clock=times[k] - begin + (half - 1) * 2700,
                    sign=1 if kickoff[0].get("TeamLeft") == recovery[0] else -1,
                    source="DFL event.xml",
                    offsetMs=round((times[k] - t) * 1000, 2),
                )
            )
    return meta, select(events), ticks


def sc_tracking(base, meta, wanted):
    teams = {meta[k]["id"]: meta[k]["name"] for k in ("home_team", "away_team")}
    roster = {
        str(p["id"]): dict(
            no=p["number"],
            name=" ".join(filter(None, [p["first_name"], p["last_name"]])),
            team=teams[p["team_id"]],
            keeper=p["player_role"]["acronym"] == "GK",
            role=p["player_role"]["name"],
        )
        for p in meta["players"]
    }
    frames = {}
    with (base / "tracking_extrapolated.jsonl").open("rb") as stream:
        for line in stream:
            r = json.loads(line)
            key = r["period"], r["frame"]
            if key not in wanted:
                continue
            points = {
                str(p["player_id"]): (p["x"], p["y"], p["is_detected"])
                for p in r["player_data"]
            }
            ball = r["ball_data"] or {}
            pos = r["possession"] or {}
            team = {
                "home team": meta["home_team"]["name"],
                "away team": meta["away_team"]["name"],
            }.get(pos.get("group"))
            frames[key] = dict(
                points=points,
                ball=(ball.get("x"), ball.get("y")),
                team=team,
                carrier=str(pos["player_id"])
                if pos.get("player_id") is not None
                else None,
            )
    return roster, frames, [meta["pitch_length"], meta["pitch_width"]]


def dfl_tracking(base, meta, wanted):
    roster = {}
    general = meta.find(".//General")
    teams = {t.get("TeamId"): t.get("TeamName") for t in meta.iter("Team")}
    for t in meta.iter("Team"):
        for p in t.iter("Player"):
            roster[p.get("PersonId")] = dict(
                no=int(p.get("ShirtNumber")),
                name=" ".join(filter(None, [p.get("FirstName"), p.get("LastName")])),
                team=t.get("TeamName"),
                keeper=p.get("PlayingPosition") == "TW",
                role=p.get("PlayingPosition"),
            )
    owners = {
        "1": teams[general.get("HomeTeamId")],
        "2": teams[general.get("GuestTeamId")],
    }
    frames = defaultdict(lambda: dict(points={}, ball=None, team=None, carrier=None))
    for group in sets(base / "tracking.xml"):
        half = HALVES[group.get("GameSection")]
        pid = group.get("PersonId")
        ball = group.get("TeamId") == "BALL"
        if not ball and pid not in roster:
            continue
        for f in group:
            key = half, int(f.get("N"))
            if key not in wanted:
                continue
            point = float(f.get("X")), float(f.get("Y"))
            if ball:
                frames[key].update(
                    ball=point,
                    team=owners.get(f.get("BallPossession"))
                    if f.get("BallStatus") == "1"
                    else None,
                )
            else:
                frames[key]["points"][pid] = point
    env = meta.find(".//Environment")
    return roster, frames, [float(env.get("PitchX")), float(env.get("PitchY"))]


def make_clip(key, match, event, ticks, roster, tracking, size, hz):
    half, team, sign = event["half"], event["team"], event["sign"]
    numbers = sample_frames(event["frame"], hz)
    raw = [tracking.get((half, n)) for n in numbers]
    if any(r is None for r in raw):
        return None
    indices = sorted(
        {pid for r in raw for pid in r["points"] if pid in roster},
        key=lambda pid: (roster[pid]["team"] != team, roster[pid]["no"] or 0, pid),
    )
    players = [
        dict(id=pid, own=roster[pid]["team"] == team, **roster[pid]) for pid in indices
    ]

    def xy(point):
        if point and None not in point[:2]:
            return [round(sign * v, 1) for v in point[:2]]

    frames = []
    for j, (n, r) in enumerate(zip(numbers, raw)):
        points = [r["points"].get(pid) for pid in indices]
        frame = dict(id=j, sourceFrame=n, p=[xy(p) for p in points], b=xy(r["ball"]))
        if hz == 10:
            frame["det"] = [p[2] if p else None for p in points]
        if r["team"]:
            frame["possession"] = r["team"]
        if r["carrier"] in indices:
            frame["carrier"] = r["carrier"]
        frames.append(frame)
    means = {
        i: median(xs)
        for i, p in enumerate(players)
        if p["own"]
        and not p["keeper"]
        and (xs := [f["p"][i][0] for f in frames if f["p"][i]])
    }
    if (
        len(means) < 4
        or len({p["team"] for p, xy in zip(players, frames[50]["p"]) if xy}) != 2
    ):
        return None
    anchor = {k: event[k] for k in ("id", "source", "time", "frame", "team", "kind")}
    anchor.update(t=5, sourceHz=hz)
    if "offsetMs" in event:
        anchor["offsetMs"] = event["offsetMs"]
    markers = [
        dict(f=round((n - numbers[0]) * 10 / hz, 2), type=kind, team=owner)
        for h, n, kind, owner in ticks
        if h == half and numbers[0] <= n <= numbers[-1]
    ]
    return dict(
        id=f"{key}-r-{event['id']}",
        source=match["source"],
        match=match["match"],
        team=team,
        label="Ball recovery",
        half=half,
        start=round(event["clock"] - 5, 3),
        duration=20,
        hz=10,
        startFrame=0,
        endFrame=200,
        statsKey=key,
        size=size,
        sign=sign,
        anchor=anchor,
        players=players,
        lines={str(k): lock_lines(means, k) for k in (3, 4)},
        frames=frames,
        events=markers,
        phases=[],
    )


def match_windows(match):
    key = match["key"]
    if key not in KEYS:
        raise ValueError("Match outside the recovery release")
    code = key.split("-", 1)[1]
    optical = match["source"] == "IDSSE"
    base = RAW / ("idsse" if optical else "skillcorner") / code
    hz = 25 if optical else 10
    meta, events, ticks = (dfl_events if optical else skillcorner_events)(base)
    wanted = {(e["half"], n) for e in events for n in sample_frames(e["frame"], hz)}
    roster, tracking, size = (dfl_tracking if optical else sc_tracking)(
        base, meta, wanted
    )
    return [
        c
        for e in events
        if (c := make_clip(key, match, e, ticks, roster, tracking, size, hz))
    ]


def prepare(key):
    match = json.loads((OUT / "catalog" / (key + ".json")).read_bytes())
    clips = match_windows(match)
    targets = defaultdict(set)
    for c in clips:
        frames = [f["sourceFrame"] for f in c["frames"]]
        for p in c["players"]:
            targets[p["id"]].update(frames)
    loader = partial(
        idsse_data if match["source"] == "IDSSE" else skillcorner_data,
        key.split("-", 1)[1],
    )
    cards = {
        pid: card
        for pid, card in player_cards(targets, match["source"], loader)
        if pid in targets
    }
    write_pack(FOLDER / (key + ".cards.json.gz"), cards)
    write_pack(FOLDER / (key + ".json.gz"), {c["id"]: c for c in clips})
    print(key, len(clips), flush=True)
    return key, [
        [c["id"], match["teams"].index(c["team"]), c["half"], c["start"]] for c in clips
    ]


if __name__ == "__main__":
    FOLDER.mkdir(exist_ok=True)
    with ProcessPoolExecutor(max_workers=3) as pool:
        write_json(FOLDER / "index.json", dict(pool.map(prepare, KEYS)))
