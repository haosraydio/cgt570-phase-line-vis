import hashlib
import json

from download import RAW, fetch

REV = "4340d274572876239c154c90bc507a9b3250a656"
MATCHES = (
    "1874553",
    "1886347",
    "1899585",
    "1925299",
    "1927964",
    "1953632",
    "1959846",
    "1986691",
    "1996435",
    "1996436",
    "2006229",
    "2006363",
    "2007448",
    "2007721",
    "2010085",
    "2011166",
    "2013725",
    "2015213",
    "2016236",
    "2017461",
)


def download(match):
    base = RAW / "skillcorner" / match
    path = f"SkillCorner/opendata/{REV}/data/matches/{match}/{match}_"
    url = "https://raw.githubusercontent.com/" + path
    for name in ("match.json", "phases_of_play.csv", "dynamic_events.csv"):
        fetch(url + name, base / name)
    name = "tracking_extrapolated.jsonl"
    pointer = fetch(url + name, base / "tracking.lfs").read_text().splitlines()
    tracking = fetch(
        "https://media.githubusercontent.com/media/" + path + name,
        base / name,
        int(pointer[-1].split()[1]),
    )
    with tracking.open("rb") as stream:
        if (
            hashlib.file_digest(stream, "sha256").hexdigest()
            != pointer[1].split(":")[1]
        ):
            raise ValueError("Tracking checksum mismatch")


if __name__ == "__main__":
    index = fetch(
        f"https://raw.githubusercontent.com/SkillCorner/opendata/{REV}/data/matches.json",
        RAW / "skillcorner" / "matches.json",
    )
    listed = sorted(
        str(row["id"]) for row in json.loads(index.read_text(encoding="utf-8"))
    )
    if listed != sorted(MATCHES):
        raise ValueError("The pinned index and the released match inventory disagree")
    for match in MATCHES:
        download(match)
        print(match, flush=True)
