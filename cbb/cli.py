"""
CLI Command Line Interface for Basquete BR — Atlas Tático.
"""
import sys
import argparse
from pathlib import Path
from cbb.export.html_dashboard import export_dashboard
from cbb.extractors.cbb_archive import CBBArchiveExtractor
from cbb.extractors.cbi_observed import refresh_snapshot as refresh_cbi_snapshot
from cbb.extractors.lnb_observed import refresh_snapshot as refresh_lnb_snapshot
from cbb.database.repository import default_repo

def main():
    parser = argparse.ArgumentParser(description="Basquete BR — Atlas Tático CLI")
    subparsers = parser.add_subparsers(dest="command", help="Comando para executar")
    
    # export
    subparsers.add_parser("export", help="Compilar e exportar HTML estático e JSON para docs/")
    
    # sync
    subparsers.add_parser("sync", help="Coletar dados da CBB e sincronizar com DuckDB")
    
    # server
    server_parser = subparsers.add_parser("server", help="Iniciar servidor local FastAPI")
    server_parser.add_argument("--host", default="127.0.0.1", help="Host")
    server_parser.add_argument("--port", type=int, default=8000, help="Porta")

    # forecast
    fc_parser = subparsers.add_parser("forecast", help="Executar previsões locais com Chronos-2 e enviar ao Atlas")
    fc_parser.add_argument("--model", default="amazon/chronos-2", help="ID do modelo HuggingFace (ex: amazon/chronos-2)")
    fc_parser.add_argument("--device", default="cpu", help="Dispositivo de inferência (cpu ou cuda)")
    fc_parser.add_argument("--horizon", type=int, default=5, help="Horizonte de previsão em jogos")
    fc_parser.add_argument("--season", default=None, help="Filtrar temporada específica (ex: 2026-2027)")
    fc_parser.add_argument("--seed-if-empty", action="store_true", help="Gerar séries iniciais no DuckDB se não houver partidas")
    fc_parser.add_argument("--push-url", default=None, help="URL do servidor Atlas para envio via HTTP (ex: http://127.0.0.1:8000)")
    fc_parser.add_argument("--token", default=None, help="Bearer token opcional para /api/forecasts/ingest")
    fc_parser.add_argument("--export", action="store_true", help="Recompilar index.html e docs/exports/ após prever")

    args = parser.parse_args()

    if args.command == "export" or args.command is None:
        print("Compilando dados analíticos e exportando dashboard estático...")
        export_dashboard()
    elif args.command == "sync":
        print("Iniciando coleta e sincronização com CBB Archive...")
        try:
            ext = CBBArchiveExtractor()
            teams = ext.fetch_teams()
            hall = ext.fetch_hall_athletes()
            print(f"Coletados: {len(teams)} clubes e {len(hall)} atletas do Hall da Fama.")
            default_repo.log_audit("cbb_archive_sync", len(teams) + len(hall), {"teams": len(teams), "hall": len(hall)})
        except Exception as error:
            print(f"Aviso: arquivo CBB indisponível ({error}).")
        try:
            lnb = refresh_lnb_snapshot()
            print(f"LNB: {lnb['coverage']['games']} jogos; {lnb['coverage']['reports_checked']} relatórios consultados.")
        except Exception as error:
            print(f"Aviso: atualização de NBB/LDB indisponível; snapshot existente preservado ({error}).")
        try:
            cbi = refresh_cbi_snapshot()
            game_count = sum(len(competition["games"]) for competition in cbi["competitions"])
            print(f"CBI/Go Champs: {len(cbi['competitions'])} competições e {game_count} jogos coletados.")
        except Exception as error:
            print(f"Aviso: atualização de CBI indisponível; snapshot existente preservado ({error}).")
        print("Atualizando exportações estáticas...")
        export_dashboard()
    elif args.command == "server":
        import uvicorn
        print(f"Iniciando servidor local em http://{args.host}:{args.port} ...")
        uvicorn.run("cbb.server:app", host=args.host, port=args.port, reload=False)
    elif args.command == "forecast":
        from cbb.analysis.chronos_forecaster import (
            ChronosForecaster,
            push_forecasts_to_atlas,
            seed_timeseries_from_fallback,
        )

        team_rows = default_repo.get_team_timeseries(season=args.season)
        player_rows = default_repo.get_player_timeseries(season=args.season)

        if not team_rows and args.seed_if_empty:
            print("DuckDB sem séries jogo a jogo. Gerando histórico calibrado a partir do fallback...")
            seeded = seed_timeseries_from_fallback(default_repo, season_id=args.season or "2026-2027")
            print(f"Série inicial populada: {seeded}")
            team_rows = default_repo.get_team_timeseries(season=args.season)
            player_rows = default_repo.get_player_timeseries(season=args.season)

        if not team_rows and not player_rows:
            print("Nenhuma série temporal encontrada no DuckDB. Use --seed-if-empty ou sincronize partidas primeiro.")
            return

        print(f"Executando Chronos-2 ({args.model}) localmente em {args.device} para horizonte={args.horizon}...")
        forecaster = ChronosForecaster(model_id=args.model, device=args.device)
        team_fc = forecaster.forecast_teams(team_rows, horizon=args.horizon)
        player_fc = forecaster.forecast_players(player_rows, horizon=args.horizon)
        all_fc = team_fc + player_fc

        saved = default_repo.upsert_forecasts(all_fc)
        default_repo.log_audit("chronos_local_forecast", saved, {"model": args.model, "horizon": args.horizon})
        print(f"Previsões salvas no DuckDB: {saved} registros ({len(team_fc)} equipes, {len(player_fc)} atletas).")

        if args.push_url:
            res = push_forecasts_to_atlas(all_fc, atlas_url=args.push_url, token=args.token)
            print(f"Previsões enviadas para {args.push_url}: {res}")

        if args.export:
            print("Atualizando exportações estáticas do Atlas...")
            export_dashboard()
    else:
        parser.print_help()

if __name__ == "__main__":
    main()
