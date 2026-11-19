# CGT 570 · Comparing football phases with formation-line exposures

Purdue CGT 570 Information Visualization, Fall 2026. Group course project. Instructor: Yingjie Victor Chen. Text: Colin Ware, *Information Visualization: Perception for Design*, third edition (2013). Page references are approximate.

Implement on LAPTOP-A02R070K in the supplied CGT570 project root. If the project drive is unavailable, use Projects/cgt570-phase-line-vis under the user's home directory. Follow the prohibited locations and repository boundaries in AGENTS.md. Use one new private GitHub project repository.

## 1. Project brief

Rebuild the lost Mac course prototype from the specification. Use public continuous full-match tracking and synchronized events to compare how a team, or two different teams, organize themselves during comparable phases. A user selects matches, then complete intervals of roughly 10–30 seconds from suggested phases or by brushing boundaries. Full-match data supports the calculations while the analysis unit remains the short interval. Full-match visual comparison comes later.

Show vertical pitch sketches with the focal team attacking upward. Use one larger pitch for review or two equally sized pitches side by side. Compare, for example, a first-half buildup ending in a shot with a second-half buildup in the same match. Allow comparisons across teams and matches, including possession, defense and transition.

Automatically connect three or four lines of outfield players and use multiple exposures to show their movement. Include phase, possession, pressure, events and an interactive player card with local individual measures. Use diverse public datasets with continuous tracking. The earlier Australian prototype used the first ten SkillCorner 2024/25 matches. The course catalog now covers all twenty. Keep the interface light, professional and concise. Explain the research question, contribution, significance and limits at course-project scale.

## 2. Design conventions

- Normalize direction so the own goal is at the bottom. Share one metric projection across single and dual layouts.
- Start with linear time normalization and equal-length resampling. An enhancement uses piecewise linear alignment at start, midfield entry, final-third entry and shot.
- Lock line membership within a clip. Plot line height, width, compactness and inter-line spacing against normalized time below each pitch.
- Link timeline, pitches and charts. Selecting a time or line highlights the corresponding time or line in both views.
- Adjust exposure interval, opacity decay, sample density, player and ball visibility and opponent fade/hide. Default to a static composite. Make playback deliberate. Prioritize visible lines over multiple trails from 22 individuals.
- Optional cross-clip superposition uses different colors on one pitch. The primary comparison is juxtaposition.
- Use phase bands and event ticks on the timeline. Identify the phase, possession and carrier at the current instant and allow pressure highlighting.
- Base player cards on tracking and events. Use only compliant local caches for external context.
- Give comparable phases an operational definition. For example, stable control starts in the defensive third, progresses to the attacking third and ends in a shot or disruption around the box without an intervening dead ball or change of possession. Treat automatically detected boundaries as suggestions.

## 3. Questions, value and contribution

**RQ-D.** How can 10–30 seconds of tracking become comparable formation-line movement, through segmentation, stable membership, direction/time alignment, multiple exposures, juxtaposition, behavioral layers and interaction?

**RQ-I.** Can aligned static exposures reveal structural differences that are difficult to retain from animation or an event map, across halves, teams or matches? Can the card connect line movement to individual runs or passes? Answer with cases.

The visual unit is the line coaches discuss when describing shape. It can show whether spacing opens, whether the block steps together or narrows on one side. Public sources support reproducibility without video reconstruction. Equal aligned views and persistent marks address working-memory limits and change blindness. Behavior and individual contributions remain inside the team comparison.

Related work emphasizes event narrative (Perin, Vuillemot and Fekete, *SoccerStories*, 2013), video overlays (Stein et al., *Bring It to the Pitch*, 2018), within-match formation evolution (*ForVizor*, Wu/Xie et al., 2019), and expert situation retrieval or trajectory aggregation (Andrienko et al., 2019/2021). See also Perin et al.'s 2018 sports visualization STAR. The proposed contribution combines short comparable phases, automatic line objects, static exposures, vertical juxtaposition and individual drill-down on reproducible data.

