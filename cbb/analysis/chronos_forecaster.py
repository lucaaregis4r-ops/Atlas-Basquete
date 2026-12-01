"""
Chronos-2 local time-series forecasting layer for Basquete BR — Atlas Tático.

Runs Amazon Chronos-2 locally (CPU or GPU) over game-by-game team and player
boxscore series from DuckDB, producing probabilistic quantile forecasts (P10/P50/P90)
that can be stored in DuckDB, exported to static JSON, or pushed to the Atlas API.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta
import hashlib
from typing import Any, Dict, List, Optional, Sequence
import numpy as np

TEAM_FORECAST_TARGETS: List[str] = [
    "ortg",
    "drtg",
    "pace",
    "efg_pct",
    "tov_pct",
    "orb_pct",
    "ftr",
    "pts",
]

PLAYER_FORECAST_TARGETS: List[str] = [
    "pts",
    "fiba_pir",
    "game_score",
    "ts_pct",
    "usg_pct",
]

DEFAULT_QUANTILES: List[float] = [0.1, 0.5, 0.9]


def _load_chronos_pipeline(model_id: str, device: str):
    """Lazily import and load Chronos2Pipeline so core Atlas stays lightweight."""
    try:
        from chronos import Chronos2Pipeline
    except ImportError as exc:
        raise ImportError(
            "Dependências do Chronos-2 não instaladas. "
            "Instale localmente com: pip install -e '.[forecast]'"
        ) from exc

    return Chronos2Pipeline.from_pretrained(model_id, device_map=device)


def _extract_quantile(row: Any, q: float, fallback_col: str = "predictions") -> Optional[float]:
    """Read quantile column whether Chronos returns float or string column names."""
    import pandas as pd

    for key in (q, str(q), f"{q:.1f}"):
        if key in row and pd.notna(row[key]):
            return round(float(row[key]), 4)
    if fallback_col in row and pd.notna(row[fallback_col]):
        return round(float(row[fallback_col]), 4)
    return None


class ChronosForecaster:
    """Probabilistic multi-metric forecaster powered by Amazon Chronos-2."""

    def __init__(
        self,
        model_id: str = "amazon/chronos-2",
        device: str = "cpu",
        min_history: int = 4,
        pipeline: Any = None,
    ):
        self.model_id = model_id
        self.device = device
        self.min_history = min_history
        self._pipeline = pipeline

    @property
    def pipeline(self):
        if self._pipeline is None:
            self._pipeline = _load_chronos_pipeline(self.model_id, self.device)
        return self._pipeline

    def _build_regular_context(
        self,
        rows: List[Dict[str, Any]],
        entity_col: str,
        targets: Sequence[str],
    ) -> tuple[Any, Dict[str, str]]:
        """
        Convert irregular game-by-game rows into a regular 3-day grid per entity
        so Chronos2Pipeline.predict_df can infer frequency reliably.
        """
        import pandas as pd

        if not rows:
            return pd.DataFrame(), {}

        df = pd.DataFrame(rows)
        if entity_col not in df.columns or "match_date" not in df.columns:
            return pd.DataFrame(), {}

        df["match_date"] = pd.to_datetime(df["match_date"])
        df = df.sort_values([entity_col, "match_date"]).reset_index(drop=True)

        chunks: List[pd.DataFrame] = []
        seasons_by_entity: Dict[str, str] = {}

        for entity_id, group in df.groupby(entity_col, sort=False):
            if len(group) < self.min_history:
                continue

            last_date = group["match_date"].iloc[-1]
            regular_ts = pd.date_range(end=last_date, periods=len(group), freq="3D")
            seasons_by_entity[str(entity_id)] = str(group["season"].iloc[-1]) if "season" in group else "2026-2027"

            chunk = pd.DataFrame({
                "id": str(entity_id),
                "timestamp": regular_ts,
            })
            for col in targets:
                series = pd.to_numeric(group.get(col), errors="coerce").ffill().bfill()
                chunk[col] = series.fillna(0.0).astype(float).values
            chunks.append(chunk)

        if not chunks:
            return pd.DataFrame(), seasons_by_entity

        return pd.concat(chunks, ignore_index=True), seasons_by_entity

    def _run_predict(
        self,
        context_df: Any,
        seasons_by_entity: Dict[str, str],
        entity_type: str,
        targets: Sequence[str],
        horizon: int,
    ) -> List[Dict[str, Any]]:
        import pandas as pd

        if context_df.empty:
            return []

        pred_df = self.pipeline.predict_df(
            df=context_df,
            prediction_length=horizon,
            quantile_levels=DEFAULT_QUANTILES,
            id_column="id",
            timestamp_column="timestamp",
            target=list(targets),
        )

        generated_at = datetime.utcnow().isoformat(timespec="seconds") + "Z"
        results: List[Dict[str, Any]] = []

        # Normalize both multi-target (target_name column) and single-target outputs
        group_cols = ["id", "target_name"] if "target_name" in pred_df.columns else ["id"]
        for keys, grp in pred_df.groupby(group_cols, sort=False):
            if isinstance(keys, tuple):
                entity_id, metric = str(keys[0]), str(keys[1])
            else:
                entity_id, metric = str(keys), str(targets[0])

            grp_sorted = grp.sort_values("timestamp").reset_index(drop=True)
            season = seasons_by_entity.get(entity_id, "2026-2027")

            for step_idx, row in grp_sorted.iterrows():
                horizon_step = step_idx + 1
                ts_val = pd.to_datetime(row["timestamp"]).date().isoformat()
                results.append({
                    "forecast_id": f"{entity_type}__{entity_id}__{season}__{metric}__h{horizon_step}",
                    "entity_type": entity_type,
                    "entity_id": entity_id,
                    "season": season,
                    "metric": metric,
                    "horizon_step": horizon_step,
                    "target_date": ts_val,
                    "p10": _extract_quantile(row, 0.1),
                    "p50": _extract_quantile(row, 0.5),
                    "p90": _extract_quantile(row, 0.9),
                    "model_id": self.model_id,
                    "generated_at": generated_at,
                })

        return results

    def forecast_teams(
        self,
        rows: List[Dict[str, Any]],
        horizon: int = 5,
        targets: Sequence[str] = TEAM_FORECAST_TARGETS,
    ) -> List[Dict[str, Any]]:
        context_df, seasons = self._build_regular_context(rows, "team_name", targets)
        return self._run_predict(context_df, seasons, "team", targets, horizon)

    def forecast_players(
        self,
        rows: List[Dict[str, Any]],
        horizon: int = 5,
        targets: Sequence[str] = PLAYER_FORECAST_TARGETS,
    ) -> List[Dict[str, Any]]:
        context_df, seasons = self._build_regular_context(rows, "player_name", targets)
        return self._run_predict(context_df, seasons, "player", targets, horizon)


def seed_timeseries_from_fallback(
    repo: Any,
    season_id: str = "2026-2027",
    num_games: int = 12,
    competition_id: Optional[str] = "nbb",
    max_teams: Optional[int] = None,
) -> Dict[str, int]:
    """
    Populate DuckDB with deterministic game-by-game time series calibrated from
    fallback_data when no real match logs have been ingested yet.
    """
    from cbb.extractors.fallback_data import COMPETITIONS_DATA

    teams: List[Dict[str, Any]] = []
    for comp in COMPETITIONS_DATA:
        if comp.get("season_id", "2026-2027") == season_id and (
            competition_id is None or comp.get("base_id", comp.get("id")) == competition_id
        ):
            for tm in comp.get("teams", []):
                t_copy = dict(tm)
                t_copy["competition_name"] = comp.get("name", "NBB Caixa")
                t_copy["four_factors"] = {
                    "ortg": tm.get("ortg_base", 108.0),
                    "drtg": tm.get("drtg_base", 106.0),
                    "pace": tm.get("pace_base", 72.0),
                    "efg_pct": tm.get("efg_base", 0.52),
                    "tov_pct": tm.get("tov_base", 0.14),
                    "orb_pct": tm.get("orb_base", 0.26),
                    "ftr": tm.get("ftr_base", 0.24),
                }
                teams.append(t_copy)
    if not teams:
        return {"matches": 0, "team_boxscores": 0, "player_boxscores": 0}
    if max_teams is not None:
        teams = teams[:max_teams]

    base_date = date(2026, 10, 1)
    matches: List[Dict[str, Any]] = []
    team_boxes: List[Dict[str, Any]] = []
    player_boxes: List[Dict[str, Any]] = []

    for game_idx in range(num_games):
        g_date = (base_date + timedelta(days=game_idx * 3)).isoformat()
        for t_idx in range(0, len(teams) - 1, 2):
            home = teams[(t_idx + game_idx) % len(teams)]
            away = teams[(t_idx + 1 + game_idx) % len(teams)]
            if home["name"] == away["name"]:
                continue

            match_id = f"seed_{season_id}_g{game_idx + 1}_{t_idx}"
            h_ff = home["four_factors"]
            a_ff = away["four_factors"]

            seed_val = int(hashlib.md5(match_id.encode()).hexdigest()[:8], 16)
            rng = np.random.default_rng(seed_val)

            h_pace = float(h_ff.get("pace", 72.0) + rng.normal(0, 1.8))
            a_pace = float(a_ff.get("pace", 72.0) + rng.normal(0, 1.8))
            game_pace = round((h_pace + a_pace) / 2.0, 2)

            h_ortg = float(h_ff.get("ortg", 108.0) + rng.normal(0, 5.5) + 1.5)
            a_ortg = float(a_ff.get("ortg", 106.0) + rng.normal(0, 5.5) - 1.0)
            h_pts = max(55, int(round(h_ortg * game_pace / 100.0)))
            a_pts = max(55, int(round(a_ortg * game_pace / 100.0)))

            matches.append({
                "match_id": match_id,
                "competition": home.get("competition_name", "NBB Caixa 2026–2027"),
                "season": season_id,
                "match_date": g_date,
                "phase": "Fase Regular",
                "team_home": home["name"],
                "team_away": away["name"],
                "score_home": h_pts,
                "score_away": a_pts,
            })

            for tm, is_home, pts, ortg, drtg in [
                (home, True, h_pts, h_ortg, a_ortg),
                (away, False, a_pts, a_ortg, h_ortg),
            ]:
                ff = tm["four_factors"]
                team_boxes.append({
                    "match_id": match_id,
                    "team_name": tm["name"],
                    "season": season_id,
                    "is_home": is_home,
                    "pts": pts,
                    "possessions": game_pace,
                    "pace": game_pace,
                    "ortg": round(ortg, 2),
                    "drtg": round(drtg, 2),
                    "net_rating": round(ortg - drtg, 2),
                    "efg_pct": round(float(np.clip(ff.get("efg_pct", 0.52) + rng.normal(0, 0.03), 0.35, 0.72)), 4),
                    "tov_pct": round(float(np.clip(ff.get("tov_pct", 0.14) + rng.normal(0, 0.02), 0.06, 0.28)), 4),
                    "orb_pct": round(float(np.clip(ff.get("orb_pct", 0.26) + rng.normal(0, 0.04), 0.10, 0.45)), 4),
                    "ftr": round(float(np.clip(ff.get("ftr", 0.24) + rng.normal(0, 0.04), 0.08, 0.50)), 4),
                })

                for p in tm.get("roster", [])[:5]:
                    adv = p.get("advanced", {})
                    p_pts = max(0, int(round(p.get("pts", 10.0) + rng.normal(0, 3.5))))
                    pir = round(float(adv.get("fiba_pir", 12.0) + rng.normal(0, 4.0)), 2)
                    gmsc = round(float(adv.get("game_score", 9.0) + rng.normal(0, 3.2)), 2)
                    player_boxes.append({
                        "id": f"{match_id}__{tm['name']}__{p['name']}",
                        "match_id": match_id,
                        "player_name": p["name"],
                        "team_name": tm["name"],
                        "season": season_id,
                        "number": str(p.get("num", "")),
                        "position": p.get("pos", "G"),
                        "min_played": float(p.get("mp", 24.0)),
                        "pts": p_pts,
                        "fiba_pir": pir,
                        "game_score": gmsc,
                        "ts_pct": round(float(np.clip(adv.get("ts_pct", 0.55) + rng.normal(0, 0.05), 0.30, 0.85)), 4),
                        "usg_pct": round(float(np.clip(adv.get("usg_pct", 0.20) + rng.normal(0, 0.025), 0.08, 0.40)), 4),
                    })

    repo.upsert_matches(matches)
    repo.upsert_team_boxscores(team_boxes)
    repo.upsert_player_boxscores(player_boxes)

    return {
        "matches": len(matches),
        "team_boxscores": len(team_boxes),
        "player_boxscores": len(player_boxes),
    }


def push_forecasts_to_atlas(
    forecasts: List[Dict[str, Any]],
    atlas_url: str,
    token: Optional[str] = None,
    timeout: float = 30.0,
) -> Dict[str, Any]:
    """Send locally generated Chronos-2 forecasts to an Atlas FastAPI instance."""
    import httpx

    endpoint = atlas_url.rstrip("/") + "/api/forecasts/ingest"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    resp = httpx.post(
        endpoint,
        json={"forecasts": forecasts},
        headers=headers,
        timeout=timeout,
    )
    resp.raise_for_status()
    return resp.json()
