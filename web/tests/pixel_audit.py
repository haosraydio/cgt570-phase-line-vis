"""Measure the rendered Phase Line UI at desktop widths.

Run against a production preview or the classroom site. Set PHASE_LINE_SCREENSHOTS
to save each state and its measurements. Geometry is in rendered viewport pixels
at 100% browser zoom. Font inventory includes the effective size after CSS zoom.
"""

import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

from browser import launch_browser

VIEWPORTS = ((1280, 900), (1440, 900), (1512, 860))
DESKTOP_SCALE = 0.75
SPACES = (4, 8, 16, 24, 32, 48)
HALF_PIXEL = 0.5

# Inventory painted UI, including content below the fold. Native select mirrors
# and closed disclosures have no painted UI. SVG paths encode data in user units.
INVENTORY = r"""() => {
  const sizes = new Set(), weights = new Set(), radii = new Set(), gaps = new Set();
  const issues = new Map(), styles = new Set(), typeCounts = {}, effectiveSizes = new Set();
  const scale = document.body.currentCSSZoom;
  const spaces = [4,8,16,24,32,48];
  // The original 12–14px tokens share a 15px desktop floor before zoom.
  const leading = {15:20,16:24,20:24,24:32,32:36};
  const describe = e => e.tagName.toLowerCase() + (e.classList.length ? '.' + [...e.classList].join('.') : '');
  function flag(e, prop, value) {
    const key = prop + '=' + value + ' on ' + describe(e);
    if (!issues.has(key)) issues.set(key, (e.textContent || '').trim().slice(0, 40));
  }
  const nodes = document.querySelectorAll('body *');
  for (const e of nodes) {
    if (e.closest('[hidden],[inert],select, [aria-hidden=true][data-state=closed]') && e.tagName !== 'SELECT') continue;
    if (!(e instanceof HTMLElement || e instanceof SVGTextElement)) continue;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (r.width < 2 || r.height < 2 || !e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) || cs.clipPath === 'inset(50%)') continue;
    if (e.matches('script,style')) continue;
    const text = [...e.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (text || e.matches('input,select,textarea')) {
      sizes.add(cs.fontSize); weights.add(cs.fontWeight);
      typeCounts[cs.fontSize] = (typeCounts[cs.fontSize] || 0) + 1;
      styles.add([cs.fontSize,cs.fontWeight,cs.lineHeight].join('/'));
      if (!(parseFloat(cs.fontSize) in leading)) flag(e,'font-size',cs.fontSize);
      const effective = parseFloat(cs.fontSize) * e.currentCSSZoom;
      effectiveSizes.add(Number(effective.toFixed(3)));
      if (effective < 10.99) flag(e,'effective font-size',effective);
      if (!['400','500','600'].includes(cs.fontWeight)) flag(e,'font-weight',cs.fontWeight);
      if (leading[parseFloat(cs.fontSize)] !== parseFloat(cs.lineHeight)) flag(e,'line-height', cs.lineHeight);
      if (!/Inter|Geist|JetBrains Mono/i.test(cs.fontFamily)) flag(e,'font-family',cs.fontFamily);
      if (/\d/.test([...e.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n=>n.textContent).join('')) &&
          !cs.fontVariantNumeric.includes('tabular-nums')) flag(e,'font-variant-numeric',cs.fontVariantNumeric);
    }
    for (const k of ['borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius']) {
      const val = cs[k];
      if (val === '0px') continue; // square edges, axes, separators
      const pill = val === '50%' || (val.endsWith('px') && parseFloat(val) >= Math.min(r.width,r.height)/(2 * e.currentCSSZoom));
      const token = ['6px','10px','12px'].includes(val) ? val : pill ? 'full' : val;
      radii.add(token);
      if (!['6px','10px','12px','full'].includes(token)) flag(e,k,val);
    }
    if (/grid|flex/.test(cs.display)) for (const k of ['rowGap','columnGap']) {
      const val = cs[k];
      if (['normal','0px'].includes(val)) continue;
      gaps.add(val);
      if (![4,8,16,24,32,48].includes(parseFloat(val)) || !val.endsWith('px')) flag(e,k,val);
    }
  }
  // Check the painted spaces between neighboring layout blocks as well as CSS gap.
  // Table/list rows and connected controls may touch. Auto-distributed free space
  // between toolbar actions is deliberate and is not a component gutter.
  const measuredGaps = new Set();
  const stacks = '.entry,.studio,.directory-section,.comparison-invite,.setting-column';
  const columns = '.story-grid,.match-browser,.pitch-grid,.metric-grid,.setting-sections,.settings-selectors';
  for (const group of document.querySelectorAll(stacks + ',' + columns)) {
    const vertical = group.matches(stacks);
    const children = [...group.children].filter(e =>
      e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) &&
      !['absolute','fixed'].includes(getComputedStyle(e).position))
      .map(e => e.getBoundingClientRect()).filter(r => r.width > 1 && r.height > 1);
    for (let i = 1; i < children.length; i++) {
      const a = children[i-1], b = children[i];
      if (!vertical && Math.abs(a.top-b.top) > .5) continue;
      const px = vertical ? b.top-a.bottom : b.left-a.right;
      if (Math.abs(px) <= .5) continue; // adjacent rows sharing a separator
      measuredGaps.add(Math.round(px*100)/100);
      if (!spaces.some(n => Math.abs(n*scale-px)<=.5)) flag(group,'sibling-gap',px);
    }
  }
  // Catch off-scale spaces in nested content as well as the main layout rails.
  for (const parent of document.querySelectorAll('.studio, .studio *')) {
    const children = [...parent.children].filter(e => e instanceof HTMLElement &&
      e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) &&
      !['absolute','fixed'].includes(getComputedStyle(e).position))
      .map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
    for (let i = 1; i < children.length; i++) {
      const prev = children[i-1], next = children[i];
      const sameRow = Math.min(prev.bottom,next.bottom) > Math.max(prev.top,next.top);
      const sameColumn = Math.min(prev.right,next.right) > Math.max(prev.left,next.left);
      if ((sameRow && Math.abs((next.left-prev.right) / scale - 3) < .12) ||
          (sameColumn && Math.abs((next.top-prev.bottom) / scale - 3) < .12)) flag(parent,'sibling-gap',3);
    }
  }
  return {scale,effectiveSizes:[...effectiveSizes],sizes:[...sizes],typeCounts,weights:[...weights],radii:[...radii],gaps:[...gaps],
          styles:[...styles],measuredGaps:[...measuredGaps],issues:[...issues].map(([k,s]) => k + ' ('+s+')')};
}"""

