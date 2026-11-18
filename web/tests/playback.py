"""Browser regression check for independently timed canvas playback and clip layers.

With the production preview running, use a Python environment containing Playwright
and an installed Edge browser: python web/tests/playback.py [preview URL].
"""

import hashlib
import itertools
import statistics
import sys

from playwright.sync_api import expect, sync_playwright

INSTRUMENT = """
const originalArc = CanvasRenderingContext2D.prototype.arc;
CanvasRenderingContext2D.prototype.arc = function(x,y,r,...rest) {
  if (window.capture && r === .88 && this.canvas === window.target && this.fillStyle === window.markerColor) {
    window.capture.push([performance.now(),x,y]);
  }
  return originalArc.call(this,x,y,r,...rest);
};
"""


def main(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(INSTRUMENT)
        page.goto(url, wait_until="networkidle")
        chart = page.locator("canvas.pitch").first
        expect(chart).to_be_visible()
        assert (
            page.evaluate("getComputedStyle(document.body).backgroundColor")
            == "rgb(255, 255, 255)"
        )

        def pixels():
            return hashlib.sha256(chart.screenshot(animations="disabled")).digest()

        def change(label, action):
            before = pixels()
            action(page.get_by_label(label, exact=True))
            assert pixels() != before, label

        def toggle(label):
            change(label, lambda control: control.click())

        for label in (
            "Team heatmaps",
            "Selected player heatmaps",
            "Player trajectories",
            "Selected players only",
            "Ball trajectory",
            "Highlight ball trail",
            "Fade by time",
        ):
            toggle(label)
        for label in ("Bandwidth", "Opacity", "Stroke width"):
            change(label, lambda control: control.press("ArrowRight"))
        for label in ("Focal team color", "Opponent color"):
            change(label, lambda control: control.fill("#c53954"))
        for label in ("Formation lines", "Multiple exposures"):
            toggle(label)
            toggle(label)
        page.get_by_label("Inspect player A").select_option(index=3)
        page.get_by_role("button", name="Map this player").click()
        expect(page.get_by_role("dialog")).to_have_count(0)
        expect(
            page.locator(".selected-roster").first.get_by_role("button")
        ).to_have_count(1)
        page.get_by_label("Inspect player A").select_option(index=3)
        page.get_by_role("button", name="Trace this player").click()
        expect(page.get_by_label("Selected players only", exact=True)).to_be_checked()
        page.get_by_label("Selected players only", exact=True).uncheck()
        page.get_by_label("Highlight ball trail", exact=True).check()
        page.get_by_label("Fade by time", exact=True).check()
        page.get_by_label("Shared time").press("Home")

        for speed in (0.5, 1, 2):
            page.get_by_label("Playback speed").select_option(str(speed))
            # Count one real interpolated marker per draw on A. The first defender
            # of each new render is sampled below, without forcing pixel readback.
            page.evaluate(
                """() => {window.target=document.querySelector('canvas.pitch');window.markerColor='#0072b2';window.capture=[]}"""
            )
            page.get_by_role("button", name="Play", exact=True).click()
            page.wait_for_timeout(2600)
            page.get_by_role("button", name="Pause", exact=True).click()
            raw = page.evaluate("window.capture")
            renders = []
            for t, x, y in raw:
                if not renders or t - renders[-1][0] > 5:
                    renders.append((t, x, y))
            intervals = [b[0] - a[0] for a, b in itertools.pairwise(renders)]
            assert intervals, "No canvas playback samples"
            median = statistics.median(intervals)
            fps = 1000 * (len(renders) - 1) / (renders[-1][0] - renders[0][0])
            p95 = sorted(intervals)[int(len(intervals) * 0.95)]
            distinct = len({(round(x, 3), round(y, 3)) for _, x, y in renders})
            assert distinct > 35, f"Positions appear frame-stepped at {speed}x"
            # The default A clip lasts 30 s. The UI reports rounded percent.
            percent = float(page.get_by_label("Shared time").input_value())
            elapsed = (renders[-1][0] - renders[0][0]) / 1000
            assert abs(percent - elapsed * speed / 30 * 100) < 2, (
                speed,
                percent,
                elapsed,
            )
            print(
                f"{speed:g}x: {fps:.1f} draws/s, median {median:.1f} ms, p95 {p95:.1f} ms, {distinct} distinct positions"
            )
            page.get_by_label("Shared time").press("Home")

        # Scrub during playback. Both clocks must stop at the newly selected time.
        page.get_by_role("button", name="Play", exact=True).click()
        page.get_by_label("Shared time").press("End")
        expect(page.get_by_role("button", name="Play", exact=True)).to_be_visible()
        expect(page.get_by_label("Shared time")).to_have_value("100")
        page.set_viewport_size({"width": 390, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173")
