# Port plan: Match Echo features into phase-line-vis

Status: draft. Reference implementation (read-only): Match Echo, an earlier standalone prototype of this idea (React/Vite, 9 matches, 477 ball-recovery windows). This repo stays the single source of truth.

## Current architecture (what the port plugs into)

- **Catalog manifest** `data/processed/catalog/<key>.json`: `key, source, match, teams[2], labels[], segments[[id, teamIdx, labelIdx, half, start, duration]]`. No date, score or competition.
- **Clip** `data/processed/<id>.json`: `players[{id,no,name,team,own}]`, `lines{"3":[[idx..]..],"4":[..]}` (membership locked at preprocessing by `lock_lines`), `frames` (51 resampled samples per clip: `{id,p[],b,det,...}`), `events[{f,type,player,team}]`, `phases[]`, `startFrame/endFrame/hz/sign/size`.
- **UI** (`web/src`): one shared cursor in 0..1 (percent of duration), `Selector` (source/match/clip filters), `Pitch` canvas + `overlays.js` (heat, trajectories), `Metrics` (four meter plots), `Controls` (grouped display settings), `view.js` (defaults, validated settings, URL state), `data.js` (manifest/clip loading).
- Preprocessing: `preprocessing/{skillcorner,idsse,metrica}_clips.py` -> shared `clips.py` (`build`, `catalog`, `lock_lines`).
- Constraints that apply to every item: light theme, pure white page, no layout shift (`web/tests/layout.py`), open data only, approved IDSSE ids only, concise UI text.

## Ordered recommendation

| # | Item | Effort | Why this position |
|---|---|---|---|
| 0 | STATUS / REQUIREMENTS / NEXT_STEPS docs; make Playwright channel configurable (`PLAYWRIGHT_CHANNEL`, Chrome on macOS, Edge on Windows) | 0.5 d | Records the current state and enables Mac test runs |
| 1 | Match date / score metadata (item 3) | 0.5 d | Prerequisite of the entry screen |
| 2 | **Entry screen + tutorial (teammate and professor request)** | 2–3 d | Highest user value, lowest risk |
| 3 | 13 formation templates + custom grouping (item 2) | 2–3 d | Strengthens RQ3 (line definition), mostly client-side |
| 4 | Recovery-event-aligned mode (item 1) | 3–4 d | Largest change (new clip kind, new time axis); do after the UI is stable |
| 5 | Research docs / RQ into REPORT (item 4) | 1 d, runs in parallel | Needed for the final report regardless |
| 6 | Optional: convex hull + velocity arrows, then pass network (item 5) | 1 d + 2 d | Only if time remains; clutter risk |

---

## 1. Match date and score metadata (for the entry screen)

- **Data model.** Add optional fields to each catalog manifest: `date` (ISO date), `competition`, `home`, `away`, `score` (`[h, a]` or `null`). Keep `teams[]` unchanged so existing indices stay valid. Size cost is under 200 bytes per match.
- **Sources.** SkillCorner `match.json`: `date_time`, `home_team_score`, `away_team_score`, `home_team.name`, `away_team.name`, `competition_edition`. IDSSE `meta.xml`: `KickoffTime`, `Result="1:2"`, `MatchTitle`, `CompetitionName`. Metrica: anonymous, no date or score; mark `anonymized: true`.
- **Preprocessing.** Extend `clips.catalog(key, source, match, teams, rows)` with an `info` dict; each `*_clips.py` fills it from its raw metadata. `validate.py` checks that scores are ints or null and dates parse.
- **UI.** Used only by the entry screen and the match dropdown label (date as a short suffix). No other control changes.
- **Risks.** Team-name variants across sources (e.g. "Football Club" suffixes) break team grouping; normalise display names in one helper. J03WN1 has zero segments and sc-2006363-28949 has no tracked players; show them but disable Deep dive.
- **Acceptance.** `validate.py` reports 27 manifests with date and score (20 SkillCorner, 7 IDSSE) and 3 Metrica marked anonymized. Catalog and layout tests still pass.

## 2. Entry screen and tutorial

