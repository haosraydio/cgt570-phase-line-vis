"""Round 7 regression for panel defaults, independent clips and their shared URLs."""
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit

from playwright.sync_api import expect, sync_playwright

from browser import launch_browser


PANELS = ("Match stats", "Pitch A", "Pitch B", "Timeline", "Shape metrics", "Display settings")
SIMPLE = {name: name == "Match stats" for name in PANELS}
PRO = {name: name != "Match stats" for name in PANELS}


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def panels(page, expected):
    for name, opened in expected.items():
        expect(button(page, name)).to_have_attribute("aria-expanded", str(opened).lower())


def set_open(page, name, opened):
    target = button(page, name)
    if target.get_attribute("aria-expanded") != str(opened).lower():
        target.click()
    expect(target).to_have_attribute("aria-expanded", str(opened).lower())


def snap(page, name):
    folder = os.environ.get("PHASE_LINE_SCREENSHOTS")
    if not folder:
        return
    path = Path(folder)
    path.mkdir(parents=True, exist_ok=True)
    page.evaluate("scrollTo(0,0)")
    page.evaluate("document.fonts.ready")
    width = page.viewport_size["width"]
    page.screenshot(path=path / f"{name}-{width}.png", animations="disabled")


def visit(page, base, mode, overrides=None):
    params = {"mode": mode.lower(), "view": json.dumps({"dual": True, "align": "start", "cursor": 0.25})}
    if overrides:
        params["panels"] = overrides
    page.goto(base + "?" + urlencode(params), wait_until="networkidle")
    button(page, "Skip").click()
    expect(button(page, mode)).to_have_attribute("aria-pressed", "true")


def view(page):
    return json.loads(parse_qs(urlsplit(page.url).query)["view"][0])


def check_resets(page, base):
    visit(page, base, "Simple", "-stats,-pitchA,-pitchB,metrics,-settings")
    panels(page, {**SIMPLE, "Match stats": False, "Shape metrics": True})
    set_open(page, "Shape metrics", False)
    set_open(page, "Timeline", True)
    before = view(page)
    snap(page, "switch-1-simple-manual")

    button(page, "Pro").click()
    panels(page, PRO)
    assert "panels" not in parse_qs(urlsplit(page.url).query)
    expect(page.locator("canvas.pitch")).to_have_count(2)
    snap(page, "switch-2-pro-default")
    # Explicit writes of the same final value still count as manual choices.
    set_open(page, "Match stats", True)
    set_open(page, "Match stats", False)
    set_open(page, "Pitch A", False)
    set_open(page, "Timeline", False)
    snap(page, "switch-3-pro-manual")

    button(page, "Simple").click()
    panels(page, SIMPLE)
    assert "panels" not in parse_qs(urlsplit(page.url).query)
    after = view(page)
    assert before.get("slots") == after.get("slots")
    assert before["cursor"] == after["cursor"]
    expect(page.locator(".stat-row[data-stat]")).to_have_count(9)
    snap(page, "switch-4-simple-default")


def readings(page, side):
    index = 0 if side == "A" else 1
    return [cell.locator(".readings strong > span:nth-child(2)").nth(index).inner_text()
            for cell in page.locator(".metric-cell").all()]


def choose(page, side, fixture, preferred_team=None):
    action = button(page, "Change clip " + side)
    action.click()
    dialog = page.get_by_role("dialog", name="Change clip " + side, exact=True)
    expect(dialog.get_by_role("tab", name="Recommended")).to_be_visible()
    dialog.get_by_role("tab", name="All matches").click()
    dialog.get_by_label("Search matches or clips").fill(fixture)
    match = dialog.locator(".fixture-choice").first
    match.locator(":scope > button").click()
    rows = match.locator(".pick-row")
    if preferred_team:
        rows = rows.filter(has=page.get_by_text(preferred_team, exact=True))
    choice = rows.first
    team = choice.locator(".pick-identity strong").inner_text()
    phase = choice.locator(".pick-phase").inner_text()
    choice.click()
    expect(dialog).to_have_count(0)
    return team, phase


