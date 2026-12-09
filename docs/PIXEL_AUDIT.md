# Desktop pixel audit

The audit follows a classroom visit in a fresh Chrome context at 1280 × 900, 1440 × 900 and 1512 × 860 logical pixels. The last viewport uses a device pixel ratio of two. It opens and closes About Phase Line by keyboard, chooses Bayern, tests every tutorial step, adds a second pitch in Simple, browses and chooses a clip in Pro, opens and closes the analysis panels, and inspects a player's measures. Each width covers 24 states, including the open inline boundary editor and separate views of the timeline and metric plots.

The test inventories computed font sizes, weights, line heights and families for painted text and form controls, tabular settings on numeric text, nonzero corner radii, and nonzero flex/grid gaps. Bounding boxes independently measure section and pitch alignment, true inter-card gutters, title-to-lane and canvas-to-legend alignment, field width, dialog width, and disclosure hit areas. For each guide step, the center of every guide button must hit that button through `document.elementFromPoint`. The test also clicks Back and Next at the mode switch, where the previous scoreboard intercepted input.

## Round 7 classroom release

Desktop uses 75% design scale at 100% browser zoom. In the default Pro view, the top of the pitch card is at y = 144 px. The full card, including the legend and player selector, fits on both laptops. The v16 reference uses the same clip and simulates 70% Chrome page zoom through the CSS viewport and device scale factor. Each capture is a single viewport at the stated pixel dimensions.

| Viewport | v16 at 70% | v18 at 100% | Pitch card bottom, before → after |
| --- | --- | --- | --- |
| [1440 × 900 pair](figures/round7/v16-70pc-v18-100pc-1440x900.png) | [Before](figures/round7/v16-70pc-1440x900.png) | [After](figures/round7/v18-100pc-1440x900.png) | 924.0 → 873.4 px |
| [1512 × 860 pair](figures/round7/v16-70pc-v18-100pc-1512x860.png) | [Before](figures/round7/v16-70pc-1512x860.png) | [After](figures/round7/v18-100pc-1512x860.png) | 924.0 → 833.4 px |

The navigation row is 36 px high and the match bar is 42 px. The stats card starts at y = 96 px and shares both pitch-grid edges. A 6 px gutter separates the two stat tracks. Both the pitch inks and the shaded lengths are checked against the actual fixture. Each percentage point fills 1% of that side’s track. At 1512 × 860 on a 2× display the 335.6 × 503.4 px canvas has a 671 × 1007 pixel bitmap.

| Browser state | 1280 px | 1440 px |
| --- | --- | --- |
| Simple stats | [View](figures/round7/simple-stats-bars-1280.png) | [View](figures/round7/simple-stats-bars-1440.png) |
| Pro stats | [View](figures/round7/pro-stats-bars-1280.png) | [View](figures/round7/pro-stats-bars-1440.png) |
| 1. Simple after manual toggles | [View](figures/round7/switch-1-simple-manual-1280.png) | [View](figures/round7/switch-1-simple-manual-1440.png) |
| 2. After selecting Pro | [View](figures/round7/switch-2-pro-default-1280.png) | [View](figures/round7/switch-2-pro-default-1440.png) |
| 3. Pro after manual toggles | [View](figures/round7/switch-3-pro-manual-1280.png) | [View](figures/round7/switch-3-pro-manual-1440.png) |
| 4. After selecting Simple | [View](figures/round7/switch-4-simple-default-1280.png) | [View](figures/round7/switch-4-simple-default-1440.png) |
| Simple before changing A | [View](figures/round7/simple-change-a-before-1280.png) | [View](figures/round7/simple-change-a-before-1440.png) |
| Simple after changing A | [View](figures/round7/simple-change-a-after-1280.png) | [View](figures/round7/simple-change-a-after-1440.png) |
| Pro before changing A | [View](figures/round7/pro-change-a-before-1280.png) | [View](figures/round7/pro-change-a-before-1440.png) |
| Pro after changing A | [View](figures/round7/pro-change-a-after-1280.png) | [View](figures/round7/pro-change-a-after-1440.png) |

