"""Exercise the catalog, including zero-result matches, against a production preview."""

import json
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from browser import open_pro_settings, visit_fixture, analysis_url, launch_browser


def main(url):
    root = Path(__file__).resolve().parents[2] / "data" / "processed"
    matches = [
        json.loads(p.read_text(encoding="utf-8"))
        for p in sorted((root / "catalog").glob("*.json"))
    ]
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        requested = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda req: requested.append(req.url))
        page.on(
            "response",
            lambda res: (
                errors.append(f"{res.status} {res.url}") if res.status >= 400 else None
            ),
        )
        page.goto(analysis_url(url), wait_until="networkidle")
        page.get_by_role("button", name="Skip", exact=True).click()
        assert len([u for u in requested if "/segments/" in u and "/stats/" not in u]) == 2
        assert len([u for u in requested if "/segments/stats/" in u]) == 1
        open_pro_settings(page)
        expect(page.locator("canvas.pitch")).to_have_count(2)
        clips = page.get_by_label("Clip A", exact=True)
        for name in ("SkillCorner", "IDSSE", "Metrica"):
            visit_fixture(page,url,name,False)
            subset = [m for m in matches if m["source"] == name]
            pick = page.get_by_label("Match A", exact=True)
            assert pick.locator("option").count() == len(subset) + 1
            for m in subset:
                pick.select_option(m["key"])
                label = [m["match"]]
                if "date" in m:
                    label.append(m["date"])
                label.append(str(len(m["segments"])))
                expect(pick.locator("option:checked")).to_have_text(" · ".join(label))
                if not m["segments"]:
                    expect(clips).to_be_disabled()
                    expect(
                        page.get_by_text("No segments match these filters.")
                    ).to_be_visible()
                    continue
                assert clips.locator("option").count() == len(m["segments"])
                expect(page.locator("article .focal-side")).to_be_visible()
                assert page.locator("article .focal-side").inner_text() in m["teams"]
                expect(page.locator("canvas.pitch")).to_have_count(1)
                page.get_by_label("Inspect player A").select_option(index=1)
                dialog = page.get_by_role("dialog")
                expect(dialog.get_by_text("Distance", exact=True)).to_be_visible()
                dialog.get_by_role("button", name="Full match").click()
                expect(dialog.get_by_text("Distance", exact=True)).to_be_visible()
                dialog.get_by_role("button", name="Close player card").click()
            pick.select_option("")
            assert clips.locator("option").count() == sum(
                len(m["segments"]) for m in subset
            )
            target = next(m for m in subset if any(r[3] == 2 for r in m["segments"]))
            row = next(r for r in target["segments"] if r[3] == 2)
            team = target["teams"][row[1]]
            label = target["labels"][row[2]]
            page.get_by_label("Team A", exact=True).select_option(team)
            page.get_by_label("Half A", exact=True).select_option("2")
            page.get_by_label("Type A", exact=True).select_option(label)
            wanted = {
                r[0]
                for m in subset
                for r in m["segments"]
                if r[3] == 2 and m["teams"][r[1]] == team and m["labels"][r[2]] == label
            }
            assert (
                set(
                    clips.locator("option").evaluate_all("(opts)=>opts.map(o=>o.value)")
                )
                == wanted
            )
            print(
                name,
                len(subset),
                "matches; combined filters matched",
                len(wanted),
                "segments",
            )
        visit_fixture(page,url,"SkillCorner",False)
        page.get_by_label("Match A", exact=True).select_option("sc-2006363")
        clips.select_option("sc-2006363-28949")
        expect(
            page.get_by_text("Tracking unavailable at this time")
        ).to_be_visible()
        expect(page.locator(".metric-cell strong").first).to_contain_text("—")
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173")
