"""
FastAPI application for Basquete BR — Atlas Tático.
Serves analytical endpoints and static dashboard.
"""
import os
from typing import List, Optional
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel, Field
from pathlib import Path
from cbb.export.html_dashboard import generate_master_payload, build_forecasts_payload, BASE_DIR
from cbb.database.repository import default_repo


class ForecastItem(BaseModel):
    forecast_id: Optional[str] = None
    entity_type: str = Field(..., pattern="^(team|player)$")
    entity_id: str
    season: str = "2026-2027"
    metric: str
    horizon_step: int = Field(..., ge=1)
    target_date: Optional[str] = None
    p10: Optional[float] = None
    p50: Optional[float] = None
    p90: Optional[float] = None
    model_id: str = "amazon/chronos-2"
    generated_at: Optional[str] = None


class ForecastIngestPayload(BaseModel):
    forecasts: List[ForecastItem]

app = FastAPI(
    title="Basquete BR — Atlas Tático API",
    description="API para scouting tático, modelagem de Markov e four factors do basquetebol brasileiro",
    version="1.0.0"
)

@app.get("/", response_class=HTMLResponse)
def get_index():
    index_file = BASE_DIR / "index.html"
    if index_file.exists():
        return HTMLResponse(content=index_file.read_text(encoding="utf-8"))
    return HTMLResponse("<h1>Atlas de Basquete - Compile com 'python -m cbb export'</h1>")

@app.get("/api/payload")
def get_payload():
    return JSONResponse(content=generate_master_payload())

@app.get("/api/teams")
def get_teams():
    data = generate_master_payload()
    return JSONResponse(content=data["teams"])

@app.get("/api/players")
def get_players():
    data = generate_master_payload()
    return JSONResponse(content=data["players"])

@app.get("/api/markov")
def get_markov():
    data = generate_master_payload()
    return JSONResponse(content=data["markov_models"])


@app.get("/api/forecasts")
def get_forecasts(entity_type: Optional[str] = None, season: Optional[str] = None):
    return JSONResponse(content=build_forecasts_payload(entity_type=entity_type, season=season))


@app.post("/api/forecasts/ingest")
def ingest_forecasts(
    payload: ForecastIngestPayload,
    authorization: Optional[str] = Header(default=None),
):
    expected_token = os.getenv("ATLAS_INGEST_TOKEN")
    if expected_token:
        provided = (authorization or "").replace("Bearer ", "").strip()
        if provided != expected_token:
            raise HTTPException(status_code=401, detail="Token de ingestão inválido")

    rows = [item.model_dump() for item in payload.forecasts]
    count = default_repo.upsert_forecasts(rows)
    default_repo.log_audit("chronos_forecast_ingest", count, {"count": count})
    return JSONResponse(content={"status": "ok", "ingested_count": count})
