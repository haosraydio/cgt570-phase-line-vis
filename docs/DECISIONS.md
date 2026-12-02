# Decisions

- Use English by default and keep a single private course repository. Branch changes for teammate review.
- Serve small precomputed JSON clips through Vite. Keep source match files local.
- Metrica uses every shot by either team in both halves. Take the preceding 20 seconds, limited by the start of the half, and require at least 10 seconds. Preserve the two original Game 1 fixture IDs. Shot approaches can include turnovers and restarts, shown in the phase band. Determine each half’s attack direction from the median signed shot endpoint across both teams.
- In normalized Cartesian coordinates, rotate both axes for reverse attacks. Store centered meters, then project attack distance upward and positive lateral distance to screen left.
- Resample to 51 normalized instants using the nearest available tracking sample. Keep broadcast gaps empty at the specified sample times. Use the median longitudinal position in the window and minimum within-group squared error over contiguous partitions. Prefer at least two players in each line, and exclude the goalkeeper. Keep membership fixed. Anchor each line's connections in starting lateral order.


- SkillCorner recommendations use consecutive BUILD UP, CREATE and FINISH rows with matching half, team and exactly adjoining frame boundaries, and no internal loss. Keep every qualifying 10–30 second chain and every 10–30 second medium-block row, using the defending team for the latter. The phase owner determines attack direction. Preserve detection flags from the jsonl alongside kloppy coordinates.
- IDSSE matches events by UTC timestamp to the nearest optical ball sample within 25 ms. Use the last revision per event ID, honor deletions, require live-ball possession for the shooting team and stop at restarts, fouls, control changes or the 30-second limit. Reject intervals under 10 seconds. Keep all qualifying shot endpoints. The default pair illustrates the same team in two halves. Claim buildup only if the ball travels from the rear third to the final third. The two qualifying Bayern possessions are labeled possession to shot.
- Line height is mean distance from the defending goal line, width is lateral span, compactness is RMS outfield distance from the team centroid (smaller is tighter), and spacing is the longitudinal difference of adjacent line means. Charts use fixed meter scales shared across clips. The default numeric readout uses the deepest line or first gap. Click a legend item to choose another.

## Player measures and interaction

- Read full-match feeds at 5 Hz for physical measures. Sum adjacent 0.2-second displacements with speed at most 12 m/s; discard jumps and reset bouts across gaps, substitutions or half changes. Count a sprint once after five consecutive qualifying intervals at ≥25 km/h. Peak speed is the largest retained interval estimate. It remains sensitive to noise.
- To cursor starts at kickoff and stops at the last observation at or before the displayed sample. Full match covers all observed playing time, including stoppages. The 6 × 8 heatmap counts observed samples with each player's own attack pointing up. Card payloads are loaded on demand. Metrica retains jersey numbers only.
- Event touches are provider-specific involvement counts. Metrica counts passes, shots, recoveries and losses by the actor. Its PASS events count completed passes; a consistent denominator for failed attempts is unavailable. SkillCorner counts player-possession starts as touches and scores pass outcomes at possession end. IDSSE counts actor-attributed plays, other ball actions, claims and shots after event revision handling.
- Use an official carrier when available. Otherwise show the nearest player within 2 m of the ball, restricted to the known possession team, and mark the estimate. A pennant marks the carrier. The optional pressure proxy outlines opponents within 3 m when their third-deepest player is at least 35 m from their own goal. A missing carrier leaves the proxy inactive.
- Metric coordinates use positive lateral distance to the attacking left. kloppy's Metrica CSV parser already reverses the source y coordinate. Game 3 EPTS retains the source y axis, as verified at the first pass. Reverse that axis for Game 3. SkillCorner and sportec normalized coordinates also need the opposite lateral conversion to match the Cartesian source frames.
- The boundary controls trim the pre-cut window to at least 10 seconds and retain the recommended window's locked membership. The linked clock then spans each trimmed interval. Playback uses the longer visible interval as the common playback duration. Move the handles back or switch away and return to restore the original bounds.
- Keep comparisons within one provider. Use English UI, local fonts, a keyboard-accessible player picker, local measures and no external biographies, photos or model-based xT/xG. Full-match browsing and cross-clip overlay are future extensions.

