"""Build static NBB matchup forecasts from verified LNB game results."""
from __future__ import annotations

from datetime import datetime, timezone
import json
import math
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

from cbb.export.site_data import SITE_DATA_DIR, _team_id

if TYPE_CHECKING:
    from cbb.analysis.chronos_forecaster import ChronosForecaster


MODEL_ID = "amazon/chronos-2"
FORECAST_GAMES_PER_TEAM = 5
MIN_HISTORY_GAMES = 4
LOCAL_TIMEZONE = ZoneInfo("America/Sao_Paulo")
FORECAST_PATH = SITE_DATA_DIR / "forecasts" / "nbb.json"
SNAPSHOT_PATH = Path(__file__).resolve().parents[2] / "docs" / "exports" / "nbb_observed.json"
FORECAST_TARGETS = ("pts", "pts_allowed")
SCORE_QUANTILE_METHOD = "independent_marginals_piecewise_linear"


def _parse_generated_at(value: str | None) -> datetime:
    if not value:
        return datetime.now(timezone.utc)
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as error:
        raise ValueError(f"data de geração inválida: {value}") from error
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _score_pair(game: dict[str, Any]) -> tuple[int, int] | None:
    score = game.get("score")
    if not isinstance(score, (list, tuple)) or len(score) != 2:
        return None
    try:
        home, away = (int(value) for value in score)
    except (TypeError, ValueError, OverflowError):
        return None
    if home < 0 or away < 0 or (home == 0 and away == 0):
        return None
    return home, away


def _is_final(game: dict[str, Any]) -> bool:
    status = game.get("status")
    if status == "scheduled" or status == "unknown":
        return False
    return status == "final" or (status is None and _score_pair(game) is not None)


def _season(game: dict[str, Any]) -> str:
    return str(game.get("season") or "unknown").replace("/", "-")


def _current_nbb_season(games: list[dict[str, Any]], start_day: str) -> str | None:
    scheduled = [
        game for game in games
        if game.get("status") == "scheduled"
        and game.get("date")
        and str(game["date"]) >= start_day
    ]
    source = scheduled or [game for game in games if _is_final(game)]
    if not source:
        return None
    latest = max(source, key=lambda game: (str(game.get("date") or ""), _season(game)))
    return _season(latest)