| Perceptual basis | Design implication |
| --- | --- |
| Ware ch. 4 Color for Labeling and ch. 5 Visual Salience | Distinct nominal line colors. Avoid tasks that require searching for a color/shape conjunction. |
| Ch. 6 Static and Moving Patterns | Gestalt continuity and connection group line members. Keep membership and colors stable. Motion belongs to the cursor or requested playback. |
| Ch. 9 Animated versus Static Presentations; Tversky et al. 2002 | Use static exposures for comparison and playback for ordering. |
| Ch. 11, pp. 379–380 | Roughly three working-memory chunks motivate three or four aligned lines. |
| Ch. 11, p. 381 onward; Rensink 2000 | Persistent traces address change blindness. |
| A5 brushing, pp. 407–408 | Link time and highlight across views. |
| G11.3, about p. 412; Plumlee and Ware 2002/2006 | Keep both pitches visible instead of requiring view switching. |
| A7/A8, pp. 413–416 | Offer opponent fading and hiding, default to fading. |
| A9 Dynamic Queries, pp. 417–420 | Redraw in response to clip, duration, line count, exposure and layout controls. |
| Gleicher et al. 2011 | Juxtaposition compares clips. Superposition retains multiple instants within each clip. Explicit relationships can supplement both. |

## 4. Data and admission decisions

Require continuous tracking, preferably all 22 players and the ball, compatible events, usable terms and a reproducible download. StatsBomb 360 freeze frames lack continuous paths. Last Row, SoccerNet-Tracking and Alfheim have limitations in player/ball coverage, overlap with video methods, terms or accessibility.

