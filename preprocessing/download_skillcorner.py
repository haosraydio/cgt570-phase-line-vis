import hashlib

from download import RAW, fetch

REV = "4340d274572876239c154c90bc507a9b3250a656"
MATCHES = ("1925299", "1996435")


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
    for match in MATCHES:
        download(match)
