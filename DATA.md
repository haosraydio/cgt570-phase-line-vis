# Data sources

The root MIT license covers project code. Dataset terms apply separately to derived examples. Download scripts cache raw files in ignored data/raw/. Only short processed examples are served.

## Metrica Sports

Sample Games 1–3 come from the [official sample repository](https://github.com/metrica-sports/sample-data). Thanks to Metrica Sports for synchronized anonymous tracking and events. The source requests acknowledgment for public use and provides no SPDX license. We credit the source in the interface. The examples rotate and resample shot approaches from both halves and assign geometric lines. Games 1 and 2 use CSV tracking and events. Game 3 uses kloppy’s FIFA EPTS loader with the official metadata and tracking feed, and the synchronized event JSON. The downloader pins revision `e706dd506b360d69d9d123d5b8026e7294b13996`. For new distribution contexts, consult the source terms.

With the project venv active, run `python preprocessing/download_metrica.py` then `python preprocessing/metrica_clips.py`.

## SkillCorner Open Data

All 20 indexed matches come from the 2024/25 A-League release. Thanks to SkillCorner. The tracker runs at 10 Hz and includes extrapolated positions. A dashed player border means is_detected is false. Phase labels, event outcomes and team names come from the release. The source code and dataset carry the [upstream MIT notice](https://github.com/SkillCorner/opendata/blob/master/LICENSE). See the included notice in docs/licenses. Reproduce with `python preprocessing/download_skillcorner.py` and `python preprocessing/skillcorner_clips.py`. The downloader verifies tracking against the upstream LFS pointer.

## IDSSE

Bassek et al. (2025), [An integrated dataset of spatiotemporal and event data in elite soccer](https://doi.org/10.1038/s41597-025-04505-y). Thanks to DFL Deutsche Fußball Liga for the 25 Hz official optical tracking and synchronized match events. The [data](https://huggingface.co/datasets/pysport/idsse-data) are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Our derivatives cut event-aligned windows, rotate coordinates, resample positions, assign formation lines and compute summaries. Download and reproduce all seven allowed matches with `python preprocessing/download_idsse.py` and `python preprocessing/idsse_clips.py`. The XML stays in data/raw/. The mirror revision is `a715a38dfbaf5f58e431727c2b78d174101a703c`. The match allowlist follows Table 1 of the paper.

## Regenerating player cards

After running all three source-specific download and clip commands above, run `python preprocessing/player_metrics.py`, `python preprocessing/match_stats.py` and `python preprocessing/validate.py`. Run the scripts sequentially from the project root. To preview the production build use `npm --prefix web run build` followed by `npm --prefix web run preview`. The processed examples and individual card summaries are sufficient for the web app. Rebuilding the source data requires network access and local disk space.

## Match metadata in the catalog

Each manifest in `data/processed/catalog/` keeps its original `teams` dictionary and segment indices. Its optional `home` and `away` fields use those exact display names. Read `score` as **[home goals, away goals]**. In four IDSSE manifests the away team is first in `teams`. For example, Köln–Bayern lists Bayern first, while the recorded 1–2 score is in Köln–Bayern order.

| Fields | Meaning |
| --- | --- |
| `date`, `kickoff` | Calendar date in YYYY-MM-DD and the provider's ISO timestamp with its supplied offset or Z. The date uses the calendar day in that timestamp. |
| `competition`, `season` | Provider labels, such as A-League and 2024/2025. |
| `group`, `teamKeys` | Browse group (SkillCorner, IDSSE or Anonymized) and a mapping from each catalog team name to its stable key. Named clubs use provider-prefixed IDs. Anonymous keys are scoped to one sample game. |
| `anonymized` | True for each Metrica sample. Unknown metadata fields are omitted. |

SkillCorner supplies `date_time`, the nested competition and season names in `competition_edition`, and separate home and away goal counts in `match.json`. IDSSE supplies `KickoffTime`, `CompetitionName`, `Season` and `Result` in the DFL `General` record. Its home and guest IDs resolve to names in the team records.

Metrica Games 1 and 2 supply Home and Away labels and elapsed event times. Their files have no explicit fixture date or final score. Game 3's EPTS match session reports a start on 2019-02-21, competition “Demo” and Team A 0–2 Team B. Its `kickoff` stores the reported session start. The file supplies no season. All three games stay in Anonymized.

The optional `unavailable` list contains segment IDs with no usable automatic three-line grouping. Deep dive excludes these segments while the analysis selector retains them. The offline validator checks the list against the released geometry.

The source-specific clip builders populate these fields when writing a catalog. With raw metadata cached, run `python preprocessing/match_metadata.py` from the repo venv to refresh only the manifests. Run `python preprocessing/validate.py` for offline schema, home/away and coverage checks. Adding `--with-raw` also compares the released fields with provider records and audits the segment cuts.

## Released match inventory

The SkillCorner index revision is `4340d274572876239c154c90bc507a9b3250a656`. Each ID below identifies a downloaded match. Counts include every qualifying segment under that provider’s rules. [Pinned SkillCorner index](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/data/matches.json)

| Source | Match ID | Match | First half | Second half | Total |
| --- | --- | --- | ---: | ---: | ---: |
| IDSSE | J03WMX | 1. FC Köln vs FC Bayern München | 1 | 1 | 2 |
| IDSSE | J03WN1 | VfL Bochum 1848 vs Bayer 04 Leverkusen | 0 | 0 | 0 |
| IDSSE | J03WOH | Fortuna Düsseldorf vs SSV Jahn Regensburg | 2 | 0 | 2 |
| IDSSE | J03WOY | Fortuna Düsseldorf vs F.C. Hansa Rostock | 1 | 5 | 6 |
| IDSSE | J03WPY | Fortuna Düsseldorf vs 1. FC Nürnberg | 4 | 2 | 6 |
| IDSSE | J03WQQ | Fortuna Düsseldorf vs FC St. Pauli | 2 | 2 | 4 |
| IDSSE | J03WR9 | Fortuna Düsseldorf vs 1. FC Kaiserslautern | 4 | 1 | 5 |
| Metrica | 1 | Sample Game 1 | 13 | 11 | 24 |
| Metrica | 2 | Sample Game 2 | 11 | 13 | 24 |
| Metrica | 3 | Sample Game 3 | 11 | 9 | 20 |
| SkillCorner | 1874553 | Brisbane Roar FC vs Adelaide United Football Club | 32 | 21 | 53 |
| SkillCorner | 1886347 | Auckland FC vs Newcastle United Jets FC | 30 | 27 | 57 |
| SkillCorner | 1899585 | Auckland FC vs Wellington Phoenix FC | 20 | 21 | 41 |
| SkillCorner | 1925299 | Brisbane Roar FC vs Perth Glory Football Club | 29 | 22 | 51 |
| SkillCorner | 1927964 | Western Sydney Wanderers FC vs Wellington Phoenix FC | 27 | 25 | 52 |
| SkillCorner | 1953632 | Central Coast Mariners Football Club vs Melbourne City FC | 29 | 20 | 49 |
| SkillCorner | 1959846 | Melbourne Victory Football Club vs Western United | 25 | 18 | 43 |
| SkillCorner | 1986691 | Western Sydney Wanderers FC vs Auckland FC | 26 | 22 | 48 |
| SkillCorner | 1996435 | Sydney Football Club vs Adelaide United Football Club | 22 | 23 | 45 |
| SkillCorner | 1996436 | Auckland FC vs Macarthur FC | 27 | 25 | 52 |
| SkillCorner | 2006229 | Melbourne City FC vs Macarthur FC | 32 | 21 | 53 |
| SkillCorner | 2006363 | Melbourne Victory Football Club vs Central Coast Mariners Football Club | 28 | 25 | 53 |
| SkillCorner | 2007448 | Perth Glory Football Club vs Brisbane Roar FC | 16 | 27 | 43 |
| SkillCorner | 2007721 | Auckland FC vs Central Coast Mariners Football Club | 32 | 24 | 56 |
| SkillCorner | 2010085 | Melbourne City FC vs Central Coast Mariners Football Club | 23 | 24 | 47 |
| SkillCorner | 2011166 | Wellington Phoenix FC vs Melbourne Victory Football Club | 14 | 16 | 30 |
| SkillCorner | 2013725 | Western United vs Sydney Football Club | 17 | 23 | 40 |
| SkillCorner | 2015213 | Western United vs Auckland FC | 17 | 19 | 36 |
| SkillCorner | 2016236 | Western United vs Adelaide United Football Club | 16 | 25 | 41 |
| SkillCorner | 2017461 | Melbourne Victory Football Club vs Auckland FC | 26 | 13 | 39 |

## Recovery windows

Run `python preprocessing/recovery_clips.py` in the repo venv with the pinned SkillCorner and IDSSE feeds already in `data/raw/`. The generator requires no network. It writes a compact index and two gzip-compressed JSON files per match under `data/processed/recovery/`. One file contains the selected windows, the other contains player measures sampled at their source frame IDs. The app requests the index on entering recovery mode, geometry on selecting a match, and measures on inspecting a player.

| Source | Windows | Qualifying event |
| --- | ---: | --- |
| SkillCorner | 320 across 20 matches | A `player_possession` starting with `recovery` or `pass_interception`, flagged as the first player possession for that team possession, with an empty preceding interruption. The CSV provides team, event ID, match clock and frame. Positions include broadcast extrapolation and retain player detection flags. |
| IDSSE / DFL | 112 across 7 matches | A surviving `BallClaiming` record or a `TacklingGame` with `WinnerRole=withoutBallControl`, `PossessionChange=true` and `WinnerResult=ballClaimed`. The winner or claimant identifies the team. Revisions and deletions are resolved by event ID. |
| Metrica | 0 | Section 4 covers the two primary providers. The anonymous sample games retain their shot-approach workflow. Their raw action labels have no first-player-in-team-possession flag or DFL tackle qualifiers. |

Each window includes 201 samples at 10 Hz, with the annotated recovery at sample 50. Only complete −5 to +15 second intervals within the half qualify. Optical event times map to the nearest timestamp on the 25 Hz ball clock, within 21 ms. Sample positions come from the nearest optical frame on the 10 Hz grid, with earlier frames winning half-frame ties. SkillCorner uses its native 10 Hz frames. Null coordinates stay null. The window may include interruptions or further turnovers.

Within each team and half, sort eligible events by source frame and then event ID, retaining the first ID at each frame. Keep all when there are at most four. Otherwise select the chronologically first and last and the two ranks nearest one-third and two-thirds of the way between them. Drop a selected window if a required source frame is absent, either team has no position at the anchor, or the focal outfield cannot form four lines. The current release has four windows per team per half.

The `anchor` records the provider file, event ID, kind, team, original event time, original tracking frame, source rate, and seconds from window start. DFL also records the signed tracking-minus-event offset in milliseconds. Each frame carries its uniform sample index and original `sourceFrame`. Player cards use the latter for kickoff-to-cursor counts and the same 5 Hz movement method as phase cards. Run `python preprocessing/validate.py --with-raw` to compare released anchors and bounds with provider records.

## Matches directory logos

The 54 × 54 PNGs in `web/public/logos/` display in 18 px squares. They identify clubs and competitions in the course project. A mark can postdate the fixture. The logos are trademarks of their respective owners and are used here only for academic identification. The code and tracking-data licenses do not apply to these images. Metrica uses neutral text badges.

| Local file | Club or league | Source and rights |
| --- | --- | --- |
| `bundesliga-2.png` | 2. Bundesliga | [DFL bulletin, p. 1](https://media.dfl.de/sites/2/2025/04/DFL-64-2024-Medienrechte.pdf#page=1). Owner trademark. |
| `a-league.png` | A-League | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2023/09/A-league-Black-SVG.png). Owner trademark. |
| `bundesliga.png` | Bundesliga | [DFL bulletin, p. 1](https://media.dfl.de/sites/2/2025/04/DFL-64-2024-Medienrechte.pdf#page=1). Owner trademark. |
| `idsse-DFL-CLU-00000I.png` | 1. FC Kaiserslautern | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Logo_1_FC_Kaiserslautern.svg). Public domain per file page. Trademark. |
| `idsse-DFL-CLU-000008.png` | 1. FC Köln | [1. FC Köln site icon](https://cdn.shopify.com/oxygen-v2/46980/48554/101861/5211727/assets/favicon-Cmy51Hqy.svg). Owner trademark. |
| `idsse-DFL-CLU-000005.png` | 1. FC Nürnberg | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:1._FC_N%C3%BCrnberg_logo.svg). Public domain per file page. Trademark. |
| `sc-866.png` | Adelaide United | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/adelaide-united-logo.svg). Owner trademark. |
| `sc-4177.png` | Auckland FC | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/auckland-fc-svg-logo_c0466f.svg). Owner trademark. |
| `idsse-DFL-CLU-00000B.png` | Bayer 04 Leverkusen | [Bayer 04 Leverkusen](https://cdn-werkself-prod.bayer04.de/assets/b04-logo.svg). Owner trademark. |
| `sc-1802.png` | Brisbane Roar | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2026/07/brisbane-roar.png). Owner trademark. |
| `sc-870.png` | Central Coast Mariners | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/Central_Coast_Mariners_logo.svg). Owner trademark. |
| `idsse-DFL-CLU-00000Q.png` | F.C. Hansa Rostock | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:F.C._Hansa_Rostock_Logo.svg). Fußballclub Hansa Rostock e. V., [CC BY-SA 3.0 DE](https://creativecommons.org/licenses/by-sa/3.0/de/). Resized PNG under the same license. Trademark. |
| `idsse-DFL-CLU-00000G.png` | FC Bayern München | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:FC_Bayern_M%C3%BCnchen_logo_%282017%29.svg). Public domain per file page. Trademark. |
| `idsse-DFL-CLU-00000H.png` | FC St. Pauli | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Fc_st_pauli_logo.svg). Public domain per file page. Trademark. |
| `idsse-DFL-CLU-00000P.png` | Fortuna Düsseldorf | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Fortuna_D%C3%BCsseldorf.svg). Public domain per file page. Trademark. |
| `sc-1804.png` | Macarthur FC | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/macarthur-fc-logo.svg). Owner trademark. |
| `sc-2380.png` | Melbourne City | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/melbourne-city-logo.svg). Owner trademark. |
| `sc-868.png` | Melbourne Victory | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/melbourne-victory-logo.svg). Owner trademark. |
| `sc-1805.png` | Newcastle Jets | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/newcastle-united-logo.svg). Owner trademark. |
| `sc-871.png` | Perth Glory | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2026/11/Perth_PGFC_MAIN-1.png). Owner trademark. |
| `idsse-DFL-CLU-000011.png` | SSV Jahn Regensburg | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Jahn_Regensburg_logo2014.svg). Public domain per file page. Trademark. |
| `sc-869.png` | Sydney FC | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/sydney-fc-logo.svg). Owner trademark. |
| `idsse-DFL-CLU-00000S.png` | VfL Bochum 1848 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:VfL_Bochum_logo.svg). Public domain per file page. Trademark. |
| `sc-867.png` | Wellington Phoenix | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/wellington-phoenix-logo.svg). Owner trademark. |
| `sc-2902.png` | Western Sydney Wanderers | [A-Leagues](https://aleagues.com.au/wp-content/uploads/sites/17/2024/05/western-sydney-wanderes-logo.svg). Owner trademark. |
| `sc-1803.png` | Western United | [Western United](https://wufc.com.au/wp-content/uploads/sites/12/2023/11/TTB20-WUFC-ID-SYMBOL-RGB-3D-V2-4.webp). Owner trademark. |

## Full-match team stats

The 30 comparison packs in `data/processed/stats/` range from 795 to 1,749 bytes each. The 462-byte index gives the row count per fixture so the browser can reserve space before requesting a pack. Each row stores a pair of home/away values, their shares, an origin of `official` or `computed`, and its public page URL or provider file path. An all-zero row has null shares. The fixture’s home and away fields determine the order.

Published totals for 27 named fixtures are recorded in [the league snapshot](data/enrichment/published-match-stats.json). A-Leagues pages populate their figures after loading the public match centre and opening **All stats**. The snapshot retains the reported values so generating the packs works offline. DFL totals come from the public Bundesliga and 2. Bundesliga match statistics pages. Local Metrica, SkillCorner and DFL feeds supply the remaining 52 rows. Rebuild with the project venv using `python preprocessing/match_stats.py`. See the [definitions and source checks](docs/DECISIONS.md#full-match-team-statistics).
