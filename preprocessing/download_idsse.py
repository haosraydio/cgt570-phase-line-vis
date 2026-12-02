import argparse

from download import RAW, fetch
from kloppy._providers.sportec import get_IDSSE_url

MATCHES = ("J03WMX", "J03WN1", "J03WPY", "J03WOH", "J03WQQ", "J03WOY", "J03WR9")
MATCH = MATCHES[0]
REV = "a715a38dfbaf5f58e431727c2b78d174101a703c"


def download(match):
    if match not in MATCHES:
        raise ValueError("Match outside IDSSE course allowlist")
    for kind in ("meta", "event", "tracking"):
        url = get_IDSSE_url(match, kind).replace(
            "/resolve/main/", "/resolve/" + REV + "/"
        )
        fetch(url, RAW / "idsse" / match / (kind + ".xml"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--match", choices=MATCHES)
    requested = parser.parse_args().match
    for match in [requested] if requested else MATCHES:
        download(match)
        print(match, flush=True)
