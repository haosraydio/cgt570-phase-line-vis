"""Verify the opt-in network path, shared event clock, layers and saved recovery views."""

import gzip
import json
import math
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from browser import open_pro_settings, visit_fixture, analysis_url, launch_browser
from layout import MEASURE

PACKS = Path(__file__).resolve().parents[2] / "data" / "processed" / "recovery"


def saved(page):
    return json.loads(parse_qs(urlsplit(page.url).query)["view"][0])


def match_pack(key):
    with gzip.open(PACKS / (key + ".json.gz")) as source:
        return json.load(source)


def pixels(page):
    return page.locator("canvas.pitch").evaluate_all(
        "(cs) => cs.map(c => c.toDataURL())"
    )


def check(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 900})
    requests, errors = [], []
    page.on("request", lambda r: requests.append(urlsplit(r.url).path))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(analysis_url(url), wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    label = lambda name: page.get_by_label(name, exact=True)
    open_pro_settings(page)
    assert not any("/recovery" in r for r in requests)
    layout = page.evaluate(MEASURE)

    held = []
    page.route("**/recovery/index.json", lambda route: held.append(route))
    with page.expect_request("**/recovery/index.json"):
        page.get_by_role("button", name="Ball won",exact=True).click()
    expect(page.locator(".pitch-placeholder")).to_have_count(2)
    # Disclosure state resets when a new clip library is mounted.
    held[0].continue_()
    page.unroute("**/recovery/index.json")
    expect(page.locator(".anchor-mark")).to_have_count(2)
    expect(page.locator("canvas.pitch")).to_have_count(2)
    # Disclosure state resets when a new clip library is mounted.
    open_pro_settings(page)
    keys = [label("Match " + side).input_value() for side in "AB"]
    ids = [label("Clip " + side).input_value() for side in "AB"]
    assert len(set(ids)) == 2
    assert len([r for r in requests if r.endswith("/recovery/index.json")]) == 1
    assert sorted(r.split("/")[-1] for r in requests if r.endswith(".gz")) == sorted(
        k + ".json.gz" for k in set(keys)
    )
    clips = [match_pack(k)[i] for k, i in zip(keys, ids)]
    estimates = page.locator(".formation-estimate strong").all_text_contents()
    assert len(estimates) == 2 and all("-" in shape for shape in estimates)
    slider = label("Shared time")
    expect(slider).to_have_attribute("min", "0")
    expect(slider).to_have_attribute("max", "1")
    expect(slider).to_have_attribute("step", "any")

    def seek(seconds):
        slider.fill(str((seconds+5)/20))
        expect(page.locator(".time output")).to_have_text(
            f"{seconds:.1f} s"
        )
        for i, c in enumerate(clips):
            t = math.floor(c["start"] + c["anchor"]["t"] + seconds)
            expect(page.locator(".panel-head output").nth(i)).to_have_text(
                f"H{c['half']} {t // 60}:{t % 60:02}"
            )
            expect(page.locator(".anchor-mark").nth(i)).to_have_attribute(
                "title", c["anchor"]["kind"] + " · " + c["team"]
            )

    seek(-5)
    first = pixels(page)
    seek(0)
    anchor = pixels(page)
    seek(15)
    assert page.locator(".formation-estimate strong").all_text_contents() == estimates
    assert all(a != b != c for a, b, c in zip(first, anchor, pixels(page)))
    seek(0)
    assert pixels(page) == anchor
    label("Change since event").check()
    assert all("0.0" in text for text in page.locator(".readings strong").all_text_contents())
    page.get_by_role("button", name="Play", exact=True).click()
    page.wait_for_function(
        "Number(document.querySelector('input[aria-label=\"Shared time\"]').value) >= 0.4"
    )
    page.get_by_role("button", name="Pause", exact=True).click()
    seek(1.5)
    link = page.url
    state = saved(page)
    assert state["align"] == "recovery" and [s["id"] for s in state["slots"]] == ids
    requests.clear()
    page.goto(link, wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    open_pro_settings(page)
    expect(slider).to_have_value("0.325")
    assert [label("Clip " + s).input_value() for s in "AB"] == ids
    assert all("/recovery/" in r for r in requests if "/segments/" in r)
    # Disclosure state resets when a new clip library is mounted.

    if width == 1280:
        visit_fixture(page,url,"SkillCorner")
        page.get_by_role("button", name="Ball won",exact=True).click()
        open_pro_settings(page)
        expect(page.locator(".recovery-note").first).to_have_attribute(
            "title", "SkillCorner dynamic_events.csv"
        )
        label("Inspect player A").select_option("1")
        drawer = page.get_by_role("dialog", name="Player card")
        expect(drawer.get_by_text("Distance", exact=True)).to_be_visible()
        drawer.get_by_role("button", name="Full match").click()
        expect(drawer.locator("dd").first).to_contain_text("km")
        drawer.get_by_role("button", name="Map this player").click()
        expect(label("Selected player heatmaps")).to_be_checked()
        label("Inspect player A").select_option("1")
        drawer.get_by_role("button", name="Trace this player").click()
        expect(page.locator(".selected-roster button").first).to_be_visible()
        for mode in ("current", "persist", "fade"):
            label("Exposure mode").select_option(mode)
        label("Edit lines A").click()
        label("Lines A").select_option("4-2-3-1")
        page.get_by_role("button", name="Done").click()
        expect(page.locator(".formation-estimate").first).to_have_attribute("aria-description", re.compile("Grouped at recovery"))
        label("Match B").select_option(
            label("Match B").locator("option").nth(2).get_attribute("value")
        )
        expect(page.locator("canvas.pitch")).to_have_count(2)
        page.reload(wait_until="networkidle")
        page.get_by_role("button", name="Skip", exact=True).click()
        open_pro_settings(page)
        assert label("Match A").input_value() != label("Match B").input_value()
    page.get_by_role("button",name="Phase start",exact=True).click()
    expect(page.locator("canvas.pitch")).to_have_count(2)

    assert saved(page).get("align") != "recovery"
    visit_fixture(page,url,"Metrica")
    expect(page.get_by_role("button",name="Ball won",exact=True)).to_be_disabled()
    assert not errors, errors
    page.close()
    print(
        f"{width}px: lazy match packs, shared seconds, saved pair and fixed slots passed.",
        flush=True,
    )


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        for width in (1280, 390, 1440, 1920):
            check(
                browser,
                sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/",
                width,
            )
        browser.close()
