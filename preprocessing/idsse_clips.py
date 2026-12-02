"""Cut uninterrupted live-ball possessions ending at synchronized DFL shot events."""

import argparse
import io
from bisect import bisect_left
from datetime import datetime

from clips import build, catalog
from download import RAW
from download_idsse import MATCHES
from kloppy import sportec
from lxml import etree as ET
from match_metadata import match_info

HALVES = {"firstHalf": 1, "secondHalf": 2}


def sets(path):
    for _, node in ET.iterparse(str(path), events=("end",), tag="FrameSet"):
        yield node
        node.clear()
        while node.getprevious() is not None:
            del node.getparent()[0]


def ball_clock(base):
    result = {}
    for group in sets(base / "tracking.xml"):
        if group.get("TeamId") != "BALL":
            continue
        half = HALVES[group.get("GameSection")]
        result[half] = [
            (
                datetime.fromisoformat(f.get("T")).timestamp(),
                int(f.get("N")),
                f.get("BallStatus"),
                f.get("BallPossession"),
                float(f.get("X")),
            )
            for f in group
        ]
    return result


def event_log(base):
    # Later messages for an EventId replace earlier messages, including deletions.
    latest = {e.get("EventId"): e for e in ET.parse(base / "event.xml").iter("Event")}
    return sorted(
        [e for e in latest.values() if e[0].tag != "Delete"],
        key=lambda e: e.get("EventTime"),
    )


def actions(log):
    for e in log:
        action = next(
            (
                a
                for a in e.iter()
                if a.tag in {"Play", "ShotAtGoal", "OtherBallAction", "BallClaiming"}
            ),
            None,
        )
        if action is None:
            continue
        kind = (
            "SHOT"
            if action.tag == "ShotAtGoal"
            else "PASS"
            if action.tag == "Play"
            else "TOUCH"
        )
        yield datetime.fromisoformat(e.get("EventTime")).timestamp(), kind, action


def candidates(base):
    meta = ET.parse(base / "meta.xml")
    general = meta.find(".//General")
    log = event_log(base)
    ball = ball_clock(base)
    result = []
    for section, half in HALVES.items():
        kickoff = next(
            e
            for e in log
            if e[0].tag == "KickOff" and e[0].get("GameSection") == section
        )
        kick = datetime.fromisoformat(kickoff.get("EventTime")).timestamp()
        times = [row[0] for row in ball[half]]
        rows = ball[half]
        ticks = []
        stops = []
        for e in log:
            if e[0].tag in {
                "Foul",
                "KickOff",
                "FreeKick",
                "Offside",
                "ThrowIn",
                "GoalKick",
                "CornerKick",
                "Penalty",
                "FinalWhistle",
                "RefereeBall",
            }:
                stops.append(datetime.fromisoformat(e.get("EventTime")).timestamp())
        for t, kind, action in actions(log):
            k = bisect_left(times, t)
            if k == len(times):
                continue
            k = min(range(max(0, k - 1), k + 1), key=lambda i: abs(times[i] - t))
            if abs(times[k] - t) > 0.025:
                continue
            fid = rows[k][1]
            team = action.get("Team")
            ticks.append(
                {"f": fid, "type": kind, "player": action.get("Player"), "team": team}
            )
            if kind != "SHOT":
                continue
            owner = "1" if team == general.get("HomeTeamId") else "2"

            live_owner = ("1", owner)
            if rows[k][2:4] != live_owner:
                continue
            start = k
            last_stop = max((s for s in stops if s < t), default=kick)
            while (
                start > 0
                and k - start < 750
                and rows[start - 1][2:4] == live_owner
                and times[start - 1] >= last_stop
                and rows[start - 1][1] + 1 == rows[start][1]
            ):
                start -= 1
            if k - start < 250:
                continue
            sign = 1 if kickoff[0].get("TeamLeft") == team else -1
            result.append(
                {
                    "start": rows[start][1],
                    "end": fid,
                    "half": half,
                    "team": team,
                    "sign": sign,
                    "clock": times[start] - kick + (half - 1) * 2700,
                    "rear": rows[start][4] * sign < -17.5 and rows[k][4] * sign > 17.5,
                    "events": [v for v in ticks if rows[start][1] <= v["f"] <= fid],
                }
            )
    return meta, result


def tracking_subset(base, windows):
    root = ET.Element("Positions")
    wanted = {
        round(c["start"] + j * (c["end"] - c["start"]) / 50)
        for c in windows
        for j in range(51)
    }
    for group in sets(base / "tracking.xml"):
        section = ET.SubElement(root, "FrameSet", dict(group.attrib))
        for frame in group:
            if int(frame.get("N")) in wanted:
                ET.SubElement(section, "Frame", dict(frame.attrib))
    return sportec.load_tracking(
        str(base / "meta.xml"), io.BytesIO(ET.tostring(root)), coordinates="kloppy"
    )


def prepare(match):
    base = RAW / "idsse" / match
    meta, options = candidates(base)
    print(
        "Qualifying shots:",
        [(r["half"], r["team"], r["end"], r["rear"]) for r in options],
    )
    chosen = options
    data = tracking_subset(base, chosen) if chosen else None
    general = meta.find(".//General")
    teams = {e.get("TeamId"): e.get("TeamName") for e in meta.iter("Team")}
    keepers = {
        p.get("PersonId")
        for p in meta.iter("Player")
        if p.get("PlayingPosition") == "TW"
    }
    env = meta.find(".//Environment")
    output = []
    for c in chosen:
        team = c["team"]
        label = "Buildup to shot" if c["rear"] else "Possession to shot"
        ticks = [
            {**tick, "team": teams.get(tick["team"], "Unresolved")}
            for tick in c["events"]
        ]
        output.append(
            build(
                data.records,
                clip_id=f"idsse-{match}-{c['end']}",
                source="IDSSE",
                match=general.get("MatchTitle").replace(":", " vs "),
                team_id=team,
                start=c["start"],
                end=c["end"],
                clock=c["clock"],
                hz=25,
                sign=c["sign"],
                label=label,
                length=float(env.get("PitchX")),
                width=float(env.get("PitchY")),
                keepers=keepers,
                events=ticks,
                phases=[
                    {"a": c["start"], "b": c["end"], "name": label, "team": teams[team]}
                ],
            )
        )
    key = "idsse-" + match
    catalog(
        key,
        "IDSSE",
        general.get("MatchTitle").replace(":", " vs "),
        teams.values(),
        output,
        info=match_info(key, teams.values()),
    )
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--match", choices=MATCHES)
    match = parser.parse_args().match
    for key in [match] if match else MATCHES:
        prepare(key)
