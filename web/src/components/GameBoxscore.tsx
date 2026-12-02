import { AlertTriangle, BarChart3 } from "lucide-react";
import { getPlayerShootingRates, getTeamShootingRates, getTeamShootingSummary, type TeamShootingTotals } from "../lib/boxscore";
import { formatNumber } from "../lib/scouting";
import type { GameBoxscoreTeam, GameRecord, GameBoxscorePlayer } from "../types/data";

interface GameBoxscoreProps {
  game: GameRecord;
}

function percent(value: number | undefined): string {
  return value === undefined ? "—" : `${formatNumber(value * 100, 1)}%`;
}

function count(value: number | null): string {
  return value === null ? "—" : formatNumber(value, 0);
}

function pair(made: number | null, attempted: number | null): string {
  return made === null || attempted === null ? "—" : `${count(made)}/${count(attempted)}`;
}

function rateSummary(player: GameBoxscorePlayer) {
  return getPlayerShootingRates(player);
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="boxscore-metric">
      <dt>{label}</dt>
      <dd>{value}</dd>
      <small>{note}</small>
    </div>
  );
}

function TeamSummary({ team, officialPoints }: { team: GameBoxscoreTeam; officialPoints: number | null }) {
  const summary = getTeamShootingSummary(team, officialPoints);
  const totals: TeamShootingTotals = summary.totals;
  const rates = getTeamShootingRates(totals);
  const warning = summary.state === "inconsistent" || summary.state === "score_mismatch";

  return (
    <section className="boxscore-team-summary" aria-label={`Resumo de ${team.team_name}`}>
      <div className="boxscore-team-summary__heading">
        <h3>{team.team_name}</h3>
        <strong>{officialPoints === null ? "—" : count(officialPoints)} pts</strong>
      </div>
      {warning ? (
        <div className="boxscore-warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            {summary.state === "score_mismatch"
              ? `A soma dos pontos dos atletas (${count(summary.playerPoints)}) não confere com o placar oficial (${count(summary.officialPoints)}). As taxas agregadas foram ocultadas.`
              : "Os dados da equipe não passaram pela conferência; as taxas agregadas foram ocultadas."}
          </span>
        </div>
      ) : summary.state === "unavailable" ? (
        <p className="boxscore-empty-stats">A fonte não publicou estatísticas desta equipe para a partida.</p>
      ) : (
        <>
          <dl className="boxscore-shooting-grid">
            <Metric label="2 pontos" value={pair(totals.twoMade, totals.twoAttempted)} note={percent(rates.twoPct)} />
            <Metric label="3 pontos" value={pair(totals.threeMade, totals.threeAttempted)} note={percent(rates.threePct)} />
            <Metric label="Lances livres" value={pair(totals.freeThrowsMade, totals.freeThrowsAttempted)} note={percent(rates.freeThrowPct)} />
          </dl>
          <dl className="boxscore-advanced-grid">
            <Metric label="eFG%" value={percent(rates.efgPct)} note="aproveitamento ajustado" />
            <Metric label="TS%" value={percent(rates.tsPct)} note="inclui lances livres" />
            <Metric label="3PA/FGA" value={percent(rates.threeAttemptRate)} note="seleção de 3 pontos" />
            <Metric label="FTA/FGA" value={percent(rates.freeThrowRate)} note="Four Factor disponível" />
          </dl>
          <p className="boxscore-four-factors"><BarChart3 size={15} aria-hidden="true" /> Four Factors: {Number(rates.efgPct !== undefined) + Number(rates.freeThrowRate !== undefined)} de 4 calculáveis nesta fonte.</p>
          {summary.state === "partial" && <p className="boxscore-partial-note">Estatística parcial: traços mostram campos que esta fonte não registrou.</p>}
        </>
      )}
    </section>
  );
}

