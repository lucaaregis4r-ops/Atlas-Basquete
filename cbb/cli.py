"""
CLI Command Line Interface for Basquete BR — Atlas Tático.
"""
import argparse
from cbb.export.site_data import export_site_data

def main():
    parser = argparse.ArgumentParser(description="Atlas do Basquete — dados observados")
    subparsers = parser.add_subparsers(dest="command", help="Comando para executar")
    
    # export
    subparsers.add_parser("export", help="Exportar snapshots observados para a aplicação estática")
    
    # sync
    subparsers.add_parser("sync", help="Atualizar fontes observadas e exportar os dados do site")
    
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
        print("Atualizando dados estáticos observados...")
        manifest = export_site_data()
        print(f"Exportado manifesto de scouting: {len(manifest['competitions'])} competições.")
    else:
        parser.print_help()

if __name__ == "__main__":
    main()
