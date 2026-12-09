# Project status

Deep dive opens in Simple mode with full-match stats expanded and one pitch ready to open. Either pitch has a clip picker in both modes. Pro adds event detail, paired charts and display settings. The former source, swap and pitch-count controls have been replaced by fixture navigation and the comparison slot. [Current operating guide](../README.md#playback-and-clip-layers)

9 December 2026 · `main`. Opening the app shows Matches. URLs carrying `view` open analysis directly, including the default Bayern pair at `?view={}`. The committed release runs offline after dependency installation. A full-match feed is needed only to regenerate or audit the derived data.

## Released data

| Source | Matches | Segments | Player-match cards | Comparison unit |
| --- | ---: | ---: | ---: | --- |
| SkillCorner | 20 | 929 | 623 | 10 Hz A-League broadcast tracking. Provider BUILD UP–CREATE–FINISH chains and defending medium blocks. Dashed jersey borders identify extrapolated positions. |
| IDSSE / DFL | 7 | 25 | 218 | 25 Hz official optical tracking. Locally cut live possessions ending in a synchronized shot. Only qualifying rear-to-final-third possessions receive the buildup label. |
| Metrica | 3 | 68 | 89 | Anonymous, numbered players. Up to 20 seconds leading to each eligible shot, bounded by the half. |
| **Total** | **30** | **1,022** | **930** | Each player card refers to one player in one match. |

Counts come from the shipped match manifests, clip files and card directories. The validator checks each manifest against its source index, the allowable window, samples, events, formation membership and card/role records. The UI reads compact catalogs and fetches the selected clips and inspected player's card on demand. Source revisions, licenses, acknowledgments, allowlisted IDs and per-match counts are documented in [Data sources](../DATA.md).

All 20 SkillCorner and seven IDSSE manifests now include provider date, kickoff, competition, season, home/away names and final score. The match selector shows the available date before the segment count. Team keys use provider IDs for named clubs and fixture-specific IDs for anonymous teams. [Field definitions](../DATA.md#match-metadata-in-the-catalog)

The separate recovery release contains 320 SkillCorner and 112 IDSSE windows. Metrica remains available in phase mode. The 16 KB index and per-match geometry load on demand. The largest compressed geometry file is 307 KB. The initial JavaScript bundle grew by 1.5 KB gzipped compared with Step 3. Player measures load when a card opens. [Eligibility and selection](../DATA.md#recovery-windows)

## Analysis workspace

The match scoreboard sits above the pitches. Each timeline lane shows ball progression, a match clock and event marks in Pro. Metric plots share the timeline scale, label their bounds and shade the difference wherever both clips have data. The disclosure header toggles by click, Enter or Space and honors reduced motion. [Information architecture](DESIGN.md)

| Capability | Current behavior | Implementation history |
| --- | --- | --- |
| Compare | One pitch and a recommended comparison slot, or two equal pitches. Attack points up. The comparison browser searches all fixtures in the active phase or recovery catalog, with competition, focal-team and phase filters. Recommendations distinguish the same fixture, the same club in another fixture and other fixtures. Both pitches retain their own match metadata and source in shared URLs. Trim a pre-cut interval to at least 10 s. Start aligns elapsed seconds. Pro can also align elapsed percentage. Recovery windows share seconds from the annotated event. | Metrica `bc036d5`, SkillCorner `e6b86a7`, IDSSE `dae5023`, expanded catalog `3e9120e` |
| Inspect shape | Lock 3 or 4 lines from outfielders' median depth. Connect members in start order with an optional current-position order. Current only, Fade over time and Persist all exposures control line history. Phase and recovery both sample every 0.5 s by default. Fade retains all traces with a 3 s half-life and 14% minimum. History can limit each pitch to the latest 1–60 traces. Linked plots give line height, width, team compactness and spacing in meters. | `dae5023`, `3e9120e` |
| Follow time and space | A shared animation clock interpolates between timestamped samples at seven speeds from 0.25× to 4×. Scrubbing the timeline or a plot pauses playback. Phase bands and event ticks accompany possession, carrier and optional pressure. Heatmaps accumulate observed residence from the window start through the cursor. Whole-team and ball paths grow from the clip or recovery-window start to the cursor by default. | `f550261`, `3e9120e` |
| Inspect players | Click a jersey or use the keyboard-accessible picker. The card shows role/line, distance, sprints, peak speed, event touches, passes and density. To cursor accumulates from kickoff. Full match covers the player's observed playing time. Map/trace actions isolate their clip layer. | `365fcde`, `f550261`, `078fd7f` |
| Restore a view | Fixed slots reserve space during loading, empty filters, trim controls and card inspection. Add a recommended comparison or remove either pitch. The URL restores both selections, filters, trims, players, line, paused cursor, speed, layout and display settings. | `9548222` |
| Follow a selection | Club colors identify numbered jerseys, chips and cards. Automatic alternatives handle clashes and pitch contrast. Home and away overrides follow the club across views. Separate line colors and patterns encode depth. Hover identifies the player. Selecting a focal outfielder links pitch, legend, charts and card. A picker reaches obscured players. | `078fd7f` |

On Matches, both the left directory and the mobile picker list 2. Bundesliga, Bundesliga, A-League and Anonymized in that order. Teams sort alphabetically by display label within each group. The competition comes from the catalog fixture. The directory uses 18 px local marks for all three named leagues and 23 named clubs. A missing image shows initials in the same slot. The six anonymous sample teams use neutral initials. [Asset credits](../DATA.md#matches-directory-logos) Deep dive prefers the chosen team’s same-label clips in different halves, then the same half. If needed, it takes two remaining usable clips in match order, prioritizing the chosen team. The five-step guide opens on every Deep dive and fresh shared analysis URL. Matches and the Phase Line brand return to the unselected Teams list. The “?” button reopens the guide.

**Recovery alignment.** Timeline → Line up by → Ball won opens 20-second windows at the annotated possession win. Seek from −5 to +15 s or brush either metric plot. Both pitches follow the same event-relative time while their headers retain individual match clocks. Change since event shows each metric relative to its own value at zero. Shared links restore the window IDs, paused cursor and display settings. Deep dive opens phase mode.

**Line grouping.** Each pitch supports the shared Auto setting, independent Auto 3 or Auto 4, 13 start-position templates, and custom counts and player swaps. Pitch, legend, chart and player-card focus use the effective membership. Templates use the source-clip start in phase mode and the annotated recovery frame in recovery mode. [Grouping rules](DECISIONS.md#per-pitch-line-grouping)

## Known gaps and interpretation limits

- IDSSE `J03WN1` has zero qualifying shot possessions and 16 recovery windows. SkillCorner `sc-2006363-28949` has a phase record but no tracked players. The selector retains the record and the plots report unavailable values. Its match has 52 other segments.
- Source windows have different meanings. Metrica shot approaches can span restarts or turnovers. SkillCorner includes extrapolation. IDSSE optical shot clips are subject to event alignment and duration filters. Elapsed percentages align durations and can represent different events in each clip. A DFL recovery anchor uses the annotated event time rounded to an optical frame. Provider annotation error can exceed that rounding. In 2,158 of the 64,320 SkillCorner recovery samples, at least one team has no player coordinates. Both teams have positions at every released anchor. These windows support descriptive comparisons of shape around possession wins.
- A named tactical formation cannot be inferred from these short geometric partitions. Missing positions affect line estimates. A carrier can be a labeled near-ball estimate and pressure is a distance-based proxy. Physical measures use 5 Hz positions and count a sprint at ≥25 km/h for 1 s. Touch definitions vary, and Metrica lacks a consistent attempted-pass denominator. [Method decisions](DECISIONS.md)
- Metrica Games 1 and 2 have no published fixture date or final score in the cache. Game 3 reports a demo match-session start and 0–2 final score. All three are anonymous and lack a season. The three-condition task mode is open. [Milestone plan](NEXT_STEPS.md)
- The report has draft RQ-D/RQ-I, Ware/Gleicher rationale and three illustrated cases. Final port-related questions, evaluation and independent reader feedback are pending. PR #1 from `feat/phase-comparison` to `main` is open with no review decision recorded. The earlier acceptance record documents a branch-protection restriction. Course submission details are still unconfirmed. [Report](REPORT.md) · [Walkthrough](WALKTHROUGH.md) · [Acceptance history](ACCEPTANCE.md)

## Run and validate

Run commands from the repository root. Use Node 22.12+ on the 22.x line or a newer supported LTS. Python 3.12 is the project target for a new venv. Reuse an existing repo `.venv`. On Windows, use a separate checkout for reproduction and keep the frozen laptop copy untouched.

**First-time setup on macOS** (omit the first line when the repo venv exists):

```sh
python3.12 -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt playwright
npm --prefix web ci
```

**First-time setup on Windows** (PowerShell, omit the first line when the repo venv exists):

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt playwright
npm --prefix web ci
```

**Run the app** with `npm --prefix web run dev`. Open the local address Vite prints (usually port 5173). For browser regression tests, build once and leave the production preview running in its own terminal on either platform:

```sh
npm --prefix web run build
npm --prefix web run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

**Browser selection.** With `PLAYWRIGHT_CHANNEL` unset, the tests launch installed Chrome on macOS and Edge on Windows. On other platforms the default is Playwright's bundled Chromium. Explicit values `chrome` and `msedge` require the corresponding installed browser. An empty value or `chromium` selects bundled Chromium. To use the bundle, run the repo venv's `python -m playwright install chromium` once. Set `export PLAYWRIGHT_CHANNEL=chromium` on macOS or `$env:PLAYWRIGHT_CHANNEL = 'chromium'` in PowerShell. Using the literal `chromium` also works in shells that remove empty environment variables.

**Validate on macOS** in a second terminal:

```sh
./.venv/bin/python preprocessing/validate.py
./.venv/bin/python preprocessing/test_recovery.py
./.venv/bin/python preprocessing/test_match_stats.py
./.venv/bin/python web/tests/recovery.py
node --test web/tests/formations.test.js web/tests/display.test.js
./.venv/bin/python web/tests/formations.py
./.venv/bin/python web/tests/entry.py
./.venv/bin/python web/tests/layout.py
./.venv/bin/python web/tests/players.py
./.venv/bin/python web/tests/catalog.py
./.venv/bin/python web/tests/playback.py
./.venv/bin/python web/tests/trajectories.py
./.venv/bin/python web/tests/stories.py
./.venv/bin/python web/tests/studio.py
./.venv/bin/python web/tests/comparison_browser.py
./.venv/bin/python web/tests/pixel_audit.py
./.venv/bin/python web/tests/match_stats.py
./.venv/bin/python web/tests/workspace_changes.py
```

**Validate on Windows** in a second PowerShell terminal:

```powershell
.\.venv\Scripts\python.exe preprocessing/validate.py
.\.venv\Scripts\python.exe preprocessing/test_recovery.py
.\.venv\Scripts\python.exe preprocessing/test_match_stats.py
.\.venv\Scripts\python.exe web/tests/recovery.py
node --test web/tests/formations.test.js web/tests/display.test.js
.\.venv\Scripts\python.exe web/tests/formations.py
.\.venv\Scripts\python.exe web/tests/entry.py
.\.venv\Scripts\python.exe web/tests/layout.py
.\.venv\Scripts\python.exe web/tests/players.py
.\.venv\Scripts\python.exe web/tests/catalog.py
.\.venv\Scripts\python.exe web/tests/playback.py
.\.venv\Scripts\python.exe web/tests/trajectories.py
.\.venv\Scripts\python.exe web/tests/stories.py
.\.venv\Scripts\python.exe web/tests/studio.py
.\.venv\Scripts\python.exe web/tests/comparison_browser.py
.\.venv\Scripts\python.exe web/tests/pixel_audit.py
.\.venv\Scripts\python.exe web/tests/match_stats.py
.\.venv\Scripts\python.exe web/tests/workspace_changes.py
```

All fourteen browser suites default to `http://127.0.0.1:4173/` and accept a URL as their first argument. Offline validation uses committed data. To audit extraction coverage against provider records, populate the complete ignored raw cache and add `--with-raw` to the validator command. [Reproduction instructions](../DATA.md)

## Validation record

Sites version 18 lets either pitch change clips and restores panel defaults on every mode selection. The desktop workspace uses 75% scale with an 11.25 px minimum for body text. The full Pro pitch fits at 1440 × 900 and 1512 × 860. The validator covered 30 matches, 1,022 segments, 930 player cards, 432 recovery windows and 261 full-match stat rows. The production build and validator used a clean export of tracked files to exclude Finder duplicates. All 19 unit tests and 14 Playwright suites passed, including signed-out checks on the classroom release. [Round 7 measurements and screenshot pairs](PIXEL_AUDIT.md#round-7-classroom-release)

Sites version 16 added full-match comparisons for all 30 fixtures. Each of the 30 deployed stats files matched the local release byte for byte. A second preprocessing run produced identical output. The production build, data validator, 11 JavaScript and eight Python unit tests passed. All 13 Playwright suites passed against both the clean production preview and the public site. [Round 6 measurements and screenshots](PIXEL_AUDIT.md#round-6-classroom-release)

Sites version 15 introduced the following workspace changes. The timeline identifies clips with a crest and team chip, labels the playhead and uses one keyboard-operable play/pause button. Comparison recommendations include a reason for the pairing. The player picker displays the selected name and offers **Clear selection**. All 40 desktop audit states matched the local production build, including the loaded Inter face and the settings control alignment. [Live measurements and screenshots](PIXEL_AUDIT.md#round-5-classroom-release)

The 9 December workspace release passed the production build, processed-data validator, 11 JavaScript unit tests, four Python recovery tests and 12 Playwright suites on macOS. At viewport widths of 390, 1280, 1440 and 1920 px, delayed loads, filter changes and player inspection produced 0.000 px measured slot movement and 0.000000 cumulative layout shift. Playback measured 60.0 canvas draws/s at 0.5×, 1× and 2×. The comparison browser regression selects a SkillCorner clip beside an IDSSE clip, restores both from the URL, then opens recovery windows and promotes B to A. The desktop [pixel audit](PIXEL_AUDIT.md) covers 20 interaction states at 1280 and 1440 px, including guide hit testing, shared header and pitch edges, full-width fields, inline trimming and typography. See [the workspace design](DESIGN.md).

The original Step 4 validation ran on Apple Silicon using the existing repo venv (Python 3.13.7, kloppy 3.19.1, Playwright 1.65.3), Node 22.22.3 and installed Chrome against the Vite production preview.

| Check | Mac result |
| --- | --- |
| Production build and offline validator | Passed. 30 matches, 1,022 segments, 930 player cards. Matches with both date and score totaled 20/20 SkillCorner, 7/7 IDSSE and 1/3 Metrica. |
| Recovery alignment | 432 windows validated against cached events. Regenerating the index and all 54 packs produced identical bytes. Browser checks cover lazy requests, synchronized match clocks, event-relative plots, cards, layers, URL restoration and fixed slots at all four widths. |
| Layout and URL restoration | Passed at 390, 1280, 1440 and 1920 px. Maximum measured slot movement was 0.000 px at every width. Largest observed cumulative layout shift was 0.000271. Includes delayed loads, empty results, reload, shortcuts and modal dismissal. |
| Entry and tutorial | Passed on desktop and mobile widths. Checked shared URLs, pair fallbacks, keyboard navigation, skip, completion and reopening. Measured 0.000 px of analysis slot movement through the guide. |
| Formation grouping | All 13 presets checked on a real clip from each source. The browser checked mixed counts, custom validation and swaps, player focus, sharing, reset and fixed slots at four widths. Legacy Auto 3/4 pitch, chart and legend screenshots matched the pre-Step 4 build across all three exposure modes. |
| Players | Passed on both pitches for all three sources, including jersey hit testing, card identity, linked line emphasis and opponent styling. |
| Catalog | Passed for every match, combined filters, the zero-result fixture and the unavailable-tracking clip. |
| Playback | Passed all layer, exposure, seek, interpolation, speed and scrub checks. At 0.5×, 1× and 2×, measured 60.0 moving draws/s and a 16.7 ms median interval on this Mac. |

Windows/Edge and the full raw coverage audit have earlier results in the [acceptance record](ACCEPTANCE.md). Step 1 on the Mac also passed the full raw audit. A second metadata refresh produced byte-identical manifests. All previous fields and segment rows matched the Step 0 release in all 30 catalogs.

### Reading team shape

The entry screen offers four shareable stories. Each opens paused with Auto 3 lines. Melbourne and Bayern compare clip means. Fortuna starts at the recovery with change from the event enabled. Adelaide compares the mean of 7 build-up clip means with the mean of 16 medium-block clip means, using available positions at each frame. The pitches show one example of each phase. Captions apply to the original pair, full windows and grouping. The five-step reading guide opens on each Deep dive and fresh analysis link. Charts, player measures, timeline markings and display settings explain their meaning in place.

Both pitches display a full-clip formation estimate for phase and recovery windows. Detection runs at clip load, outside the playback loop. The entry directory, stories, selectors, pitch panels, settings and dialogs share spacing tokens. At desktop width, four entry columns and two comparison columns use the same page inset and gutter. Smaller screens keep paired pitches and stack entry and form content. [Formation method](DECISIONS.md#estimated-clip-formation)

The release catalog yielded unique closest templates for 1,002 of 1,022 phase clips and 420 of 432 recovery windows. The other 32 show **Unresolved**. These counts measure coverage. Coach-labeled reference formations are unavailable for an accuracy estimate.
