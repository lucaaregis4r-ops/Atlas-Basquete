import pytest
from fastapi.testclient import TestClient

from cbb.analysis.chronos_forecaster import (
    ChronosForecaster,
    TEAM_FORECAST_TARGETS,
    seed_timeseries_from_fallback,
)
from cbb.database.repository import DatabaseRepository
from cbb.export.html_dashboard import build_forecasts_payload, generate_master_payload
import cbb.server as server_mod


def _try_import_pandas():
    try:
        import pandas as pd
        return pd
    except ImportError:
        return None


class _FakeChronosPipeline:
    """Minimal mock mimicking Chronos2Pipeline.predict_df output."""

    def __init__(self):
        self.last_call = None

    def predict_df(
        self,
        df,
        prediction_length,
        quantile_levels,
        id_column,
        timestamp_column,
        target,
    ):
        import pandas as pd

        self.last_call = {
            "rows": len(df),
            "prediction_length": prediction_length,
            "quantile_levels": quantile_levels,
            "target": target,
        }
        records = []
        for entity_id, grp in df.groupby(id_column):
            last_ts = pd.to_datetime(grp[timestamp_column]).max()
            for col in target:
                base_val = float(grp[col].iloc[-1])
                for step in range(1, prediction_length + 1):
                    records.append({
                        id_column: entity_id,
                        timestamp_column: last_ts + pd.Timedelta(days=3 * step),
                        "target_name": col,
                        "predictions": base_val,
                        "0.1": base_val * 0.9,
                        "0.5": base_val,
                        "0.9": base_val * 1.1,
                    })
        return pd.DataFrame(records)


def test_seed_and_chronos_forecaster_with_mock_pipeline(tmp_path):
    db_file = tmp_path / "test_atlas.duckdb"
    repo = DatabaseRepository(str(db_file))

    seeded = seed_timeseries_from_fallback(repo, season_id="2026-2027", num_games=5, max_teams=4)
    assert seeded["matches"] > 0
    assert seeded["team_boxscores"] > 0
    assert seeded["player_boxscores"] > 0

    team_rows = repo.get_team_timeseries(season="2026-2027")
    player_rows = repo.get_player_timeseries(season="2026-2027")
    assert len(team_rows) > 0
    assert len(player_rows) > 0

    if _try_import_pandas() is None:
        pytest.skip("pandas/numpy mismatch no ambiente atual; pulando etapa predict_df com DataFrame")

    fake_pipe = _FakeChronosPipeline()
    forecaster = ChronosForecaster(min_history=4, pipeline=fake_pipe)

    team_fc = forecaster.forecast_teams(team_rows, horizon=3)
    assert fake_pipe.last_call["prediction_length"] == 3
    assert fake_pipe.last_call["quantile_levels"] == [0.1, 0.5, 0.9]
    assert fake_pipe.last_call["target"] == TEAM_FORECAST_TARGETS
    assert len(team_fc) > 0
    assert all(f["p10"] <= f["p50"] <= f["p90"] for f in team_fc)

    saved = repo.upsert_forecasts(team_fc)
    assert saved == len(team_fc)

    payload = build_forecasts_payload(entity_type="team", repo=repo)
    assert payload["count"] == len(team_fc)
    assert len(payload["teams"]) > 0


def test_server_forecast_ingest_and_get(tmp_path, monkeypatch):
    db_file = tmp_path / "test_server.duckdb"
    temp_repo = DatabaseRepository(str(db_file))
    monkeypatch.setattr(server_mod, "default_repo", temp_repo)
    monkeypatch.setattr(
        server_mod,
        "build_forecasts_payload",
        lambda entity_type=None, season=None: build_forecasts_payload(
            entity_type=entity_type, season=season, repo=temp_repo
        ),
    )

    client = TestClient(server_mod.app)
    ingest_body = {
        "forecasts": [
            {
                "entity_type": "team",
                "entity_id": "Flamengo",
                "season": "2026-2027",
                "metric": "ortg",
                "horizon_step": 1,
                "target_date": "2026-12-01",
                "p10": 106.5,
                "p50": 112.0,
                "p90": 117.5,
                "model_id": "amazon/chronos-2",
            }
        ]
    }
    res_post = client.post("/api/forecasts/ingest", json=ingest_body)
    assert res_post.status_code == 200
    assert res_post.json()["ingested_count"] == 1

    res_get = client.get("/api/forecasts?entity_type=team")
    assert res_get.status_code == 200
    data = res_get.json()
    assert data["count"] == 1
    assert data["teams"]["Flamengo"]["ortg"][0]["p50"] == 112.0


def test_master_payload_contains_forecasts():
    payload = generate_master_payload()
    assert "forecasts" in payload
    assert "teams" in payload["forecasts"]
    assert "players" in payload["forecasts"]
