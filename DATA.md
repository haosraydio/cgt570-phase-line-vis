# Data sources

The root MIT license covers project code. Dataset terms apply separately to derived examples. Download scripts cache raw files in ignored data/raw/. Only short processed examples are served.

## Metrica Sports

Sample Game 1 comes from the [official sample repository](https://github.com/metrica-sports/sample-data). Thanks to Metrica Sports for synchronized anonymous tracking and events. The source requests acknowledgment for public use and provides no SPDX license. We credit the source in the interface. The examples rotate and resample two 20-second windows and assign geometric lines. For new distribution contexts, consult the source terms.

With the project venv active, run `python preprocessing/download_metrica.py` then `python preprocessing/metrica_clips.py`.


## SkillCorner Open Data

The two example matches come from the 2024/25 A-League release. Thanks to SkillCorner. The tracker runs at 10 Hz and includes extrapolated positions. A hollow player marker means is_detected is false. Phase labels, event outcomes and team names come from the release. The source code and dataset carry the [upstream MIT notice](https://github.com/SkillCorner/opendata/blob/master/LICENSE). See the included notice in docs/licenses. Reproduce with `python preprocessing/download_skillcorner.py` and `python preprocessing/skillcorner_clips.py`. The downloader verifies tracking against the upstream LFS pointer.