def _valid_forecast(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    try:
        result = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return result if math.isfinite(result) else None


def _quantiles(rows: dict[tuple[str, str], dict[int, dict[str, Any]]], team_id: str,
               metric: str, step: int) -> tuple[float, float, float] | None:
    row = rows.get((team_id, metric), {}).get(step)
    if not row:
        return None
    values = tuple(_valid_forecast(row.get(key)) for key in ("p10", "p50", "p90"))
    if any(value is None for value in values):
        return None
    return tuple(sorted(max(0.0, value) for value in values))  # type: ignore[arg-type,return-value]


def _marginal_draws(quantiles: tuple[float, float, float], sample_count: int = 101) -> list[float]:
    """Approximate a score distribution by interpolating its three forecast quantiles."""
    p10, p50, p90 = quantiles
    knots = ((0.0, p10), (0.1, p10), (0.5, p50), (0.9, p90), (1.0, p90))
    draws = []
    for index in range(sample_count):
        level = (index + 0.5) / sample_count
        for (left_level, left_value), (right_level, right_value) in zip(knots, knots[1:]):
            if left_level <= level <= right_level:
                fraction = (level - left_level) / (right_level - left_level)
                draws.append(left_value + fraction * (right_value - left_value))
                break
    return draws


def _empirical_quantile(sorted_values: list[float], probability: float) -> float:
    position = (len(sorted_values) - 1) * probability
    lower = math.floor(position)
    upper = math.ceil(position)
    fraction = position - lower
    return sorted_values[lower] * (1 - fraction) + sorted_values[upper] * fraction


def _forecast_precedes_tipoff(forecast: dict[str, Any], generated_at: str) -> bool:
    try:
        game_date = datetime.strptime(str(forecast.get("date", "")), "%Y-%m-%d").date()
        generated = _parse_generated_at(generated_at).astimezone(LOCAL_TIMEZONE)
    except (TypeError, ValueError):
        return False
    scheduled_time = forecast.get("scheduled_time")
    if isinstance(scheduled_time, str):
        try:
            kickoff_time = datetime.strptime(scheduled_time, "%H:%M").time()
        except ValueError:
            return generated.date() < game_date
        kickoff = datetime.combine(game_date, kickoff_time).replace(tzinfo=LOCAL_TIMEZONE)
        return generated < kickoff
    return generated.date() < game_date


def _forecast_key(season_id: str, game_id: Any) -> tuple[str, str]:
    return season_id, str(game_id)


def _evaluation_records(snapshot: dict[str, Any], previous_forecast: dict[str, Any] | None) -> list[dict[str, Any]]:
    if not previous_forecast:
        return []
    prior_evaluation = previous_forecast.get("evaluation")
    prior_records = prior_evaluation.get("records", []) if isinstance(prior_evaluation, dict) else []
    if not isinstance(prior_records, list):
        prior_records = []
    records = [
        dict(record) for record in prior_records
        if isinstance(record, dict) and record.get("game_id") is not None
    ]
    seen = {
        _forecast_key(str(record.get("season_id") or previous_forecast.get("season_id") or "unknown"), record["game_id"])
        for record in records
    }
    season_id = str(previous_forecast.get("season_id") or "unknown")
    generated_at = previous_forecast.get("generated_at")
    if not isinstance(generated_at, str):
        return records

    actual_by_key = {
        _forecast_key(_season(game), game.get("id")): game
        for game in snapshot.get("games", [])
        if isinstance(game, dict) and str(game.get("competition", "NBB")).upper() == "NBB"
        and _season(game) == season_id
    }
    for forecast in previous_forecast.get("games", []):
        if not isinstance(forecast, dict) or forecast.get("game_id") is None:
            continue
        key = _forecast_key(season_id, forecast["game_id"])
        actual = actual_by_key.get(key)
        if key in seen or actual is None or not _is_final(actual):
            continue
        if str(actual.get("date") or "") != str(forecast.get("date") or ""):
            continue
        actual_time, forecast_time = actual.get("scheduled_time"), forecast.get("scheduled_time")
        if isinstance(actual_time, str) and isinstance(forecast_time, str) and actual_time != forecast_time:
            continue
        if not _forecast_precedes_tipoff(forecast, generated_at):
            continue
        actual_score = _score_pair(actual)
        home_quantiles = forecast.get("home_points")
        away_quantiles = forecast.get("away_points")
        if not isinstance(home_quantiles, dict) or not isinstance(away_quantiles, dict):
            continue
        predicted_home = _valid_forecast(home_quantiles.get("p50"))
        predicted_away = _valid_forecast(away_quantiles.get("p50"))
        if actual_score is None or predicted_home is None or predicted_away is None:
            continue
        home_team_id = str(forecast.get("home_team_id") or "")
        away_team_id = str(forecast.get("away_team_id") or "")
        predicted_winner = (
            home_team_id if predicted_home > predicted_away
            else away_team_id if predicted_away > predicted_home
            else None
        )
        actual_winner = (
            home_team_id if actual_score[0] > actual_score[1]
            else away_team_id if actual_score[1] > actual_score[0]
            else None
        )
        records.append({
            "season_id": season_id,
            "game_id": str(forecast["game_id"]),
            "date": str(forecast.get("date") or actual.get("date") or ""),
            "generated_at": generated_at,
            "model_id": str(previous_forecast.get("model_id") or "unknown"),
            "home_team_id": home_team_id,
            "home_team": str(forecast.get("home_team") or "Mandante"),
            "away_team_id": away_team_id,
            "away_team": str(forecast.get("away_team") or "Visitante"),
            "predicted_home_points": round(predicted_home, 2),
            "predicted_away_points": round(predicted_away, 2),
            "actual_home_points": actual_score[0],
            "actual_away_points": actual_score[1],
            "winner_correct": predicted_winner == actual_winner if predicted_winner and actual_winner else None,
            "absolute_score_error": round((abs(predicted_home - actual_score[0]) + abs(predicted_away - actual_score[1])) / 2, 2),
        })
        seen.add(key)

    return sorted(records, key=lambda record: (str(record.get("date", "")), str(record.get("game_id", ""))))


def _accuracy_summary(records: list[dict[str, Any]]) -> dict[str, Any]:
    winner_decisions = [record for record in records if isinstance(record.get("winner_correct"), bool)]
    correct = sum(record["winner_correct"] for record in winner_decisions)
    errors = [_valid_forecast(record.get("absolute_score_error")) for record in records]
    valid_errors = [value for value in errors if value is not None]
    return {
        "evaluated_games": len(records),
        "winner_decisions": len(winner_decisions),
        "winner_correct": correct,
        "winner_accuracy": round(correct / len(winner_decisions), 4) if winner_decisions else None,
        "mean_absolute_points_error": round(sum(valid_errors) / len(valid_errors), 2) if valid_errors else None,
        "model_ids": sorted({str(record.get("model_id") or "unknown") for record in records}),
        "records": records,
    }


def _combined_score(
    own_points: tuple[float, float, float],
    opponent_points_allowed: tuple[float, float, float],
    home_adjustment: float,
) -> dict[str, float]:
    # The two marginal forecasts have no modeled covariance. Combine their
    # piecewise-linear quantile distributions under an explicit independence assumption.
    own_draws = _marginal_draws(own_points)
    opponent_draws = _marginal_draws(opponent_points_allowed)
    combined = sorted(max(0.0, (own + allowed) / 2 + home_adjustment)
                      for own in own_draws for allowed in opponent_draws)
    return {
        quantile: round(_empirical_quantile(combined, probability), 2)
        for quantile, probability in (("p10", 0.1), ("p50", 0.5), ("p90", 0.9))
    }


def build_nbb_forecasts(
    snapshot: dict[str, Any],
    pipeline: ChronosForecaster | None = None,
    generated_at: str | None = None,
    previous_forecast: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Return a JSON-safe forecast package without consulting demo data."""
    generation_time = _parse_generated_at(generated_at)
    generated = generation_time.isoformat(timespec="seconds").replace("+00:00", "Z")
    start_day = generation_time.astimezone(LOCAL_TIMEZONE).date()

    nbb_games = [
        game for game in snapshot.get("games", [])
        if isinstance(game, dict) and str(game.get("competition", "NBB")).upper() == "NBB"
    ]
    season_id = _current_nbb_season(nbb_games, start_day.isoformat())
    scheduled_candidates = []
    if season_id:
        scheduled_candidates = sorted(
            [game for game in nbb_games
             if game.get("status") == "scheduled"
             and _season(game) == season_id
             and game.get("date")
             and str(game["date"]) >= start_day.isoformat()
             and isinstance(game.get("teams"), list) and len(game["teams"]) == 2
             and all(name is not None and str(name).strip() for name in game["teams"])],
            key=lambda game: (str(game["date"]), str(game.get("scheduled_time") or ""), str(game.get("id", ""))),
        )

    future_by_team: dict[str, list[dict[str, Any]]] = {}
    for game in scheduled_candidates:
        for name in game["teams"]:
            team_id = _team_id(str(name).strip(), "nbb")
            future_by_team.setdefault(team_id, []).append(game)
    cutoff_dates = [
        str(team_games[min(FORECAST_GAMES_PER_TEAM, len(team_games)) - 1]["date"])
        for team_games in future_by_team.values()
        if team_games
    ]
    final_day = max(cutoff_dates, default=start_day.isoformat())
    scheduled = [game for game in scheduled_candidates if str(game["date"]) <= final_day]

    histories: dict[str, list[dict[str, Any]]] = {}
    home_margins: list[int] = []
    if season_id:
        completed = sorted(
            [game for game in nbb_games if _season(game) == season_id and _is_final(game)
             and game.get("date") and str(game["date"]) <= start_day.isoformat()
             and isinstance(game.get("teams"), list) and len(game["teams"]) == 2
             and _score_pair(game) is not None],
            key=lambda game: (str(game["date"]), str(game.get("id", ""))),
        )
        for game in completed:
            home_name, away_name = (str(name).strip() for name in game["teams"])
            scores = _score_pair(game)
            if not home_name or not away_name or scores is None:
                continue
            home_id, away_id = _team_id(home_name, "nbb"), _team_id(away_name, "nbb")
            histories.setdefault(home_id, []).append({
                "team_name": home_id, "match_date": game["date"], "season": season_id,
                "pts": scores[0], "pts_allowed": scores[1],
            })
            histories.setdefault(away_id, []).append({
                "team_name": away_id, "match_date": game["date"], "season": season_id,
                "pts": scores[1], "pts_allowed": scores[0],
            })
            home_margins.append(scores[0] - scores[1])

    upcoming_by_team: dict[str, list[dict[str, Any]]] = {}
    for game in scheduled:
        home_name, away_name = (str(name).strip() for name in game["teams"])
        if not home_name or not away_name:
            continue
        home_id = _team_id(home_name, "nbb")
        away_id = _team_id(away_name, "nbb")
        upcoming_by_team.setdefault(home_id, []).append(game)
        upcoming_by_team.setdefault(away_id, []).append(game)

    eligible_game_ids = {
        str(game.get("id")) for game in scheduled
        if len(histories.get(_team_id(str(game["teams"][0]), "nbb"), [])) >= MIN_HISTORY_GAMES
        and len(histories.get(_team_id(str(game["teams"][1]), "nbb"), [])) >= MIN_HISTORY_GAMES
    }
    predictions_by_team: dict[tuple[str, str], dict[int, dict[str, Any]]] = {}
    active_pipeline = pipeline
    if eligible_game_ids:
        if active_pipeline is None:
            from cbb.analysis.chronos_forecaster import ChronosForecaster

            active_pipeline = ChronosForecaster(model_id=MODEL_ID, device="cpu", min_history=MIN_HISTORY_GAMES)
        horizon = max(
            len(upcoming_by_team.get(team_id, []))
            for team_id in histories
            if len(histories[team_id]) >= MIN_HISTORY_GAMES
        )
        rows = [row for team_rows in histories.values() for row in team_rows]
        forecasts = active_pipeline.forecast_teams(rows, horizon=horizon, targets=FORECAST_TARGETS)
        for forecast in forecasts:
            try:
                step = int(forecast["horizon_step"])
            except (KeyError, TypeError, ValueError):
                continue
            team_id = str(forecast.get("entity_id", ""))
            metric = str(forecast.get("metric", ""))
            if team_id and metric in FORECAST_TARGETS and step > 0:
                predictions_by_team.setdefault((team_id, metric), {})[step] = forecast

    home_advantage = sum(home_margins) / len(home_margins) if home_margins else 0.0
    fixture_steps: dict[str, int] = {}
    forecasts_for_games = []
    for game in scheduled:
        game_id = str(game.get("id", ""))
        home_name, away_name = (str(name).strip() for name in game["teams"])
        home_id = _team_id(home_name, "nbb")
        away_id = _team_id(away_name, "nbb")
        fixture_steps[home_id] = fixture_steps.get(home_id, 0) + 1
        fixture_steps[away_id] = fixture_steps.get(away_id, 0) + 1
        home_step, away_step = fixture_steps[home_id], fixture_steps[away_id]
        if game_id not in eligible_game_ids:
            continue
        home_points = _quantiles(predictions_by_team, home_id, "pts", home_step)
        home_allowed = _quantiles(predictions_by_team, home_id, "pts_allowed", home_step)
        away_points = _quantiles(predictions_by_team, away_id, "pts", away_step)
        away_allowed = _quantiles(predictions_by_team, away_id, "pts_allowed", away_step)
        if not all((home_points, home_allowed, away_points, away_allowed)):
            continue

        forecasts_for_games.append({
            "game_id": game_id,
            "date": str(game["date"]),
            "scheduled_time": game.get("scheduled_time"),
            "venue": game.get("venue"),
            "source_url": game.get("url"),
            "home_team_id": home_id,
            "home_team": home_name,
            "away_team_id": away_id,
            "away_team": away_name,
            "home_points": _combined_score(home_points, away_allowed, home_advantage / 2),
            "away_points": _combined_score(away_points, home_allowed, -home_advantage / 2),
            "home_sample_games": len(histories.get(home_id, [])),
            "away_sample_games": len(histories.get(away_id, [])),
        })

    evaluation_records = _evaluation_records(snapshot, previous_forecast)
    return {
        "schema_version": 2,
        "competition_id": "nbb",
        "season_id": season_id,
        "model_id": active_pipeline.model_id if active_pipeline else MODEL_ID,
        "score_quantile_method": SCORE_QUANTILE_METHOD,
        "generated_at": generated,
        "source_updated_at": snapshot.get("updated_at"),
        "forecast_window_days": max(1, (datetime.strptime(final_day, "%Y-%m-%d").date() - start_day).days),
        "min_history_games": MIN_HISTORY_GAMES,
        "home_advantage_points": round(home_advantage, 4),
        "games": forecasts_for_games,
        "evaluation": _accuracy_summary(evaluation_records),
    }


def export_nbb_forecasts(
    snapshot_path: Path = SNAPSHOT_PATH,
    output_path: Path = FORECAST_PATH,
    pipeline: ChronosForecaster | None = None,
    generated_at: str | None = None,
) -> dict[str, Any]:
    """Generate and atomically persist the public NBB forecast package."""
    snapshot = json.loads(snapshot_path.read_text(encoding="utf-8"))
    if not isinstance(snapshot, dict) or not isinstance(snapshot.get("games"), list):
        raise ValueError(f"Snapshot NBB inválido em {snapshot_path}.")
    previous_forecast = None
    if output_path.exists():
        try:
            loaded_previous = json.loads(output_path.read_text(encoding="utf-8"))
            if isinstance(loaded_previous, dict):
                previous_forecast = loaded_previous
        except (OSError, json.JSONDecodeError):
            previous_forecast = None
    payload = build_nbb_forecasts(
        snapshot,
        pipeline=pipeline,
        generated_at=generated_at,
        previous_forecast=previous_forecast,
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path: Path | None = None
    try:
        with NamedTemporaryFile(mode="w", encoding="utf-8", dir=output_path.parent, delete=False) as output:
            temporary_path = Path(output.name)
            json.dump(payload, output, ensure_ascii=False, separators=(",", ":"))
            output.write("\n")
        temporary_path.replace(output_path)
    except Exception:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()
        raise
    return payload