function PlayerTable({ team }: { team: GameBoxscoreTeam }) {
  const players = [...team.players]
    .filter((player) => player.played !== false)
    .sort((a, b) => (b.stats.points ?? -1) - (a.stats.points ?? -1) || a.name.localeCompare(b.name, "pt-BR"));

  if (!players.length) {
    return <p className="boxscore-player-empty">Linhas individuais não publicadas para {team.team_name}.</p>;
  }

  return (
    <section className="boxscore-player-section" aria-label={`Jogadores de ${team.team_name}`}>
      <h3>{team.team_name} · atletas</h3>
      <div className="boxscore-player-scroll" role="region" aria-label={`Súmula individual de ${team.team_name}`} tabIndex={0}>
        <table className="boxscore-player-table">
          <caption className="visually-hidden">Estatísticas de arremesso dos atletas de {team.team_name}</caption>
          <thead><tr>
            <th scope="col">Atleta</th><th scope="col">PTS</th>
            <th scope="col">2P C/T</th><th scope="col">2P%</th>
            <th scope="col">3P C/T</th><th scope="col">3P%</th>
            <th scope="col">LL C/T</th><th scope="col">LL%</th>
            <th scope="col">eFG%</th><th scope="col">TS%</th>
          </tr></thead>
          <tbody>
            {players.map((player) => {
              const rates = rateSummary(player);
              return (
                <tr key={player.id}>
                  <th scope="row">{player.name}</th>
                  <td>{count(player.stats.points)}</td>
                  <td>{pair(player.stats.two_made, player.stats.two_attempted)}</td><td>{percent(rates.twoPct)}</td>
                  <td>{pair(player.stats.three_made, player.stats.three_attempted)}</td><td>{percent(rates.threePct)}</td>
                  <td>{pair(player.stats.free_throws_made, player.stats.free_throws_attempted)}</td><td>{percent(rates.freeThrowPct)}</td>
                  <td>{percent(rates.efgPct)}</td><td>{percent(rates.tsPct)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {team.stats_quality === "partial" && <small className="boxscore-partial-note">Jogadores listados com arremessos registrados; pontos e lances livres podem não estar na fonte.</small>}
    </section>
  );
}

function PeriodShooting({
  teams,
  periodScores,
}: {
  teams: [GameBoxscoreTeam, GameBoxscoreTeam];
  periodScores: { home: number[]; away: number[] } | null;
}) {
  const periods = [...new Set(teams.flatMap((team) => team.period_shooting.map((item) => item.period)))].sort((a, b) => a - b);
  const scorePeriodCount = periodScores ? Math.max(periodScores.home.length, periodScores.away.length) : 0;
  if (!periods.length && !scorePeriodCount) return null;

  return (
    <section className="boxscore-period-section" aria-label="Arremessos por período">
      {scorePeriodCount > 0 && (
        <>
          <h3>Placar oficial por quarto</h3>
          <div className="boxscore-player-scroll" role="region" aria-label="Placar oficial por quarto" tabIndex={0}>
            <table className="boxscore-period-table">
              <thead><tr><th scope="col">Período</th>{teams.map((team) => <th scope="col" key={team.team_id}>{team.team_name} · pontos</th>)}</tr></thead>
              <tbody>{Array.from({ length: scorePeriodCount }, (_, index) => (
                <tr key={index}>
                  <th scope="row">{index < 4 ? `${index + 1}º quarto` : `${index - 3}ª prorrogação`}</th>
                  <td>{count(periodScores!.home[index] ?? null)}</td>
                  <td>{count(periodScores!.away[index] ?? null)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
      {periods.length > 0 && (
        <>
          <h3>Arremessos de quadra por período</h3>
          <p>Pontos de quadra convertidos; não inclui lances livres e não equivale ao placar oficial do quarto.</p>
          <div className="boxscore-player-scroll" role="region" aria-label="Arremessos de quadra por período" tabIndex={0}>
            <table className="boxscore-period-table">
              <thead><tr><th scope="col">Período</th>{teams.map((team) => <th scope="col" key={team.team_id}>{team.team_name} · pts de quadra</th>)}</tr></thead>
              <tbody>{periods.map((period) => (
                <tr key={period}>
                  <th scope="row">{period <= 4 ? `${period}º quarto` : `${period - 4}ª prorrogação`}</th>
                  {teams.map((team) => {
                    const line = team.period_shooting.find((item) => item.period === period);
                    const points = line ? 2 * line.two_made + 3 * line.three_made : 0;
                    return <td key={team.team_id}>{formatNumber(points, 0)}</td>;
                  })}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

export function GameBoxscore({ game }: GameBoxscoreProps) {
  if (!game.boxscore) return null;
  const home = game.boxscore.home;
  const away = game.boxscore.away;
  const sourceLabel = game.boxscore.source === "cbi_individual_boxscore" ? "Súmula individual CBI" : "Relatório LNB e mapa de arremessos";
  return (
    <div className="game-boxscore" id={`boxscore-${game.id}`}>
      <p className="boxscore-source-label">{sourceLabel} · estatísticas no escopo da partida</p>
      <div className="boxscore-team-grid">
        <TeamSummary team={home} officialPoints={game.home_score} />
        <TeamSummary team={away} officialPoints={game.away_score} />
      </div>
      <PeriodShooting teams={[home, away]} periodScores={game.boxscore.period_scores} />
      {game.boxscore.period_scores ? (
        <p className="boxscore-period-caption">Placar oficial por quarto disponível; as linhas acima são arremessos observados.</p>
      ) : (
        <p className="boxscore-period-caption">Placar oficial por quarto não publicado nesta captura. Não há probabilidade de pontuação por quarto calculada para esta partida.</p>
      )}
      <p className="boxscore-method-note">
        Valores ausentes são exibidos como traço, nunca como zero. {game.boxscore.source === "cbi_individual_boxscore"
          ? "Esta súmula traz linhas de arremesso, mas rebotes, assistências, turnovers e minutos não são confiáveis; posses e ratings por posse não são calculados."
          : "Este relatório traz arremessos de quadra por equipe e jogador; lances livres, rebotes, assistências, turnovers e minutos não estão disponíveis nesta partida."}
      </p>
      <div className="boxscore-player-grid">
        <PlayerTable team={home} />
        <PlayerTable team={away} />
      </div>
    </div>
  );
}