- **Flow.** New `Landing.jsx`: pick a team (list derived from the manifests, grouped by source, Metrica under "Anonymized samples") -> that team's matches (opponent, date, score if known) -> **Deep dive**. If the URL already carries view parameters, skip the landing and open the analysis as today.
- **Deep dive preselects a side-by-side comparison.** Use a deterministic rule: the team's two segments with the same label, preferring different halves, then different matches. The existing `examples` map in `view.js` stays as fallback. Write the choice through the current URL state so it is shareable.
- **Tutorial.** 3–5 anchored popovers on real controls: Selector, pitch pair, shared timeline, Exposure settings, metric plots. Skippable, on every fresh page visit when analysis opens, reopened by a "?" button in the header. Popovers are absolutely positioned so they never move layout.
- **Light theme / no slop.** One line of text per step, no illustrations, same fonts and spacing tokens as `layout.css`.
- **Risk.** The landing must not weaken the existing layout guarantees. Add a "Back to start" link, not a second header.
- **Acceptance.** New Playwright `landing.py`: team list complete; Deep dive opens two pitches with two clips; a URL with parameters bypasses the landing; tutorial appears once, can be skipped and reopened; layout test still reports 0.000 px movement.

## 3. Formation templates and custom grouping

Match Echo: `FORMATION_PRESETS` (13: 4-3-3, 4-4-2, 4-2-3-1, 4-1-4-1, 4-4-1-1, 4-3-2-1, 4-1-2-1-2, 3-5-2, 3-4-3, 3-4-2-1, 3-4-1-2, 5-3-2, 5-4-1), `formationCounts()` validation (2–5 lines, sums to 10), `formationAssignments()` (sort the ten outfield players by depth at one reference instant, slice by counts), per-player assignment editor.

- **Data model.** No new data. Templates are computed client-side per clip from `frames` at a reference frame (clip start, or the event anchor in item 4). Output has the same shape as `clip.lines[k]` (arrays of player indices), generalised from k in {3,4} to 2–5 bands. The goalkeeper is excluded. If fewer than ten outfield players have positions at the reference, fall back to the precomputed lines and say so in one status line.
- **Locked membership is kept.** Templates assign once at the reference instant and never re-sort during playback, consistent with the fixed-order decision (crossings allowed; the "Order by current position" toggle is independent).
- **UI.** In Display settings > Lines: a "Line structure" select (Auto 3, Auto 4, then the 13 templates), plus a "Custom" entry with a text field (`4-2-3-1`) and a collapsed per-player assignment list per pitch. Per-pitch because A and B may be different teams. Stored in the URL.
- **Touchpoints.** `Metrics.jsx` (legend, four plots, "line spacing" for N lines), `Pitch.jsx` (line drawing), `markers.js` (`depthIndex`/`depthInk` need five distinct, colorblind-safe depth colours), `lineNames`, `view.js` (setting validation), `data.js` (apply template after `readClip`).
- **Risk.** Template labels imply a real tactical formation; copy must say "grouped by position at start", as Match Echo's README does. Missing or extrapolated positions in SkillCorner can break a template; show the dashed-border estimate state already used elsewhere.
- **Acceptance.** Unit tests (Node) for `formationCounts` and `templateLines` on three clips; Playwright: choose 4-2-3-1 on both pitches, check four plots and line count; custom invalid string shows an inline error; layout test unchanged.

## 4. Recovery-event-aligned comparison mode

Match Echo: windows around a ball recovery (default -5 s to +15 s), alignment options (attack start, first pass, first forward pass, recovery, attack end), a shared window clipped to what both sides have, anchor clocks per side, previous/next stepping through filtered candidates.

