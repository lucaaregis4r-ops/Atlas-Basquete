import { Check, ChevronRight, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { formatNumber, getTeamSummaries } from "../lib/scouting";
import type { SeasonDataset } from "../types/data";

interface TeamsViewProps {
  dataset: SeasonDataset;
  teamId: string;
  onSelectTeam: (id: string) => void;
}

export function TeamsView({ dataset, teamId, onSelectTeam }: TeamsViewProps) {
  const [search, setSearch] = useState("");
  const summaries = useMemo(() => getTeamSummaries(dataset), [dataset]);
  const filtered = summaries.filter(({ team }) => team.name.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));

  return (
    <section className="view-panel teams-view" id="active-panel" role="tabpanel" aria-labelledby="tab-equipes" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>Equipes</h1>
          <p>Resultados observados em {dataset.competition_name} · {dataset.season_id}. Selecione uma para abrir seu retrato.</p>
        </div>
        <label className="search-field">
          <Search size={16} aria-hidden="true" />
          <span className="visually-hidden">Buscar equipe</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar equipe" type="search" />
        </label>
      </div>

      <p className="table-explainer">Ordenadas por vitórias e saldo apenas nos jogos com placar final disponível. Esta lista não substitui a classificação oficial.</p>
      <div className="table-scroll teams-table-scroll" role="region" aria-label="Resultados por equipe" tabIndex={0}>
        <table className="scouting-table teams-table">
          <thead>
            <tr>
              <th scope="col">Equipe</th>
              <th scope="col">Jogos</th>
              <th scope="col">Vitórias</th>
              <th scope="col">Derrotas</th>
              <th scope="col">Marcados / jogo</th>
              <th scope="col">Sofridos / jogo</th>
              <th scope="col">Saldo</th>
              <th scope="col"><span className="visually-hidden">Selecionar equipe</span></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(({ team, games, wins, losses, averageFor, averageAgainst, pointsDiff }) => {
              const selected = team.id === teamId;
              return (
                <tr key={team.id} className={selected ? "is-selected" : ""}>
                  <th scope="row">
                    <span className="team-name-cell">
                      {selected && <span className="team-marker team-marker--primary" aria-hidden="true" />}
                      {team.name}
                    </span>
                  </th>
                  <td>{games.length || "—"}</td>
                  <td>{games.length ? wins : "—"}</td>
                  <td>{games.length ? losses : "—"}</td>
                  <td>{formatNumber(averageFor)}</td>
                  <td>{formatNumber(averageAgainst)}</td>
                  <td className={pointsDiff > 0 ? "positive-difference" : ""}>{games.length ? `${pointsDiff > 0 ? "+" : ""}${pointsDiff}` : "—"}</td>
                  <td>
                    <button
                      className={`select-team-button${selected ? " is-selected" : ""}`}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelectTeam(team.id)}
                      aria-label={selected ? `${team.name} está em foco` : `Estudar ${team.name}`}
                    >
                      {selected ? <><Check size={15} aria-hidden="true" /> Em foco</> : <>Estudar <ChevronRight size={14} aria-hidden="true" /></>}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!filtered.length && <p className="table-empty">Nenhuma equipe encontrada com esse nome.</p>}
      </div>
    </section>
  );
}
