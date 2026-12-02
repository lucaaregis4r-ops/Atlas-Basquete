"""Command line tools for exporting observed basketball data to Atlas."""

import argparse

from cbb.export.site_data import export_site_data


def main():
    parser = argparse.ArgumentParser(description="Atlas do Basquete — dados observados")
    subparsers = parser.add_subparsers(dest="command", help="Comando para executar")
    subparsers.add_parser("export", help="Exportar snapshots observados para a aplicação estática")
    subparsers.add_parser("sync", help="Atualizar fontes observadas e exportar os dados do site")
    subparsers.add_parser("forecast-nbb", help="Gerar previsões exploratórias da NBB com Chronos-2")
    args = parser.parse_args()

    if args.command == "export" or args.command is None:
        manifest = export_site_data()
        print(f"Exportado manifesto de scouting: {len(manifest['competitions'])} competições.")
    elif args.command == "sync":
        print("Iniciando coleta de resultados observados da LNB e CBI...")
        try:
            from cbb.extractors.lnb_observed import refresh_snapshot as refresh_lnb_snapshot

            lnb = refresh_lnb_snapshot()
            print(f"LNB: {lnb['coverage']['games']} jogos; {lnb['coverage']['reports_checked']} relatórios consultados.")
        except Exception as error:
            print(f"Aviso: atualização de NBB/LDB indisponível; snapshot existente preservado ({error}).")
        try:
            from cbb.extractors.cbi_observed import refresh_snapshot as refresh_cbi_snapshot

            cbi = refresh_cbi_snapshot()
            game_count = sum(len(competition["games"]) for competition in cbi["competitions"])
            print(f"CBI/Go Champs: {len(cbi['competitions'])} competições e {game_count} jogos coletados.")
        except Exception as error:
            print(f"Aviso: atualização de CBI indisponível; snapshot existente preservado ({error}).")
        manifest = export_site_data()
        print(f"Exportado manifesto de scouting: {len(manifest['competitions'])} competições.")
    elif args.command == "forecast-nbb":
        try:
            from cbb.analysis.nbb_game_forecasts import export_nbb_forecasts

            payload = export_nbb_forecasts()
        except ImportError as error:
            parser.error(f"Chronos-2 indisponível; instale o extra forecast do projeto ({error}).")
        print(
            f"Chronos-2 NBB: {len(payload['games'])} jogos projetados para "
            f"{payload.get('season_id') or 'temporada sem calendário publicado'}; "
            f"arquivo {payload['generated_at']}."
        )
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
