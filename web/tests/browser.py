"""Select the headless Chromium browser used by the standalone web tests."""

import os
import sys
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def launch_browser(pw):
    default = {"darwin": "chrome", "win32": "msedge"}.get(sys.platform, "")
    channel = os.environ.get("PLAYWRIGHT_CHANNEL", default)
    if channel in ("", "chromium"):
        return pw.chromium.launch()
    if channel in ("chrome", "msedge"):
        return pw.chromium.launch(channel=channel)
    raise ValueError("PLAYWRIGHT_CHANNEL must be empty, chromium, chrome or msedge")


def analysis_url(url):
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    query.setdefault("view", "{}")
    return urlunsplit(parts._replace(query=urlencode(query)))
