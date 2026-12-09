"""Capture comparable laptop viewports at a specified browser layout zoom."""
import argparse
import json
import struct
from pathlib import Path
from urllib.parse import urlencode

from playwright.sync_api import expect, sync_playwright

from browser import launch_browser


VIEWPORTS = ((1440, 900), (1512, 860))


def capture(browser, url, width, height, zoom, label, folder, require_fit):
    # Desktop page zoom changes the CSS viewport and the CSS-to-device-pixel ratio.
    # Keeping their product constant preserves the actual screenshot dimensions.
    context = browser.new_context(
        viewport={"width": round(width / zoom), "height": round(height / zoom)},
        device_scale_factor=zoom,
        reduced_motion="reduce",
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    query = urlencode({"mode": "pro", "view": json.dumps({"dual": False, "cursor": 0, "align": "start"})})
    page.goto(url.rstrip("/") + "/?" + query, wait_until="networkidle")
    page.get_by_role("button", name="Skip", exact=True).click()
    expect(page.locator(".scoreboard")).to_contain_text("1. FC Köln")
    expect(page.locator("canvas.pitch")).to_be_visible()
    expect(page.locator(".pitch-card .focal-side")).to_have_text("FC Bayern München")
    expect(page.get_by_label("Match clock A")).to_have_text("H1 42:54")
    page.evaluate("document.fonts.ready")
    page.evaluate("scrollTo(0, 0)")
    page.mouse.move(0, 0)
    page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
    stem = f"{label}-{round(100 * zoom)}pc-{width}x{height}"
    png = page.screenshot(path=folder / f"{stem}.png", scale="device", animations="disabled")
    size = struct.unpack(">II", png[16:24])
    assert size == (width, height), (stem, size)

    geometry = page.evaluate("""() => {
      const rect = selector => {
        const b = document.querySelector(selector).getBoundingClientRect();
        return Object.fromEntries(['x','y','width','height','bottom'].map(k =>
          [k, Math.round(b[k]*devicePixelRatio*100)/100]));
      };
      const canvas = document.querySelector('canvas.pitch');
      return {pitch:rect('.pitch-card'),canvas:rect('canvas.pitch'),
        footer:rect('.pitch-inspection'), backing:[canvas.width,canvas.height],
        cssViewport:[innerWidth,innerHeight],devicePixelRatio,
        bundle:document.querySelector('script[src][type=module]').getAttribute('src')};
    }""")
    geometry.update(viewport=list(size), zoom=zoom, errors=errors)
    assert not errors, errors
    if require_fit:
        assert geometry["pitch"]["y"] >= 0, geometry
        assert geometry["pitch"]["bottom"] <= height + 0.5, geometry
        for pixels, axis in zip(geometry["backing"], ("width", "height")):
            assert abs(pixels - geometry["canvas"][axis]) <= 2, geometry
    context.close()
    return stem, geometry


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("label")
    parser.add_argument("folder", type=Path)
    parser.add_argument("--zoom", type=float, nargs="+", default=[1])
    parser.add_argument("--require-fit", action="store_true", help="Assert the complete pitch fits and its bitmap matches the screen.")
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        results = dict(
            capture(browser, args.url, w, h, z, args.label, args.folder, args.require_fit)
            for w, h in VIEWPORTS for z in args.zoom
        )
        browser.close()
    (args.folder / f"{args.label}-viewport.json").write_text(json.dumps(results, indent=2) + "\n")
    for name, result in results.items():
        print(name, "pitch bottom", result["pitch"]["bottom"], "canvas", result["canvas"]["width"], flush=True)


if __name__ == "__main__":
    main()
