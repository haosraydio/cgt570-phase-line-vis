# Acceptance record

Local verification on November 18, 2026, using Python 3.12, kloppy 3.19.1, React and Vite. All match downloads were kept under ignored data/raw/.

| Milestone | Checks exercised | Result |
| --- | --- | --- |
| M1 | Downloaded both teams and events for Metrica Game 1. Built two 20-second samples. Opened the app, measured 310 × 465 px for each dual canvas, toggled single pitch and moved the shared cursor. Checked the ignored raw path. | Passed |
| M2 | Verified LFS sizes and hashes for two A-League tracking feeds. Loaded the clips through kloppy. Selected Brisbane and Sydney in opposite panels. Observed all three phase bands, pass ticks, an end-of-possession tick, possession labels and broadcast disclosure. | Passed |
| M3 | Downloaded J03WMX and aligned the DFL event clock to the optical ball. Checked two shot endpoints and signs in opposite halves. Opened the pair and changed time and selected line. Verified four meter plots per pitch and DFL attribution. | Passed |
| M4 | Built production assets and served them locally. Clicked an actual player point and toggled both metric scopes. Used keyboard player selection on SkillCorner and Metrica. Tested four lines, opponent hide, layer toggles, exposure controls, playback, single/dual size, chart brushing, clip trimming and cross-match selection. Captured the three case figures. | Passed |
| M5 | Checked the project data holdings and section 4 admission conditions. | Skipped |

The production walkthrough ran in Edge at 1280 × 1050 and checked for horizontal overflow at 390 × 844. The desktop workflow completed without a page exception. At the first Bayern shot, #2's card showed 5.30 km, 6 sprints, 53/57 passes to the cursor and 10.70 km, 11 sprints, 68/76 passes across the match.

Run `python preprocessing/validate.py` with the project environment active. It checks catalog records, observed outfield membership, shot endpoints, ordered samples, event bounds, detection arrays and cumulative measures including density cells. At M4 the catalog contained ten clips and 93 player-match cards. The expanded release is recorded below.

Independent reviewer feedback and course submission requirements are pending. The repository uses a review branch. GitHub returned HTTP 403 for server-enforced branch protection under the current private-repository plan.

After pushing the feature branch, a fresh single-branch clone from GitHub passed npm ci, the Vite production build and the validator. Its production page opened all three sources and loaded player cards without a data/raw/ directory. Pull request #1 contains the milestone commits for review.

## Frontend refinement

On the production preview in Edge at 1280 × 900, the repeatable browser test measured actual moving player-marker draws across two pitches. Team and selected-player density, player and ball paths, current lines and exposure history were all enabled. Each run sampled about 2.6 seconds. Read the rates as observations on this laptop.

| Speed | Canvas draws/s | Median interval | 95th-percentile interval | Distinct interpolated marker positions |
| --- | ---: | ---: | ---: | ---: |
| 0.5× | 60.2 | 16.7 ms | 18.5 ms | 160 |
| 1× | 60.3 | 16.6 ms | 19.5 ms | 160 |
| 2× | 60.2 | 16.7 ms | 18.5 ms | 159 |

Checked elapsed playback against each selected speed, pause-on-scrub and both player-card actions. Pixel comparisons confirmed that heatmap, trajectory, filtering, color, width, fade, bandwidth, opacity and ball-highlight controls changed the pitch. The full production walkthrough passed again, including the 390 px layout. With a production preview running and Playwright for Python plus Edge installed, run `python web/tests/playback.py` to repeat the checks.

## Expanded catalog and line-order verification

The release covers 30 matches, 1,022 qualifying segments and 930 player-match cards. The pinned match inventory and first- and second-half counts appear in [Data sources](../DATA.md).

| Source | Matches | Segments | Coverage check |
| --- | ---: | ---: | --- |
| SkillCorner | 20 | 929 | Verified all 20 tracking checksums against the pinned LFS pointers. Compared released windows with every qualifying attacking chain and defending medium block. |
| IDSSE / DFL | 7 | 25 | Processed both halves of each allowlisted match and compared all qualifying synchronized shot endpoints. Bochum–Leverkusen (J03WN1) yielded zero. |
| Metrica | 3 | 68 | Checked every eligible shot approach for both teams. Games 1 and 2 contributed 24 each, and Game 3 contributed 20 through the FIFA EPTS loader. |