FRAME = """() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))"""


class Audit:
    def __init__(self, page, width, folder):
        self.page, self.width, self.folder = page, width, folder
        self.states, self.failures = {}, []
        self.state = ""

    def record(self, label, value, ok):
        self.states[self.state][label] = value
        if not ok:
            self.failures.append(f"{self.width} / {self.state} / {label} = {value}")

    def aligned(self, label, *xs):
        spread = max(xs) - min(xs)
        self.record(label, round(spread, 3), spread <= HALF_PIXEL)

    def token_gap(self, label, gap, allowed=SPACES):
        self.record(label, round(gap, 3), any(abs(gap - x * DESKTOP_SCALE) <= HALF_PIXEL for x in allowed))

    def snapshot(self, name, target=None):
        self.state = name
        self.page.evaluate(FRAME)
        self.page.evaluate("document.fonts.ready")
        data = self.page.evaluate(INVENTORY)
        self.states[name] = data
        self.failures.extend(f"{self.width} / {name} / {error}" for error in data["issues"])
        self.record("desktop scale", data["scale"], data["scale"] == DESKTOP_SCALE)
        width = self.page.evaluate("document.documentElement.scrollWidth")
        self.record("page width", width, width <= self.width)
        if self.folder:
            if target is not None:
                target.scroll_into_view_if_needed()
            self.page.screenshot(path=str(self.folder / f"{name}-{self.width}.png"), animations="disabled", scale="css")


def box(locator):
    bounds = locator.bounding_box()
    assert bounds is not None, f"Expected a rendered box for {locator}"
    return bounds


def check_directory_headings(a):
    tops = a.page.locator(".team-directory > h2, .fixture-heading > h2").evaluate_all("""headings =>
        headings.map(h => {
            const node = [...h.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
            const range = document.createRange();
            range.selectNodeContents(node);
            return range.getBoundingClientRect().top;
        })""")
    assert len(tops) == 2
    a.aligned("directory heading text tops", *tops)


def mode(page, label):
    page.locator(".mode-switch").get_by_role("button", name=label, exact=True).click()


