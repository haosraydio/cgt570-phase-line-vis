# Decisions

- Use English by default and keep a single private course repository. Branch changes for teammate review.
- Serve small precomputed JSON clips through Vite. Keep source match files local.
- Metrica uses two 20-second home-team windows ending at manually chosen shots, one in each half. Home attacks positive x before halftime and negative x afterward, verified against shot endpoints.
- In normalized Cartesian coordinates, rotate both axes for reverse attacks. Store centered meters, then project attack distance upward and positive lateral distance to screen left.
- Resample to 51 normalized instants using the nearest available tracking sample. Reject missing stretches longer than one second. Use the median longitudinal position in the window and minimum within-group squared error over contiguous partitions. Prefer at least two players in each line, and exclude the goalkeeper. Keep membership fixed and order each polyline laterally at draw time.


- SkillCorner recommendations use consecutive BUILD UP, CREATE and FINISH rows with matching half, team and exactly adjoining frame boundaries, and no internal loss. Keep the earliest qualifying 10–30 second chain per team in each example match plus a medium block. The phase owner determines attack direction. Preserve detection flags from the jsonl alongside kloppy coordinates.
- IDSSE matches events by UTC timestamp to the nearest optical ball sample within 25 ms. Use the last revision per event ID, honor deletions, require live-ball possession for the shooting team and stop at restarts, fouls, control changes or the 30-second limit. Reject intervals under 10 seconds. Prefer a cross-half pair for the same team. Claim buildup only if the ball travels from the rear third to the final third. The two qualifying Bayern possessions are labeled possession to shot.
- Line height is mean distance from the defending goal line, width is lateral span, compactness is RMS outfield distance from the team centroid (smaller is tighter), and spacing is the longitudinal difference of adjacent line means. Charts use fixed meter scales shared across clips. The default numeric readout uses the deepest line or first gap. Click a legend item to choose another.

## Player measures and interaction

- Read full-match feeds at 5 Hz for physical measures. Sum adjacent 0.2-second displacements with speed at most 12 m/s; discard jumps and reset bouts across gaps, substitutions or half changes. Count a sprint once after five consecutive qualifying intervals at ≥25 km/h. Peak speed is the largest retained interval estimate. It remains sensitive to noise.
- To cursor starts at kickoff and stops at the last observation at or before the displayed sample. Full match covers all observed playing time, including stoppages. The 6 × 8 heatmap counts observed samples with each player's own attack pointing up. Card payloads are loaded on demand. Metrica retains jersey numbers only.
- Event touches are provider-specific involvement counts. Metrica counts passes, shots, recoveries and losses by the actor. Its PASS events count completed passes; a consistent denominator for failed attempts is unavailable. SkillCorner counts player-possession starts as touches and scores pass outcomes at possession end. IDSSE counts actor-attributed plays, other ball actions, claims and shots after event revision handling.
- Use an official carrier when available. Otherwise show the nearest player within 2 m of the ball, restricted to the known possession team, and mark the estimate. A ring marks the carrier. The optional pressure proxy outlines opponents within 3 m when their third-deepest player is at least 35 m from their own goal. A missing carrier leaves the proxy inactive.
- Metric coordinates use positive lateral distance to the attacking left. kloppy's Metrica CSV parser already reverses the source y coordinate. SkillCorner and sportec normalized coordinates need the opposite lateral conversion to match the Cartesian source frames.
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
