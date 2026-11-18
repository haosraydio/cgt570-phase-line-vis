import csv
import itertools

from clips import build, catalog
from download import RAW
from kloppy import metrica

BASE = RAW / "metrica"
WINDOWS = [(1789, 2289, 1), (89505, 90005, -1)]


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


def main():
    data = metrica.load_tracking_csv(
        str(BASE / "RawTrackingData_Home_Team.csv"),
        str(BASE / "RawTrackingData_Away_Team.csv"),
        sample_rate=0.2,
        coordinates="kloppy",
    )
    with (BASE / "RawEventsData.csv").open() as handle:
        events = list(csv.DictReader(handle))
    rows = []
    for start, end, sign in WINDOWS:
        ticks = [
            {
                "f": int(e["Start Frame"]),
                "type": e["Type"],
                "team": e["Team"],
                "player": e["From"].replace("Player", e["Team"].lower() + "_"),
            }
            for e in events
            if start <= int(e["Start Frame"]) <= end
        ]
        team = data.metadata.teams[0]
        rows.append(
            build(
                data.records,
                clip_id=f"metrica-{start}",
                source="Metrica",
                match="Sample Game 1",
                team_id=team.team_id,
                label="Shot approach",
                start=start,
                end=end,
                clock=start / 25,
                hz=25,
                length=105,
                width=68,
                sign=sign,
                events=ticks,
                phases=phase_bands(events, start, end, 1 if sign == 1 else 2),
            )
        )
    catalog("Metrica", rows)


if __name__ == "__main__":
    main()