- `python preprocessing/validate.py --with-raw` passed on the complete release. It compared the catalog against the cached provider records and checked ordered frames, events, line membership, card snapshots and full-match totals. A SkillCorner medium block (`sc-2006363-28949`) had zero tracked players throughout. Its band, missing-position message and unavailable measures were checked in Edge.
- The 30 match catalogs total 45,965 bytes before compression. The median geometry file is 25,768 bytes and the largest is 27,386 bytes. The largest player card is 63,492 bytes. The production build contained all 1,952 expected clip/card assets, byte-for-byte equal to the processed files. The browser initially fetched two clips. Card requests began on inspection.
- `python web/tests/catalog.py` exercised the production preview. It selected every match, checked its segment count, opened both card scopes where segments exist and tested the zero-match state. Combined focal-team, half and type filters across a source returned exactly the expected IDs for each provider.
- `python web/tests/playback.py` verified all three exposure modes and checked the Canvas stroke geometry on Bayern’s first-half clip. The fixed-order midfield still crossed at the endpoint. Current-position ordering restored a left-to-right path. At the densest spacing, persistent mode retained all 50 historical samples behind the live endpoint even with fade history set to one. Earlier strokes were thinner and less opaque. Seeking away and back reproduced the same pixels.
- Both pitches, team and selected-player heatmaps, player and ball trajectories and persistent formation exposures were enabled in a 1280 × 900 Edge production run. The measurement sampled actual moving markers for about 2.6 seconds per speed. Scrubbing paused playback, both player-card layer actions worked, and the 390 px layout fit the viewport. The illustrated cases were rerun and their figures refreshed.

| Playback speed | Canvas draws/s | Median interval | 95th-percentile interval |
| --- | ---: | ---: | ---: |
| 0.5× | 60.3 | 16.6 ms | 17.9 ms |
| 1× | 60.3 | 16.7 ms | 17.8 ms |
| 2× | 60.2 | 16.7 ms | 18.6 ms |

## Stable workspace

At 390 px the original SkillCorner pair had a 35 px difference in pitch top positions. After reserving the slots, the production Edge regression measured 0.000 px movement at 390, 1280, 1440 and 1920 px through delayed loading, match and source changes, an empty filter, swapping, the other-half shortcut, opening a card, layer changes and reload. The maximum measured CLS was 0.0011. Keyboard stepping, speeds, pitch layouts, pause and modal dismissal passed. The catalog and playback suites passed, with 60.0 moving Canvas draws/s at all three playback speeds. Run the geometry regression with `python web/tests/layout.py` against the production preview.

## Numbered jerseys and linked selection

Edge opened both pitches for IDSSE, SkillCorner and Metrica. The player regression hovered and clicked an actual midfield jersey on each pitch, checked its number and line in the card, verified the selected legend entry and chart emphasis, and switched opponents between subtle and emphasized. Brisbane and Perth retained their respective colors when their focal roles reversed. The three case figures and player-layer figure were refreshed.

| Production check | Observed result |
| --- | --- |
| Layout at 390 / 1280 / 1440 / 1920 px | Maximum movement of the measured slots was 0.000 px at every width. CLS was 0.000000 / 0.000039 / 0.000185 / 0.000104 respectively. |
| Loading and sharing | Delayed clip and card requests retained their final geometry, including the card’s explanatory note. A copied zero-result view opened in a fresh browser context. Reload restored layer options and player selection. |
| Playback at 0.5× / 1× / 2× | 60.0 / 60.1 / 60.0 Canvas draws per second. Median interval was 16.7 ms at all speeds. The 95th-percentile intervals were 17.8 / 17.7 / 18.1 ms. The test sampled the moving jersey of Bayern #38 on pitch A with persistent exposures and spatial layers enabled. |
| Data and build | Vite production build, catalog regression and validator passed for 30 matches, 1,022 segments and 930 cards. Validation also compared each match’s role dictionary with the player cards. |

Run `python web/tests/layout.py`, `python web/tests/players.py`, `python web/tests/catalog.py` and `python web/tests/playback.py` with the production preview running. These are browser and data checks. Independent reader feedback on the new visual encoding is still pending.
