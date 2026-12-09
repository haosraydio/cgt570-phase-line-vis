# Desktop pixel audit

The audit follows a classroom visit in a fresh Chrome context at 1280 × 900 and 1440 × 900 CSS pixels. It opens and closes About Phase Line by keyboard, chooses Bayern, tests every tutorial step, adds a second pitch in Simple, browses and chooses a clip in Pro, opens and closes the analysis panels, and inspects a player's measures. Each width covers 19 states, including separate views of the timeline and metric plots.

The test inventories computed font sizes, weights, line heights and families for painted text and form controls, tabular settings on numeric text, nonzero corner radii, and nonzero flex/grid gaps. Bounding boxes independently measure section and pitch alignment, true inter-card gutters, title-to-lane and canvas-to-legend alignment, field width, dialog width, and disclosure hit areas. For each guide step, the center of every guide button must hit that button through `document.elementFromPoint`. The test also clicks Back and Next at the mode switch, where the previous scoreboard intercepted input.

## Reproduce

With the production preview already running, run these commands from the repository root. The screenshot directory also receives the full per-state inventory in `measurements.json`. Omit the environment variable for a checks-only run. Use the classroom URL in place of the loopback URL to test the published release.

```sh
PHASE_LINE_SCREENSHOTS=/tmp/phase-line-pixel-audit \
  .venv/bin/python web/tests/pixel_audit.py http://127.0.0.1:4173/
```

## Baseline

Measured on the preceding classroom release in fresh desktop Chrome. Both clips used the shared Bayern analysis link, Pro mode and the default pitch layers.

| Measurement (CSS px) | 1280 wide | 1440 wide |
| --- | ---: | ---: |
| Collapsed intro | 120 | 123.59 |
| Back row / score bar | 64 / 140 | 64 / 140 |
| Distance from page top to pitch card | 228 | 228 |
| Card / canvas width | 584 / 358.39 | 608 / 392 |
| Canvas inset from card edge | 112.80 | 108 |
| Timeline height with two clips | 505.44 | 505.44 |
| Timeline title-to-lane horizontal drift | 17 | 17 |

## Redesigned production build

A fresh local production build passed all 38 state-and-viewport checks. The browser reported zero console and page errors. The following numbers come from the rendered controls and canvases.

| Measurement (CSS px) | 1280 wide | 1440 wide |
| --- | ---: | ---: |
| Collapsed intro / dismiss target | 48 / 32 | 48 / 32 |
| Back row / score bar | 40 / 64 | 40 / 64 |
| Distance from page top to pitch card | 128 | 128 |
| Pitch card / canvas / available content width | 600 / 568 / 568 | 624 / 592 / 592 |
| Card-to-canvas inset / gap between pitch cards | 16 / 16 | 16 / 16 |
| Canvas-to-legend vertical gap / leading-edge drift | 8 / 0 | 8 / 0 |
| Timeline height with two clips / title-to-lane drift | 312 / 0 | 312 / 0 |
| Compare dialog width / title-to-content drift | 688 / 0 | 688 / 0 |
| Expanded setting row / collapsed settings card | 40 / 40 | 40 / 40 |
| Tutorial minimum edge clearance, steps 1–5 | 16, 32, 16, 32, 16 | 16, 88, 16, 88, 16 |

The back row, match bar, pitch grid, timeline and metrics share both outside rails with 0 px drift. The Teams and match-list headings share their text baseline before and after team selection, with 0 px of drift. The team directory has 0 px of inner vertical overflow. The disclosure trigger meets the adjacent dismiss target with a 0 px gap. No tutorial button was obscured in any of the ten step-and-viewport combinations.

Across all states, Chrome reported seven text sizes (12, 13, 14, 16, 20, 24 and 32 px), three weights (400, 500 and 600), and 18 size/weight/line-height combinations. The supplied Round 2 audit recorded 25 combinations. Rounded UI used 6, 10, 12 px or a full pill. Positive computed flex/grid gaps were 4, 8, 16 or 24 px, and painted gutters between the measured major blocks were 8, 16 or 24 px.

## Classroom release

ChatGPT Sites version 13 passed all 38 checks in fresh, signed-out browser contexts. The live inventory and geometry matched the local production build at both widths, including every guide button hit test and all four metric charts. The console and page error logs were empty. [Classroom site](https://cgt570-phase-line.raydiohaus.chatgpt.site/) · [Per-state measurements](figures/round3/measurements.json) · [All 38 screenshots](figures/round3/)

| Live view | 1280 × 900 | 1440 × 900 |
| --- | --- | --- |
| Home | [Teams and matches](figures/round3/home-expanded-1280.png) | [Teams and matches](figures/round3/home-expanded-1440.png) |
| Simple | [Single pitch](figures/round3/simple-single-1280.png) | [Two pitches](figures/round3/simple-pair-1440.png) |
| Pro | [Compare browser](figures/round3/compare-browse-1280.png) | [Timeline and metrics](figures/round3/pro-metrics-1440.png) |
| Tutorial | [Step 3](figures/round3/guide-3-1280.png) | [Step 3](figures/round3/guide-3-1440.png) |
