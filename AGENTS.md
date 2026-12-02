# Working agreement for cgt570-phase-line-vis

English by default. Use English for the interface, tooltips, comments, commits, project documents, reports and handoffs. Keep technical names, public identifiers and commands in their original form. Implement PROJECT_SPEC.md.

## Scope and boundaries

This Purdue CGT 570 group course project compares formation lines over comparable 10–30 second phases on vertical 2D football pitches. Use public tracking and event data. Never open, read, write or commit to haosraydio/football-possession-thesis. Never access the separate football analysis and visualization thesis directory on D: or the external T7 drive (E:). Develop in the supplied Mac project root (`~/Documents/CGT570/cgt570-phase-line-vis`) using its `.venv`. The Windows copy on LAPTOP-A02R070K is frozen. Match Echo is read-only reference material. Never modify its enclosing football analysis directory or copy its crest or player images.

- Exclude video detection, YOLO, ReID, homography estimation and reconstruction of players from broadcasts.
- Exclude the thesis video-only versus video-plus-2D experiment, SUS and IRB procedures.
- Do not scrape Transfermarkt, Sofascore or FBref, or use unofficial wrappers or private endpoints.
- Keep raw files in ignored data/raw/. Never commit keys or machine-specific absolute paths. No default Git LFS or release hosting for IDSSE, SkillCorner or PFF. Keep PFF derivatives local unless terms specifically permit distribution.
- Distinguish IDSSE optical tracking from broadcast extrapolation at all times. Never invent author names, collaborators, endpoints, sampling rates or licenses.

## Repository and stack

One private project repository for code, documents, scripts and small permitted processed examples. Preferred name cgt570-phase-line-vis, alternate cgt570-formation-compare. Verify the authenticated GitHub owner. Use gh repo create with --private --source=. --remote=origin --push. Invite only supplied usernames. Protect main, use feat/... branches and reviewed PRs. Never force-push main.

Keep README.md, LICENSE (MIT for code), DATA.md, PROJECT_SPEC.md and this file at root. Use data/processed/ for clips, data/enrichment/ for sourced and licensed cached IDs or JSON, preprocessing/ for download, segmentation, alignment and metrics, web/ for React + Vite and docs/ for methods and reports. Describe data terms and retrieval in DATA.md.

Use Python 3.12 with venv or uv and prefer kloppy (Metrica, SkillCorner, sportec/IDSSE, pff.load_tracking). No documented PFF load_event in kloppy 3.19.1. Parse PFF events and grades separately if admitted. No backend needed for pre-cut JSON. Canvas 2D draws pitches and exposures. Limit D3 to scales, axes and brushing. On Windows use winget for Git.Git, Python.Python.3.12, OpenJS.NodeJS.LTS and GitHub.cli. Process-scoped RemoteSigned is an option for blocked scripts.

## Datasets

Prototype on Metrica sample-data (three anonymous matches). The two primary sources are SkillCorner Open Data (all twenty indexed 2024/25 A-League games, MIT, existing Phases of Play) and IDSSE (Bassek et al., 2025, seven games, CC BY 4.0, acknowledge DFL). Preserve SkillCorner is_detected and disclose broadcast extrapolation. Skip body pose. Use IDSSE IDs from paper Table 1: J03WMX, J03WN1, J03WPY, J03WOH, J03WQQ, J03WOY, J03WR9. Disregard the two inconsistent IDs on the mirror card. PFF is optional under specification section 4. Serve only compact pre-cut JSON to browsers.

## Product and methods

- Vertical pitch, own goal at bottom, attack upward. Rotate attack to +x, then map x to inverted screen height. Use one metric projection for a larger centered single pitch and two equal side-by-side pitches (default).
- Start with 10–30 seconds, linearly aligned to 0–1. Event-landmark alignment is an enhancement. Full-match comparison is future work.
- Partition longitudinal outfield positions into three or four lines by largest gaps or k-means and lock membership within the window. Treat named formations as interpretations. Emphasize lines over players.
- Show phase bands and event ticks, phase and possession, carrier and optional pressure. Clicking a player opens locally computed to-date and full-match measures. Cache any external context legally, preferably from Wikidata or Commons.
- Use a light professional theme, IBM Plex Sans with IBM Plex Mono tabular numerals, pure white page #FFFFFF, light green pitches with white markings and the team hues and patterned line styles in section 6. Use concise labels such as Match, Clip, Line, Exposure, To cursor and Full match. Avoid promotional language, apologetic preambles, gradients, glass effects and decorative illustration. Use one sentence for an empty state.
- Freeze and disclose sprint thresholds (suggested ≥25 km/h). Attribute optional xT/xG to the local open model.
- Evaluate with cases, walkthrough and design rationale grounded in Ware (third edition) and Gleicher's juxtaposition/superposition taxonomy.
