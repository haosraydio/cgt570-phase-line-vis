"""Exercise the team directory, same-fixture pair selection and anchored guide."""

import json
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from browser import launch_browser
from layout import MEASURE

ROOT = Path(__file__).resolve().parents[2]
BAYERN = "FC Bayern München"


def pick(page, name, mobile=False):
    if mobile:
        page.get_by_label("Team", exact=True).select_option(label=name)
    else:
        page.get_by_role("button", name=name, exact=True).click()


def clip_ids(page):
    return [page.get_by_label("Clip " + side, exact=True).input_value() for side in "AB"]


def inspect_guide(browser, url, width):
    mobile = width < 700
    ctx = browser.new_context(viewport={"width": width, "height": 844 if mobile else 900})
    ctx.add_init_script("localStorage.setItem('phase-line.tutorial.completed', '1')")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    page.goto(url, wait_until="networkidle")
    expect(page.get_by_role("heading", name="Matches")).to_be_visible()
    assert not any("/segments/" in u for u in requests)
    pick(page, BAYERN, mobile)
    row = page.get_by_role("listitem")
    expect(row).to_contain_text("1. FC Köln")
    expect(row).to_contain_text("2023-05-27")
    expect(row).to_contain_text("W 2–1")
    row.get_by_role("button", name="Deep dive").click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_have_accessible_name("Two pitches, attack up")
    expect(page.locator("canvas.pitch")).to_have_count(2)
    pair = clip_ids(page)
    assert pair == ["idsse-J03WMX-75094", "idsse-J03WMX-136121"]
    shared_url = page.url
    assert "view" in parse_qs(urlsplit(shared_url).query)
    shared = ctx.new_page()
    shared.goto(shared_url, wait_until="networkidle")
    expect(shared.locator("canvas.pitch")).to_have_count(2)
    expect(shared.get_by_role("dialog")).to_have_accessible_name("Two pitches, attack up")
    shared.keyboard.press("Escape")
    assert clip_ids(shared) == pair
    baseline = shared.evaluate(MEASURE)
    shared.get_by_role("button", name="Open tutorial").click()
    shared.get_by_role("link", name="Phase Line home").click()
    expect(shared.get_by_role("heading", name="Teams")).to_be_visible()
    assert "view" not in parse_qs(urlsplit(shared.url).query)
    shared.close()
    page.evaluate("document.fonts.ready")

    def stable():
        assert page.evaluate(MEASURE) == baseline, (width, "analysis geometry moved")
        if dialog.count():
            anchor = page.locator(".tutorial-target").bounding_box()
            box = page.locator(".tutorial-panel").bounding_box()
            assert anchor and box and 0 <= box["x"] < width
            assert box["x"] + box["width"] <= width
            assert 0 <= box["y"] and box["y"] + box["height"] <= page.viewport_size["height"]
            assert anchor["y"] < page.viewport_size["height"] and anchor["y"] + anchor["height"] > 0

    stable()
    if width == 390:
        dialog.get_by_role("button", name="Skip").click()
    elif width == 1440:
        for _ in range(4):
            page.keyboard.press("ArrowRight")
        page.keyboard.press("Enter")
    else:
        page.keyboard.press("Escape")
    expect(dialog).to_have_count(0)
    expect(page.get_by_role("button", name="Open tutorial")).to_be_focused()
    stable()
    page.get_by_role("button", name="Open tutorial").click()
    expect(dialog).to_have_accessible_name("Two pitches, attack up")
    for key, target in (
        ("Enter", "Shared timeline"), ("ArrowLeft", "Two pitches, attack up"), ("ArrowRight", "Shared timeline"),
        ("ArrowRight", "Earlier shapes"), ("ArrowRight", "The numbers"), ("ArrowRight", "One player"),
    ):
        page.keyboard.press(key)
        expect(dialog).to_have_accessible_name(target)
        stable()
    dialog.get_by_role("button", name="Done").click()
    expect(dialog).to_have_count(0)
    stable()
    page.get_by_role("button", name="Matches", exact=True).click()
    expect(page.get_by_role("heading", name="Matches")).to_be_visible()
    assert page.get_by_label("Team", exact=True).input_value() == ""
    pick(page, BAYERN, mobile)
    assert "view" not in parse_qs(urlsplit(page.url).query)
    page.get_by_role("button", name="Deep dive").click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    expect(dialog).to_have_accessible_name("Two pitches, attack up")
    page.keyboard.press("Escape")
    assert clip_ids(page) == pair
    page.reload(wait_until="networkidle")
    expect(page.locator("canvas.pitch")).to_have_count(2)
    expect(dialog).to_have_accessible_name("Two pitches, attack up")
    page.keyboard.press("Escape")
    page.go_back()
    expect(page.get_by_role("heading", name="Matches")).to_be_visible()
    page.go_forward()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    assert not errors, errors
    ctx.close()
    print(f"{width}px: entry, shared pair, keyboard tutorial, navigation; 0.000px slot movement", flush=True)


GROUPS = ["2. Bundesliga · IDSSE", "Bundesliga · IDSSE", "A-League · SkillCorner", "Anonymized"]


