"""Build the small, observed-only JSON data package consumed by the static site."""
from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
import json
import math
import re
from pathlib import Path
import unicodedata
from typing import Any

from cbb.config import BASE_DIR, EXPORTS_DIR

NBB_SNAPSHOT_PATH = EXPORTS_DIR / "nbb_observed.json"
CBI_SNAPSHOT_PATH = EXPORTS_DIR / "cbi_observed.json"
SITE_DATA_DIR = BASE_DIR / "web" / "public" / "data"

METRIC_KEYS = {
    "minutes_pg": "minutes_per_game",
    "points_pg": "points_per_game",
    "three_made_pg": "three_made_per_game",
    "three_attempted_pg": "three_attempted_per_game",
    "two_made_pg": "two_made_per_game",
    "two_attempted_pg": "two_attempted_per_game",
    "ft_made_pg": "free_throws_made_per_game",
    "ft_attempted_pg": "free_throws_attempted_per_game",
}

CBI_METRICS = {
    "points": "points_total",
    "three_point_field_goals_made": "three_made_total",
    "three_point_field_goals_attempted": "three_attempted_total",
    "free_throws_made": "free_throws_made_total",
    "free_throws_attempted": "free_throws_attempted_total",
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _text(value: Any) -> str:
    return "" if value is None else " ".join(str(value).split())


def _key(value: Any) -> str:
    folded = unicodedata.normalize("NFKD", _text(value).casefold())
    return "".join(char for char in folded if not unicodedata.combining(char))


def _safe_id(value: Any) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", _key(value)).strip("-")
    if not slug:
        raise ValueError(f"Identificador vazio ou inválido: {value!r}")
    return slug


def _number(value: Any) -> int | float | None:
    if isinstance(value, bool) or value is None or value == "":
        return None
    try:
        parsed = float(str(value).replace(",", "."))
    except (TypeError, ValueError):
        return None
    if not math.isfinite(parsed):
        return None
    return int(parsed) if parsed.is_integer() else parsed


def _count(value: Any) -> int | None:
    """Return a non-negative integer count, preserving unknown/invalid values as missing."""
    parsed = _number(value)
    if parsed is None or parsed < 0 or not float(parsed).is_integer():
        return None
    return int(parsed)


def _empty_shooting_stats(points: int | None = None) -> dict[str, int | None]:
    return {
        "points": points,
        "two_made": None,
        "two_attempted": None,
        "three_made": None,
        "three_attempted": None,
        "free_throws_made": None,
        "free_throws_attempted": None,
    }


def _normalize_lnb_team_stats(
    boxscore: Any,
    home_score: int | float | None,
    away_score: int | float | None,
) -> list[dict[str, int | None]] | None:
    """Normalize LNB team shooting totals; free throws and other stats stay unknown."""
    if not isinstance(boxscore, list) or len(boxscore) != 2:
        return None
    normalized = []
    for side, points in zip(boxscore, (home_score, away_score)):
        if not isinstance(side, list) or len(side) < 4:
            return None
        counts = [_count(value) for value in side[:4]]
        if any(value is None for value in counts):
            return None
        two_made, two_attempted, three_made, three_attempted = counts
        if two_made > two_attempted or three_made > three_attempted:
            return None
        normalized.append({
            "points": _count(points),
            "two_made": two_made,
            "two_attempted": two_attempted,
            "three_made": three_made,
            "three_attempted": three_attempted,
            "free_throws_made": None,
            "free_throws_attempted": None,
        })
    return normalized


def _aggregate_lnb_shots(shots: list[dict[str, Any]], player_names: Any) -> dict[int, dict[str, Any]]:
    """Aggregate validated field-goal events without inventing points or free throws."""
    names = player_names if isinstance(player_names, dict) else {}
    result: dict[int, dict[str, Any]] = {}
    for side in (0, 1):
        attempts = {2: 0, 3: 0}
        makes = {2: 0, 3: 0}
        player_counts: dict[str, dict[int, list[int]]] = {}
        period_counts: dict[int, dict[int, list[int]]] = {}
        for shot in shots:
            if shot["team_index"] != side:
                continue
            points, period, made = shot["points"], shot["period"], shot["made"]
            attempts[points] += 1
            makes[points] += int(made)
            player_id = shot["player_id"]
            player_counts.setdefault(player_id, {2: [0, 0], 3: [0, 0]})[points][0] += int(made)
            player_counts[player_id][points][1] += 1
            period_counts.setdefault(period, {2: [0, 0], 3: [0, 0]})[points][0] += int(made)
            period_counts[period][points][1] += 1

        players = []
        for player_id, counts in player_counts.items():
            name = _text(names.get(player_id))
            if not name:
                continue
            players.append({
                "id": player_id,
                "name": name,
                "played": True,
                "stats": {
                    "points": None,
                    "two_made": counts[2][0],
                    "two_attempted": counts[2][1],
                    "three_made": counts[3][0],
                    "three_attempted": counts[3][1],
                    "free_throws_made": None,
                    "free_throws_attempted": None,
                },
            })
        period_shooting = [
            {
                "period": period,
                "two_made": counts[2][0],
                "two_attempted": counts[2][1],
                "three_made": counts[3][0],
                "three_attempted": counts[3][1],
            }
            for period, counts in sorted(period_counts.items())
        ]
        result[side] = {
            "stats": {
                "two_made": makes[2],
                "two_attempted": attempts[2],
                "three_made": makes[3],
                "three_attempted": attempts[3],
                "free_throws_made": None,
                "free_throws_attempted": None,
            },
            "players": players,
            "period_shooting": period_shooting,
        }
    return result


def _json_safe(value: Any) -> Any:
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if isinstance(value, dict):
        return {str(key): _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    return value


def _read_snapshot(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"Snapshot inválido em {path}: {error}") from error
    if not isinstance(payload, dict):
        raise ValueError(f"Snapshot inválido em {path}: esperado um objeto JSON")
    return payload


def _empty_coverage() -> dict[str, Any]:
    return {
        "games": 0,
        "completed_games": 0,
        "games_with_period_scores": None,
        "games_with_individual_boxscores": None,
        "games_with_team_stats": None,
        "games_with_player_game_stats": None,
        "games_with_shots": None,
        "athlete_records": None,
        "checked_reports": None,
    }


def _team_id(name: str, competition_id: str, source_id: str | None = None) -> str:
    return f"{_safe_id(competition_id)}-{_safe_id(source_id or name)}"


def _score_pair(value: Any) -> tuple[int | None, int | None]:
    if not isinstance(value, (list, tuple)) or len(value) != 2:
        return None, None
    left, right = _number(value[0]), _number(value[1])
    return (int(left) if left is not None else None, int(right) if right is not None else None)


def _has_period_scores(period_scores: Any) -> bool:
    """Require explicit per-period points for both teams; field-goal totals do not qualify."""
    if not isinstance(period_scores, dict):
        return False
    return all(
        isinstance(period_scores.get(side), list)
        and len(period_scores[side]) >= 4
        and all(_count(points) is not None for points in period_scores[side])
        for side in ("home", "away")
    )


def _normalize_period_scores(period_scores: Any) -> dict[str, list[int]] | None:
    if not _has_period_scores(period_scores):
        return None
    return {
        side: [_count(points) for points in period_scores[side]]
        for side in ("home", "away")
    }


def _season_entry(
    index: dict[tuple[str, str], dict[str, Any]],
    *,
    competition_id: str,
    competition_name: str,
    source: str,
    season_id: str,
    updated_at: str | None,
    kind: str,
) -> dict[str, Any]:
    key = competition_id, season_id
    if key not in index:
        index[key] = {
            "competition_id": competition_id,
            "competition_name": competition_name,
            "season_id": season_id,
            "source": source,
            "kind": kind,
            "updated_at": updated_at or _now(),
            "coverage": _empty_coverage(),
            "teams": {},
            "games": [],
            "athletes": {},
            "shots": {},
            "checked_reports": set(),
            "period_score_games": set(),
            "individual_boxscore_games": set(),
            "team_stat_games": set(),
            "player_game_stat_games": set(),
            "shot_games": set(),
            "athlete_coverage_known": False,
        }
    elif updated_at and updated_at > index[key]["updated_at"]:
        index[key]["updated_at"] = updated_at
    return index[key]


def _add_team(entry: dict[str, Any], team_id: str, name: str) -> None:
    entry["teams"].setdefault(team_id, {"id": team_id, "name": _text(name)})


def _add_nbb(nbb: dict[str, Any], index: dict[tuple[str, str], dict[str, Any]]) -> None:
    source = _text(nbb.get("source")) or "Liga Nacional de Basquete"
    global_updated = _text(nbb.get("updated_at")) or _now()
    competition_names = {"NBB": "NBB", "LDB": "Liga de Desenvolvimento de Basquete"}

    for game in nbb.get("games", []):
        if not isinstance(game, dict):
            continue
        competition_code = _text(game.get("competition")).upper() or "NBB"
        competition_id = competition_code.casefold()
        season_id = _text(game.get("season")) or "unknown"
        season_updated = _text(game.get("report_checked_at")) or global_updated
        entry = _season_entry(index, competition_id=competition_id,
                              competition_name=competition_names.get(competition_code, competition_code),
                              source=source, season_id=season_id, updated_at=season_updated, kind="lnb")
        teams = game.get("teams") if isinstance(game.get("teams"), list) else []
        home_name = _text(teams[0]) if len(teams) > 0 else ""
        away_name = _text(teams[1]) if len(teams) > 1 else ""
        if home_name:
            home_id = _team_id(home_name, competition_id)
            _add_team(entry, home_id, home_name)
        else:
            home_id = ""
        if away_name:
            away_id = _team_id(away_name, competition_id)
            _add_team(entry, away_id, away_name)
        else:
            away_id = ""

        home_score, away_score = _score_pair(game.get("score"))
        has_final_score = (
            home_score is not None and away_score is not None
            and (home_score, away_score) != (0, 0)
        )
        source_status = _text(game.get("status")).casefold()
        status = "final" if has_final_score else (
            "scheduled" if source_status == "scheduled" else "unknown"
        )
        if status != "final":
            home_score, away_score = None, None
        game_id = _safe_id(game.get("id"))
        raw_team_stats = game.get("boxscore")
        team_totals = _normalize_lnb_team_stats(raw_team_stats, home_score, away_score)
        period_scores = _normalize_period_scores(game.get("period_scores"))
        game_record = {
            "id": game_id,
            "date": _text(game.get("date")),
            "home_team_id": home_id,
            "home_team": home_name or "Equipe não identificada",
            "away_team_id": away_id,
            "away_team": away_name or "Equipe não identificada",
            "home_score": home_score,
            "away_score": away_score,
            "source_url": _text(game.get("url")),
            "status": status,
            "scheduled_time": _text(game.get("scheduled_time")) or None,
            "venue": _text(game.get("venue")) or None,
            "coverage": {
                "period_scores": "complete" if period_scores else "unavailable",
                "team_stats": "partial" if team_totals else "unavailable",
                "player_stats": "unavailable",
                "shots": "unavailable",
            },
        }
        if team_totals or period_scores:
            empty_home = _empty_shooting_stats(_count(home_score))
            empty_away = _empty_shooting_stats(_count(away_score))
            game_record["boxscore"] = {
                "scope": "game",
                "source": "lnb_game_report",
                "period_scores": period_scores,
                "home": {"team_id": home_id, "team_name": home_name,
                         "stats": team_totals[0] if team_totals else empty_home,
                         "stats_quality": "partial" if team_totals else "unavailable",
                         "players": [], "period_shooting": []},
                "away": {"team_id": away_id, "team_name": away_name,
                         "stats": team_totals[1] if team_totals else empty_away,
                         "stats_quality": "partial" if team_totals else "unavailable",
                         "players": [], "period_shooting": []},
            }
        entry["games"].append(game_record)
        entry["coverage"]["games"] += 1
        entry["coverage"]["completed_games"] += status == "final"
        if period_scores:
            entry["period_score_games"].add(game_id)
        if team_totals:
            entry["team_stat_games"].add(game_id)
        if game.get("report_checked_at"):
            entry["checked_reports"].add(game_id)

        raw_shots = game.get("shots")
        if isinstance(raw_shots, list) and raw_shots:
            shots = []
            for shot in raw_shots:
                if not isinstance(shot, (list, tuple)) or len(shot) != 7:
                    continue
                team_index = _number(shot[0])
                player_id = _text(shot[1])
                period = _number(shot[2])
                points = _number(shot[3])
                made = _number(shot[4])
                x, y = _number(shot[5]), _number(shot[6])
                if team_index not in (0, 1) or period is None or points not in (2, 3) or made not in (0, 1):
                    continue
                shots.append({
                    "team_index": int(team_index),
                    "player_id": player_id,
                    "period": int(period),
                    "points": int(points),
                    "made": bool(made),
                    "x": x,
                    "y": y,
                })
            if shots:
                entry["shots"][game_id] = shots
                entry["shot_games"].add(game_id)
                game_record["coverage"]["shots"] = "complete"
                players = game.get("players") if isinstance(game.get("players"), dict) else {}
                aggregated = _aggregate_lnb_shots(shots, players)
                for side, team_key in ((0, "home"), (1, "away")):
                    shot_team = aggregated[side]
                    if game_record.get("boxscore") is None:
                        game_record["boxscore"] = {
                            "scope": "game", "source": "lnb_game_report", "period_scores": period_scores,
                            "home": {"team_id": home_id, "team_name": home_name,
                                     "stats": {"points": _count(home_score), **aggregated[0]["stats"]},
                                     "stats_quality": "partial", "players": aggregated[0]["players"],
                                     "period_shooting": aggregated[0]["period_shooting"]},
                            "away": {"team_id": away_id, "team_name": away_name,
                                     "stats": {"points": _count(away_score), **aggregated[1]["stats"]},
                                     "stats_quality": "partial", "players": aggregated[1]["players"],
                                     "period_shooting": aggregated[1]["period_shooting"]},
                        }
                    else:
                        game_record["boxscore"][team_key]["players"] = shot_team["players"]
                        game_record["boxscore"][team_key]["period_shooting"] = shot_team["period_shooting"]
                game_record["coverage"]["player_stats"] = "partial" if any(aggregated[side]["players"] for side in (0, 1)) else "unavailable"
                if game_record["coverage"]["team_stats"] == "unavailable":
                    game_record["coverage"]["team_stats"] = "partial"
                entry["team_stat_games"].add(game_id)
                if game_record["coverage"]["player_stats"] != "unavailable":
                    entry["player_game_stat_games"].add(game_id)

    for season in nbb.get("season_player_stats", []):
        if not isinstance(season, dict):
            continue
        competition_code = _text(season.get("competition")).upper() or "NBB"
        competition_id = competition_code.casefold()
        season_id = _text(season.get("season")) or "unknown"
        entry = _season_entry(index, competition_id=competition_id,
                              competition_name=competition_names.get(competition_code, competition_code),
                              source=source, season_id=season_id,
                              updated_at=_text(season.get("updated_at")) or global_updated, kind="lnb")
        entry["athlete_coverage_known"] = True
        for player in season.get("players", []):
            if not isinstance(player, dict):
                continue
            name, team = _text(player.get("name")), _text(player.get("team"))
            if not any(character.isalnum() for character in name) or not team:
                continue
            team_id = _team_id(team, competition_id)
            _add_team(entry, team_id, team)
            athlete_id = f"{team_id}-{_safe_id(player.get('url') or name)}"
            stats = {metric: value for source_key, metric in METRIC_KEYS.items()
                     if (value := _number(player.get(source_key))) is not None}
            record = {
                "id": athlete_id,
                "name": name,
                "team_id": team_id,
                "team": team,
                "source_url": _text(player.get("url")) or _text(season.get("source_url")),
                "games": _number(player.get("games")),
                "stat_scope": "season_average",
                "stats": stats,
            }
            entry["athletes"][athlete_id] = record


def _cbi_team_index(competition: dict[str, Any], competition_id: str) -> tuple[dict[str, str], dict[str, str]]:
    ids_by_name: dict[str, str] = {}
    names_by_id: dict[str, str] = {}
    for team in competition.get("teams", []):
        if not isinstance(team, dict) or not _text(team.get("name")):
            continue
        name = _text(team["name"])
        identifier = _team_id(name, competition_id, _text(team.get("id")) or name)
        ids_by_name[_key(name)] = identifier
        names_by_id[identifier] = name
    return ids_by_name, names_by_id


def _normalize_cbi_boxscore(
    boxscore: Any,
    *,
    home_id: str,
    home_name: str,
    away_id: str,
    away_name: str,
    home_score: int | float | None,
    away_score: int | float | None,
) -> dict[str, Any] | None:
    """Keep only reliable scoring fields from a completed CBI game box score."""
    if not isinstance(boxscore, dict):
        return None

    teams: dict[str, Any] = {}
    for side, team_id, fallback_name in (
        ("home", home_id, home_name),
        ("away", away_id, away_name),
    ):
        side_box = boxscore.get(side)
        if not isinstance(side_box, dict) or not isinstance(side_box.get("players"), list):
            return None

        players = []
        for player in side_box["players"]:
            if not isinstance(player, dict):
                continue
            player_id = _text(player.get("id"))
            player_name = _text(player.get("name"))
            if not player_id or not player_name:
                continue
            stats = player.get("stats") if isinstance(player.get("stats"), dict) else {}
            played_count = _count(stats.get("game_played"))
            players.append({
                "id": player_id,
                "name": player_name,
                "played": played_count == 1 if played_count in (0, 1) else None,
                "stats": {
                    "points": _count(stats.get("points")),
                    # Go Champs' field_goals_* fields denote two-point field goals.
                    "two_made": _count(stats.get("field_goals_made")),
                    "two_attempted": _count(stats.get("field_goals_attempted")),
                    "three_made": _count(stats.get("three_point_field_goals_made")),
                    "three_attempted": _count(stats.get("three_point_field_goals_attempted")),
                    "free_throws_made": _count(stats.get("free_throws_made")),
                    "free_throws_attempted": _count(stats.get("free_throws_attempted")),
                },
            })
        if not players:
            return None
        official_points = _count(home_score if side == "home" else away_score)
        participants = [player for player in players if player["played"] is not False]
        player_stats = [player["stats"] for player in participants]
        line_complete = all(
            all(_count(stats.get(key)) is not None for key in (
                "points", "two_made", "two_attempted", "three_made", "three_attempted",
                "free_throws_made", "free_throws_attempted",
            ))
            and stats["two_made"] <= stats["two_attempted"]
            and stats["three_made"] <= stats["three_attempted"]
            and stats["free_throws_made"] <= stats["free_throws_attempted"]
            and stats["points"] == 2 * stats["two_made"] + 3 * stats["three_made"] + stats["free_throws_made"]
            for stats in player_stats
        )
        summed_points = sum(stats["points"] for stats in player_stats) if line_complete else None
        reconciles = line_complete and official_points is not None and summed_points == official_points
        team_stats = _empty_shooting_stats(official_points)
        stats_quality = "partial"
        if line_complete:
            if reconciles:
                team_stats = {
                    key: sum(stats[key] for stats in player_stats)
                    for key in (
                        "points", "two_made", "two_attempted", "three_made", "three_attempted",
                        "free_throws_made", "free_throws_attempted",
                    )
                }
                stats_quality = "complete"
            else:
                stats_quality = "inconsistent"
        teams[side] = {
            "team_id": team_id,
            "team_name": _text(side_box.get("team")) or fallback_name,
            "stats": team_stats,
            "stats_quality": stats_quality,
            "players": players,
            "period_shooting": [],
        }

    return {
        "scope": "game",
        "source": "cbi_individual_boxscore",
        "period_scores": None,
        **teams,
    }


def _add_cbi(cbi: dict[str, Any], index: dict[tuple[str, str], dict[str, Any]]) -> None:
    source = _text(cbi.get("source")) or "Go Champs / CBB"
    global_updated = _text(cbi.get("updated_at")) or _now()
    for competition in cbi.get("competitions", []):
        if not isinstance(competition, dict):
            continue
        competition_id = _safe_id(competition.get("id"))
        competition_name = _text(competition.get("name")) or competition_id
        team_ids_by_name, team_names_by_id = _cbi_team_index(competition, competition_id)
        for game in competition.get("games", []):
            if not isinstance(game, dict):
                continue
            date = _text(game.get("date"))
            season_id = date[:4] if re.match(r"^\d{4}", date) else "unknown"
            entry = _season_entry(index, competition_id=competition_id,
                                  competition_name=competition_name, source=source,
                                  season_id=season_id, updated_at=global_updated, kind="cbi")
            entry["athlete_coverage_known"] = True
            home_name = _text(game.get("home_team"))
            away_name = _text(game.get("away_team"))
            home_id = team_ids_by_name.get(_key(home_name), _team_id(home_name, competition_id)) if home_name else ""
            away_id = team_ids_by_name.get(_key(away_name), _team_id(away_name, competition_id)) if away_name else ""
            if home_name:
                _add_team(entry, home_id, team_names_by_id.get(home_id, home_name))
            if away_name:
                _add_team(entry, away_id, team_names_by_id.get(away_id, away_name))
            home_score, away_score = _number(game.get("home_score")), _number(game.get("away_score"))
            is_finished = bool(game.get("is_finished"))
            status = "final" if is_finished else ("scheduled" if game.get("status") == "not_started" else "unknown")
            game_id = _safe_id(game.get("id"))
            raw_boxscore = game.get("boxscore")
            normalized_boxscore = (
                _normalize_cbi_boxscore(
                    raw_boxscore,
                    home_id=home_id,
                    home_name=home_name,
                    away_id=away_id,
                    away_name=away_name,
                    home_score=home_score,
                    away_score=away_score,
                )
                if is_finished else None
            )
            game_record = {
                "id": game_id,
                "date": date,
                "home_team_id": home_id,
                "home_team": home_name or "Equipe não identificada",
                "away_team_id": away_id,
                "away_team": away_name or "Equipe não identificada",
                "home_score": int(home_score) if home_score is not None else None,
                "away_score": int(away_score) if away_score is not None else None,
                "source_url": _text(game.get("url")),
                "status": status,
                "coverage": {
                    "period_scores": "unavailable",
                    "team_stats": "unavailable",
                    "player_stats": "unavailable",
                    "shots": "unavailable",
                },
                **({"boxscore": normalized_boxscore} if normalized_boxscore else {}),
            }
            entry["games"].append(game_record)
            entry["coverage"]["games"] += 1
            entry["coverage"]["completed_games"] += is_finished
            if not is_finished:
                continue
            boxscore = raw_boxscore
            if normalized_boxscore is None:
                continue
            entry["individual_boxscore_games"].add(game_id)
            team_qualities = [normalized_boxscore[side]["stats_quality"] for side in ("home", "away")]
            game_record["coverage"]["team_stats"] = (
                "inconsistent" if "inconsistent" in team_qualities
                else "complete" if all(quality == "complete" for quality in team_qualities)
                else "partial"
            )
            game_record["coverage"]["player_stats"] = "complete"
            entry["team_stat_games"].add(game_id)
            entry["player_game_stat_games"].add(game_id)
            for side, team_id, team_name in (("home", home_id, home_name), ("away", away_id, away_name)):
                side_box = boxscore[side]
                side_team = _text(side_box.get("team")) or team_name
                if side_team:
                    _add_team(entry, team_id, side_team)
                for player in side_box.get("players", []):
                    if not isinstance(player, dict):
                        continue
                    name = _text(player.get("name"))
                    player_source_id = _text(player.get("id"))
                    if not name or not player_source_id:
                        continue
                    athlete_id = f"{team_id}-{_safe_id(player_source_id)}"
                    aggregate = entry["athletes"].setdefault(athlete_id, {
                        "id": athlete_id,
                        "name": name,
                        "team_id": team_id,
                        "team": side_team or team_name,
                        "source_url": _text(game.get("url")),
                        "games": 0,
                        "stat_scope": "observed_total",
                        "stats": {},
                        "_appearances": set(),
                        "_metric_sums": defaultdict(float),
                        "_metric_counts": defaultdict(int),
                    })
                    if game_id in aggregate["_appearances"]:
                        continue
                    values = player.get("stats") if isinstance(player.get("stats"), dict) else {}
                    numeric = {key: _number(values.get(key)) for key in (*CBI_METRICS, "field_goals_made", "field_goals_attempted")}
                    game_played = _number(values.get("game_played"))
                    has_points = numeric.get("points") is not None and numeric["points"] > 0
                    has_positive_stat = any(value is not None and value > 0 for value in numeric.values())
                    appeared = game_played == 1 or has_points or (game_played is None and has_positive_stat)
                    if not appeared:
                        continue
                    aggregate["_appearances"].add(game_id)
                    aggregate["games"] += 1
                    shooting_source_keys = {
                        "field_goals_made", "field_goals_attempted",
                        "three_point_field_goals_made", "three_point_field_goals_attempted",
                        "free_throws_made", "free_throws_attempted",
                    }
                    for source_key, metric_id in CBI_METRICS.items():
                        if source_key in shooting_source_keys:
                            continue
                        value = numeric.get(source_key)
                        if value is not None:
                            aggregate["_metric_sums"][metric_id] += value
                            aggregate["_metric_counts"][metric_id] += 1

                    # Go Champs' `field_goals_*` fields already mean two-point
                    # field goals; subtracting three-pointers creates negative
                    # makes in records where the two-point count is zero.
                    shooting_pairs = (
                        ("field_goals_made", "field_goals_attempted", "two_made_total", "two_attempted_total"),
                        ("three_point_field_goals_made", "three_point_field_goals_attempted", "three_made_total", "three_attempted_total"),
                        ("free_throws_made", "free_throws_attempted", "free_throws_made_total", "free_throws_attempted_total"),
                    )
                    made_values = [numeric.get(pair[0]) for pair in shooting_pairs]
                    scoring_complete = all(value is not None for value in (*made_values, numeric.get("points")))
                    scoring_valid = not scoring_complete or (
                        2 * made_values[0] + 3 * made_values[1] + made_values[2] == numeric["points"]
                    )
                    for made_key, attempted_key, made_metric, attempted_metric in shooting_pairs:
                        made = numeric.get(made_key)
                        attempted = numeric.get(attempted_key)
                        valid_pair = (
                            scoring_valid
                            and made is not None and attempted is not None
                            and made >= 0 and attempted >= made
                            and float(made).is_integer() and float(attempted).is_integer()
                        )
                        if valid_pair:
                            aggregate["_metric_sums"][made_metric] += made
                            aggregate["_metric_sums"][attempted_metric] += attempted
                            aggregate["_metric_counts"][made_metric] += 1
                            aggregate["_metric_counts"][attempted_metric] += 1


def _finalize_entry(entry: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any] | None]:
    coverage = entry["coverage"]
    coverage["games_with_period_scores"] = len(entry["period_score_games"]) if entry["kind"] == "lnb" else None
    coverage["games_with_individual_boxscores"] = len(entry["individual_boxscore_games"]) if entry["kind"] == "cbi" else None
    coverage["games_with_team_stats"] = len(entry["team_stat_games"])
    coverage["games_with_player_game_stats"] = len(entry["player_game_stat_games"])
    coverage["games_with_shots"] = len(entry["shot_games"]) if entry["kind"] == "lnb" else None
    coverage["checked_reports"] = len(entry["checked_reports"]) if entry["kind"] == "lnb" else None
    coverage["athlete_records"] = len(entry["athletes"]) if entry["athlete_coverage_known"] else None
    games = sorted(entry["games"], key=lambda game: (game["date"], game["id"]), reverse=True)
    athletes = []
    for athlete in entry["athletes"].values():
        if "_appearances" in athlete:
            expected_games = athlete["games"]
            for metric_id, count in athlete["_metric_counts"].items():
                if count == expected_games:
                    value = athlete["_metric_sums"][metric_id]
                    athlete["stats"][metric_id] = int(value) if value.is_integer() else value
            for internal in ("_appearances", "_metric_sums", "_metric_counts"):
                athlete.pop(internal, None)
        athletes.append(athlete)
    athletes.sort(key=lambda athlete: (athlete["team"].casefold(), athlete["name"].casefold()))
    season = {
        "competition_id": entry["competition_id"],
        "competition_name": entry["competition_name"],
        "season_id": entry["season_id"],
        "updated_at": entry["updated_at"],
        "coverage": coverage,
        "teams": sorted(entry["teams"].values(), key=lambda team: team["name"].casefold()),
        "games": games,
        "athletes": athletes,
    }
    shots = ({"competition_id": entry["competition_id"], "season_id": entry["season_id"], "games": entry["shots"]}
             if entry["shots"] else None)
    return season, shots


def build_site_data(nbb: dict[str, Any] | None, cbi: dict[str, Any] | None) -> dict[str, Any]:
    """Normalize observed snapshots without using demo values or derived predictions."""
    grouped: dict[tuple[str, str], dict[str, Any]] = {}
    if nbb:
        _add_nbb(nbb, grouped)
    if cbi:
        _add_cbi(cbi, grouped)

    competitions: dict[str, dict[str, Any]] = {}
    season_files: dict[str, dict[str, Any]] = {}
    shot_files: dict[str, dict[str, Any]] = {}
    for (competition_id, season_id), entry in sorted(grouped.items()):
        season_payload, shot_payload = _finalize_entry(entry)
        season_path = f"seasons/{_safe_id(competition_id)}/{_safe_id(season_id)}.json"
        shots_path = f"shots/{_safe_id(competition_id)}/{_safe_id(season_id)}.json" if shot_payload else None
        season_files[season_path] = season_payload
        if shots_path and shot_payload:
            shot_files[shots_path] = shot_payload
        competition = competitions.setdefault(competition_id, {
            "id": competition_id,
            "name": entry["competition_name"],
            "source": entry["source"],
            "seasons": [],
        })
        competition["seasons"].append({
            "id": season_id,
            "label": season_id if season_id != "unknown" else "Temporada não informada",
            "updated_at": season_payload["updated_at"],
            "games_count": season_payload["coverage"]["games"],
            "coverage": season_payload["coverage"],
            "file": season_path,
            **({"shots_file": shots_path} if shots_path else {}),
        })
    competition_list = list(competitions.values())
    for competition in competition_list:
        competition["seasons"].sort(key=lambda item: item["id"], reverse=True)
    competition_list.sort(key=lambda item: item["name"].casefold())
    return {
        "manifest": {"schema_version": 2, "generated_at": _now(), "competitions": competition_list},
        "seasons": season_files,
        "shots": shot_files,
    }


def _write_atomic(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    serialized = json.dumps(_json_safe(payload), ensure_ascii=False, separators=(",", ":")) + "\n"
    temporary.write_text(serialized, encoding="utf-8")
    temporary.replace(path)


def export_site_data(output_dir: Path = SITE_DATA_DIR) -> dict[str, Any]:
    """Read available snapshots and atomically publish their manifest last."""
    nbb = _read_snapshot(NBB_SNAPSHOT_PATH)
    cbi = _read_snapshot(CBI_SNAPSHOT_PATH)
    if nbb is None and cbi is None:
        raise FileNotFoundError("Nenhum snapshot observado LNB ou CBI está disponível; os dados anteriores foram preservados.")
    if nbb is not None and not isinstance(nbb.get("games"), list):
        raise ValueError(f"Snapshot LNB inválido em {NBB_SNAPSHOT_PATH}: campo games ausente")
    if cbi is not None and not isinstance(cbi.get("competitions"), list):
        raise ValueError(f"Snapshot CBI inválido em {CBI_SNAPSHOT_PATH}: campo competitions ausente")
    site_data = build_site_data(nbb, cbi)
    for relative_path, payload in site_data["seasons"].items():
        _write_atomic(output_dir / relative_path, payload)
    for relative_path, payload in site_data["shots"].items():
        _write_atomic(output_dir / relative_path, payload)
    _write_atomic(output_dir / "manifest.json", site_data["manifest"])
    return site_data["manifest"]
