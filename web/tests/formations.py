"""Check independent pitch groupings, focus, sharing, and fixed layout."""

import json
import sys
from urllib.parse import parse_qs, urlencode, urlsplit

from playwright.sync_api import expect, sync_playwright

from browser import analysis_url, launch_browser
from layout import MEASURE


def saved(page):
    return json.loads(parse_qs(urlsplit(page.url).query)["view"][0])


def verify_short_roster(browser, url):
    page = browser.new_page()
    slot = {"id": "idsse-J03WQQ-163780", "formation": {"mode": "4-3-3"}}
    address = urlsplit(url)._replace(query=urlencode({"view": json.dumps({"slots": [slot]})}))
    page.goto(address.geturl(), wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    panel = page.locator("article").first
    expect(panel.locator(".formation-estimate strong")).to_have_text("Unresolved")
    expect(panel.locator(".direction")).to_contain_text("Auto lines")
    page.get_by_role("button", name="Edit lines A").click()
    dialog = page.get_by_role("dialog")
    dialog.get_by_label("Lines A", exact=True).select_option("custom")
    dialog.get_by_role("textbox", name="Line sizes").fill("5-4")
    dialog.get_by_role("button", name="Apply").click()
    expect(dialog.get_by_role("status")).to_have_text("Grouped by start position")
    dialog.get_by_role("button", name="Done").click()
    expect(panel.locator(".chart").first.locator("path")).to_have_count(2)
    page.close()


def verify(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 900})
    # Record the live formation strokes separately from offscreen exposure strokes.
    page.add_init_script("""{
      const proto = CanvasRenderingContext2D.prototype;
      const stroke = proto.stroke;
      proto.stroke = function(...args) {
        if (this.canvas.matches("canvas.pitch") && Math.abs(this.lineWidth - 0.57) < 0.0001) {
          const inks = this.canvas.depthStrokes ??= [];
          inks.push(this.strokeStyle);
          if (inks.length > 5) inks.shift();
        }
        return stroke.apply(this, args);
      };
    }""")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(analysis_url(url), wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    page.evaluate("document.fonts.ready")
    baseline = page.evaluate(MEASURE)
    panel_a, panel_b = page.locator("article").all()
    assert "formation" not in str(saved(page))

    def edit(side, mode):
        page.get_by_role("button", name="Edit lines " + side).click()
        dialog = page.get_by_role("dialog")
        dialog.get_by_label("Lines " + side, exact=True).select_option(mode)
        return dialog

    def charts(panel, count):
        plots = panel.locator(".chart")
        expect(plots).to_have_count(4)
        for plot, n in zip(plots.all(), [count, count, 1, count - 1]):
            expect(plot.locator("path")).to_have_count(n)

    def verify_depth_colors(names):
        inks = [page.get_by_role("button", name=n, exact=True).locator("line").get_attribute("stroke") for n in names]
        assert len(set(inks)) == len(names)
        for panel in (panel_a, panel_b):
            recorded = panel.locator("canvas.pitch").evaluate("(c, n) => c.depthStrokes.slice(-n)", len(names))
            assert recorded == inks, (recorded, inks)
            assert panel.locator(".chart").first.locator("path").evaluate_all(
                "(paths) => paths.map(p => p.getAttribute('stroke'))"
            ) == inks
        return inks

    for panel, shape in zip((panel_a, panel_b), ("4-1-4-1", "3-4-3")):
        expect(panel.locator(".formation-estimate strong")).to_have_text(shape)
    three = verify_depth_colors(["Defense", "Midfield", "Attack"])
    for side in "AB":
        edit(side, "4-2-3-1").get_by_role("button", name="Done").click()
    charts(panel_a, 4)
    charts(panel_b, 4)
    expect(panel_b.locator(".formation-estimate strong")).to_have_text("3-4-3")
    four = verify_depth_colors(["Defense", "Deep midfield", "High midfield", "Attack"])
    assert three == [four[0], four[1], four[3]]
    expect(panel_a.locator(".direction")).to_contain_text("Grouped by start position")

    dialog = edit("A", "custom")
    sizes = dialog.get_by_role("textbox", name="Line sizes")
    sizes.fill("4-4-1")
    sizes.press("Enter")
    expect(dialog.get_by_role("alert")).to_contain_text("totaling 10")
    assert saved(page)["slots"][0]["formation"]["pattern"] == "4-2-3-1"
    sizes.fill("2-2-2-2-2")
    sizes.press("Enter")
    charts(panel_a, 5)
    dialog.get_by_text("Player assignments").click()
    swap = dialog.get_by_role("combobox", name="Swap #2", exact=False).first
    swap.select_option(value="4")  # Bayern #7 from the attacking line.
    expect(dialog.get_by_role("status")).to_have_text("Custom player assignments")
    dialog.get_by_role("button", name="Done").click()
    charts(panel_b, 4)
    assert page.evaluate(MEASURE) == baseline
    order = saved(page)["slots"][0]["formation"]["order"]
    assert order[0] == 4 and order[-1] == 0
    # The swapped #2 now belongs to Attack on A; the shared depth highlights Attack on B.
    page.get_by_label("Inspect player A").select_option("0")
    expect(page.get_by_role("dialog")).to_contain_text("Attack")
    page.keyboard.press("Escape")
    expect(page.get_by_role("button", name="Attack", exact=True)).to_have_attribute("aria-pressed", "true")
    for panel in (panel_a, panel_b):
        expect(panel.locator(".chart").first.locator("path").last).to_have_attribute("opacity", "1")
    page.get_by_label("Order by current position").check()
    exposures = set()
    for mode in ("current", "fade", "persist"):
        page.get_by_label("Exposure mode").select_option(mode)
        page.get_by_label("Shared time").press("Home")
        page.get_by_label("Shared time").press("End")
        exposures.add(panel_a.locator("canvas.pitch").screenshot())
    assert len(exposures) == 3, "Each exposure mode must render the custom lines."
    view = saved(page)
    page.reload(wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    assert saved(page) == view
    charts(panel_a, 5)
    charts(panel_b, 4)
    expect(page.get_by_role("button", name="Attack", exact=True)).to_have_attribute("aria-pressed", "true")
    assert page.evaluate(MEASURE) == baseline
    if width == 1280:
        panel_a.get_by_text("Clip boundaries").click()
        page.get_by_label("A Start", exact=True).press("ArrowRight")
        panel_a.get_by_text("Clip boundaries").click()
        assert saved(page)["slots"][0]["formation"]["order"] == order
        expect(panel_a.locator(".direction")).to_contain_text("Custom player assignments")
    page.get_by_role("button", name="Swap A/B").click()
    charts(panel_a, 4)
    charts(panel_b, 5)
    assert saved(page)["slots"][1]["formation"]["order"] == order
    dialog = edit("B", "custom")
    dialog.get_by_role("textbox", name="Line sizes").fill("6-4")
    dialog.get_by_role("button", name="Apply").click()
    dialog.get_by_role("button", name="Done").click()
    charts(panel_b, 2)
    page.get_by_role("button", name="Reset settings").click()
    charts(panel_a, 3)
    charts(panel_b, 3)
    assert all("formation" not in s for s in saved(page)["slots"])
    assert not errors, errors
    page.close()
    print(f"{width}px: templates, custom sizes and swaps, mixed charts/focus, URL reload and fixed slots passed.")


if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/"
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        verify_short_roster(browser, url)
        for width in (390, 1280, 1440, 1920):
            verify(browser, url, width)
        browser.close()
