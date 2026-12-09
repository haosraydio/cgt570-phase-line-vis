"""Measure the rendered Phase Line UI at desktop widths.

Run against a production preview or the classroom site. Set PHASE_LINE_SCREENSHOTS
to save each audited state and a JSON file of measured values. Values are CSS px.
"""

import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

from browser import launch_browser

WIDTHS = (1280, 1440)
SPACES = (4, 8, 16, 24, 32, 48)
HALF_PIXEL = 0.5

# Inventory painted UI, including content below the fold. Native select mirrors
# and closed disclosures have no painted UI. SVG paths encode data in user units.
INVENTORY = r"""() => {
  const sizes = new Set(), weights = new Set(), radii = new Set(), gaps = new Set();
  const issues = new Map(), styles = new Set(), typeCounts = {};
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
      if (![12,13,14,16,20,24,32].includes(parseFloat(cs.fontSize))) flag(e,'font-size',cs.fontSize);
      if (!['400','500','600'].includes(cs.fontWeight)) flag(e,'font-weight',cs.fontWeight);
      const leading = {12:16,13:20,14:20,16:24,20:24,24:32,32:36};
      if (parseFloat(cs.lineHeight) !== leading[parseFloat(cs.fontSize)]) flag(e,'line-height', cs.lineHeight);
      if (!/Inter|Geist|JetBrains Mono/i.test(cs.fontFamily)) flag(e,'font-family',cs.fontFamily);
      if (/\d/.test([...e.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n=>n.textContent).join('')) &&
          !cs.fontVariantNumeric.includes('tabular-nums')) flag(e,'font-variant-numeric',cs.fontVariantNumeric);
    }
    for (const k of ['borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius']) {
      const val = cs[k];
      if (val === '0px') continue; // square edges, axes, separators
      const pill = val === '50%' || (val.endsWith('px') && parseFloat(val) >= Math.min(r.width,r.height)/2);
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
  const stacks = '.entry,.studio,.directory-section,.comparison-invite,.setting-sections';
  const columns = '.story-grid,.match-browser,.pitch-grid,.metric-grid';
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
      if (![4,8,16,24,32,48].some(n => Math.abs(n-px)<=.5)) flag(group,'sibling-gap',px);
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
      if ((sameRow && Math.round(next.left-prev.right) === 3) ||
          (sameColumn && Math.round(next.top-prev.bottom) === 3)) flag(parent,'sibling-gap',3);
    }
  }
  return {sizes:[...sizes],typeCounts,weights:[...weights],radii:[...radii],gaps:[...gaps],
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
        self.record(label, round(gap, 3), any(abs(gap - x) <= HALF_PIXEL for x in allowed))

    def snapshot(self, name, target=None):
        self.state = name
        self.page.evaluate(FRAME)
        self.page.evaluate("document.fonts.ready")
        data = self.page.evaluate(INVENTORY)
        self.states[name] = data
        self.failures.extend(f"{self.width} / {name} / {error}" for error in data["issues"])
        width = self.page.evaluate("document.documentElement.scrollWidth")
        self.record("page width", width, width <= self.width)
        if self.folder:
            if target is not None:
                target.scroll_into_view_if_needed()
            self.page.screenshot(path=str(self.folder / f"{name}-{self.width}.png"), animations="disabled")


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
    a.record("back row height", nav["height"], abs(nav["height"] - 48) <= 1)
    nav_element = p.get_by_role("navigation", name="Analysis navigation")
    expect(nav_element.get_by_role("link", name="Phase Line home")).to_be_visible()
    expect(nav_element.locator("a, button")).to_have_count(5)
    for control in nav_element.locator("a, button, .mode-switch").all():
        bounds = box(control)
        label = control.get_attribute("aria-label") or control.inner_text()
        a.record(label + " height", bounds["height"], abs(bounds["height"] - 32) <= HALF_PIXEL)
        a.aligned(label + " vertical center", bounds["y"] + bounds["height"]/2, nav["y"] + nav["height"]/2)
    back = nav_element.locator(".back").evaluate("e=>[getComputedStyle(e).fontSize,getComputedStyle(e).fontWeight]")
    a.record("back link type", back, back == ["14px", "500"])
    help_width = box(nav_element.locator(".guide-button"))["width"]
    a.record("help width", help_width, abs(help_width - 32) <= HALF_PIXEL)
    radius = nav_element.locator(".guide-button").evaluate("e=>getComputedStyle(e).borderRadius")
    a.record("help radius", radius, radius == "50%")
    crests = p.locator(".scoreboard .crest-well").evaluate_all("xs=>xs.map(e=>[e.offsetWidth,e.offsetHeight])")
    a.record("crest boxes", crests, crests == [[24,24], [24,24]])
    names = p.locator(".scoreboard .club-name").evaluate_all(
        "xs => xs.map(e => [getComputedStyle(e).fontSize, getComputedStyle(e).fontWeight])"
    )
    a.record("club names", names, names == [["16px", "600"]] * 2)
    score = p.locator(".score-box").evaluate(
        "e => [getComputedStyle(e).fontSize, getComputedStyle(e).fontVariantNumeric]"
    )
    a.record("score type", score, score[0] == "20px" and "tabular-nums" in score[1])
    a.record("match bar height", bar["height"], 56 <= bar["height"] <= 64)
    a.record("pitches top", grid["y"], abs(grid["y"] - 128) <= HALF_PIXEL)
    rails = [grid["x"], grid["x"] + grid["width"]]
    expected_rails = [88, 1352] if a.width == 1440 else [32, 1248]
    a.record("grid left and right", rails, all(abs(x - y) <= HALF_PIXEL for x, y in zip(rails, expected_rails)))
    a.aligned("page left rails", grid["x"], timeline["x"], metrics["x"], nav["x"], bar["x"])
    a.aligned("page right rails", *(b["x"] + b["width"] for b in (nav, bar, grid, timeline, metrics)))
    a.token_gap("scoreboard to pitches", grid["y"] - bar["y"] - bar["height"])
    a.token_gap("timeline to metrics", metrics["y"] - timeline["y"] - timeline["height"])
    a.record("timeline height", timeline["height"], timeline["height"] < 372)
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
        a.aligned(f"pitch {index + 1} left rails", head["x"], canvas["x"], key["x"])
        left = canvas["x"] - outer["x"]
        right = outer["x"] + outer["width"] - canvas["x"] - canvas["width"]
        a.token_gap(f"pitch {index + 1} inset", left, (16, 24))
        a.aligned(f"pitch {index + 1} balanced padding", left, right)
        expected = outer["width"] - 2 * min((16, 24), key=lambda n: abs(left - n))
        a.record(
            f"pitch {index + 1} canvas / available",
            [canvas["width"], expected],
            abs(canvas["width"] - expected) <= 1,
        )
        a.token_gap(f"pitch {index + 1} field to legend", key["y"] - canvas["y"] - canvas["height"])
        a.record(
            f"pitch {index + 1} collapsible",
            card.locator(
                ":scope > .surface-head button[aria-expanded], :scope > [data-state] > .surface-head button[aria-expanded]"
            ).count(),
            card.locator(
                ":scope > .surface-head button[aria-expanded], :scope > [data-state] > .surface-head button[aria-expanded]"
            ).count()
            == 0,
        )
        for word in ("Defense", "Midfield", "Attack", "Keeper", "Carrier", "Ball"):
            expect(legend).to_contain_text(word)

    title = p.locator(".studio-time .card-title").first
    rail = p.locator(".studio-time .lane-rail").first
    a.aligned("timeline title and lane", box(title)["x"], box(rail)["x"])
    expect(p.locator(".metric-cell .metric-plot svg")).to_have_count(3 if "simple" in a.state else 4)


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


def audit_width(browser, width, url, folder):
    page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
    errors = []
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
        all(28 <= v <= 32 for v in [close["width"], close["height"]]),
    )
    free = close["x"] - trigger["x"] - trigger["width"]
    a.record(
        "space between disclosure target and dismiss", round(free, 3), -HALF_PIXEL <= free <= 8 + HALF_PIXEL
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
    height = box(intro)["height"]
    a.record("intro height", height, height <= 56)
    toggle.press("Space")
    page.get_by_role("button", name="FC Bayern München", exact=True).click()
    a.snapshot("home-team", page.locator(".fixtures"))
    check_directory_headings(a)
    page.get_by_role("button", name="Deep dive").click()
    expect(page.locator("canvas.pitch")).to_have_count(1)
    audit_guide(a)
    page.evaluate("scrollTo(0,0)")
    a.snapshot("simple-single")
    check_workspace(a, 1)
    initial_grid = box(page.locator(".pitch-grid"))
    page.get_by_role("button", name="+ Add comparison").click()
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
    dw = box(dialog)["width"]
    a.record("dialog width", dw, 640 <= dw <= 720)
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
    a.snapshot("pro-timeline", page.locator(".studio-time"))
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
    groups = settings.locator(".setting-sections .surface-head button[aria-expanded]")
    assert groups.count() >= 4
    for trigger in groups.all():
        if trigger.get_attribute("aria-expanded") == "false":
            trigger.click()
    a.snapshot("pro-settings-expanded", settings.get_by_role("button", name="Exposure", exact=True))
    rows = settings.locator(".setting-row:visible")
    widths = rows.evaluate_all("xs=>xs.map(e=>e.getBoundingClientRect().width)")
    a.record("maximum settings row width", max(widths), max(widths) <= 560 + HALF_PIXEL)
    heights = rows.evaluate_all("xs => xs.map(e=>e.getBoundingClientRect().height)")
    a.record(
        "settings row heights",
        sorted(set(heights)),
        bool(heights) and all(abs(h - 40) <= HALF_PIXEL for h in heights),
    )
    settings.get_by_role("button", name="Display settings", exact=True).click()
    page.get_by_role("button", name="Timeline", exact=True).click()
    page.get_by_role("button", name="Shape metrics", exact=True).click()
    a.snapshot("pro-settings-collapsed", settings)
    for section in (page.locator(".studio-time"), page.locator("#metrics"), settings):
        height = box(section)["height"]
        a.record("collapsed " + section.get_attribute("aria-label"), height, height <= 56)
    page.get_by_label("Inspect player A", exact=True).select_option(index=1)
    player = page.get_by_role("dialog")
    expect(player.get_by_text("Distance", exact=True)).to_be_visible()
    a.snapshot("player-card")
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
        results = [audit_width(browser, width, url, folder) for width in WIDTHS]
        browser.close()
    if folder:
        (folder / "measurements.json").write_text(json.dumps({a.width: a.states for a in results}, indent=2))
    for a in results:
        print(f"{a.width}px · {len(a.states)} states · {len(a.failures)} violations")
        for key in (
            "back row height",
            "match bar height",
            "pitches top",
            "pitch 1 canvas / available",
            "timeline height",
            "timeline title and lane",
        ):
            print(f"  {key}: {a.states['pro-pair'][key]}")
    failures = list(dict.fromkeys(error for a in results for error in a.failures))
    assert not failures, "\n" + "\n".join(failures)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/")