## M5 · PFF admission

Skipped. The project contains no official-form PFF delivery or retained dataset-specific permission for the course. Sampling frequency, usable tracking quality and event alignment therefore have no local verification. The three shipped sources support the case studies. No PFF application was submitted and no PFF files or grades were included.

## Collaboration and open items

The private repository belongs to the verified GitHub account. The hosting plan returned HTTP 403 for private branch protection. Use the feature PR and leave the merge to teammate review. No collaborator names were supplied. Brightspace deliverables, deadline and independent walkthrough feedback remain open.

## Playback and spatial layers

- Use a pure white page and panels, cool neutral controls, light green pitches and white pitch markings. The three comparison figures show the revised interface.
- Advance playback by elapsed high-resolution time on a single requestAnimationFrame clock. Interpolate each coordinate between its neighboring actual source-frame timestamps. Preserve gaps when an endpoint is missing. Keep player IDs, detection and carrier state discrete. At 1× the longer visible clip plays in real time and both pitches stay synchronized by elapsed fraction. Text and chart readouts refresh at up to 8 Hz. Scrubbing pauses immediately.
- Pre-index projected geometry and carrier IDs. Allocate backing canvases on layout/style changes, composite pitch markings, density and complete trajectories into one cached layer, and refresh exposure history at its sampling boundaries. Draw current positions and lines at display refresh.
- Clip heatmaps accumulate observed player residence on a 1 m grid with timestamp-based trapezoidal weights. Smooth the grid with a separable Gaussian kernel, truncated at three bandwidths. Density uses a common saturation function across both pitches, normalized by clip time. Team heatmaps sum player contributions. Show selected players with their own team's color. Full-clip trajectories use adjacent valid samples and break across missing positions. Optional fading emphasizes the end of the segment, and the highlighted ball has a violet stroke with a white casing.
- The options panel controls both pitches. Player selections are independent per pitch. Clicking a player adds them to the local selection. A card's map/trace action isolates that player on the corresponding pitch. Remove selected numbers below the pitch. Heatmaps and trajectories cover the currently trimmed segment. Full-match context remains available in the card.

## Expanded catalog and formation history

- Ingest the 20 matches in the pinned SkillCorner index, the seven allowlisted IDSSE matches and Metrica Games 1–3. Match IDs, revisions and reproducible source commands are in [Data sources](../DATA.md). Keep source-derived examples comparable within their provider. Both selectors can filter the whole source or a single match by focal team, half and segment type. Keep zero-result matches visible.
- Eager-load one compact catalog per match. Each segment stores references to local team and type dictionaries plus its ID, half, start and duration. Fetch geometry only for a chosen clip and fetch one player’s card on inspection. Encode card timelines as successive integer deltas and changed density cells. The full-match summary also covers tracked players whose appearances yield no qualifying clip.
- Retain phase records when the corresponding broadcast samples are missing. Render gaps in trajectories and chart paths, mark unavailable readouts and suppress empty lines. A phase extending beyond its tracked half never borrows coordinates from the next half.
- The default line order follows left-to-right screen position at the trimmed segment start, with each missing player's earliest observed position as its fallback. The same connections drive the current line, all exposures and hit testing. The optional **Order by current position** control re-sorts each visible line at draw time. Role changes remain visible without automatic re-anchoring.
- **Current only** draws live lines. Exposure samples interpolate at exact elapsed seconds from the selected clip start. **Fade over time** starts at 48% opacity. Every fade interval halves the difference from the adjustable minimum. The defaults are 0.5 s spacing, a 3 s fade interval, a 14% minimum and all prior traces. A finite History keeps the latest 1–60 per pitch. **Persist all exposures** always retains the full history, encoding age in width and opacity. Seeking reconstructs these traces at the selected time.
- Older shared links convert an explicit frame interval to seconds using pitch A’s sampling grid and an explicit decay to its nearest supported half-life. Saved history limits and team-slot colors carry forward. Links without display settings use current defaults.

## Stable comparison workspace

Both panels reserve the same header, state, clock, pitch, chart, player-selection and boundary-control slots at each breakpoint. Missing data uses that geometry. Long labels expose their full text on hover. The player card opens in the native modal layer and the trim controls open over the panel.

