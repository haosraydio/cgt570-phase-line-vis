"""Read fixture metadata from cached provider records without loading tracking."""

import json
from datetime import datetime
from xml.etree import ElementTree as ET

from download import OUT, RAW
from download_idsse import MATCHES as IDSSE
from download_metrica import directory
from download_skillcorner import MATCHES as SKILLCORNER

FIELDS = {
    "date", "kickoff", "competition", "season", "home", "away",
    "score", "group", "teamKeys", "anonymized",
}


def fixture(stamp, competition, season, home, away, goals):
    info = {"competition": competition, "season": season, "home": home, "away": away}
    if stamp:
        info["date"] = datetime.fromisoformat(stamp).date().isoformat()
        if "T" in stamp:
            info["kickoff"] = stamp
    if all(g is not None and g != "" for g in goals):
        # XML goals are decimal strings. Zero is a reported score.
        info["score"] = [int(g) if isinstance(g, str) else g for g in goals]
    return {k: v for k, v in info.items() if v is not None and v != ""}


def skillcorner_info(match):
    path = RAW / "skillcorner" / match / "match.json"
    meta = json.loads(path.read_text("utf-8"))
    home, away = meta["home_team"], meta["away_team"]
    edition = meta.get("competition_edition") or {}
    info = fixture(
        meta.get("date_time"),
        (edition.get("competition") or {}).get("name"),
        (edition.get("season") or {}).get("name"),
        home["name"], away["name"],
        (meta.get("home_team_score"), meta.get("away_team_score")),
    )
    ids = {team["name"]: f"sc-{team['id']}" for team in (home, away)}
    return {**info, "group": "SkillCorner", "teamKeys": ids}


def idsse_info(match):
    meta = ET.parse(RAW / "idsse" / match / "meta.xml")
    general = meta.find(".//General")
    names = {t.get("TeamId"): t.get("TeamName") for t in meta.iter("Team")}
    result = general.get("Result")
    info = fixture(
        general.get("KickoffTime"), general.get("CompetitionName"), general.get("Season"),
        names[general.get("HomeTeamId")], names[general.get("GuestTeamId")],
        result.split(":") if result else (None, None),
    )
    ids = {name: f"idsse-{team_id}" for team_id, name in names.items()}
    return {**info, "group": "IDSSE", "teamKeys": ids}


def metrica_info(game):
    if game in (1, 2):
        info = {"home": "Home", "away": "Away"}
        ids = {side: side.lower() for side in ("Home", "Away")}
    else:
        meta = ET.parse(directory(game) / "metadata.xml")
        session = meta.find(".//Session[SessionType='Match']")
        score = session.find("MatchParameters/Score")
        names = {t.get("id"): t.findtext("Name") for t in meta.findall(".//Teams/Team")}
        home = away = None
        goals = (None, None)
        if score is not None:
            home = names[score.get("idLocalTeam")]
            away = names[score.get("idVisitingTeam")]
            goals = (score.findtext("LocalTeamScore"), score.findtext("VisitingTeamScore"))
        info = fixture(session.findtext("Start"), session.findtext("Competition"),
                       None, home, away, goals)
        ids = {name: team_id for team_id, name in names.items()}
    keys = {name: f"metrica-{game}-{team_id}" for name, team_id in ids.items()}
    return {**info, "anonymized": True, "group": "Anonymized", "teamKeys": keys}


def match_info(key, teams):
    provider, match = key.split("-", 1)
    if provider == "sc" and match in SKILLCORNER:
        info = skillcorner_info(match)
    elif provider == "idsse" and match in IDSSE:
        info = idsse_info(match)
    elif provider == "metrica" and match in ("1", "2", "3"):
        info = metrica_info(int(match))
    else:
        raise ValueError(f"Unsupported match: {key}")
    if set(info["teamKeys"]) != set(teams):
        raise ValueError(f"Provider teams differ from catalog teams for {key}")
    return info


if __name__ == "__main__":
    from clips import write_json

    for path in sorted((OUT / "catalog").glob("*.json")):
        manifest = json.loads(path.read_text("utf-8"))
        info = match_info(manifest["key"], manifest["teams"])
        # Keep other catalog fields, including segment availability, in builder order.
        updated = {k: v for k, v in manifest.items() if k not in FIELDS or k in info}
        write_json(path, {**updated, **info})
