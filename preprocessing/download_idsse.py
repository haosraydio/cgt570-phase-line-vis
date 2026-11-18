import argparse

from download import RAW, fetch
from kloppy._providers.sportec import get_IDSSE_url

MATCH = "J03WMX"
REV = "a715a38dfbaf5f58e431727c2b78d174101a703c"


def download(match):
    for kind in ("meta", "event", "tracking"):
        url = get_IDSSE_url(match, kind).replace(
            "/resolve/main/", "/resolve/" + REV + "/"
        )
        fetch(url, RAW / "idsse" / match / (kind + ".xml"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--match", default=MATCH)
    download(parser.parse_args().match)
