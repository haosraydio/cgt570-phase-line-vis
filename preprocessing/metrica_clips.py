import csv
import itertools
import json
from statistics import median

from clips import build, catalog
from download_metrica import directory
from kloppy import metrica
from match_metadata import match_info


def phase_bands(events, start, end, half):
    # Use reported actions to mark possession; a restart ends a dead-ball interval.
    changes = {0: ("Unresolved", "Unresolved")}
    for e in sorted(events, key=lambda r: int(r["Start Frame"])):
        f = int(e["Start Frame"])
        if int(e["Period"]) != half or f > end:
            continue
        kind = e["Type"]
        if kind in {"BALL OUT", "FAULT RECEIVED"}:
            changes[f] = ("Dead ball", "None")
        elif kind == "BALL LOST":
            changes[f] = ("Loose ball", "Unresolved")
        elif kind in {"PASS", "SET PIECE", "RECOVERY", "SHOT"}:
            changes[f] = ("Possession", e["Team"])
    bounds = sorted({start, end + 1, *(f for f in changes if start < f <= end)})
    bands = []
    current = changes[max(f for f in changes if f <= start)]
    for a, b in itertools.pairwise(bounds):
        current = changes.get(a, current)
        name, team = current
        if bands and (bands[-1]["name"], bands[-1]["team"]) == current:
            bands[-1]["b"] = b - 1
        else:
            bands.append({"a": a, "b": b - 1, "name": name, "team": team})
    return bands


def load_game(game):
    base = directory(game)
    if game == 3:
        data = metrica.load_tracking_epts(
            base / "metadata.xml",
            base / "tracking.txt",
            coordinates="kloppy",
            sample_rate=0.2,
        )
        raw = json.loads((base / "events.json").read_text())["data"]
        events = [
            {
                "Team": e["team"]["name"],
                "Type": e["type"]["name"],
                "Period": e["period"],
                "Start Frame": e["start"]["frame"],
                "From": (e["from"] or {}).get("id"),
                "End X": e["end"]["x"],
            }
            for e in raw
            if e.get("team")
        ]
    else:
        data = metrica.load_tracking_csv(
            str(base / "RawTrackingData_Home_Team.csv"),
            str(base / "RawTrackingData_Away_Team.csv"),
            coordinates="kloppy",
            sample_rate=0.2,
        )
        with (base / "RawEventsData.csv").open() as stream:
            events = list(csv.DictReader(stream))
        for e in events:
            e["From"] = e["From"].replace("Player", e["Team"].lower() + "_")
    # Determine attack direction from shot endpoints for each team and half.
    teams = data.metadata.teams
    signs = {}
    for half in (1, 2):
        votes = [
            ((float(e["End X"]) - 0.5) * (1 if e["Team"] == teams[0].name else -1))
            for e in events
            if int(e["Period"]) == half
            and e["Type"] == "SHOT"
            and e["End X"] not in (None, "")
        ]
        home_sign = 1 if median(votes) > 0 else -1
        signs.update(
            {(teams[0].name, half): home_sign, (teams[1].name, half): -home_sign}
        )
    return data, events, signs


def prepare(game):
    data, events, signs = load_game(game)
    hz = data.metadata.frame_rate
    teams = {team.name: team.team_id for team in data.metadata.teams}
    first = {
        half: min(f.frame_id for f in data.records if f.period and f.period.id == half)
        for half in (1, 2)
    }
    rows = []
    match = f"Sample Game {game}"
    for shot in events:
        if shot["Type"] != "SHOT":
            continue
        half = int(shot["Period"])
        team = shot["Team"]
        end = int(shot["Start Frame"])
        start = max(first[half], end - 20 * hz)
        if end - start < 10 * hz:
            continue
        ticks = [
            {
                "f": int(e["Start Frame"]),
                "type": e["Type"],
                "team": e["Team"],
                "player": e["From"],
            }
            for e in events
            if int(e["Period"]) == half and start <= int(e["Start Frame"]) <= end
        ]
        clip_id = (
            f"metrica-{start}"
            if game == 1 and start in (1789, 89505)
            else f"metrica-{game}-shot-{end}"
        )
        rows.append(
            build(
                data.records,
                clip_id=clip_id,
                source="Metrica",
                match=match,
                team_id=teams[team],
                label="Shot approach",
                start=start,
                end=end,
                clock=start / hz,
                hz=hz,
                length=105,
                width=68,
                sign=signs[team, half],
                lateral_sign=-1 if game == 3 else 1,
                events=ticks,
                phases=phase_bands(events, start, end, half),
            )
        )
    key = f"metrica-{game}"
    catalog(key, "Metrica", match, teams, rows, info=match_info(key, teams))
    print(match, len(rows), flush=True)


if __name__ == "__main__":
    for game in (1, 2, 3):
        prepare(game)
