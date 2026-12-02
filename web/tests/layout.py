"""Check layout stability, including the period before either clip has loaded."""

import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from browser import analysis_url, launch_browser

MEASURE = """() => [...document.querySelectorAll('.selector,.time,.legend,.panel-head,.team-key,.states,.direction,.formation-estimate,.pitch-slot,.marker-key,.charts,.settings')].map(el=>{
 const r=el.getBoundingClientRect();return [r.x+scrollX,r.y+scrollY,r.width,r.height]
})"""
OBSERVE = """window.shifts=[];new PerformanceObserver(list=>{
for(const e of list.getEntries())if(!e.hadRecentInput)window.shifts.push([e.startTime,e.value])
}).observe({type:'layout-shift',buffered:true})"""


def cls(entries):
    worst = total = start = prior = 0
    for t, value in entries:
        if t - prior > 1000 or t - start > 5000 or not total:
            total = 0
            start = t
        total += value
        worst = max(worst, total)
        prior = t
    return worst


def verify(browser, url, width):
    page = browser.new_page(
        viewport={"width": width, "height": 900 if width > 400 else 844}
    )
    page.add_init_script(OBSERVE)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    delayed = []
    page.route("**/segments/*.json", lambda route: delayed.append(route))
    page.goto(analysis_url(url), wait_until="domcontentloaded")
    page.get_by_role("button", name="Skip", exact=True).click()
    expect(page.locator(".pitch-placeholder")).to_have_count(2)
    page.evaluate("document.fonts.ready")
    initial = page.evaluate(MEASURE)
    worst = 0

    def check(label):
        nonlocal worst
        current = page.evaluate(MEASURE)
        assert len(current) == len(initial), label
        delta = max(abs(x - y) for a, b in zip(initial, current) for x, y in zip(a, b))
        worst = max(worst, delta)
        assert delta <= 0.5, (
            width,
            label,
            delta,
            [(a, b) for a, b in zip(initial, current) if a != b],
        )
        slots = page.locator(".pitch-slot").evaluate_all(
            "(xs)=>xs.map(x=>x.getBoundingClientRect().toJSON())"
        )
        for label, slot in zip(page.locator(".formation-estimate").all(), slots):
            assert abs(label.bounding_box()["x"] - slot["x"]) < 0.01
        assert abs(slots[0]["y"] - slots[1]["y"]) <= 0.5
        for canvas in page.locator("canvas.pitch").all():
            assert canvas.evaluate(
                """c=>{const a=c.getBoundingClientRect(),b=c.parentElement.getBoundingClientRect();return ['left','top','width','height'].every(k=>Math.abs(a[k]-b[k])<=.5)}"""
            ), label
        assert abs(slots[0]["height"] / slots[0]["width"] - 1.5) < 0.01

    for route in delayed:
        route.continue_()
    page.unroute("**/segments/*.json")
    expect(page.locator("canvas.pitch")).to_have_count(2)
    check("loaded")

    def picker(label):
        return page.get_by_label(label, exact=True)

    picker("Source").select_option("SkillCorner")
    expect(page.locator("article h2").first).to_have_text("Brisbane Roar FC")
    check("source")
    before = [picker("Clip " + s).input_value() for s in "AB"]
    page.get_by_role("button", name="Swap A/B").click()
    assert [picker("Clip " + s).input_value() for s in "AB"] == before[::-1]
    page.get_by_role("button", name="Same match, other half").click()
    assert picker("Match A").input_value() == picker("Match B").input_value()
    assert (
        picker("Clip A").locator("option:checked").inner_text()[:2]
        != picker("Clip B").locator("option:checked").inner_text()[:2]
    )
    expect(page.locator("canvas.pitch")).to_have_count(2)
    check("swap and opposite half")
    picker("Source").select_option("IDSSE")
    picker("Match A").select_option("idsse-J03WN1")
    expect(
        page.get_by_text("No segments match these filters.", exact=True)
    ).to_be_visible()
    check("zero segments")
    if width == 1280:
        shared = browser.new_page()
        shared.goto(page.url, wait_until="networkidle")
        shared.get_by_role("button", name="Skip", exact=True).click()
        expect(
            shared.get_by_text("No segments match these filters.", exact=True)
        ).to_be_visible()
        assert (
            shared.get_by_label("Match A", exact=True).input_value() == "idsse-J03WN1"
        )
        shared.close()
    picker("Match A").select_option("idsse-J03WMX")
    expect(page.locator("canvas.pitch")).to_have_count(2)
    card_requests = []
    page.route("**/segments/players/**/*.json", lambda r: card_requests.append(r))
    picker("Inspect player A").select_option(index=1)
    expect(page.get_by_role("dialog")).to_be_visible()
    check("player card")
    note = page.locator(".card-measures + .note")
    pending = note.bounding_box()
    assert card_requests
    for route in card_requests:
        route.continue_()
    page.unroute("**/segments/players/**/*.json")
    expect(page.get_by_text("Passes completed", exact=True)).to_be_visible()
    assert abs(note.bounding_box()["y"] - pending["y"]) <= 0.5
    check("populated player card")
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_have_count(0)
    picker("Lines").select_option("4")
    picker("Exposure mode").select_option("persist")
    picker("Team heatmaps").check()
    check("layers")
    score_before_reload = cls(page.evaluate("window.shifts"))
    page.reload(wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    expect(picker("Team heatmaps")).to_be_checked()
    assert (
        picker("Lines").input_value() == "4"
        and picker("Exposure mode").input_value() == "persist"
    )
    check("reloaded view")
    expect(page.locator(".selected-roster").first.get_by_role("button")).to_have_count(
        1
    )
    page.get_by_role("button", name="Reset settings").click()
    assert picker("Lines").input_value() == "3"
    expect(picker("Team heatmaps")).not_to_be_checked()
    # Use a non-editable target. Focused form controls retain native input behavior.
    page.locator("h1").click()
    for key in ("ArrowLeft", "["):
        page.keyboard.press(key)
    assert (
        int(picker("Shared time").input_value()) < 100
        and picker("Playback speed").input_value() == "0.5"
    )
    page.keyboard.press("ArrowRight")
    page.keyboard.press("]")
    assert (
        picker("Shared time").input_value() == "100"
        and picker("Playback speed").input_value() == "1"
    )
    page.keyboard.press("Space")
    expect(page.get_by_role("button", name="Pause", exact=True)).to_be_visible()
    page.keyboard.press("Space")
    expect(page.get_by_role("button", name="Play", exact=True)).to_be_visible()
    page.keyboard.press("1")
    expect(page.locator("canvas.pitch")).to_have_count(1)
    page.keyboard.press("2")
    expect(page.locator("canvas.pitch")).to_have_count(2)
    check("restored dual layout")
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(650)
    score = max(score_before_reload, cls(page.evaluate("window.shifts")))
    assert score < 0.01, (width, score, page.evaluate("window.shifts"))
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors, errors
    if folder := os.getenv("PHASE_LINE_SCREENSHOTS"):
        page.screenshot(path=str(Path(folder) / f"comparison-{width}.png"))
    print(
        f"{width}px: maximum slot movement {worst:.3f}px, CLS {score:.6f}", flush=True
    )
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        for width in (1280, 1440, 1920, 390):
            verify(
                browser,
                sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/",
                width,
            )
        browser.close()
