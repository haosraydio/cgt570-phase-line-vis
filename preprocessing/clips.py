"""Build short, direction-normalized clips from kloppy tracking records."""

import json
from bisect import bisect_left
from itertools import combinations, pairwise
from math import isfinite
from statistics import median

from download import OUT

SAMPLES = 51


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False),
        encoding="utf-8",
    )
    temp.replace(path)


def lock_lines(means, count):
    """Optimal contiguous 1D clusters with minimum two players per line when feasible."""
    order = sorted(means, key=means.get)
    best = None
    cost = float("inf")
    for cuts in combinations(range(1, len(order)), count - 1):
        bounds = (0, *cuts, len(order))
        groups = [order[a:b] for a, b in pairwise(bounds)]
        if len(order) >= 2 * count and min(map(len, groups)) < 2:
            continue
        error = 0
        for group in groups:
            center = sum(means[i] for i in group) / len(group)
            error += sum((means[i] - center) ** 2 for i in group)
        if error < cost:
            best, cost = groups, error
    if best is None:
        raise ValueError("Too few outfield players for the requested line count")
    return best


def build(
    records,
    *,
    clip_id,
    source,
    match,
    team_id,
    label,
    start,
    end,
    clock,
    hz,
    length,
    width,
    sign,
    events=(),
    phases=(),
    detected=None,
    keepers=(),
    lateral_sign=None,
    team_name=None,
):
    by_id = {f.frame_id: f for f in records if start <= f.frame_id <= end}
    ids = sorted(by_id)
    if (
        len(ids) < 2
        or max(ids[0] - start, end - ids[-1], max(b - a for a, b in pairwise(ids))) > hz
    ):
        raise ValueError(f"Incomplete tracking in {clip_id}")
    duration = (end - start) / hz
    if not 10 <= duration <= 30:
        raise ValueError(f"Invalid clip length {duration}")
    chosen = []
    for j in range(SAMPLES):
        target = start + j * (end - start) / (SAMPLES - 1)
        k = bisect_left(ids, target)
        chosen.append(
            by_id[
                min(
                    ids[max(0, k - 1) : k + 1] or ids[-1:],
                    key=lambda n: abs(n - target),
                )
            ]
        )
    players = sorted(
        {p for f in chosen for p in f.players_data if f.players_data[p].coordinates},
        key=lambda p: (
            str(p.team.team_id) != str(team_id),
            p.jersey_no or 0,
            str(p.player_id),
        ),
    )
    focal = [i for i, p in enumerate(players) if str(p.team.team_id) == str(team_id)]
    if not focal and not team_name:
        raise ValueError(f"No players for team {team_id}")

    def xy(point):
        if point is None or not (isfinite(point.x) and isfinite(point.y)):
            return None
        return [
            round((point.x - 0.5) * length * sign, 1),
            round(
                (point.y - 0.5)
                * width
                * sign
                * (
                    lateral_sign
                    if lateral_sign is not None
                    else (1 if source == "Metrica" else -1)
                ),
                1,
            ),
        ]

    frames = []
    for f in chosen:
        positions = [
            xy(f.players_data[p].coordinates) if p in f.players_data else None
            for p in players
        ]
        frame = {"id": f.frame_id, "p": positions, "b": xy(f.ball_coordinates)}
        if detected is not None:
            frame["det"] = [
                detected.get(f.frame_id, {}).get(str(p.player_id)) for p in players
            ]
        frames.append(frame)
    means = {
        i: median(points)
        for i in focal
        if (points := [f["p"][i][0] for f in frames if f["p"][i]])
    }
    goalies = [i for i in means if str(players[i].player_id) in keepers]
    for i in goalies or ([min(means, key=means.get)] if means else []):
        del means[i]
    roster = [
        {
            "id": str(p.player_id),
            "no": p.jersey_no,
            "name": p.full_name or "",
            "team": p.team.name or str(p.team.team_id),
            "own": i in focal,
        }
        for i, p in enumerate(players)
    ]
    if source == "Metrica":
        for p in roster:
            p["name"] = ""
    summary = {
        "id": clip_id,
        "source": source,
        "match": match,
        "team": team_name or roster[focal[0]]["team"],
        "label": label,
        "half": chosen[0].period.id,
        "start": round(clock, 2),
        "duration": round(duration, 2),
    }
    clip = dict(
        **summary,
        hz=hz,
        startFrame=start,
        endFrame=end,
        sign=sign,
        size=[length, width],
        players=roster,
        lines={
            k: (lock_lines(means, k) if len(means) >= k else [[] for _ in range(k)])
            for k in (3, 4)
        },
        frames=frames,
        events=list(events),
        phases=list(phases),
    )
    write_json(OUT / (clip_id + ".json"), clip)
    return {**summary, "comparable": any(clip["lines"][3])}


def catalog(key, source, match, teams, rows, *, info=None):
    """One compact match index. Independent match rebuilds never overwrite another."""
    labels = sorted({r["label"] for r in rows})
    teams = list(dict.fromkeys([*teams, *(r["team"] for r in rows)]))
    segments = [
        [
            r["id"],
            teams.index(r["team"]),
            labels.index(r["label"]),
            r["half"],
            r["start"],
            r["duration"],
        ]
        for r in rows
    ]
    unavailable = [r["id"] for r in rows if r.get("comparable") is False]
    write_json(
        OUT / "catalog" / (key + ".json"),
        {
            "key": key,
            "source": source,
            "match": match,
            "teams": teams,
            "labels": labels,
            "segments": segments,
            **(info or {}),
            **({"unavailable": unavailable} if unavailable else {}),
        },
    )