def inspect_marks(browser, url):
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto(url, wait_until="networkidle")
    cards = page.locator(".story-grid article")
    directory = page.locator(".team-directory").bounding_box()
    assert abs(cards.first.bounding_box()["width"] - directory["width"]) < 0.01
    assert abs(cards.nth(1).bounding_box()["x"] - page.locator(".fixtures").bounding_box()["x"]) < 0.01
    sections = page.locator(".team-list section")
    assert sections.count() == len(GROUPS)
    picker_groups = page.locator(".team-directory optgroup")
    assert picker_groups.evaluate_all("(xs) => xs.map(x => x.label)") == GROUPS
    for i, group in enumerate(GROUPS):
        section = sections.nth(i)
        expect(section.get_by_role("heading", name=group, exact=True)).to_be_attached()
        names = picker_groups.nth(i).locator("option").all_text_contents()
        assert page.evaluate("(a) => a.every((x,i) => i===0 || a[i-1].localeCompare(x,'en')<=0)", names)
        buttons = section.get_by_role("button")
        assert buttons.count() == len(names)
        for j, name in enumerate(names):
            expect(buttons.nth(j)).to_have_accessible_name(name)
        images = section.locator("img")
        if group == "Anonymized":
            assert images.count() == 0
            assert section.locator(".neutral .mark-initials").count() == len(names) + 1
            continue
        assert images.count() == len(names) + 1
        for mark in images.all():
            mark.scroll_into_view_if_needed()
            expect(mark).to_have_attribute("loading", "lazy")
            expect(mark).to_be_visible()
            assert mark.evaluate("""img => new URL(img.src).origin === location.origin &&
                new URL(img.src).pathname.includes('/logos/') && img.complete &&
                img.naturalWidth === 54 && img.width === 18 && img.height === 18""")
    page.close()

    # Hold one league mark and two adjacent clubs through the first paint.
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    held = {}
    def intercept(route):
        filename = urlsplit(route.request.url).path.rsplit("/", 1)[-1]
        if filename in ("bundesliga-2.png", "idsse-DFL-CLU-00000I.png", "idsse-DFL-CLU-000005.png"):
            held[filename] = route
        else:
            route.continue_()
    page.route("**/logos/*.png", intercept)
    page.goto(url, wait_until="domcontentloaded")
    page.locator(".team-list button").first.wait_for()
    page.evaluate("document.fonts.ready")
    page.wait_for_function("""() => document.querySelector('.team-list img[src$="bundesliga.png"]')?.complete""")
    geometry = """() => [...document.querySelectorAll('.team-list h3,.team-list button,.team-list .directory-mark,.fixtures')].map(el=>{
      const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})"""
    baseline = page.evaluate(geometry)
    assert len(held) == 3
    for filename, route in held.items():
        if filename.endswith("000005.png"):
            route.continue_()
        else:
            route.fulfill(status=404, body="")
    first = page.locator(".team-list section").first
    expect(first.locator("h3 img")).to_have_count(0)
    expect(first.locator("h3 .mark-initials")).to_be_visible()
    failed = first.get_by_role("button", name="1. FC Kaiserslautern", exact=True)
    expect(failed.locator("img")).to_have_count(0)
    expect(failed.locator(".mark-initials")).to_be_visible()
    second = first.get_by_role("button", name="1. FC Nürnberg", exact=True)
    expect(second.locator("img")).to_be_visible()
    assert page.evaluate(geometry) == baseline
    failed.focus()
    page.keyboard.press("Tab")
    expect(second).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator(".fixture-heading h2")).to_have_accessible_name("1. FC Nürnberg")
    page.close()
    print("League order, alphabetic keyboard order, 26 local marks, neutral badges and 0 px logo-load shift passed.")


def inspect_directory(browser, url):
    manifests = [json.loads(p.read_bytes()) for p in (ROOT / "data/processed/catalog").glob("*.json")]
    expected = {key for m in manifests for key in m["teamKeys"].values()}
    page = browser.new_page()
    page.goto(url, wait_until="networkidle")
    assert page.locator(".team-list button").count() == len(expected)
    assert set(page.locator(".team-directory option").evaluate_all("(xs) => xs.map(x => x.value)")) == expected | {""}
    expect(page.get_by_role("heading", name="Anonymized")).to_be_visible()
    pick(page, "Sample Game 1 · Home")
    expect(page.get_by_role("listitem")).to_contain_text("Away")
    expect(page.locator(".fixture-score, .fixtures time")).to_have_count(0)
    pick(page, "VfL Bochum 1848")
    expect(page.get_by_role("button", name="Deep dive")).to_be_disabled()
    pick(page, "Fortuna Düsseldorf")
    expect(page.get_by_role("listitem")).to_have_count(5)
    # Regensburg has two first-half Düsseldorf possessions with the same label.
    page.get_by_role("listitem").filter(has_text="SSV Jahn Regensburg").get_by_role("button").click()
    page.get_by_role("button", name="Skip").click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    ids = clip_ids(page)
    assert len(set(ids)) == 2 and all(i.startswith("idsse-J03WOH-") for i in ids)
    page.get_by_role("button", name="Matches", exact=True).click()
    # Köln has no focal clip. Fall back to the two available Bayern clips in its fixture.
    pick(page, "1. FC Köln")
    page.get_by_role("button", name="Deep dive").click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    assert clip_ids(page) == ["idsse-J03WMX-75094", "idsse-J03WMX-136121"]
    page.close()
    print("Complete team directory, missing metadata, empty fixture and same-match fallbacks passed.")


if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/"
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        inspect_marks(browser, url)
        inspect_directory(browser, url)
        for width in (390, 1280, 1440, 1920):
            inspect_guide(browser, url, width)
        browser.close()
