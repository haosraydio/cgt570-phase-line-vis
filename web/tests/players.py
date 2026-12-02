"""Verify team identity, marker hit testing and linked line focus on both pitches."""

import json
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from browser import analysis_url, launch_browser

ROOT = Path(__file__).resolve().parents[2] / "data" / "processed"


def main(url):
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(analysis_url(url), wait_until="networkidle")
        page.get_by_role("button", name="Skip", exact=True).click()
        for source in ("IDSSE", "SkillCorner", "Metrica"):
            page.get_by_label("Source", exact=True).select_option(source)
            expect(page.locator("canvas.pitch")).to_have_count(2)
            team_colors = {}
            for i, side in enumerate("AB"):
                panel = page.locator("article").nth(i)
                names = panel.locator(".team-key>span").evaluate_all(
                    "(xs)=>xs.map(x=>[x.textContent,getComputedStyle(x.querySelector('i')).borderTopColor])"
                )
                assert len(names) == 2 and names[0][1] != names[1][1]
                for name, color in names:
                    assert team_colors.setdefault(name, color) == color
                cid = page.get_by_label("Clip " + side, exact=True).input_value()
                clip = json.loads((ROOT / (cid + ".json")).read_text("utf8"))
                member = clip["lines"]["3"][1][0]
                player = clip["players"][member]
                x, y = clip["frames"][-1]["p"][member]
                pitch = panel.locator("canvas")
                box = pitch.bounding_box()
                point = {
                    "x": (38 - y) * box["width"] / 76,
                    "y": (57 - x) * box["height"] / 114,
                }
                pitch.hover(position=point)
                tip = panel.get_by_role("tooltip")
                expect(tip).to_contain_text("#" + str(player["no"]))
                expect(tip).to_contain_text("Midfield")
                pitch.click(position=point)
                dialog = page.get_by_role("dialog")
                expect(dialog).to_contain_text("Midfield")
                expect(dialog.locator(".shirt")).to_have_text("#" + str(player["no"]))
                page.keyboard.press("Escape")
                expect(
                    page.get_by_role("button", name="Midfield", exact=True)
                ).to_have_attribute("aria-pressed", "true")
                expect(panel.locator(".selected-roster button").last).to_contain_text(
                    "#" + str(player["no"])
                )
                chart = panel.locator(".chart").first
                expect(chart.locator("path").nth(1)).to_have_attribute("opacity", "1")
                expect(chart.locator("path").first).to_have_attribute("opacity", "0.22")
            page.get_by_role("button", name="Midfield", exact=True).click()
            expect(page.locator(".selected-roster button")).to_have_count(0)
            picker = page.get_by_label("Opponents", exact=True)
            picker.select_option("Emphasize")
            assert not page.locator(".team-key .outlined").count()
            picker.select_option("Fade")
            assert page.locator(".team-key .outlined").count() == 2
            if folder := os.getenv("PHASE_LINE_SCREENSHOTS"):
                page.locator("div.grid").filter(has=page.locator("article")).screenshot(
                    path=str(Path(folder) / (source + "-pitches.png"))
                )
            print(
                source,
                "both pitch keys, player hovers, cards, selected lines and opponent emphasis passed",
                flush=True,
            )
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/")