All 14 Playwright suites passed on the public release in signed-out Chrome. The pixel audit covered 24 states at each of three viewport widths with zero violations or console errors. The layout suite measured 0.000 px of slot movement and 0.000000 cumulative layout shift at 390, 1280, 1440 and 1920 px, including the cold-font reload checks. Playback drew 60.0 frames/s at 0.5×, 1× and 2× with a median 16.7 ms frame interval. [Live geometry and interaction measurements](figures/round7/measurements.json)

## Round 6 classroom release

Fresh signed-out Chrome sessions on Sites version 16 passed all 24 desktop states at each width. The card starts at y = 128 px, directly below the 48 px navigation row and 56 px scoreboard. Its left and right edges matched the pitch grid exactly at both widths. Stat rows had 8 px between them. The collapsed header measured 40 px, matching the Timeline disclosure. In the Köln–Bayern fixture, home red and away blue matched the pitch inks even though pitch A followed Bayern.

| Live state | 1280 px | 1440 px |
| --- | --- | --- |
| Simple with full-match stats open | [Stats first](figures/round6/simple-stats-expanded-1280.png) | [Stats first](figures/round6/simple-stats-expanded-1440.png) |
| Simple after opening pitch A | [Opened pitch](figures/round6/simple-stats-pitch-open-1280.png) | [Opened pitch](figures/round6/simple-stats-pitch-open-1440.png) |
| Pro with stats folded | [Analysis](figures/round6/pro-stats-collapsed-1280.png) | [Analysis](figures/round6/pro-stats-collapsed-1440.png) |
| Pro after opening Match stats | [Full-match comparison](figures/round6/pro-stats-expanded-1280.png) | [Full-match comparison](figures/round6/pro-stats-expanded-1440.png) |

Opening stats recorded zero unexpected layout shift. Holding the stats response past first paint, then releasing it, moved the pitch grid by 0 px. The layout suite measured 0.000 px maximum slot movement at 390, 1280, 1440 and 1920 px. Playback measured 60.0 moving canvas draws/s at 0.5×, 1× and 2×, with a 16.7 ms median interval. Both desktop audits reported no console errors. [Full measurement inventory](figures/round6/measurements.json)

## Round 5 classroom release

Sites version 15 and the local production preview returned identical measurements for all 20 states at both viewport widths. Fresh Chrome sessions reported no console errors. The font check inspects the first computed family on the page body and a player metric, the font request’s HTTP status and the face Chrome used to draw the metric’s glyphs.

| Measured on the classroom site | 1280 px | 1440 px |
| --- | ---: | ---: |
| Navigation / match bar height | 48 / 56 px | 48 / 56 px |
| Pitches start at | 128 px | 128 px |
| Header and pitch grid edge drift | 0 px | 0 px |
| Score size / weight | 20 px / 600 | 20 px / 600 |
| Two-lane Pro timeline height | 352 px | 352 px |
| Timeline title-to-lane left edge drift | 0 px | 0 px |
| Settings control alignment / slider width spread | 0 / 0 px | 0 / 0 px |
| Body / player metric computed first family | Inter / Inter | Inter / Inter |
| Self-hosted Inter response / rendered metric face | 200 / Inter | 200 / Inter |

Live playback measured 60.0 moving canvas draws/s at 0.5×, 1× and 2×. Median draw intervals ranged from 16.6 to 16.7 ms. At 390, 1280, 1440 and 1920 px, the layout suite measured 0.000 px maximum slot movement and 0.000000 cumulative layout shift.

The comparison dialog test covers selection with the pointer and keyboard, as well as focus returning to the invitation on dismissal. The dark strip in the previous release was part of the underlying **Add comparison** button. The button now stays hidden for the duration of the modal. The player test checks that selecting a shirt updates the picker and clearing it removes the highlight and card.

