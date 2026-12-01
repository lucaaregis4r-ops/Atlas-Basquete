import { ArrowLeftRight } from "lucide-react";
import { GameTable } from "./GameTable";
import { formatNumber, getTeamSummary } from "../lib/scouting";
import type { SeasonDataset } from "../types/data";

interface CompareTeamsProps {
  dataset: SeasonDataset;
  teamId: string;
  compareTeamId: string;
}

export function CompareTeams({ dataset, teamId, compareTeamId }: CompareTeamsProps) {
  const primary = getTeamSummary(dataset, teamId);
  const comparison = getTeamSummary(dataset, compareTeamId);
  if (!primary || !comparison) return null;
  const directGames = dataset.games.filter((game) =>
    ((game.home_team_id === teamId && game.away_team_id === compareTeamId) ||
      (game.home_team_id === compareTeamId && game.away_team_id === teamId)) &&
    game.status === "final" && game.home_score !== null && game.away_score !== null,
  );
  const primaryWins = directGames.filter((game) => {
    const winnerId = game.home_score! > game.away_score! ? game.home_team_id : game.home_score! < game.away_score! ? game.away_team_id : null;
    return winnerId === teamId;
  }).length;
  const comparisonWins = directGames.filter((game) => {
    const winnerId = game.home_score! > game.away_score! ? game.home_team_id : game.home_score! < game.away_score! ? game.away_team_id : null;
    return winnerId === compareTeamId;
  }).length;
  const ties = directGames.length - primaryWins - comparisonWins;

  const rows = [
    { label: "Jogos com placar", first: primary.games.length, second: comparison.games.length },
    { label: "Vitórias–derrotas", first: `${primary.wins}–${primary.losses}`, second: `${comparison.wins}–${comparison.losses}` },
    { label: "Pontos marcados / jogo", first: formatNumber(primary.averageFor), second: formatNumber(comparison.averageFor) },
    { label: "Pontos sofridos / jogo", first: formatNumber(primary.averageAgainst), second: formatNumber(comparison.averageAgainst) },
    { label: "Saldo observado", first: primary.pointsDiff > 0 ? `+${primary.pointsDiff}` : `${primary.pointsDiff}`, second: comparison.pointsDiff > 0 ? `+${comparison.pointsDiff}` : `${comparison.pointsDiff}` },
  ];

  return (
    <section className="comparison-section" aria-labelledby="comparison-heading">
      <div className="section-heading section-heading--inline">
        <div>
          <h2 id="comparison-heading">Comparação por campanha</h2>
          <p>Resultados registrados no mesmo recorte. Cada linha informa sua própria amostra.</p>
        </div>
        <ArrowLeftRight size={19} aria-hidden="true" />
      </div>
      <div className="comparison-table-wrap">
        <table className="comparison-table">
          <thead>
            <tr>
              <th scope="col"><span className="visually-hidden">Indicador</span></th>
              <th scope="col"><span className="team-marker team-marker--primary" />{primary.team.name}</th>
              <th scope="col"><span className="team-marker team-marker--compare" />{comparison.team.name}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{row.first}</td>
                <td>{row.second}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="direct-meetings">
        <div className="direct-meetings__heading">
          <div>
            <h3>Confrontos registrados</h3>
            <p>{directGames.length
              ? `${directGames.length} jogo(s) com placar final · ${primary.team.name} ${primaryWins} V${ties ? ` · ${ties} E` : ""} · ${comparison.team.name} ${comparisonWins} V`
              : "Nenhum confronto entre as equipes tem placar final neste recorte."}</p>
          </div>
        </div>
        {directGames.length > 0 && <GameTable games={directGames.slice(0, 5)} teamId={teamId} compact />}
        {directGames.length > 5 && <p className="direct-meetings__more">A lista mostra os cinco confrontos mais recentes; os demais estão em Jogos.</p>}
      </div>
    </section>
  );
}