- **Why this needs new data.** Today every clip is a phase with 51 resampled frames and a percent-of-duration cursor. Event alignment needs pre-event context and real seconds.
- **Data model.** New clip kind in the same manifest: `label: "Ball recovery"`, clip fields `anchor: {t, frame, kind}` (seconds from clip start), `hz` retained, and uniform 10 Hz frames (201 samples for 20 s; IDSSE down-sampled from 25 Hz). Players, `lines`, `events`, `phases` unchanged. Size about 40–60 KB per window; Match Echo used 12 per team and half; at 50 KB per window that would add about 50 MB for 20 SkillCorner matches. Cap at 4 per team and half (about 15 MB) and lazy-load by match.
- **Preprocessing.** `recovery_clips.py` reads SkillCorner dynamic events (`recovery`, `pass_interception` with first-player-possession, no preceding interruption) and DFL `BallClaiming` plus qualifying tackles. DFL event times are rounded to the nearest tracking frame and flagged "event time" in provenance, as in Match Echo. Clip window: up to 10 s before and 30 s after, clipped at period boundaries, never bridging half time or filling missing coordinates. Metrica is excluded (no comparable recovery events in the shot-based samples).
- **UI.** New control group "Alignment" above the timeline: `Align by` = Percent of duration (default, unchanged) or Ball recovery; `Window` = seconds before and after. In event mode the shared cursor is in seconds relative to the anchor (-5 s ... +15 s); both clips map `t = anchor + tau`; the window is the intersection, trimmed with a one-line notice. Heatmap, trajectories, formation exposure and metric plots read the same mapped time. Selector shows only recovery clips when the mode is on.
- **Metrics.** Add "Change since event" (series minus its own value at the anchor) as an optional plot toggle; line height, width and spacing already exist.
- **Risks.** (a) Largest change to timeline semantics; keep percent mode byte-for-byte unchanged and guarded by the existing `playback.py` test. (b) The 51-frame assumption in `phaseAt` and interpolation must be replaced by `frames.length`-based indexing. (c) Windows may contain several possessions; keep event-strip markers rather than implying continuity (Match Echo's wording). (d) Do not claim reaction time or causation.
- **Acceptance.** Python: each window contains frames at the claimed anchor, within one sample of the source event; `validate.py --with-raw` compares anchors and frame ranges to raw. Playwright: percent mode pixel-identical to today; recovery mode at -5 s, 0 s, +15 s shows the same event on both sides; seeking away and back reproduces pixels; layout 0.000 px.

## 5. Research documents and RQ into REPORT

Material to reuse from `Match_Echo_Research_Document_EN.md`: section 2 (problem and users), 3 (research questions), 9 (related work and design position), 10 (evaluation plan and the small study), 13 (limitations and open decisions).

- Rewrite in the voice of the existing `docs/REPORT.md` (RQ-D, RQ-I) and reframe around phases; add a short "Lineage" paragraph stating that event-aligned comparison started in the Match Echo prototype and is now an optional mode.
- New file `docs/EVALUATION.md` with the course-scale evaluation: technical checks, 3–5 case studies, a 5–8 person task check (animation vs average positions vs multiple exposure), explicitly not a formal user study.
- Effort 1 d, no code. Acceptance: every claim in the report traces to an existing figure, test or provenance file.

## 6. Optional: convex hull, velocity arrows, pass network

- **Hull and velocity.** Pure client side from `frames` (no data change). Hull of the selected line or outfield players, drawn as a thin outline; velocity as short arrows over a >=1 s central difference (the 51-frame clips are too coarse for Match Echo's 0.3 s lookback; on recovery clips with 10 Hz frames the 0.3 s rule applies). Toggle under Display settings > Team shape, off by default. 1 d.
- **Pass network.** Needs preprocessing: events currently carry only `player` and `team`. Add `to` (receiver), start and end positions for completed passes (SkillCorner dynamic events and DFL events provide targets), then nodes at mean pass locations and edges weighted by count, as in Match Echo `passingNetwork()`. 2 d. Clutter risk is high on two pitches; ship only if a case study needs it.
- **Acceptance.** Pixel change when toggled; off by default keeps existing tests identical.

## Assets to leave behind

Do **not** copy Match Echo's `public/assets/crest-*.png` and `player-*.png` or `profiles.json`. They are official club photos and badges fetched from club sites; Match Echo's own README notes the images keep their original rights, and this project forbids scraping profile sites. Use team-colour numbered jerseys and text initials. SkillCorner (MIT) and DFL/IDSSE (CC BY 4.0) data attribution stays as in `DATA.md`.

## Not ported

Match Echo's data library / JSON import (64 MB IndexedDB bundles) and Auckland-centric player profiles; both add surface area without serving the RQs.