def check_workspace(a, count):
    p = a.page
    cards = p.locator(".pitch-card")
    expect(cards).to_have_count(count)
    expect(p.locator("canvas.pitch")).to_have_count(count)
    p.evaluate("scrollTo(0,0)")
    nav, bar, grid, timeline, metrics = [
        box(p.locator(s))
        for s in (".workspace-nav", ".scoreboard", ".pitch-grid", ".studio-time", "#metrics")
    ]
    a.record("back row height", nav["height"], abs(nav["height"] - 48 * DESKTOP_SCALE) <= 1)
    nav_element = p.get_by_role("navigation", name="Analysis navigation")
    expect(nav_element.get_by_role("link", name="Phase Line home")).to_be_visible()
    expect(nav_element.locator("a, button")).to_have_count(5)
    for control in nav_element.locator("a, button, .mode-switch").all():
        bounds = box(control)
        label = control.get_attribute("aria-label") or control.inner_text()
        a.record(label + " height", bounds["height"], abs(bounds["height"] - 32 * DESKTOP_SCALE) <= HALF_PIXEL)
        a.aligned(label + " vertical center", bounds["y"] + bounds["height"]/2, nav["y"] + nav["height"]/2)
    back = nav_element.locator(".back").evaluate("e=>[getComputedStyle(e).fontSize,getComputedStyle(e).fontWeight]")
    a.record("back link type", back, back == ["15px", "500"])
    help_width = box(nav_element.locator(".guide-button"))["width"]
    a.record("help width", help_width, abs(help_width - 32 * DESKTOP_SCALE) <= HALF_PIXEL)
    radius = nav_element.locator(".guide-button").evaluate("e=>getComputedStyle(e).borderRadius")
    a.record("help radius", radius, radius == "50%")
    crests = p.locator(".scoreboard .crest-well").evaluate_all("xs=>xs.map(e=>[e.offsetWidth,e.offsetHeight])")
    a.record("crest boxes", crests, crests == [[24,24], [24,24]])
    names = p.locator(".scoreboard .club-name").evaluate_all(
        "xs => xs.map(e => [getComputedStyle(e).fontSize, getComputedStyle(e).fontWeight])"
    )
    a.record("club names", names, names == [["16px", "500"]] * 2)
    score = p.locator(".score-box").evaluate(
        "e => { const s = getComputedStyle(e); return [s.fontSize,s.fontVariantNumeric,s.fontWeight,parseFloat(s.letterSpacing)]; }"
    )
    a.record("score type", score, score[:3] == ["20px", "tabular-nums", "600"] and score[3] < 0)
    divider = p.locator(".scoreboard").evaluate("e=>getComputedStyle(e).boxShadow")
    a.record("match bar has one divider", divider, divider.count("inset") == 1)
    a.record("match bar height", bar["height"], 56 * DESKTOP_SCALE - HALF_PIXEL <= bar["height"] <= 64 * DESKTOP_SCALE + HALF_PIXEL)
    stats = box(p.locator(".match-stats"))
    a.record("stats top", stats["y"], abs(stats["y"] - 128 * DESKTOP_SCALE) <= HALF_PIXEL)
    a.token_gap("stats to pitches", grid["y"] - stats["y"] - stats["height"])
    rails = [grid["x"], grid["x"] + grid["width"]]
    a.record("grid left and right", rails, abs(rails[0] - (a.width - rails[1])) <= HALF_PIXEL)
    a.aligned("page left rails", grid["x"], timeline["x"], metrics["x"], nav["x"], bar["x"])
    a.aligned("page right rails", *(b["x"] + b["width"] for b in (nav, bar, grid, timeline, metrics)))
    a.token_gap("scoreboard to stats", stats["y"] - bar["y"] - bar["height"])
    a.token_gap("timeline to metrics", metrics["y"] - timeline["y"] - timeline["height"])
    a.record("timeline height", timeline["height"], timeline["height"] < 372 * DESKTOP_SCALE)
    if count == 1:
        slot, pitch = box(p.locator(".compare-empty")), box(cards.first)
        a.aligned("empty slot and pitch top", slot["y"], pitch["y"])
        a.record("pitch and placeholder heights", [pitch["height"], slot["height"]], abs(slot["height"] - pitch["height"]) <= HALF_PIXEL)
        invite = box(p.locator(".comparison-invite"))
        a.aligned("centered recommendation", slot["y"] + slot["height"]/2, invite["y"] + invite["height"]/2)
    if count == 2:
        first, second = [box(c) for c in cards.all()]
        a.aligned("pitch top edges", first["y"], second["y"])
        a.aligned("pitch widths", first["width"], second["width"])
        a.token_gap("between pitches", second["x"] - first["x"] - first["width"])

    for index, card in enumerate(cards.all()):
        outer = box(card)
        head = box(card.locator(".panel-head"))
        canvas = box(card.locator("canvas.pitch"))
        legend = card.locator(".legend")
        expect(legend).to_have_count(1)
        key = box(legend)
        height = p.viewport_size["height"]
        if a.width in (1440, 1512):
            a.record(f"pitch {index + 1} bottom / viewport", [outer["y"] + outer["height"], height],
                     outer["y"] >= 0 and outer["y"] + outer["height"] <= height + HALF_PIXEL)
        resolution = card.locator("canvas.pitch").evaluate("""c => {
          const r = c.getBoundingClientRect();
          return [c.width, c.height, r.width, r.height, Math.min(2, devicePixelRatio)];
        }""")
        a.record(f"pitch {index + 1} backing / rendered", resolution,
                 all(resolution[i] >= resolution[i+2] * resolution[4] - 1 for i in range(2)))
        a.aligned(f"pitch {index + 1} left rails", head["x"], canvas["x"], key["x"])
        left = canvas["x"] - outer["x"]
        right = outer["x"] + outer["width"] - canvas["x"] - canvas["width"]
        a.token_gap(f"pitch {index + 1} inset", left, (16, 24))
        a.aligned(f"pitch {index + 1} balanced padding", left, right)
        expected = outer["width"] - 2 * min((16 * DESKTOP_SCALE, 24 * DESKTOP_SCALE), key=lambda n: abs(left - n))
        a.record(
            f"pitch {index + 1} canvas / available",
            [canvas["width"], expected],
            abs(canvas["width"] - expected) <= 1,
        )
        a.token_gap(f"pitch {index + 1} field to legend", key["y"] - canvas["y"] - canvas["height"])
        a.record(
            f"pitch {index + 1} collapsible",
            card.locator(
                ".pitch-disclosure > div > .surface-head button[aria-expanded=true]"
            ).count(),
            card.locator(
                ".pitch-disclosure > div > .surface-head button[aria-expanded=true]"
            ).count()
            == 1,
        )
        for word in ("Defense", "Midfield", "Attack", "Keeper", "Carrier", "Ball"):
            expect(legend).to_contain_text(word)

    title = p.locator(".studio-time .card-title").first
    rail = p.locator(".studio-time .lane-rail").first
    a.aligned("timeline title and lane", box(title)["x"], box(rail)["x"])
    expect(p.locator(".metric-cell .metric-plot svg")).to_have_count(3 if "simple" in a.state else 4)


