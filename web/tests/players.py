"""Verify team identity, marker hit testing and linked line focus on both pitches."""

import json
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from browser import open_pro_settings, visit_fixture, analysis_url, launch_browser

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
            visit_fixture(page, url, source)
            expect(page.locator("canvas.pitch")).to_have_count(2)
            team_colors = {}
            for i, side in enumerate("AB"):
                panel = page.locator("article").nth(i)
                names = panel.evaluate("""panel => {
                    const focal = panel.querySelector(".focal-side"), opponent = panel.querySelector(".opponent-key span");
                    const ink = selector => getComputedStyle(panel.querySelector(selector)).getPropertyValue("--team-ink").trim();
                    return [[focal.textContent, ink(".clip-letter")], [opponent.textContent.slice(3), ink(".opponent-key i")]];
                }""")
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
                player_picker = page.get_by_label("Inspect player " + side, exact=True)
                expect(player_picker).to_have_value(str(member))
                expect(player_picker.locator("option:checked")).to_contain_text(player["name"])
                expect(dialog.get_by_role("button", name="Matches", exact=True)).to_have_count(0)
                isolate = dialog.get_by_role("button", name="Isolate")
                expect(isolate).to_have_attribute("aria-pressed", "false")
                isolate.click()
                expect(isolate).to_have_attribute("aria-pressed", "true")
                page.keyboard.press("Escape")
                expect(dialog).to_have_count(0)
                expect(panel.locator(".selected-roster button")).to_have_count(0)
                expect(player_picker).to_have_value("")
                player_picker.select_option(str(member))
                dialog.get_by_role("button", name="Map this player").click()
                expect(player_picker).to_have_value(str(member))
                player_picker.select_option(label="Open player card")
                expect(dialog.locator(".shirt")).to_have_text("#" + str(player["no"]))
                player_picker.select_option(label="Clear selection")
                expect(dialog).to_have_count(0)
                expect(player_picker).to_have_value("")
                expect(panel.locator(".selected-roster button")).to_have_count(0)
            picker = page.get_by_label("Opponents", exact=True)
            picker.select_option("Emphasize")
            assert not page.locator(".opponent-key .outlined").count()
            picker.select_option("Fade")
            assert page.locator(".opponent-key .outlined").count() == 2
            if folder := os.getenv("PHASE_LINE_SCREENSHOTS"):
                page.locator(".pitch-grid").screenshot(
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
