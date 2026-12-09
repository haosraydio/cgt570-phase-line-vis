"""Browser regression check for independently timed canvas playback and clip layers.

With the production preview running, use the project venv and the browser
selected by PLAYWRIGHT_CHANNEL. Run python web/tests/playback.py [preview URL].
"""

import hashlib
import itertools
import json
import statistics
import sys

from urllib.parse import parse_qs, urlsplit, urlencode

from playwright.sync_api import expect, sync_playwright

from browser import open_pro_settings, visit_fixture, analysis_url, launch_browser

INSTRUMENT = """
const originalText=CanvasRenderingContext2D.prototype.fillText;
CanvasRenderingContext2D.prototype.fillText=function(label,x,y,...rest){
  if(window.capture && this.canvas===window.target && String(label)==='38')window.capture.push([performance.now(),x,y]);
  return originalText.call(this,label,x,y,...rest);
};
const ctx = CanvasRenderingContext2D.prototype;
for (const method of ['moveTo','lineTo']) {
  const original=ctx[method];
  ctx[method]=function(x,y,...rest) {
    if (window.lineAudit) {
      if(method==='moveTo') this.auditPath=[];
      if(this.auditPath) this.auditPath.push(x);
    }
    return original.call(this,x,y,...rest);
  };
}
const stroke=ctx.stroke;
ctx.stroke=function(...args) {
  if(window.lineAudit && this.strokeStyle===window.midfieldInk && this.auditPath) {
    window.lineAudit.push({width:this.lineWidth,alpha:this.globalAlpha,x:this.auditPath.slice(),
      live:this.canvas===document.querySelector('canvas.pitch'),off:!this.canvas.isConnected});
  }
  return stroke.apply(this,args);
};
"""


