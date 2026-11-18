from download import RAW, fetch

MATCH = "Sample_Game_1"
BASE = (
    "https://raw.githubusercontent.com/metrica-sports/sample-data/"
    f"e706dd506b360d69d9d123d5b8026e7294b13996/data/{MATCH}/{MATCH}_"
)


def download():
    for suffix, size in [
        ("RawEventsData", 139446),
        ("RawTrackingData_Home_Team", 32782961),
        ("RawTrackingData_Away_Team", 32782073),
    ]:
        fetch(BASE + suffix + ".csv", RAW / "metrica" / (suffix + ".csv"), size)


if __name__ == "__main__":
    download()
