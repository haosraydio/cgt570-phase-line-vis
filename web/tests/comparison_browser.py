"""Check accessible disclosure and browse and restore a comparison across data sources."""
import json
import os
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import expect, sync_playwright
from browser import launch_browser


def view(page):
    return json.loads(parse_qs(urlsplit(page.url).query)["view"][0])


def capture(locator, name, width):
    folder = os.environ.get("PHASE_LINE_SCREENSHOTS")
    if folder:
        locator.screenshot(path=str(Path(folder) / f"{name}-{width}.png"), animations="disabled")


def check(browser, base, width):
    page = browser.new_page(viewport={"width": width, "height": 920})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(base, wait_until="networkidle")
    stories = page.locator(".stories-card")
    disclosure = stories.locator("h2 button")
    disclosure.press("Space")
    expect(disclosure).to_have_attribute("aria-expanded", "false")
    expect(stories.get_by_role("link")).to_have_count(0)
    disclosure.press("Enter")
    expect(disclosure).to_have_attribute("aria-expanded", "true")
    capture(page, "matches", width)

    page.goto(base + '?mode=pro&view={"dual":false,"align":"start"}', wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    expect(page.locator("canvas.pitch")).to_have_count(1)
    expect(page.locator(".scoreboard .score-box")).to_have_text("1 – 2")
    page.evaluate("scrollTo(0,0)")
    capture(page, "match", width)
    page.get_by_role("button", name="+ Add comparison").click()
    dialog = page.get_by_role("dialog", name="Compare clips")
    expect(dialog.get_by_role("heading", name="Same match", exact=True)).to_be_visible()
    expect(dialog.get_by_role("heading", name="Other matches", exact=True)).to_be_visible()
    dialog.get_by_role("button", name="Browse all matches").click()
    expect(dialog.get_by_role("status")).to_contain_text("29 matches")
    assert dialog.locator(".fixture-choice button:disabled").count() == 0
    dialog.get_by_label("Search matches or clips").fill("no such fixture")
    expect(dialog.get_by_role("status")).to_have_text("0 matches · 0 clips")
    dialog.get_by_label("Search matches or clips").fill("")
    dialog.get_by_label("Competition", exact=True).select_option(label="A-League")
    expect(dialog.get_by_role("status")).to_contain_text("20 matches")
    club = "Melbourne Victory Football Club"
    dialog.get_by_label("Team", exact=True).select_option(label=club)
    row = dialog.locator(".fixture-choice > button").first
    row.click()
    choices = dialog.locator(".fixture-choice .pick-row")
    first_phase = choices.first.locator(".pick-phase").inner_text()
    dialog.get_by_label("Phase type", exact=True).select_option(label=first_phase)
    capture(dialog, "catalog", width)
    choices.first.click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    expect(page.locator(".team-key .focal-side").last).to_have_text(club)
    saved = view(page)["slots"][1]["id"]
    assert saved.startswith("sc-")
    page.reload(wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    expect(page.locator(".team-key .focal-side").last).to_have_text(club)
    expect(page.locator(".attribution").last).to_contain_text("Broadcast")
    assert view(page)["slots"][1]["id"] == saved
    capture(page.locator(".studio-time"), "timeline", width)
    capture(page.locator("#metrics"), "metrics", width)
    page.get_by_role("button", name="Ball won", exact=True).click()
    expect(page.locator(".anchor-mark")).to_have_count(2)
    expect(page.locator(".team-key .focal-side").last).to_have_text(club)
    page.get_by_role("button", name="Remove pitch A").click()
    expect(page.locator("canvas.pitch")).to_have_count(1)
    expect(page.locator(".scoreboard")).to_contain_text(club)
    page.reload(wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    expect(page.locator(".team-key .focal-side").first).to_have_text(club)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    page.close()
    print(f"{width}px: disclosure, catalog filters, cross-source sharing, promotion and recovery passed.", flush=True)


def check_listbox_fallback(browser, base):
    page = browser.new_page()
    # Exercise the picker used by browsers without customizable HTML selects.
    page.add_init_script("""{
      const supports = CSS.supports.bind(CSS);
      CSS.supports = (...args) => args.join(' ').includes('base-select')
        ? false : supports(...args);
    }""")
    page.goto(base + '?mode=pro&view={"dual":false,"align":"start"}')
    page.get_by_role("button", name="Skip", exact=True).click()
    page.get_by_role("button", name="+ Add comparison").click()
    dialog = page.get_by_role("dialog", name="Compare clips")
    dialog.get_by_role("button", name="Browse all matches").click()
    field = dialog.get_by_role("combobox", name="Competition", exact=True)
    field.press("Enter")
    dialog.get_by_role("option", name="A-League", exact=True).click()
    expect(dialog.get_by_role("status")).to_contain_text("20 matches")
    expect(field).to_be_focused()
    page.close()
    print("Keyboard-accessible comparison picker fallback passed.", flush=True)


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = launch_browser(p)
        url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/"
        for width in (1440, 390):
            check(browser, url, width)
        check_listbox_fallback(browser, url)
        browser.close()
