"""Check the classroom reading guide and each shareable comparison."""
import sys

from playwright.sync_api import expect, sync_playwright

from browser import open_pro_settings, visit_fixture, launch_browser
from entry import clip_ids

CASES = [
    ("sc-2006229-26719", "sc-2006229-42134", "31.1 m"),
    ("idsse-J03WMX-75094", "idsse-J03WMX-136121", "21.0 m"),
    ("idsse-J03WOY-r-18233803500638", "idsse-J03WOY-r-18233800000088", "13.3 m"),
    ("sc-1874553-31875", "sc-1874553-39532", "16 medium blocks"),
]


def check(browser, url):
    page = browser.new_page()
    for index, (a, b, figure) in enumerate(CASES):
        page.goto(url)
        expect(page.get_by_role("heading", name="See how a team’s shape shifts from one moment to the next.")).to_be_visible()
        card = page.locator(".stories-card").get_by_role("article").nth(index)
        caption = card.locator("p").inner_text()
        assert figure in caption
        card.get_by_role("link").click()
        for attempt in range(2):
            expect(page.get_by_role("dialog", name="Read the pitch")).to_be_visible()
            page.keyboard.press("ArrowRight")
            if index == 2:
                expect(page.locator("#tutorial-text")).to_contain_text("wins the ball")
                expect(page.get_by_label("Shared time", exact=True)).to_have_value("0.25")

            page.keyboard.press("Escape")
            open_pro_settings(page)
            expect(page.locator(".story-caption")).to_have_text(caption)
            assert clip_ids(page) == [a, b]
            expect(page.get_by_label("Lines", exact=True)).to_have_value("3")
            expect(page.get_by_role("button", name="Play", exact=True)).to_be_visible()
            assert "own goal" in page.locator(".metric-cell").first.get_attribute("title")
            if not attempt:
                page.reload()
        page.get_by_label("Lines", exact=True).select_option("4")
        expect(page.locator(".story-caption")).to_have_count(0)
    for control in page.locator("#layers input, #layers select").all():
        assert control.get_attribute("aria-description"), control.input_value()
    page.get_by_label("Inspect player A").select_option(index=1)
    card = page.get_by_role("dialog", name="Player card")
    expect(card.locator("dt")).to_have_count(6)
    for label in card.locator("dt span[tabindex]").all():
        label.focus()
        expect(page.get_by_role("tooltip")).to_be_visible()
    page.keyboard.press("Tab")
    missing_clip = "**/segments/sc-2006229-26719.json"
    page.route(missing_clip, lambda route: route.fulfill(status=404))
    page.goto(url)
    page.locator(".stories-card").get_by_role("link").first.click()
    expect(page.get_by_text("Could not open the selected clip.")).to_be_visible()
    expect(page.locator(".story-caption")).to_be_hidden()
    page.close()
    print("Four story pairs, numbers, guide, recovery anchor and shared URL reloads passed.")


if __name__ == "__main__":
    with sync_playwright() as p:
        browser = launch_browser(p)
        check(browser, sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/")
        browser.close()
