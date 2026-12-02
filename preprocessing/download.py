"""Cache public match files atomically."""

import os
import subprocess
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"


def fetch(url, path, size=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    if (
        path.is_file()
        and path.stat().st_size
        and (size is None or path.stat().st_size == size)
    ):
        return path
    temp = path.with_suffix("." + uuid4().hex + ".part")
    try:
        subprocess.run(
            [
                "curl.exe" if os.name == "nt" else "curl",
                "--fail",
                "--silent",
                "--show-error",
                "--location",
                "--retry",
                "3",
                "--output",
                str(temp),
                url,
            ],
            check=True,
        )
        if not temp.stat().st_size or (
            size is not None and temp.stat().st_size != size
        ):
            raise ValueError(f"Unexpected download size for {path.name}")
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)
    return path