def check_replacement(page, base, mode):
    visit(page, base, mode)
    panels(page, SIMPLE if mode == "Simple" else PRO)
    set_open(page, "Match stats", True)
    expect(page.locator(".stat-row[data-stat]")).to_have_count(9)
    snap(page, mode.lower() + "-stats-bars")
    set_open(page, "Match stats", False)
    for name in ("Pitch A", "Pitch B", "Timeline", "Shape metrics"):
        set_open(page, name, True)
    expect(page.locator("canvas.pitch")).to_have_count(2)
    # Start from the same frame even if a clip replacement resets playback.
    page.get_by_label("Shared time").fill("0")
    old_a, old_b = readings(page, "A"), readings(page, "B")
    old_b_header = button(page, "Pitch B").text_content()
    for side in "AB":
        header = button(page, "Pitch " + side)
        expect(header.locator(".clip-letter")).to_have_text(side)
        expect(header.locator(".team-key img")).to_be_visible()
        expect(header.locator(".clip-duration")).to_have_text(re.compile(r"\d+\.\d s"))
        expect(header.locator("output")).to_have_text(re.compile(r"H[12] \d+:\d{2}"))
    snap(page, mode.lower() + "-change-a-before")
    team, phase = choose(page, "A", "Brisbane Roar FC vs Adelaide United", "Adelaide United Football Club")
    expect(page.locator(".scoreboard")).to_contain_text("Brisbane Roar FC")
    expect(page.locator(".lane").first).to_contain_text(team)
    expect(page.locator(".lane-phase").first).to_have_text(phase)
    expect(button(page, "Pitch A")).to_contain_text(team)
    expect(button(page, "Pitch B")).to_have_text(old_b_header)
    expect(page.locator(".metric-cell .readings strong").first).not_to_contain_text("—")
    assert readings(page, "A") != old_a
    assert readings(page, "B") == old_b
    snap(page, mode.lower() + "-change-a-after")
    pair = view(page)["slots"]
    assert pair[0]["id"].startswith("sc-1874553-") and pair[1]["id"] == "idsse-J03WMX-136121"

    set_open(page, "Match stats", True)
    expect(page.locator(".stats-teams")).to_contain_text("Brisbane Roar FC")
    expect(page.locator('.match-stats [data-stat="passes"]')).to_contain_text("337")
    team_b, phase_b = choose(page, "B", "Sample Game 1")
    expect(page.locator(".lane").last).to_contain_text(team_b)
    expect(page.locator(".lane-phase").last).to_have_text(phase_b)
    expect(page.locator(".scoreboard")).to_contain_text("Brisbane Roar FC")
    expect(page.locator(".stats-teams")).to_contain_text("Brisbane Roar FC")
    replaced = view(page)["slots"]
    assert replaced[0]["id"] == pair[0]["id"] and replaced[1]["id"].startswith("metrica-")
    page.reload(wait_until="networkidle")
    button(page, "Skip").click()
    expect(page.locator(".lane").first).to_contain_text(team)
    expect(page.locator(".lane").last).to_contain_text(team_b)
    expect(page.locator(".stats-teams")).to_contain_text("Brisbane Roar FC")
    assert view(page)["slots"] == replaced


def check_recovery_picker(page, base):
    visit(page, base, "Pro")
    button(page, "Ball won").click()
    expect(page.locator(".anchor-mark")).to_have_count(2)
    expect(page.locator("canvas.pitch")).to_have_count(2)
    first_pair = view(page)["slots"]
    for i, side in enumerate("AB"):
        button(page, "Change clip " + side).click()
        dialog = page.get_by_role("dialog", name="Change clip " + side, exact=True)
        expect(dialog.get_by_role("tab", name="Recommended")).to_have_attribute("aria-selected", "true")
        dialog.locator(".suggestion-list .pick-row").first.click()
        expect(dialog).to_have_count(0)
        expect(page.locator(".anchor-mark")).to_have_count(2)
        updated = view(page)
        assert updated["align"] == "recovery"
        pair = updated["slots"]
        assert "-r-" in pair[i]["id"] and pair[i]["id"] != first_pair[i]["id"]
        assert pair[1-i]["id"] == first_pair[1-i]["id"]
        first_pair = pair


def run(browser, base, width):
    with browser.new_context(viewport={"width": width, "height": 900}, reduced_motion="reduce") as context:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        check_resets(page, base)
        for mode in ("Simple", "Pro"):
            check_replacement(page, base, mode)
        check_recovery_picker(page, base)
        assert not errors, errors
    print(f"{width}px: shared initial panels, two mode resets, A/B replacement in both modes and shared reloads passed.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        for width in (1280, 1440):
            run(browser, sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/", width)
        browser.close()
