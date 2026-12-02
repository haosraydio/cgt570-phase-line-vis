"""Check growing trails on both production pitches and measure late-clip playback."""
import statistics
import sys

from playwright.sync_api import expect, sync_playwright

from browser import analysis_url, launch_browser


def check(page, recovery):
    expect(page.locator("canvas.pitch")).to_have_count(2)
    label = lambda name: page.get_by_label(name, exact=True)
    slider = label("Shared time")
    players, ball = label("Player trajectories"), label("Ball trajectory")
    expect(players).to_be_checked()
    expect(ball).to_be_checked()
    expect(label("Selected players only")).not_to_be_checked()

    def pixels():
        return page.locator("canvas.pitch").evaluate_all(
            """async (canvases) => {
              // Canvas layers redraw in React effects after the control value changes.
              await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              return canvases.map(canvas => canvas.toDataURL());
            }"""
        )

    slider.press("Home")
    start = pixels()
    players.uncheck()
    ball.uncheck()
    assert pixels() == start, "Trails must be empty at the window start"
    slider.fill("9" if recovery else "70")
    bare = pixels()
    players.check()
    team = pixels()
    ball.check()
    both = pixels()
    assert len(bare) == 2
    for before, after_players, after_ball in zip(bare, team, both):
        assert len({before, after_players, after_ball}) == 3
    slider.press("End")
    slider.press("Home")
    assert pixels() == start
    slider.fill("9" if recovery else "70")
    assert pixels() == both, "Seeking must reconstruct the same trail endpoints and fade"

    # Keep the same selected players when comparing layers so marker focus is constant.
    team_heat = label("Team heatmaps")
    player_heat = label("Selected player heatmaps")
    player_heat.check()
    slider.press("Home")
    team_heat.check()
    heat_start = pixels()
    team_heat.uncheck()
    player_heat.uncheck()
    assert pixels() == heat_start, "Heatmaps must be empty at the window start"
    slider.fill("9" if recovery else "70")
    no_heat = pixels()
    player_heat.check()
    player_only = pixels()
    team_heat.check()
    combined = pixels()
    assert all(len({a, b, c}) == 3 for a, b, c in zip(no_heat, player_only, combined))
    slider.press("End")
    slider.fill("9" if recovery else "70")
    assert pixels() == combined, "Rewinding must remove all later heat"
    slider.press("Home")
    assert pixels() == heat_start
    slider.fill("9" if recovery else "70")

    # Isolate density so moving markers or paths cannot mask a full-window heatmap.
    mode = label("Exposure mode")
    original_mode = mode.input_value()
    mode.select_option("current")
    moving_layers = [label(name) for name in (
        "Formation lines", "Players", "Ball", "Player trajectories", "Ball trajectory"
    )]
    for layer in moving_layers:
        layer.uncheck()
    mid_heat = pixels()
    slider.press("End")
    assert all(a != b for a, b in zip(pixels(), mid_heat)), "Density must keep accumulating"
    slider.fill("9" if recovery else "70")
    assert pixels() == mid_heat
    for layer in moving_layers:
        layer.check()
    mode.select_option(original_mode)

    page.evaluate("""() => {
      window.draws = [];
      window.baseLayer = null;
      const pitch = document.querySelector('canvas.pitch');
      const ctx = pitch.getContext('2d');
      const original = ctx.drawImage.bind(ctx);
      ctx.drawImage = (...args) => {
        if (args[0] === window.baseLayer || !window.baseLayer) {
          window.baseLayer = args[0];
          window.draws.push(performance.now());
        }
        return original(...args);
      };
    }""")
    page.get_by_role("button", name="Play", exact=True).click()
    page.wait_for_timeout(2100)
    page.get_by_role("button", name="Pause", exact=True).click()
    draws = page.evaluate("window.draws")
    moving = [b - a for a, b in zip(draws, draws[1:]) if b - a > 4]
    assert len(moving) > 70, "Playback dropped below interactive frame rates"
    print(f"{'Recovery' if recovery else 'Phase'}: trail and heatmap layers, empty start and rewind passed; "
          f"{1000 / statistics.mean(moving):.1f} draws/s, median {statistics.median(moving):.1f} ms",
          flush=True)
    team_heat.uncheck()
    player_heat.uncheck()


if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/"
    with sync_playwright() as pw:
        browser = launch_browser(pw)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.goto(analysis_url(url), wait_until="networkidle")
        page.get_by_role("button", name="Skip", exact=True).click()
        expect(page.locator("canvas.pitch")).to_have_count(2)
        check(page, False)
        page.get_by_label("Align", exact=True).select_option("recovery")
        expect(page.locator(".recovery-anchor")).to_have_count(2)
        check(page, True)
        browser.close()