def main(url):
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(INSTRUMENT)
        page.goto(analysis_url(url), wait_until="networkidle")
        page.get_by_role("button", name="Skip", exact=True).click()
        open_pro_settings(page)
        page.evaluate("""window.midfieldInk = document.querySelector(
          '.legend button[aria-label="Midfield"] line').getAttribute('stroke')""")
        chart = page.locator("canvas.pitch").first
        expect(chart).to_be_visible()
        assert (
            page.evaluate("getComputedStyle(document.body).backgroundColor")
            == "rgb(255, 255, 255)"
        )

        # Choosing a listed event puts the shared cursor on its visible lane marker.
        lane = page.locator(".lane").first
        event = page.get_by_label("Jump to event on pitch A")
        expect(event).to_be_visible()
        assert event.locator("option").count() == lane.locator(".lane-active .lane-mark").count() + 1
        expected_cursor = lane.locator(".lane-active .lane-mark").first.evaluate(
            "(el) => parseFloat(el.style.left) / 100"
        )
        event.select_option(index=1)
        slider = page.get_by_label("Shared time")
        assert abs(float(slider.input_value()) - expected_cursor) < 0.0001
        expect(page.locator(".metric-times").first).to_have_text("0%50%100%")
        assert page.locator(".metric-cell svg polygon").count() > 0
        slider.press("End")

        def pixels():
            # Compare the actual drawing. Scrolling a scaled canvas can change the
            # fractional screen crop without changing a single backing pixel.
            bitmap = chart.evaluate("""async canvas => {
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                return canvas.toDataURL();
            }""")
            return hashlib.sha256(bitmap.encode("ascii")).digest()

        def change(label, action):
            before = pixels()
            action(page.get_by_label(label, exact=True))
            assert pixels() != before, label

        def toggle(label):
            change(label, lambda control: control.click())

        for label in ("Player trajectories", "Ball trajectory"):
            expect(page.get_by_label(label, exact=True)).to_be_checked()
            toggle(label)
        expect(page.get_by_label("Selected players only", exact=True)).not_to_be_checked()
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
        for label in ("Home color", "Away color"):
            change(label, lambda control: control.fill("#c53954"))
        page.evaluate("window.lineAudit=[]")
        for label in ("Formation lines", "Order by current position"):
            toggle(label)
            toggle(label)
        geometries = page.evaluate(
            "window.lineAudit.filter(p=>p.live && Math.abs(p.width-.57)<.001).map(p=>p.x)"
        )
        assert any(xs == sorted(xs) for xs in geometries)
        assert geometries[-1] != sorted(geometries[-1]), (
            "Locked midfield must retain the observed crossing"
        )
        mode = page.get_by_label("Exposure mode", exact=True)
        change("Exposure mode", lambda c: c.select_option("current"))
        current = pixels()
        page.evaluate("window.lineAudit=[]")
        mode.select_option("fade")
        expect(page.get_by_label("History", exact=True)).to_have_attribute("aria-valuetext", "All")
        expect(page.get_by_label("Spacing", exact=True)).to_have_attribute("aria-valuetext", "0.5 s")
        pixels()  # Wait for the updated canvases before reading instrumented strokes.
        full = page.evaluate("window.lineAudit.filter(p=>p.off)")
        assert len(full) > 60 and all(0.139 <= p["alpha"] <= 0.481 for p in full), (len(full), [p["alpha"] for p in full[:3]])
        change("Fade time", lambda c: c.fill("0.5"))
        change("Min. opacity", lambda c: c.fill("0.24"))
        page.get_by_label("Spacing", exact=True).press("Home")
        page.evaluate("window.lineAudit=[]")
        page.get_by_label("History", exact=True).press("Home")
        pixels()
        assert len(page.evaluate("window.lineAudit.filter(p=>p.off)")) == 2
        fading = pixels()
        page.evaluate("window.lineAudit=[]")

        mode.select_option("persist")
        persistent = pixels()
        history = page.evaluate("window.lineAudit.filter(p=>p.off)")
        assert len(history) >= 50, (
            "The entire sampled history must survive a one-trace fade limit"
        )
        assert (
            history[0]["alpha"] < history[49]["alpha"]
            and history[0]["width"] < history[49]["width"]
        )
        page.evaluate("window.lineAudit=null")

        assert len({current, fading, persistent}) == 3
        page.get_by_label("Shared time").press("Home")
        assert pixels() != persistent
        page.get_by_label("Shared time").press("End")
        assert pixels() == persistent, (
            "Seeking must reconstruct the same exposure history"
        )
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
            page.get_by_label("Playback speed").fill(str([.25,.5,1,1.5,2,3,4].index(speed)))
            # Measure draws of Bayern #38 on A, independently of team palette or focus.
            page.evaluate(
                """() => {window.target=document.querySelector('canvas.pitch');window.capture=[]}"""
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
            percent = 100 * float(page.get_by_label("Shared time").input_value())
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
        expect(page.get_by_label("Shared time")).to_have_value("1")
        page.set_viewport_size({"width": 390, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        # Old links encoded sample counts, fractional-duration decay and palette slots.
        legacy = {"options": {"interval": 2, "decay": 2, "history": 4, "homeColor": "#543210"}}
        page.goto(url.split("?")[0] + "?" + urlencode({"view": json.dumps(legacy)}))
        page.get_by_role("button", name="Skip", exact=True).click()
        open_pro_settings(page)
        expect(page.get_by_label("Spacing", exact=True)).to_have_value("1.2")
        expect(page.get_by_label("Fade time", exact=True)).to_have_value("10.5")
        expect(page.get_by_label("History", exact=True)).to_have_value("4")
        # Bayern was Team 1 in the old URL, and is the away team in this fixture.
        expect(page.get_by_label("Away color")).to_have_value("#543210")
        page.get_by_label("Min. opacity").fill("0.22")
        page.get_by_label("Home color").fill("#346633")
        page.get_by_role("button", name="Ball won", exact=True).click()
        open_pro_settings(page)
        expect(page.locator(".anchor-mark")).to_have_count(2)
        page.get_by_label("History", exact=True).press("End")
        page.reload(wait_until="networkidle")
        page.get_by_role("button", name="Skip", exact=True).click()
        open_pro_settings(page)
        expect(page.get_by_label("History", exact=True)).to_have_attribute("aria-valuetext", "All")
        expect(page.get_by_label("Min. opacity")).to_have_value("0.22")
        expect(page.get_by_label("Home color")).to_have_value("#346633")
        expect(page.get_by_label("Spacing", exact=True)).to_have_value("1.2")
        page.get_by_role("button", name="Phase start", exact=True).click()
        open_pro_settings(page)
        expect(page.get_by_label("History", exact=True)).to_have_attribute("aria-valuetext", "All")
        saved = json.loads(parse_qs(urlsplit(page.url).query)["view"][0])["options"]
        assert "interval" not in saved and "homeColor" not in saved
        page.get_by_role("button", name="Reset settings").click()
        expect(page.get_by_label("Spacing", exact=True)).to_have_value("0.5")
        expect(page.get_by_label("Away color")).not_to_have_value("#543210")
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173")