**SkillCorner Open Data.** All 20 games in the pinned 2024/25 A-League index, 10 fps broadcast tracking with extrapolation, MIT. Named teams and Dynamic Events accompany Phases of Play. In-possession labels include BUILD UP, CREATE, FINISH, TRANSITION, DIRECT, QUICK BREAK, SET PLAY and CHAOTIC. Out-of-possession labels include LOW/MEDIUM/HIGH BLOCK and defense of transitions, quick breaks, direct play and set plays. Display is_detected and skip body-pose files (roughly 3.3 GB each). This source connects to the earlier prototype. [Official repository](https://github.com/SkillCorner/opendata)

**IDSSE.** Seven matches, two Bundesliga and five Bundesliga 2, with 25 Hz official TRACAB Gen5 optical tracking and synchronized DFL events. CC BY 4.0, acknowledge DFL. Optical data is preferable for geometry and physical measures. Define phase cuts locally. The original XML totals about 2.63 GB. Five games share Fortuna Düsseldorf as home team. Paper Table 1 lists Köln–Bayern (J03WMX), Bochum–Leverkusen (J03WN1) and Düsseldorf against Nürnberg (J03WPY), Regensburg (J03WOH), St. Pauli (J03WQQ), Rostock (J03WOY) and Kaiserslautern (J03WR9). Use the paper IDs despite mirror-card discrepancies. [Paper](https://doi.org/10.1038/s41597-025-04505-y) · [Mirror](https://huggingface.co/datasets/pysport/idsse-data)

**Metrica sample-data.** Three anonymous prototype games, approximately 25 Hz per loader documentation, synchronized events, source acknowledgment requested, no SPDX license stated. Display shirt numbers. [Official repository](https://github.com/metrica-sports/sample-data)

**PFF FC 2022 World Cup, optional.** Official form covers 64 matches, broadcast tracking, events and play-by-play grades. Tracking is compressed per game as {game_id}.jsonl.bz2. The original release had one events.json; the enhanced structure separates Event Data by match, Metadata and Rosters, with a specification PDF. Determine frequency from file timestamps. kloppy 3.19.1 provides pff.load_tracking(meta_data, roster_meta_data, raw_data), including coordinates, sample_rate and only_alive. Events and grades need a separate parser. [Official application](https://www.blog.fc.pff.com/blog/pff-fc-release-2022-world-cup-data) · [Enhanced release](https://www.blog.fc.pff.com/blog/enhanced-2022-world-cup-dataset) · [Loader](https://kloppy.pysport.org/user-guide/loading-data/pff/)

Admit PFF only after obtaining the official files and retaining terms that allow course use, verifying usable short-window tracking quality, disclosing broadcast extrapolation and checking reliable event alignment. If synchronized automatic cutting is unavailable, manual windows require independently justified timing. Skip when application, permission or alignment fails. The blog supplies no dataset SPDX identifier. API Sandbox and generic service terms do not establish dataset permission. Where redistribution or public demonstration is restricted, keep files and clips local and demo another source. Use grades only where permitted. Its possible contribution is a third, national-team case; any thesis use was a retrospective audit. M1–M4 proceed independently.

## 5. Methods

**Segmentation.** Recommend editable 10–30 second windows. Join continuous SkillCorner BUILD UP, CREATE and FINISH rows using phases_of_play.csv. Use BLOCK or TRANSITION rows for defensive tasks. For event-derived cuts, freeze control-change boundaries, fouls and dead balls. Buildup-to-shot needs rear-field origin, progression and shot or disruption. Define defensive blocks from opponent possession and focal position. Use a pressure event or a disclosed carrier-radius and advanced-defense heuristic. Emit match, team, phase, start, end, terminal event, half and direction.

**Formation.** Bialkowski et al. (ICDM 2014) assign roles; Shaw and Glickman infer dynamic formations over longer, roughly two-minute windows. Here, exclude the goalkeeper by official role or deep low-variation position. Partition ten outfielders' normalized longitudinal coordinates into three or four groups using largest gaps or k-means. Fix membership using the beginning or whole-window vote. Anchor each line's lateral order at segment start. Let the reader switch to current-position ordering. Document any smoothing. Optional convex hull, spacing, width, depth and centroid complement the lines. Named formations are heuristic interpretations.

**Alignment and exposures.** Rotate to positive attacking x, invert x on the screen's vertical axis and map y horizontally. Resample both intervals to equal frame counts over 0–1. Optional event-landmark alignment relates to Andrienko's time-homomorphic reference systems. Vary opacity or width toward the current/end instant. Player ghosts, if used, remain faint. Avoid autoplay.

**Player measures.** Compute before serving clips. Sum filtered frame displacements; count contiguous sprint bouts above a frozen threshold (suggested ≥25 km/h); retain peak speed. Treat extrapolated broadcast samples with care. Count event touches and completed/attempted passes; disclose any ball-proximity proxy. Show a position heatmap and position or clip line assignment. Distinguish to-cursor and full-match scopes. Optional xT can use socceraction/Karun Singh and xG an open location model. Identify the local model explicitly.

## 6. Repository, architecture and interface

Create one private project repository under the verified account. Use the preferred name and alternate in AGENTS.md. Invite supplied collaborators only. Use MIT for code, dataset-specific terms for data. README, LICENSE, DATA.md, AGENTS.md and PROJECT_SPEC.md belong at root. Keep downloads in ignored data/raw/, a few permitted short samples in data/processed/, and licensed static context in data/enrichment/. Put scripts in preprocessing/, React + Vite in web/ and methodology/report in docs/. Avoid LFS and release assets by default. Reconsider external hosting only where examples are insufficient and redistribution is clearly permitted.

Python + kloppy loads, segments, orients, locks, aligns and measures. Serve compact clip JSON and an index. A 20-second clip at 10 Hz typically fits in tens of kilobytes in compact form. Keep raw match files outside the browser. A thin FastAPI service is a future option for arbitrary windows.

1. Header with a concise wordmark, match and clip controls for each active pitch, and one/two pitch toggle.
2. Full-width timeline with phase bands, pass/shot/loss ticks, possession strip, clip bounds and shared draggable cursor.
3. One larger centered or two equally sized vertical Canvas 2D pitches showing line exposures.
4. Aligned metric plots for height, width, compactness and spacing under each pitch.
5. Controls for three/four lines, exposure spacing and decay, players, ball, opponent fade/hide, phases, pressure, playback and optional overlay.
6. Independently toggle clip team/player heatmaps and player/ball trajectories. Provide bandwidth, opacity, team colors, temporal fading, stroke width, player filtering and ball highlight. Interpolate timestamped tracking on a shared animation-frame clock at 0.5×, 1× or 2×. Cache static drawing layers and keep React updates outside the animation loop.
7. Player drawer with name/number/position, optional licensed photo, to-cursor/full-match switch, measures and small heatmap.

Use IBM Plex Sans and IBM Plex Mono with tabular numerals and system fallbacks. Use an 11/12/14/16/20 px scale, label line-height 1.25 and body 1.4. Page and panels #FFFFFF, light green pitches with white markings, dark ink and cool neutral dividers. Use no cream or beige surfaces. Use deep blue #15557D and burnt orange #98420F for team identity. Use separate plum-gray strokes for formation lines, with solid, dashed and dotted patterns for defense, midfield and attack. Add dash-dot for the upper midfield in four-line mode. Use an 8 px rhythm, 24–32 px page margins and 24 px between pitches. Use short English labels. Exclude marketing copy, apologetic preambles, gradients, glass effects and decorative illustration.

Prefer entirely local player context. Photos, ages, market value and season statistics are optional. Map verified player IDs to Wikidata QIDs if used. Wikidata data is CC0; Commons files have individual attribution and license requirements. Respect rate limits and identify the client. Transfermarkt disallows scraping, Sofascore does not offer the relevant public API, and FBref/Sports Reference restrict automated access and redistribution. Do not implement their wrappers or internal endpoints. Opta/Stats Perform is commercial. Third-party API packages are unnecessary. The source specification permits attributed manual sharing when a license allows it.

## 7. Evaluation

Prepare two or three comparison cases. Prefer same-team first/second-half buildups ending in shots, different teams in one match, and a SkillCorner cross-match case. Add a national-team example only if PFF passes its gate. Pair pitches and small multiples with observations about structure and the memory load of animation. Invite an instructor, TA or one or two football-familiar peers to select games/clips, switch layouts, adjust styles, inspect a player and describe a difference. Record actual feedback separately from implementation checks. Defend design choices with Ware and Gleicher. Exclude thesis trials, formal accuracy tests, SUS and IRB workflows.

## 8. Scope and collaboration

This group course project uses public tracking and events, compares structural style, encodes formation lines in static exposures and evaluates with cases and walkthroughs. The separate individual thesis concerned broadcast reconstruction, team defense, video/2D replay and a within-subject accuracy study. Do not access its repository, directory or external drive. The projects can share possession as a unit, orientation and independently defined geometric concepts. The thesis documentation describes Pressing, Retreating and Holding shape. A frozen five-state taxonomy has not been established for this project. Exclude YOLO, ReID, homography, off-screen reconstruction, thesis answer keys and its experimental workflow.

Divide responsibilities among data/preprocessing, frontend/encoding and report/perceptual rationale. People may cover multiple roles. Do not invent names. Protect main and merge feature branches through a PR with another member's review. Never force-push main or commit secrets, raw files or machine-specific absolute paths.

## 9. Implementation route

M0 reviews the design and open issues. The continuous-run instruction authorizes implementation. On Windows install Git.Git, Python.Python.3.12, OpenJS.NodeJS.LTS and GitHub.cli as needed. Check gh authentication. Create a Python 3.12 venv, install requirements, install web dependencies and run Vite. If necessary use process-scoped RemoteSigned or the executable directly.

- **M1** initializes repository and docs, downloads Metrica, processes two manual windows, normalizes attack, locks three lines and ships a working single/dual Canvas exposure view. A clone must open with equal vertical pitches, visible line movement and no raw files tracked.
- **M2** downloads SkillCorner, uses kloppy, recommends phases and shows events, states, possession and is_detected. Select BUILD UP–FINISH clips on either side with visible broadcast disclosure.
- **M3** loads IDSSE via sportec, generates shot-ending possessions and adds alignment, brushing and metrics. Run at least one German-league case and exclude XML.
- **M4** implements player cards, local measures, style controls, cases, walkthrough and report. Check language, theme, sources and research boundaries. Full-match comparison remains future work.
- **M5** requires section 4 admission. If admitted, parse events and tracking, produce one or two cases and label broadcast origin. Check distribution permission and grades.

## 10. Open questions

Brightspace deliverables and deadline are unknown. Use Ware third edition unless the instructor changes the requirement. The Windows project location, vertical pitch, single/dual layout and dual primary sources are decided. Verify GitHub owner and any future collaborator names. No PFF application is required to begin. Revisit any proposed five-state taxonomy only with a course-specific definition.
