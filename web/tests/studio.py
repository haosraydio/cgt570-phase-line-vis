"""Exercise the production entry, Simple and Pro workspace in desktop and mobile Chrome."""
import json
import sys
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect
from browser import launch_browser


def check(browser, url, width):
    context = browser.new_context(viewport={"width": width, "height": 900})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(url, wait_until="networkidle")
    if width < 700:
        page.get_by_label("Team", exact=True).select_option(label="FC Bayern München")
    else:
        page.get_by_role("button", name="FC Bayern München", exact=True).click()
    page.get_by_role("button", name="Deep dive").click()
    page.get_by_role("button", name="Skip", exact=True).click()
    for name in ("Match stats", "Pitch A", "Timeline", "Shape metrics"):
        page.get_by_role("button", name=name, exact=True).click()
    expect(page.locator("canvas.pitch")).to_have_count(1)
    expect(page.get_by_role("button", name="Simple", exact=True)).to_have_attribute("aria-pressed","true")
    # Each Simple value carries a full-clip trend and the shared current instant.
    trends = page.locator(".metric-cell .mini-plot")
    expect(trends).to_have_count(3)
    for trend in trends.all():
        assert trend.locator("svg path[fill]:not([fill=none])").count() > 0
    page.get_by_label("Shared time").fill("0.25")
    for trend in trends.all():
        expect(trend.locator("svg > line").last).to_have_attribute("x1", "25")
    page.get_by_label("Shared time").press("Home")
    page.evaluate("scrollTo(0,0)")
    simple_bounds = page.locator(".pitch-slot").first.bounding_box()
    page.get_by_role("button", name="Pro", exact=True).click()
    pro_bounds = page.locator(".pitch-slot").first.bounding_box()
    assert simple_bounds == pro_bounds,(simple_bounds,pro_bounds)
    page.get_by_role("button", name="+ Add comparison").click()
    page.locator(".pick-row").first.click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    expect(page.locator(".lane")).to_have_count(2)
    rail_widths=page.locator(".lane-active").evaluate_all("(nodes)=>nodes.map(n=>parseFloat(n.style.width))")
    assert min(rail_widths)<100 and max(rail_widths)==100
    toggle = page.locator(".transport-toggle")
    expect(toggle).to_have_count(1)
    expect(toggle).to_have_accessible_name("Play")
    toggle.press("Space")
    expect(toggle).to_have_accessible_name("Pause")
    toggle.press("Space")
    expect(toggle).to_have_accessible_name("Play")
    page.get_by_label("Shared time").fill("0.1")
    # Both lanes share the same horizontal playhead; the label follows it.
    heads = page.locator(".lane .cursor-mark")
    expect(heads).to_have_count(2)
    assert abs(heads.first.bounding_box()["x"] - heads.last.bounding_box()["x"]) <= 0.5
    expect(page.get_by_label("Playback position")).to_have_text("3.0 s")
    for mark in page.locator(".lane-meta .directory-mark img").all():
        expect(mark).to_be_visible()
        assert mark.evaluate("img=>img.naturalWidth > 0")
    for stamp in page.locator(".lane-meta span:last-child").all_text_contents():
        assert "H" in stamp and " s" in stamp
    page.get_by_role("button",name="% of clip",exact=True).click()
    assert page.locator(".lane-active").evaluate_all("(nodes)=>nodes.every(n=>n.style.width==='100%')")
    expect(page.locator(".metric-cell svg")).to_have_count(4)
    assert page.locator(".metric-cell polygon").count()>0
    page.get_by_role("button",name="Phase start",exact=True).click()
    before=page.get_by_label("Shared time").input_value()
    page.get_by_label("Next frame").click()
    assert page.get_by_label("Shared time").input_value()!=before
    page.get_by_role("button",name="Play",exact=True).click()
    page.wait_for_timeout(550)
    page.get_by_role("button",name="Pause",exact=True).click()
    cursor=page.get_by_label("Shared time").input_value()
    assert float(cursor)>0
    page.get_by_role("button",name="Simple",exact=True).click()
    expect(page.get_by_role("button",name="Timeline",exact=True)).to_have_attribute("aria-expanded","false")
    page.get_by_role("button",name="Timeline",exact=True).click()
    assert page.get_by_label("Shared time").input_value()==cursor
    page.get_by_role("button",name="More detail").click()
    page.get_by_role("button",name="Ball won",exact=True).click()
    expect(page.locator(".anchor-mark")).to_have_count(2)
    expect(page.locator("canvas.pitch")).to_have_count(2)
    page.reload(wait_until="networkidle")
    page.get_by_role("button",name="Skip",exact=True).click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    expect(page.locator(".mode-switch button").last).to_have_attribute("aria-pressed","true")
    page.get_by_role("button",name="Remove pitch B").click()
    expect(page.locator("canvas.pitch")).to_have_count(1)
    page.get_by_role("link", name="Phase Line home").click()
    expect(page.get_by_role("heading", name="Latest matches")).to_be_visible()
    assert not urlsplit(page.url).query
    page.get_by_role("button",name="Close stories for this visit").click()
    page.reload()
    expect(page.locator(".stories-card")).to_have_count(0)
    assert not errors,errors
    context.close()
    print(f"{width}px: directory, guide, stable pitch, comparison, transport, mode, recovery, sharing passed.",flush=True)


if __name__=="__main__":
    with sync_playwright() as w:
        browser=launch_browser(w)
        for width in (1440,390):
            check(browser,sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:4173/",width)
        browser.close()