[Measured values for all states](figures/round5/measurements.json) · [1280 px timeline](figures/round5/pro-timeline-1280.png) · [1440 px comparison dialog](figures/round5/compare-suggestions-1440.png) · [Expanded settings](figures/round5/pro-settings-expanded-1440.png) · [Player selection](figures/round5/player-card-1280.png) · [All 40 live screenshots](figures/round5/)

## Round 4 classroom release

Version 14 uses two header rows. Both rows share the outside edges of the pitch grid. All five interactive targets are 32 px tall and vertically centered. The tutorial button measures 32 × 32 px with a 50% radius. [1280 px match view](figures/round4/simple-single-1280.png) · [1440 px match view](figures/round4/simple-single-1440.png)

| Measurement (CSS px) | 1280 wide | 1440 wide |
| --- | ---: | ---: |
| Navigation / match bar | 48 / 56 | 48 / 56 |
| Header and grid left / right | 32 / 1248 | 88 / 1352 |
| Top of pitch cards | 128 | 128 |
| Canvas width / content width | 568 / 568 | 592 / 592 |
| Pitch A / empty comparison height | 1084 / 1084 | 1120 / 1120 |
| Grid movement when adding the comparison | 0 | 0 |
| Expanded settings row, maximum width × height | 560 × 40 | 560 × 40 |
| Filter panel to result count | 16 | 16 |
| Timeline movement with the boundary editor open | 0 | 0 |

The two-clip Pro view uses 13 px for 69 visible labels and controls. Its 33 remaining 12 px items are chart ticks, clocks and metadata. Every audited size has one line height, including text inside the player drawer and clip browser. The 12, 13, 14, 16, 20, 24 and 32 px sizes use 16, 20, 20, 24, 24, 32 and 36 px leading respectively.

The 3 px entry in the earlier sibling-gap histogram came from the bounding boxes of two data curves in the Simple line-height chart. Their separation in the Bayern example measured 2.695 px. The curves retain their measured positions. The audit checks adjacent interface elements separately, and checks the 4 px inset of timeline event markers.

All 40 live state-and-viewport checks passed in signed-out Chrome, including tutorial hit testing. The report includes the full computed inventory for each state. [Measurements](figures/round4/measurements.json) · [All live screenshots](figures/round4/) · [Inline boundary editor](figures/round4/pro-clip-boundaries-1440.png) · [Pro settings](figures/round4/pro-settings-expanded-1440.png)

## Reproduce

With the production preview already running, run these commands from the repository root. The screenshot directory also receives the full per-state inventory in `measurements.json`. Omit the environment variable for a checks-only run. Use the classroom URL in place of the loopback URL to test the published release.

```sh
PHASE_LINE_SCREENSHOTS=/tmp/phase-line-pixel-audit \
  .venv/bin/python web/tests/pixel_audit.py http://127.0.0.1:4173/
```

## Round 2 baseline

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

## Round 3 production build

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

## Round 3 classroom release

ChatGPT Sites version 13 passed all 38 checks in fresh, signed-out browser contexts. The live inventory and geometry matched the local production build at both widths, including every guide button hit test and all four metric charts. The console and page error logs were empty. [Classroom site](https://cgt570-phase-line.raydiohaus.chatgpt.site/) · [Per-state measurements](figures/round3/measurements.json) · [All 38 screenshots](figures/round3/)

| Live view | 1280 × 900 | 1440 × 900 |
| --- | --- | --- |
| Home | [Teams and matches](figures/round3/home-expanded-1280.png) | [Teams and matches](figures/round3/home-expanded-1440.png) |
| Simple | [Single pitch](figures/round3/simple-single-1280.png) | [Two pitches](figures/round3/simple-pair-1440.png) |
| Pro | [Compare browser](figures/round3/compare-browse-1280.png) | [Timeline and metrics](figures/round3/pro-metrics-1440.png) |
| Tutorial | [Step 3](figures/round3/guide-3-1280.png) | [Step 3](figures/round3/guide-3-1440.png) |
