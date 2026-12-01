import { CalendarDays, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { GameTable } from "../components/GameTable";
import type { GameRecord, SeasonDataset } from "../types/data";

interface GamesViewProps {
  dataset: SeasonDataset;
  teamId: string;
}

export function GamesView({ dataset, teamId }: GamesViewProps) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const selectedTeam = dataset.teams.find((team) => team.id === teamId);
  const games = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("pt-BR");
    return dataset.games.filter((game: GameRecord) => {
      const includesTeam = !teamId || game.home_team_id === teamId || game.away_team_id === teamId;
      const includesSearch = !needle || `${game.home_team} ${game.away_team}`.toLocaleLowerCase("pt-BR").includes(needle);
      const includesStatus = status === "all" || (status === "final" ? game.status === "final" : game.status !== "final");
      return includesTeam && includesSearch && includesStatus;
    });
  }, [dataset.games, search, status, teamId]);
  const completed = games.filter((game) => game.status === "final").length;

  return (
    <section className="view-panel games-view" id="active-panel" role="tabpanel" aria-labelledby="tab-jogos" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>Jogos</h1>
          <p>{selectedTeam ? `${selectedTeam.name} · ` : "Todas as equipes · "}{dataset.competition_name} · {dataset.season_id}</p>
        </div>
        <span className="page-heading__date"><CalendarDays size={15} aria-hidden="true" /> {completed} placares finais neste filtro</span>
      </div>
      <div className="game-tools">
        <label className="search-field">
          <Search size={16} aria-hidden="true" />
          <span className="visually-hidden">Buscar equipe nos confrontos</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar equipe" type="search" />
        </label>
        <label className="filter-select">
          <span>Status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">Todos os jogos</option>
            <option value="final">Placar final disponível</option>
            <option value="other">Sem placar final</option>
          </select>
        </label>
      </div>
      <p className="table-explainer">Os selos mostram registros encontrados na partida. Um campo sem selo pode não estar publicado ou não ter sido conferido; veja a cobertura da temporada no Resumo.</p>
      <GameTable games={games} teamId={teamId} />
    </section>
  );
}
