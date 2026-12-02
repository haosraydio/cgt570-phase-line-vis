"""Fetch the three published Metrica sample games at the pinned revision."""

from download import RAW, fetch

REV = "e706dd506b360d69d9d123d5b8026e7294b13996"
CSV_FILES = (
    "RawEventsData.csv",
    "RawTrackingData_Home_Team.csv",
    "RawTrackingData_Away_Team.csv",
)
FILES = {
    1: dict(zip(CSV_FILES, (139446, 32782961, 32782073))),
    2: dict(zip(CSV_FILES, (153897, 31890338, 29627711))),
    3: {"events.json": 1709486, "metadata.xml": 81806, "tracking.txt": 53443115},
}


def directory(game):
    return RAW / "metrica" if game == 1 else RAW / "metrica" / f"game-{game}"


def download():
    for game, files in FILES.items():
        name = f"Sample_Game_{game}"
        base = f"https://raw.githubusercontent.com/metrica-sports/sample-data/{REV}/data/{name}/{name}_"
        for filename, size in files.items():
            fetch(base + filename, directory(game) / filename, size)


if __name__ == "__main__":
    download()
