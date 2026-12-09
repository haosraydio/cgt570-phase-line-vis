"""Build match-wide team comparisons from published totals and open event feeds."""
import csv
import json
from collections import Counter
from itertools import groupby

from clips import write_json
from download import OUT, RAW, ROOT
from download_idsse import MATCHES as DFL_MATCHES
from download_metrica import directory
from idsse_clips import event_log

ORDER = ("possession", "xg", "shots", "onTarget", "corners", "passes", "accuracy", "fouls", "yellow")
PUBLISHED = ROOT / "data/enrichment/published-match-stats.json"


def shares(a, b):
    if a + b == 0:
        return None
    home = round(100 * a / (a + b), 2)
    return [home, round(100 - home, 2)]


def dfl_counts(log, ids):
    counts = [Counter() for _ in ids]
    for event in log:
        for action in event.iter():
            team = action.get("TeamFouler") if action.tag == "Foul" else action.get("Team")
            if team not in ids:
                continue
            c = counts[ids.index(team)]
            if action.tag == "Play" and any(child.tag in ("Pass", "Cross") for child in action):
                c["passes"] += 1
            elif action.tag in ("Caution", "SendingOff") and action.get("CardColor") in ("yellow", "yellowRed", "yellow-red"):
                c["yellow"] += 1
    return {k: [c[k] for c in counts] for k in ("passes", "yellow")}


def skillcorner_corners(events, ids):
    # A restart tagged on a passing option or defensive action can duplicate the possession row.
    counts = Counter()
    for e in events:
        if e["event_type"] != "player_possession":
            continue
        marker = e["game_interruption_after"]
        if marker in ("corner_for", "corner_against"):
            side = ids.index(e["team_id"])
            counts[side if marker == "corner_for" else 1 - side] += 1
    return [counts[0], counts[1]]


def metrica_events(file):
    if file.suffix == ".csv":
        with file.open() as stream:
            for e in csv.DictReader(stream):
                yield (int(e["Period"]), int(e["Start Frame"]), e["Team"], e["Type"], e["Subtype"])
    else:
        for e in json.loads(file.read_text())["data"]:
            sub = e["subtypes"] or []
            if isinstance(sub, dict):
                sub = [sub]
            yield (e["period"], e["start"]["frame"], e["team"]["name"], e["type"]["name"],
                   "-".join(x["name"] for x in sub))


def metrica_counts(events, teams):
    counts = [Counter(), Counter()]
    # Sort stably within each period; simultaneous events consume no time.
    ordered = sorted(events, key=lambda r: r[:2])
    if not {1, 2}.issubset(r[0] for r in ordered):
        return {}
    for _, half in groupby(ordered, key=lambda r: r[0]):
        owner = previous = None
        for _, frame, team, kind, subtype in half:
            if previous is not None and owner is not None:
                counts[owner]["frames"] += frame - previous
            previous = frame
            side = teams.index(team)
            c = counts[side]
            if kind in ("PASS", "CARRY", "RECOVERY", "SET PIECE"):
                owner = side
            if kind in ("BALL LOST", "BALL OUT", "SHOT", "FAULT RECEIVED"):
                owner = None
            if kind == "SHOT":
                c["shots"] += 1
                c["onTarget"] += "ON TARGET" in subtype or "GOAL" in subtype
            elif kind == "SET PIECE" and subtype == "CORNER KICK":
                c["corners"] += 1
            elif kind == "FAULT RECEIVED":
                counts[1-side]["fouls"] += 1
            elif kind == "CARD" and "YELLOW" in subtype:
                c["yellow"] += 1
    values = {k: [c[k] for c in counts] for k in ("shots", "onTarget", "corners", "fouls", "yellow")}
    possession = shares(*(c["frames"] for c in counts))
    if possession:
        values["possession"] = possession
    return values


def build(fixture, published):
    key = fixture["key"]
    prefix, ident = key.split("-", 1)
    teams = [fixture["home"], fixture["away"]]
    if prefix == "idsse":
        if ident not in DFL_MATCHES:
            raise ValueError(key)
        file = RAW / "idsse" / ident / "event.xml"
        ids = [fixture["teamKeys"][t].removeprefix("idsse-") for t in teams]
        values = dfl_counts(event_log(file.parent), ids)
    elif prefix == "sc":
        file = RAW / "skillcorner" / ident / "dynamic_events.csv"
        ids = [fixture["teamKeys"][t].removeprefix("sc-") for t in teams]
        with file.open() as stream:
            values = {"corners": skillcorner_corners(csv.DictReader(stream), ids)}
    else:
        file = directory(int(ident)) / ("events.json" if ident == "3" else "RawEventsData.csv")
        values = metrica_counts(metrica_events(file), teams)
    source = file.relative_to(ROOT).as_posix()
    reference = published.get(key, {})
    official = reference.get("values", {})
    rows = []
    for stat in ORDER:
        if stat not in official and stat not in values:
            continue
        pair = official.get(stat, values.get(stat))
        rows.append(dict(stat=stat, values=pair, shares=shares(*pair),
                         origin="official" if stat in official else "computed",
                         source=reference["url"] if stat in official else source))
    return dict(match=key, teams=teams, rows=rows)


def main():
    published = json.loads(PUBLISHED.read_text())
    manifest = {}
    for path in sorted((OUT / "catalog").glob("*.json")):
        fixture = json.loads(path.read_text())
        if path.stem != fixture["key"]:
            continue
        stats = build(fixture, published)
        write_json(OUT / "stats" / path.name, stats)
        manifest[path.stem] = len(stats["rows"])
    write_json(OUT / "stats/index.json", manifest)
    print(f"Wrote comparisons for {len(manifest)} fixtures.")


if __name__ == "__main__":
    main()