def check_stat_tracks(a, rows, pitch_colors):
    # Use the source precision (xG is rounded only for display).
    fixture = Path(__file__).resolve().parents[2] / "data/processed/stats/idsse-J03WMX.json"
    values = {row["stat"]: row["values"] for row in json.loads(fixture.read_text())["rows"]}
    assert len(values) == rows.count()
    for row in rows.all():
        stat = row.get_attribute("data-stat")
        pair = values[stat]
        reference = 100 if stat in ("possession", "accuracy") else max(pair) or 1
        tracks = row.locator(".stat-track")
        expect(tracks).to_have_count(2)
        boxes = [box(track) for track in tracks.all()]
        a.aligned(stat + " equal tracks", *(r["width"] for r in boxes))
        a.aligned(stat + " track baseline", *(r["y"] for r in boxes))
        middle = box(row)["x"] + box(row)["width"] / 2
        a.aligned(stat + " mirrored tracks", middle - boxes[0]["x"] - boxes[0]["width"], boxes[1]["x"] - middle)
        label = box(row.locator("[aria-description]").first)
        a.aligned(stat + " label center", middle, label["x"] + label["width"] / 2)
        ends = row.locator(".stat-number").evaluate_all("""xs => xs.map(e => {
            const range = document.createRange();
            range.selectNodeContents(e);
            const r = range.getBoundingClientRect();
            return [r.left, r.right];
        })""")
        edge = box(row)
        a.aligned(stat + " home value at outer edge", ends[0][0], edge["x"])
        a.aligned(stat + " away value at outer edge", ends[1][1], edge["x"] + edge["width"])
        for side, track in enumerate(tracks.all()):
            fill = track.locator("i")
            # A valid zero has a zero-width rectangle; Playwright bounding_box()
            # can omit it, while getBoundingClientRect reports the anchored edge.
            rect = fill.evaluate("e=>e.getBoundingClientRect().toJSON()")
            bounds = boxes[side]
            origin = bounds["x"] if side else bounds["x"] + bounds["width"]
            a.aligned(f"{stat} side {side} inner origin", rect["left"] if side else rect["right"], origin)
            a.aligned(f"{stat} side {side} length", rect["width"], bounds["width"] * pair[side] / reference)
            color = fill.evaluate("e=>getComputedStyle(e).backgroundColor")
            a.record(f"{stat} side {side} pitch color", color, color == pitch_colors[side])
            background = track.evaluate("e=>getComputedStyle(e).backgroundColor")
            a.record(f"{stat} side {side} track color", background, background not in ("transparent", "rgba(0, 0, 0, 0)", color))


def audit_guide(a):
    p = a.page
    for step in range(1, 6):
        panel = p.locator(".tutorial-panel")
        expect(panel).to_be_visible()
        a.snapshot(f"guide-{step}")
        b = box(panel)
        height = p.evaluate("innerHeight")
        margin = min(b["x"], b["y"], a.width - b["x"] - b["width"], height - b["y"] - b["height"])
        a.record("minimum viewport inset", round(margin, 3), margin >= 16 - HALF_PIXEL)
        intercepted = panel.get_by_role("button").evaluate_all("""buttons => buttons.filter(b => {
            const r = b.getBoundingClientRect();
            return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }).map(b => b.textContent.trim())""")
        a.record("intercepted buttons", intercepted, not intercepted)
        # Exercise pointer interaction on the step that the old scoreboard covered.
        if step == 3:
            panel.get_by_role("button", name="Back", exact=True).click()
            expect(panel).to_contain_text("2 / 5")
            panel.get_by_role("button", name="Next", exact=True).click()
            expect(panel).to_contain_text("3 / 5")
        panel.get_by_role("button", name="Done" if step == 5 else "Next", exact=True).click()


