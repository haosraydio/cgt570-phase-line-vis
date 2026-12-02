# Next steps

Step 0 ends with the current analysis UI and its data contract intact. Implement one numbered milestone at a time in the order below. The inventory of all deliverables, including deferred work, is in [Requirements](REQUIREMENTS.md). The design rationale and estimates are in the [port plan](PORT_PLAN.md).

At each milestone, run the production build, offline validator and four existing browser suites using the [validation commands](STATUS.md#run-and-validate). Preserve existing clip IDs and shared analysis URLs. Use the existing fixed-slot layout measurements as the baseline. Use public, attributed data only, keep raw inputs under ignored `data/raw/` and omit official crests and photos.

## 1. Match metadata

**Scope.** Add optional ISO match date, competition, home, away and integer score pair to catalog manifests. Read the pinned SkillCorner match JSON and allowlisted IDSSE metadata XML. Mark Metrica games anonymous and leave unavailable fields empty. Keep dictionary indices and segment rows stable. Use one team display-name helper and add a short date suffix to the match selector.

**Files.** Extend `preprocessing/clips.py`, the three source-specific `*_clips.py` scripts and `preprocessing/validate.py`. Regenerate `data/processed/catalog/*.json`. Update `web/src/data.js`, `Selector.jsx`, `web/tests/catalog.py` and `DATA.md`.

**Acceptance.** Check all 20 SkillCorner and seven IDSSE manifests against source date, score and home/away order, including a zero score and the zero-segment match. Check three anonymous Metrica entries. Compare all 30 segment lists and team indices to the Step 0 release and open an existing saved view.

## 2. Entry screen and tutorial

**Scope.** Pick a team, show its matches, then open Deep dive with two pitches. Anchor A to the chosen team and fixture. Prefer a second clip with the same team and phase label in the other half, then search other matches and use the documented example fallback. Use deterministic tie-breaking and exclude clips without usable tracking from pair selection. Keep empty matches visible. Add Back to start and a skippable first-visit tutorial with 3–5 anchored steps on real controls. Store completion locally and reopen via “?”.

**Files.** Add `web/src/Landing.jsx` and tutorial UI. Connect `main.jsx`, `view.js`, `data.js` and `layout.css`. Extend the catalog with a compact availability flag if needed to identify usable candidates before loading geometry. Add `web/tests/landing.py`. Give existing analysis tests an explicit analysis entry URL where they currently open the bare root.

**Acceptance.** Verify the fresh entry flow, all teams, anonymous samples and an empty match. Repeat the same eligible fixture choice and obtain the same pair. For match `sc-2006363`, skip the unavailable segment and retain usable alternatives. A bare URL opens the entry screen. The existing serializer removes `view` for the default Bayern pair, so give that analysis an explicit shareable URL. Check that copying it reproduces both pitches and that legacy URLs carrying `view` still restore the original analysis. Skip and complete the tutorial in separate fresh contexts, reload, then reopen via “?”. Popovers must leave measured analysis slots at 0.000 px movement across the four baseline widths.

## 3. Formation templates and custom grouping

**Scope.** Keep Auto 3 and Auto 4. Add the 13 named templates in the port plan and a custom per-pitch editor for counts and individual assignments. Exclude keepers, assign the ten observed outfielders by depth at the reference instant and lock membership through playback. Use clip start for phase clips and the event anchor once available. Explain grouping and fall back to auto lines when reference positions are insufficient.

**Files.** Add the grouping logic beside `web/src/data.js`. Extend `Controls.jsx`, `Pitch.jsx`, `Metrics.jsx`, `markers.js`, `view.js` and the per-panel state in `main.jsx`. Add focused Node tests and extend the browser line/selection checks.

**Acceptance.** Exercise all 13 presets and valid/invalid custom counts (2–5 lines, ten outfielders), duplicate assignments and missing positions. Test real clips from three sources. Apply 4-2-3-1 to both pitches, edit only B, seek, switch lateral ordering and reload the URL. Check stable membership, keeper exclusion, patterns, four metric plots, linked focus and original Auto-mode rendering.

## 4. Recovery-event-aligned comparison

**Scope.** Cut SkillCorner recoveries/interceptions and qualifying DFL claims/tackles using provider-specific possession and interruption rules. Store the event ID or equivalent provenance, source frame/time, clip kind and anchor. Keep at most four windows per team and half. Bound the source context to 10 s before and 30 s after, clip at period boundaries, and preserve missing coordinates. Resample to 10 Hz. Start comparison at −5 to +15 s where both clips cover it and expose the intersection in seconds. Metrica keeps its existing phase clips.

**Files.** Add `preprocessing/recovery_clips.py`. Extend `clips.py`, source parsers, `validate.py`, card snapshot generation where required, and processed assets. Update `web/src/{data,view,usePlayback,field,overlays}.js` and `main.jsx`, `Panel.jsx`, `Selector.jsx`, `Timeline.jsx`, `Pitch.jsx` and `Metrics.jsx`. Audit fixed endpoint 50 in trims and URL validation. Implement anchor-relative sampling for charts and layers. Extend playback/catalog tests and record extraction rules in `DATA.md` and `docs/DECISIONS.md`.

**Acceptance.** Raw-backed validation places each anchor within one source tracking sample of its verified event. Verify the cap, no half-time crossings and gaps in the output. Compare both clocks and the anchor event at −5, 0 and +15 s on a full pair. Check intersection trimming on a shorter pair, reversible seeking, per-side change since event, consistent tracks/plots/cards and shareable event state. Compare legacy percent-mode pixels at fixed cursors on the same browser. Measure the four established widths.

## 5. Case presets, task mode and research report

**Scope.** Package the three documented cases as named presets. Provide a simple task mode that presents the same pair and question with animation, average positions or multiple exposure. Define the averaging window and missing-data handling. Update the report's phase-comparison RQ-D/RQ-I, add Match Echo lineage and relate each question to a figure, measure or recorded observation. Extend the three cases toward the planned 3–5 where evidence warrants. Plan the proposed 5–8-person course task check and record the actual participation and findings. Keep the exercise within the course walkthrough boundaries.

**Files.** Add case definitions beside `web/src/view.js`. Connect selection and display conditions in `main.jsx`, `Controls.jsx` and `Pitch.jsx`. Extend `web/tests/playback.py` and URL checks. Update `docs/REPORT.md`, `docs/WALKTHROUGH.md` and figures. Add `docs/EVALUATION.md`.

**Acceptance.** A preset restores its exact clips, settings and cursor in a fresh context. All three conditions operate on the same intervals and preserve the layout. A reviewer can follow the task sheet and record an observation with its clip IDs and condition. Trace report claims to data, figures, technical checks or actual independent feedback. Keep uncollected feedback explicitly pending.

## 6. Optional overlays

**Scope.** First evaluate a thin hull and short velocity arrows for the selected line or outfielders. Derive velocity from real elapsed time and valid neighboring samples. Then consider a completed-pass network only for a case with reliable receiver and location data. Keep all layers off by default.

**Files.** Extend `web/src/overlays.js`, `Pitch.jsx`, `Controls.jsx`, `view.js` and playback tests. A pass network also needs completed-pass receivers and endpoints in the SkillCorner and IDSSE parsers, validation and the derived clips. Document timing and aggregation in `docs/DECISIONS.md`.

**Acceptance.** On a known clip, verify hull membership, velocity direction/units and breaks across missing data. For pass networks, check completed edge counts and endpoints against source records. Confirm each enabled layer changes the intended pixels and that disabling it restores the baseline. Ship only layers that support a documented comparison task.
