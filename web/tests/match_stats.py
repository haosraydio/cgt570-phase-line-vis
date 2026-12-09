"""Match-wide scope, lazy loading, shared disclosures, delayed and unavailable data."""
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from browser import launch_browser
from layout import OBSERVE, cls


def check(browser, base, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
    page.add_init_script(OBSERVE)
    errors, requests, pending = [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: requests.append(urlsplit(r.url).path))
    pattern = "**/segments/stats/*.json"
    page.route(pattern, lambda route: pending.append(route))
    page.goto(base + '?mode=pro&view={"dual":false}', wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    toggle = page.get_by_role("button", name="Match stats", exact=True)
    expect(toggle).to_have_attribute("aria-expanded", "false")
    assert not pending
    page.get_by_role("button", name="Simple", exact=True).click()
    expect(toggle).to_have_attribute("aria-expanded", "true")
    table = page.locator(".stats-table")
    expect(table).to_have_attribute("aria-busy", "true")
    page.wait_for_timeout(600)
    card = page.locator(".match-stats")
    grid = page.locator(".pitch-grid")
    before = [el.bounding_box() for el in (card, grid)]
    assert len(pending) == 1
    pending.pop().continue_()
    page.unroute(pattern)
    expect(table).to_have_attribute("aria-busy", "false")
    page.wait_for_timeout(250)
    assert before == [el.bounding_box() for el in (card, grid)]
    assert cls(page.evaluate("window.shifts")) == 0
    assert len([p for p in requests if "/segments/stats/" in p]) == 1
    expected = ["46%", "54%"]
    assert card.locator('[data-stat="possession"] .stat-number').all_text_contents() == expected
    label = card.get_by_text("Possession", exact=True)
    label.focus()
    expect(page.get_by_role("tooltip")).to_contain_text("Published by DFL")
    page.keyboard.press("Tab")
    before = page.locator(".scoreboard").bounding_box()
    toggle.click()
    expect(toggle).to_have_attribute("aria-expanded", "false")
    page.wait_for_timeout(550)
    assert page.locator(".scoreboard").bounding_box() == before
    assert cls(page.evaluate("window.shifts")) == 0
    page.get_by_role("button", name="Pro", exact=True).click()
    page.get_by_role("button", name="Simple", exact=True).click()
    expect(toggle).to_have_attribute("aria-expanded", "true")
    page.reload(wait_until="networkidle")
    expect(toggle).to_have_attribute("aria-expanded", "true")
    page.close()
    assert not errors, errors

    empty = browser.new_page(viewport={"width":width,"height":900})
    empty.route(pattern, lambda r: r.fulfill(json={"match":"idsse-J03WMX","rows":[]}))
    empty.goto(base + '?mode=simple&view={"dual":false}', wait_until="networkidle")
    expect(empty.get_by_text("Full-match stats are unavailable for this fixture.")).to_be_visible()
    expect(empty.get_by_role("button",name="Pitch A",exact=True)).to_have_attribute("aria-expanded","true")
    expect(empty.locator("canvas.pitch")).to_be_visible()
    empty.close()
    print(f"{width}px: lazy load, reserves data height, source tooltip, mode and URL overrides, empty fallback; 0px shift.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        for width in (1280,1440):
            check(browser, sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:4173/",width)
        browser.close()
