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


def open_pro_settings(page):
    """Expose all disclosure bodies before exercising their individual controls."""
    pro = page.get_by_role("button", name="Pro", exact=True)
    if pro.get_attribute("aria-pressed") != "true":
        pro.click()
    closed = page.locator(".display-card .surface-head h2 button[aria-expanded=false]")
    while closed.count():
        closed.first.click()


def visit_fixture(page, url, source, dual=True):
    import json
    parts = urlsplit(url)
    page.goto(urlunsplit(parts._replace(query=urlencode({"mode":"pro","view":json.dumps({"source":source,"dual":dual})}))), wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    open_pro_settings(page)
