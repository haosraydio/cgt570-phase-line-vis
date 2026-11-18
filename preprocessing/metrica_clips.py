import csv
from kloppy import metrica
from download import RAW
from clips import build, catalog

BASE = RAW / "metrica"
WINDOWS = [(1789, 2289, 1), (89505, 90005, -1)]


def main():
    data = metrica.load_tracking_csv(str(BASE / "RawTrackingData_Home_Team.csv"),
                                     str(BASE / "RawTrackingData_Away_Team.csv"),
                                     sample_rate=.2, coordinates="kloppy")
    with (BASE / "RawEventsData.csv").open() as handle:
        events = list(csv.DictReader(handle))
    rows = []
    for start, end, sign in WINDOWS:
        ticks = [{"f":int(e["Start Frame"]), "type":e["Type"], "team":e["Team"],
                  "player":e["From"].replace("Player",e["Team"].lower()+"_")} for e in events
                 if start <= int(e["Start Frame"]) <= end]
        team = data.metadata.teams[0]
        rows.append(build(data.records,clip_id=f"metrica-{start}",source="Metrica",match="Sample Game 1",
                          team_id=team.team_id,label="Shot approach",start=start,end=end,clock=start/25,hz=25,
                          length=105,width=68,sign=sign,events=ticks))
    catalog("Metrica",rows)


if __name__ == "__main__":
    main()