def audit_width(browser, width, height, url, folder):
    # The MacBook-sized case also exercises Retina canvas backing stores.
    page = browser.new_page(viewport={"width": width, "height": height},
                            device_scale_factor=2 if width == 1512 else 1,
                            reduced_motion="reduce")
    errors = []
    font_responses = []
    def record_font(response):
        path = urlsplit(response.url).path
        if path.endswith(".woff2") and "inter-latin" in path:
            font_responses.append([path, response.status])
    page.on("response", record_font)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    a = Audit(page, width, folder)
    page.goto(url, wait_until="networkidle")
    intro = page.locator(".stories-card")
    toggle = intro.get_by_role("button", name="About Phase Line", exact=True)
    expect(toggle).to_have_attribute("aria-expanded", "true")
    a.snapshot("home-expanded")
    directory = page.locator(".directory-section")
    check_directory_headings(a)
    a.aligned("intro and directory", box(intro)["x"], box(directory)["x"])
    a.token_gap("intro to directory", box(directory)["y"] - box(intro)["y"] - box(intro)["height"])
    a.record(
        "nested directory card",
        directory.locator(".team-list .surface").count(),
        not directory.locator(".surface").count(),
    )
    header = intro.locator(".surface-head")
    icon = header.locator(".disclosure-icon")
    trigger, arrow = box(toggle), box(icon)
    a.aligned(
        "chevron vertical center", trigger["y"] + trigger["height"] / 2, arrow["y"] + arrow["height"] / 2
    )
    a.token_gap(
        "chevron trailing inset", trigger["x"] + trigger["width"] - arrow["x"] - arrow["width"], (8, 16, 24)
    )
    close = box(intro.get_by_role("button", name="Close stories for this visit"))
    a.record(
        "dismiss extent",
        [close["width"], close["height"]],
        all(28 * DESKTOP_SCALE <= v <= 32 * DESKTOP_SCALE for v in [close["width"], close["height"]]),
    )
    free = close["x"] - trigger["x"] - trigger["width"]
    a.record(
        "space between disclosure target and dismiss", round(free, 3), -HALF_PIXEL <= free <= 8 * DESKTOP_SCALE + HALF_PIXEL
    )
    a.aligned("header and disclosure leading edge", box(header)["x"], trigger["x"])
    team_list = page.locator(".team-list")
    overflow = team_list.evaluate("e => e.scrollHeight - e.clientHeight")
    a.record("directory overflow", overflow, overflow <= 1)
    # Confirm that the motion preference changes the real disclosure animation.
    reveal = intro.locator(".ui-reveal")
    assert reveal.evaluate("e => getComputedStyle(e).animationName") == "none"
    page.emulate_media(reduced_motion="no-preference")
    duration = reveal.evaluate("e => parseFloat(getComputedStyle(e).animationDuration)")
    assert duration > 0
    page.emulate_media(reduced_motion="reduce")
    toggle.press("Enter")
    expect(toggle).to_have_attribute("aria-expanded", "false")
    a.snapshot("home-collapsed")
    intro_height = box(intro)["height"]
    a.record("intro height", intro_height, intro_height <= 56 * DESKTOP_SCALE)
    toggle.press("Space")
    page.get_by_role("button", name="FC Bayern München", exact=True).click()
    a.snapshot("home-team", page.locator(".fixtures"))
    check_directory_headings(a)
    page.get_by_role("button", name="Deep dive").click()
    audit_guide(a)
    def trigger(name):
        return page.get_by_role("button", name=name, exact=True)
    stats = page.locator(".match-stats")
    rows = stats.locator(".stat-row[data-stat]")
    expect(rows).to_have_count(9)
    expect(trigger("Match stats")).to_have_attribute("aria-expanded","true")
    for name in ("Pitch A", "Timeline", "Shape metrics", "Display settings"):
        expect(trigger(name)).to_have_attribute("aria-expanded","false")
    page.evaluate("scrollTo(0,0)")
    a.snapshot("simple-stats-expanded")
    card, grid = box(stats), box(page.locator(".pitch-grid"))
    a.aligned("stats left",card["x"],grid["x"])
    a.aligned("stats right",card["x"]+card["width"],grid["x"]+grid["width"])
    boxes = [box(row) for row in rows.all()]
    for first, second in zip(boxes,boxes[1:]):
        a.token_gap("stat row gap",second["y"]-first["y"]-first["height"],(8,))
    trigger("Pitch A").click()
    expect(page.locator("canvas.pitch")).to_have_count(1)
    page.locator(".pitch-grid").evaluate("e => scrollTo(0, scrollY + e.getBoundingClientRect().top - 128)")
    a.snapshot("simple-stats-pitch-open")
    pitch_inks = page.locator(".pitch-card :is(.team-key .clip-letter,.opponent-key i)").evaluate_all(
        "els=>els.map(e=>getComputedStyle(e).getPropertyValue('--team-ink').trim())")
    expected_colors = page.evaluate("inks=>inks.reverse().map(color=>{const e=document.createElement('i');e.style.color=color;return e.style.color})",pitch_inks)
    assert len(expected_colors) == 2
    check_stat_tracks(a, rows, expected_colors)
    stat_label = rows.first.locator("[aria-description]").first
    stat_label.hover()
    tooltip = page.locator(".ui-tooltip")
    expect(tooltip).to_be_visible()
    page.evaluate(FRAME)
    tip, anchor = box(tooltip), box(stat_label)
    a.record("stats tooltip scale", tooltip.evaluate("e=>e.currentCSSZoom"), tooltip.evaluate("e=>e.currentCSSZoom") == DESKTOP_SCALE)
    a.record("stats tooltip horizontal overlap", [tip, anchor], tip["x"] < anchor["x"] + anchor["width"] and tip["x"] + tip["width"] > anchor["x"])
    a.record("stats tooltip near label", [tip, anchor], min(abs(tip["y"]+tip["height"]-anchor["y"]), abs(anchor["y"]+anchor["height"]-tip["y"])) <= 16)
    a.record("stats tooltip inside viewport", tip, 0 <= tip["x"] <= width-tip["width"]+HALF_PIXEL and 0 <= tip["y"] <= height-tip["height"]+HALF_PIXEL)
    page.keyboard.press("Escape")
    mode(page,"Pro")
    page.evaluate("scrollTo(0,0)")
    expect(trigger("Match stats")).to_have_attribute("aria-expanded","false")
    for name in ("Pitch A", "Timeline", "Shape metrics", "Display settings"):
        expect(trigger(name)).to_have_attribute("aria-expanded", "true")
    a.snapshot("pro-stats-collapsed")
    a.aligned("collapsed disclosure height",box(stats)["height"],box(trigger("Timeline"))["height"])
    page.evaluate("""() => {window.statsShifts=[]; new PerformanceObserver(l=>{
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.statsShifts.push(e.value)
    }).observe({type:'layout-shift'})}""")
    masthead = box(page.locator(".scoreboard"))
    trigger("Match stats").click()
    page.evaluate("scrollTo(0,0)")
    a.snapshot("pro-stats-expanded")
    check_stat_tracks(a, rows, expected_colors)
    page.wait_for_timeout(550)
    a.aligned("scoreboard stays fixed on disclosure",masthead["y"],box(page.locator(".scoreboard"))["y"])
    shift = page.evaluate("window.statsShifts.reduce((sum,n)=>sum+n,0)")
    a.record("unexpected layout shift on disclosure",shift,shift == 0)
    mode(page,"Simple")
    expect(trigger("Match stats")).to_have_attribute("aria-expanded","true")
    for name in ("Pitch A", "Timeline", "Shape metrics", "Display settings"):
        expect(trigger(name)).to_have_attribute("aria-expanded", "false")
    trigger("Match stats").click()
    trigger("Pitch A").click()
    trigger("Timeline").click()
    trigger("Shape metrics").click()
    page.evaluate("scrollTo(0,0)")
    a.snapshot("simple-single")
    check_workspace(a, 1)
    initial_grid = box(page.locator(".pitch-grid"))
    page.get_by_role("button", name="+ Add comparison").click()
    trigger("Pitch B").click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    page.evaluate("scrollTo(0,0)")
    a.snapshot("simple-pair")
    a.aligned("grid height after adding B", initial_grid["height"], box(page.locator(".pitch-grid"))["height"])
    check_workspace(a, 2)
    a.snapshot("simple-metrics", page.locator("#metrics"))
    mode(page, "Pro")
    page.get_by_role("button", name="Remove pitch B").click()
    page.get_by_role("button", name="+ Add comparison").click()
    dialog = page.get_by_role("dialog", name="Compare clips")
    expect(dialog).to_be_visible()
    a.snapshot("compare-suggestions")
    opacity = page.locator(".comparison-invite").evaluate("e=>getComputedStyle(e).opacity")
    a.record("invitation hidden beneath modal", opacity, opacity == "0")
    recommendations = dialog.locator(".suggestion-list .pick-row")
    assert recommendations.count() > 0
    for row in recommendations.all():
        expect(row).to_have_role("button")
        expect(row.locator(".directory-mark")).to_be_visible()
        expect(row.locator(".clip-reason")).to_be_visible()
    dw = box(dialog)["width"]
    a.record("dialog width", dw, 640 * DESKTOP_SCALE <= dw <= 720 * DESKTOP_SCALE)
    close = dialog.get_by_role("button", name="Close clip browser")
    ring = close.evaluate("e => e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none'")
    a.record("close focus ring on pointer open", ring, not ring)
    title = dialog.get_by_role("heading", name="Compare clips", exact=True)
    group = dialog.get_by_role("heading", name="Same match", exact=True)
    a.aligned("dialog title and content", box(title)["x"], box(group)["x"])
    dialog.get_by_role("button", name="Browse all matches").click()
    a.snapshot("compare-browse")
    filter_box = box(dialog.locator(".catalog-tools"))
    a.token_gap("filters to result count", box(dialog.get_by_role("status"))["y"] - filter_box["y"] - filter_box["height"], (16,))
    filters = dialog.locator(".catalog-filters [role=combobox], .catalog-filters select:visible")
    expect(filters).to_have_count(3)
    for control in filters.all():
        styled = control.evaluate(
            "e => e.tagName !== 'SELECT' || getComputedStyle(e).appearance === 'base-select'"
        )
        a.record("styled filter " + str(control.get_attribute("aria-label")), styled, styled)
    text = dialog.inner_text()
    a.record("incorrect singular", re.findall(r"\b1 clips\b", text), not re.search(r"\b1 clips\b", text))
    empty = dialog.locator(".fixture-choice > button").filter(has_text=re.compile(r"\b0 clips\b"))
    for row in empty.all():
        expect(row).to_be_disabled()
    dialog.get_by_role("tab", name="Recommended", exact=True).click()
    dialog.locator(".pick-row").first.click()
    expect(page.locator("canvas.pitch")).to_have_count(2)
    page.evaluate("scrollTo(0,0)")
    a.snapshot("pro-pair")
    check_workspace(a, 2)
    pitch = page.locator(".pitch-card").first
    timeline_y = box(page.locator(".studio-time"))["y"]
    trim = pitch.get_by_role("button", name="Clip boundaries")
    trim.click()
    expect(trim).to_have_attribute("aria-expanded", "true")
    legend = box(pitch.locator(".pitch-legend"))
    a.snapshot("pro-clip-boundaries", pitch.locator(".pitch-inspection"))
    handles = pitch.locator(".trim-control input[type=range]")
    expect(handles).to_have_count(2)
    a.aligned("timeline with boundaries open", box(page.locator(".studio-time"))["y"] + page.evaluate("scrollY"), timeline_y)
    for handle in handles.all():
        bounds = box(handle)
        assert bounds["y"] >= legend["y"] + legend["height"]
        expect(handle).to_be_in_viewport()
        handle.click(trial=True)
    trim.click()
    a.aligned("timeline after editing boundaries", box(page.locator(".studio-time"))["y"] + page.evaluate("scrollY"), timeline_y)
    timeline = page.locator(".studio-time")
    toggle = timeline.locator(".transport-toggle")
    expect(toggle).to_have_count(1)
    expect(toggle).to_have_accessible_name("Play")
    expect(timeline.locator(".lane-meta .directory-mark img")).to_have_count(2)
    timeline.get_by_label("Shared time").fill("0.5")
    expect(timeline.locator(".playhead-label")).to_have_text("15.0 s")
    a.snapshot("pro-timeline", timeline)
    ticks = timeline.locator(".axis-labels > span")
    for tick in ticks.all():
        assert tick.evaluate("e=>parseFloat(getComputedStyle(e).fontSize) * e.currentCSSZoom >= 10.99")
        expect(tick).to_have_css("font-variant-numeric", "tabular-nums")
        tick_height, axis_height = box(tick)["height"], box(timeline.locator(".axis-labels"))["height"]
        a.record("axis reserves tick height", [tick_height, axis_height], tick_height <= axis_height + HALF_PIXEL)
    label = box(timeline.locator(".playhead-label"))
    for lane in timeline.locator(".lane").all():
        rail, cursor = box(lane.locator(".lane-rail")), box(lane.locator(".cursor-mark"))
        a.aligned("playhead center " + lane.get_attribute("data-side"), cursor["x"] + cursor["width"]/2, rail["x"] + rail["width"]/2, label["x"] + label["width"]/2)
        assert rail["height"] == cursor["height"]
        colors = lane.evaluate("""lane => {
          const ctx = document.createElement('canvas').getContext('2d');
          function rgb(selector, property) {
            ctx.fillStyle = getComputedStyle(lane.querySelector(selector))[property];
            ctx.fillRect(0,0,1,1);
            return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);
          }
          return [rgb('.profile-fill','fill'),rgb('.profile-stroke','stroke')];
        }""")
        fill, stroke = colors
        # Both audited lanes use Bayern's resolved blue. Test the painted result.
        a.record("progression RGB " + lane.get_attribute("data-side"), colors, max(fill)-min(fill)>50 and sum(fill)>sum(stroke))
    timeline.get_by_label("Shared time").fill("0")
    event_marks = page.locator(".lane .lane-mark:not(.event-turn)")
    mark_insets = event_marks.evaluate_all("xs=>[...new Set(xs.map(e=>getComputedStyle(e).bottom))]")
    a.record("event marker inset", mark_insets, mark_insets == ["4px"])
    a.snapshot("pro-metrics", page.locator("#metrics"))
    settings = page.locator(".display-card")
    if (
        settings.get_by_role("button", name="Display settings", exact=True).get_attribute("aria-expanded")
        == "false"
    ):
        settings.get_by_role("button", name="Display settings", exact=True).click()
    groups = settings.locator(".settings-section .surface-head button[aria-expanded]")
    assert groups.count() >= 4
    for trigger in groups.all():
        if trigger.get_attribute("aria-expanded") == "false":
            trigger.click()
    a.snapshot("pro-settings-expanded", settings.get_by_role("button", name="Exposure", exact=True))
    surfaces = settings.locator(".settings-section")
    expect(surfaces).to_have_count(7)
    for surface in surfaces.all():
        style = surface.evaluate("e=>{const s=getComputedStyle(e); return [s.borderRadius,s.padding,s.backgroundColor]}")
        a.record(surface.get_attribute("aria-label") + " surface", style,
                 style[:2] == ["10px","16px"] and style[2] not in ("transparent","rgba(0, 0, 0, 0)","rgb(255, 255, 255)"))
    for column in settings.locator(".setting-column, .settings-selector").all():
        columns = column.locator(".setting-control:visible").evaluate_all("""cells => cells.map(cell => {
            const input = cell.querySelector('button,select,input,[role="combobox"]');
            return [cell.getBoundingClientRect().left, input.getBoundingClientRect().left];
        })""")
        if columns:
            a.aligned("settings rail at " + str(round(columns[0][0],1)), *(x for pair in columns for x in pair))
    sliders = settings.locator("input[type=range]:visible").evaluate_all("xs=>xs.map(e=>e.getBoundingClientRect().width)")
    a.aligned("slider width spread", *sliders)
    rows = settings.locator(".setting-row:visible")
    widths = rows.evaluate_all("xs=>xs.map(e=>e.getBoundingClientRect().width)")
    a.record("maximum settings row width", max(widths), max(widths) <= 560 * DESKTOP_SCALE + HALF_PIXEL)
    heights = rows.evaluate_all("xs => xs.map(e=>e.getBoundingClientRect().height)")
    a.record(
        "settings row heights",
        sorted(set(heights)),
        bool(heights) and all(abs(h - 40 * DESKTOP_SCALE) <= HALF_PIXEL for h in heights),
    )
    settings.get_by_role("button", name="Display settings", exact=True).click()
    page.get_by_role("button", name="Timeline", exact=True).click()
    page.get_by_role("button", name="Shape metrics", exact=True).click()
    a.snapshot("pro-settings-collapsed", settings)
    for section in (page.locator(".studio-time"), page.locator("#metrics"), settings):
        height = box(section)["height"]
        a.record("collapsed " + section.get_attribute("aria-label"), height, height <= 56 * DESKTOP_SCALE)
    page.get_by_label("Inspect player A", exact=True).select_option(index=1)
    player = page.get_by_role("dialog")
    expect(player.get_by_text("Distance", exact=True)).to_be_visible()
    a.snapshot("player-card")
    expect(player.get_by_role("button", name="Matches", exact=True)).to_have_count(0)
    picker = page.get_by_label("Inspect player A", exact=True)
    expect(picker.locator("option:checked")).to_contain_text(player.get_by_role("heading").first.inner_text())
    cell = player.locator(".card-measures dd").first
    families = [part.evaluate("e=>getComputedStyle(e).fontFamily") for part in (page.locator("body"), cell)]
    a.record("body and data-cell font families", families, all(f.split(",")[0].strip() == "Inter" for f in families))
    a.record("Inter font responses", font_responses, any(status == 200 for _,status in font_responses))
    # Inspect the glyphs Chrome actually painted. A computed stack alone can hide a fallback.
    cdp = page.context.new_cdp_session(page)
    cdp.send("DOM.enable")
    cdp.send("CSS.enable")
    root = cdp.send("DOM.getDocument")["root"]["nodeId"]
    node = cdp.send("DOM.querySelector", {"nodeId":root, "selector":".card-measures dd"})["nodeId"]
    fonts = cdp.send("CSS.getPlatformFontsForNode", {"nodeId":node})["fonts"]
    painted = [f["familyName"] for f in fonts if f["isCustomFont"] and f["glyphCount"] > 0]
    a.record("rendered data-cell fonts", painted, any("Inter" in name for name in painted))
    cdp.detach()
    picker.select_option(label="Clear selection")
    expect(player).to_have_count(0)
    expect(picker).to_have_value("")
    a.record("console errors", errors, not errors)
    page.close()
    return a


def main(url):
    target = os.environ.get("PHASE_LINE_SCREENSHOTS")
    folder = Path(target) if target else None
    if folder:
        folder.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = launch_browser(p)
        results = [audit_width(browser, w, h, url, folder) for w, h in VIEWPORTS]
        browser.close()
    if folder:
        (folder / "measurements.json").write_text(json.dumps({a.width: a.states for a in results}, indent=2))
    for a in results:
        print(f"{a.width}px · {len(a.states)} states · {len(a.failures)} violations")
        for key in (
            "back row height",
            "match bar height",
            "stats top",
            "pitch 1 canvas / available",
            "pitch 1 backing / rendered",
            "timeline height",
            "timeline title and lane",
        ):
            print(f"  {key}: {a.states['pro-pair'][key]}")
    failures = list(dict.fromkeys(error for a in results for error in a.failures))
    assert not failures, "\n" + "\n".join(failures)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/")
