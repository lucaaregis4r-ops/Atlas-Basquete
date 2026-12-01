import { Activity, CalendarDays, TrendingUp } from "lucide-react";
import { useMemo } from "react";
import { getUpcomingGameProjections, getTeamExpectations } from "../lib/analytics";
import { formatDate, formatNumber } from "../lib/scouting";
import type { SeasonDataset } from "../types/data";

interface PredictionsViewProps {
  dataset: SeasonDataset;
  teamId: string;
}

function percent(value: number): string {
  return `${formatNumber(value * 100, 1)}%`;
}

export function PredictionsView({ dataset, teamId }: PredictionsViewProps) {
  const expectations = useMemo(() => getTeamExpectations(dataset), [dataset]);
  const allProjections = useMemo(() => getUpcomingGameProjections(dataset), [dataset]);
  const scheduledGames = useMemo(() => dataset.games
    .filter((game) => game.status === "scheduled")
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "")), [dataset.games]);
  const projections = teamId
    ? allProjections.filter(({ game }) => game.home_team_id === teamId || game.away_team_id === teamId)
    : allProjections;
  const focused = expectations.find((row) => row.team.id === teamId);
  const leader = focused ?? expectations[0];
  const actualRate = leader ? leader.wins / leader.games : 0;

  return (
    <section className="view-panel analytics-view" id="active-panel" role="tabpanel" aria-labelledby="tab-previsoes" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>Previsões e expectativa de campanha</h1>
          <p>{dataset.competition_name} · {dataset.season_id} · estimativas feitas com os placares publicados neste recorte.</p>
        </div>
        {leader && <span className="page-heading__date"><TrendingUp size={16} aria-hidden="true" /> {focused ? `${focused.team.name} em foco` : "Panorama da temporada"}</span>}
      </div>

      {leader ? (
        <div className="analytics-kpis">
          <article className="analytics-kpi">
            <span>Aproveitamento observado</span>
            <strong>{percent(actualRate)}</strong>
            <small>{leader.wins} vitórias em {leader.games} jogos</small>
          </article>
          <article className="analytics-kpi">
            <span>Expectativa Pythagoreana</span>
            <strong>{percent(leader.expectedWinPct)}</strong>
            <small>{formatNumber(leader.expectedWins, 1)} vitórias esperadas nesta amostra</small>
          </article>
          <article className="analytics-kpi">
            <span>Diferença para o esperado</span>
            <strong className={leader.winResidual >= 0 ? "analytics-positive" : "analytics-negative"}>{leader.winResidual > 0 ? "+" : ""}{formatNumber(leader.winResidual, 1)}</strong>
            <small>vitórias acima ou abaixo do ritmo dos placares</small>
          </article>
        </div>
      ) : (
        <div className="inline-empty"><Activity size={20} aria-hidden="true" /><p>Não há placares finais suficientes para calcular expectativas nesta temporada.</p></div>
      )}

      <section className="analytics-section" aria-labelledby="expectation-heading">
        <div className="section-heading">
          <h2 id="expectation-heading">Expectativa por equipe</h2>
          <p>Estimativa de vitórias no mesmo número de jogos observados, calculada pela relação entre pontos marcados e sofridos.</p>
        </div>
        <div className="table-scroll analytics-table-scroll" role="region" aria-label="Expectativa de campanha por equipe" tabIndex={0}>
          <table className="scouting-table analytics-table">
            <thead><tr><th scope="col">Equipe</th><th scope="col">Jogos</th><th scope="col">Campanha</th><th scope="col">Marcados / jogo</th><th scope="col">Sofridos / jogo</th><th scope="col">Aproveitamento esperado</th><th scope="col">Vitórias esperadas</th><th scope="col">V − esperado</th></tr></thead>
            <tbody>
              {expectations.map((row) => (
                <tr key={row.team.id} className={row.team.id === teamId ? "is-selected" : ""}>
                  <th scope="row"><span className="team-name-cell">{row.team.id === teamId && <span className="team-marker team-marker--primary" aria-hidden="true" />}{row.team.name}</span></th>
                  <td>{row.games}</td>
                  <td>{row.wins}–{row.losses}</td>
                  <td>{formatNumber(row.pointsFor / row.games)}</td>
                  <td>{formatNumber(row.pointsAgainst / row.games)}</td>
                  <td>{percent(row.expectedWinPct)}</td>
                  <td>{formatNumber(row.expectedWins, 1)}</td>
                  <td className={row.winResidual >= 0 ? "analytics-positive" : "analytics-negative"}>{row.winResidual > 0 ? "+" : ""}{formatNumber(row.winResidual, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!expectations.length && <p className="table-empty">A expectativa aparecerá quando houver placares finais registrados.</p>}
        </div>
      </section>

      <section className="analytics-section" aria-labelledby="upcoming-heading">
        <div className="section-heading section-heading--inline">
          <div>
            <h2 id="upcoming-heading">Próximos jogos</h2>
            <p>Projeção de placar baseada nas médias observadas de ataque e defesa; exige ao menos 3 jogos por equipe.</p>
          </div>
          <CalendarDays size={17} aria-hidden="true" />
        </div>
        {projections.length ? (
          <div className="table-scroll analytics-table-scroll" role="region" aria-label="Projeções dos próximos jogos" tabIndex={0}>
            <table className="scouting-table analytics-table">
              <thead><tr><th scope="col">Data</th><th scope="col">Mandante</th><th scope="col">Projeção</th><th scope="col">Visitante</th><th scope="col">Chance estimada do mandante</th><th scope="col">Amostra mínima</th></tr></thead>
              <tbody>{projections.map(({ game, homePoints, awayPoints, homeWinPct, sampleGames }) => (
                <tr key={game.id}>
                  <td>{formatDate(game.date, { day: "2-digit", month: "short" })}</td>
                  <td>{game.home_team}</td>
                  <td className="projection-score">{Math.round(homePoints)}–{Math.round(awayPoints)}</td>
                  <td>{game.away_team}</td>
                  <td>{percent(homeWinPct)}</td>
                  <td>{sampleGames} jogos por equipe</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : scheduledGames.length ? (
          <div className="inline-empty"><CalendarDays size={20} aria-hidden="true" /><p>{teamId ? "A equipe em foco não tem próximo jogo publicado com amostra suficiente." : "Há jogos futuros no calendário, mas os times ainda não têm histórico suficiente para estimar o placar."}</p></div>
        ) : (
          <div className="inline-empty"><CalendarDays size={20} aria-hidden="true" /><p>Esta fonte não publicou jogos futuros para a temporada selecionada. A expectativa acima ainda resume o desempenho com base nos resultados disponíveis.</p></div>
        )}
      </section>

      <p className="analytics-method-note"><strong>Como ler:</strong> a expectativa Pythagoreana relaciona pontos marcados e sofridos no recorte observado. As projeções de placar usam médias da temporada e mando médio observado; são estimativas exploratórias, sem escalações, lesões ou calibração para odds.</p>
    </section>
  );
}
