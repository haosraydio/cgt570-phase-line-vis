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

After running all three source-specific download and clip commands above, run `python preprocessing/player_metrics.py` and `python preprocessing/validate.py`. Run the scripts sequentially from the project root. To preview the production build use `npm --prefix web run build` followed by `npm --prefix web run preview`. The processed examples and individual card summaries are sufficient for the web app. Rebuilding the source data requires network access and local disk space.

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
