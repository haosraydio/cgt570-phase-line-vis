# Data sources

The root MIT license covers project code. Dataset terms apply separately to derived examples. Download scripts cache raw files in ignored data/raw/. Only short processed examples are served.

## Metrica Sports

Sample Game 1 comes from the [official sample repository](https://github.com/metrica-sports/sample-data). Thanks to Metrica Sports for synchronized anonymous tracking and events. The source requests acknowledgment for public use and provides no SPDX license. We credit the source in the interface. The examples rotate and resample two 20-second windows and assign geometric lines. For new distribution contexts, consult the source terms.

With the project venv active, run `python preprocessing/download_metrica.py` then `python preprocessing/metrica_clips.py`.