A shared URL stores the source, both clip selections and filters, trims, selected players, paused cursor, speed, layout, focused line and display settings. Reset settings restores the display defaults. Swapping moves each complete selection to the opposite panel. The other-half shortcut searches A’s match, prioritizing the same focal team, then segment type, then closest duration and earliest start. A missing candidate disables the shortcut.

Outside form controls, Space plays or pauses, arrows step to the adjacent sample on the first available pitch, brackets change speed, and 1 or 2 changes the layout. Escape closes the modal card. Per-match role dictionaries supply hover labels without fetching a full player card.

## Team identity and player selection

- Club palettes use the 23 existing mark identifiers. Test candidates against the pitch’s relative luminance (at least 3:1) and prefer a separation of at least 95 in 8-bit RGB distance from an opponent. Try the club’s alternate swatches, then the shared display palette. These are display colors, not historical kit assignments. Metrica uses fixture-specific gray swatches.
- Resolve the visible fixtures in stable order, giving shared clubs priority. Manual choices are keyed to the club, including anonymous teams’ fixture-specific IDs. They take precedence. Focal jerseys are filled and subtle opponents have colored outlines. Heatmaps, player trails, chips and cards use the same resolved color.
- Use a separate plum-gray family for formation depth. Defense is solid, midfield dashed and attack dotted. Four-line mode adds dash-dot for high midfield. Pitches, metric traces and the line legend share these patterns. Time remains encoded by exposure width and opacity.
- Give every jersey a screen-size minimum and center its number. A square marks a goalkeeper and a triangular pennant marks the carrier. The ball has a white disk, dark border and dark center. A dashed jersey border identifies SkillCorner extrapolation. A player without coordinates has no marker at that instant. The picker and missing count preserve their identity without assigning a location.
- Provider roles supply the goalkeeper designation in IDSSE and SkillCorner. Metrica lacks role labels in the card feed. For each sufficiently observed team, use the deepest median longitudinal position for the focal team and the opposite extreme for the opponent. The tooltip and card label this designation as estimated. Tight clusters can overlap at their measured coordinates. The player picker provides access to an obscured number.
- Hover outlines the nearest visible player and shows identity, role and line. Click adds a persistent halo and opens the card. Selecting a focal outfielder focuses their line in both comparison charts and the shared legend. Other players and traces lose emphasis while remaining available as spatial context, following Ware’s highlighting rationale. Choosing a line directly switches from player to line focus.


## Per-pitch line grouping

Auto uses the precomputed groups based on median depth over the source clip. Each pitch can follow the shared Auto count or choose Auto 3 or Auto 4 independently. The seeded URLs and legacy `options.count` use the shared setting.

The 13 position templates follow the count patterns used in Match Echo. Each pattern partitions the focal outfield roster from the released Auto lines, which already exclude the goalkeeper. Sort by increasing attack-normalized x at the first source sample for phases or the anchor sample for recovery windows, then by y and roster index to resolve ties. Slice in order from the own goal. The pattern describes an analyst’s grouping. The tracker supplies the positions. SkillCorner’s dashed marker borders continue to identify extrapolation.

Templates require ten outfield positions. Custom accepts two to five positive counts totaling the clip’s outfield roster. Of the 1,022 released segments, 971 have ten start positions, one has nine and 50 have none for the focal outfield group. In the nine-player clip, custom counts such as 5-4 are available. An incompatible pattern or missing reference position falls back to the shared Auto count with a status message.

Membership stays locked through playback, seeking, trimming and changes of lateral drawing order. Manual swaps exchange two players across lines and preserve line sizes. A one-player band draws a ring at its position. Width is zero for a single observed member. Spacing uses adjacent line means. Each pitch uses its own groups for all four plots, exposures, hover labels and cards.

Shared legend focus follows the corresponding depth color and stroke pattern across pitches. With different counts, a legend button’s tooltip lists the pitches and local line names it represents. A pitch without that band retains its normal context. Changing clips keeps the count pattern and clears player-specific swaps. Swap A/B moves the complete configuration with the clip. The URL stores each explicit grouping with its slot and stores manual order as a validated permutation of that clip’s outfield indices.
