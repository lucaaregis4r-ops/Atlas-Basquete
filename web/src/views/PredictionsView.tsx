import { Activity, CalendarDays, RefreshCw, ShieldAlert, TrendingUp, UserRound } from "lucide-react";
import { useMemo } from "react";
import { getAthletesToWatch, getDefensiveVulnerabilities, getUpcomingGameProjections, getTeamExpectations, getTeamRankProgression } from "../lib/analytics";
import type { GameProjection, TeamRankProgression } from "../lib/analytics";
import { StandingsProgressionChart } from "../components/StandingsProgressionChart";
import { TeamCrest } from "../components/TeamCrest";
import { formatDate, formatNumber } from "../lib/scouting";
import type { ForecastQuantiles, NbbForecastDataset, NbbGameForecast, SeasonDataset } from "../types/data";

interface PredictionsViewProps {
  dataset: SeasonDataset;
  teamId: string;
  nbbForecast?: NbbForecastDataset;
  forecastLoading: boolean;
  forecastError?: string;
  onRetryForecast: () => void;
}

function percent(value: number): string {
  return `${formatNumber(value * 100, 1)}%`;
}

function localCalendarDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function forecastWindowEnd(today: string, days: number): string {
  const [year, month, day] = today.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function formatTimestamp(value: string | null): string {
  if (!value) return "atualização não informada";
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "atualização não informada";
  return `${new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(timestamp))} BRT`;
}

function quantileLine(value: ForecastQuantiles): string {
  return `${formatNumber(value.p10, 0)} / ${formatNumber(value.p50, 0)} / ${formatNumber(value.p90, 0)}`;
}

function staleForecast(forecast: NbbForecastDataset, sourceUpdatedAt: string): boolean {
  const generated = Date.parse(forecast.generated_at);
  const source = Date.parse(sourceUpdatedAt);
  return !Number.isFinite(generated) || Date.now() - generated > 36 * 60 * 60 * 1000 ||
    (Number.isFinite(source) && source > generated);
}

function progressionCell(row: TeamRankProgression, step: number) {
  const position = row.positions[step];
  if (position === null || position === undefined) return <span className="table-muted" aria-label={`Sem previsão após ${step} jogos`}>—</span>;
  const previousPosition = row.positions[step - 1] ?? row.currentRank;
  const movement = previousPosition - position;
  return (
    <span className="standings-step-position" aria-label={`${position}º lugar${movement ? `, ${movement > 0 ? `subiu ${movement}` : `caiu ${Math.abs(movement)}`} posições` : ", sem mudança"}`}>
      <strong>{position}º</strong>
      {movement !== 0 && <small className={movement > 0 ? "standings-movement--up" : "standings-movement--down"} aria-hidden="true">{movement > 0 ? `↑${movement}` : `↓${Math.abs(movement)}`}</small>}
    </span>
  );
}

export function PredictionsView({ dataset, teamId, nbbForecast, forecastLoading, forecastError, onRetryForecast }: PredictionsViewProps) {
  const expectations = useMemo(() => getTeamExpectations(dataset), [dataset]);
  const rankProgression = useMemo(() => getTeamRankProgression(dataset, nbbForecast, 5), [dataset, nbbForecast]);
  const progressionByTeam = useMemo(() => new Map(rankProgression.map((row) => [row.team.id, row])), [rankProgression]);
  const sharedProgressionSteps = rankProgression.length ? Math.min(5, ...rankProgression.map((row) => row.coveredGames)) : 0;
  const allProjections = useMemo(() => getUpcomingGameProjections(dataset), [dataset]);
  const vulnerabilities = useMemo(() => getDefensiveVulnerabilities(dataset, teamId || undefined), [dataset, teamId]);
  const athletes = useMemo(() => getAthletesToWatch(dataset, teamId || undefined), [dataset, teamId]);
  const isNbb = dataset.competition_id === "nbb";
  const today = localCalendarDate();
  const endDate = forecastWindowEnd(today, 14);
  const scheduledGames = useMemo(() => dataset.games
    .filter((game) => game.status === "scheduled" && game.date && game.date >= today && game.date <= endDate)
    .filter((game) => !teamId || game.home_team_id === teamId || game.away_team_id === teamId)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || (a.scheduled_time ?? "").localeCompare(b.scheduled_time ?? "")),
  [dataset.games, teamId, today, endDate]);
  const scheduledIds = useMemo(() => new Set(scheduledGames.map((game) => game.id)), [scheduledGames]);
  const referenceByGame = useMemo(() => new Map(allProjections
    .filter(({ game }) => scheduledIds.has(game.id))
    .map((projection): [string, GameProjection] => [projection.game.id, projection])), [allProjections, scheduledIds]);
  const forecastByGame = useMemo<Map<string, NbbGameForecast>>(() => {
    if (!nbbForecast || nbbForecast.season_id !== dataset.season_id) return new Map<string, NbbGameForecast>();
    return new Map(nbbForecast.games.map((forecast): [string, NbbGameForecast] => [forecast.game_id, forecast]));
  }, [nbbForecast, dataset.season_id]);
  const focused = expectations.find((row) => row.team.id === teamId);
  const leader = focused ?? expectations[0];
  const actualRate = leader ? leader.wins / leader.games : 0;
  const forecastIsOld = nbbForecast ? staleForecast(nbbForecast, dataset.updated_at) : false;
  const forecastSeasonMismatch = Boolean(nbbForecast && nbbForecast.season_id !== dataset.season_id);
  const evaluation = nbbForecast?.evaluation;
  const recentEvaluations = evaluation?.records.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8) ?? [];

  return (
    <section className="view-panel analytics-view" id="active-panel" role="tabpanel" aria-labelledby="tab-previsoes" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>Previsões e expectativa de campanha</h1>
          <p>{dataset.competition_name} · {dataset.season_id} · jogos publicados e estimativas do recorte selecionado.</p>
        </div>
        {leader && <span className="page-heading__date"><TrendingUp size={16} aria-hidden="true" /> {focused ? `${focused.team.name} em foco` : "Panorama da temporada"}</span>}
      </div>

      {isNbb && <section className="analytics-section standings-section" aria-labelledby="standings-heading">
        <div className="section-heading">
          <h2 id="standings-heading">Classificação NBB e progressão projetada</h2>
          <p>
            <a href="https://lnb.com.br/nbb/classificacao/" target="_blank" rel="noreferrer">Resultados oficiais da LNB</a>
            {" · Base do Atlas atualizada em "}{formatTimestamp(dataset.updated_at)}
          </p>
        </div>
        <div className="standings-method-note">
          A ordem mostra a classificação observada, calculada por campanha e critérios de desempate disponíveis. As colunas +1 a +5 e o gráfico projetam a posição após cada equipe disputar seus próximos jogos; a projeção de campanha também estima o fim da fase regular de 34 jogos. Nenhuma projeção substitui a classificação oficial.
        </div>
        <div className={`forecast-meta${forecastIsOld ? " forecast-meta--stale" : ""}`}>
          {nbbForecast && !forecastSeasonMismatch ? <>
            <span><strong>{nbbForecast.model_id}</strong> · pacote gerado em {formatTimestamp(nbbForecast.generated_at)}</span>
            <span>Progressão com cobertura comum: {sharedProgressionSteps}/5 próximos jogos por equipe</span>
            <span>{nbbForecast.games.length} jogos previstos · fonte de calendário atualizada em {formatTimestamp(nbbForecast.source_updated_at ?? dataset.updated_at)}</span>
            {forecastIsOld && <span className="forecast-meta__warning">O pacote está desatualizado em relação aos dados observados; checkpoints sem previsão ficam vazios.</span>}
          </> : <span className="forecast-meta__warning">{forecastLoading ? "Carregando pacote Chronos-2…" : forecastSeasonMismatch ? `Pacote Chronos-2 da temporada ${nbbForecast?.season_id ?? "não identificada"}; sem progressão para ${dataset.season_id}.` : "Pacote Chronos-2 indisponível; as posições após a classificação atual ficam sem previsão."}</span>}
        </div>
        <div className="table-scroll analytics-table-scroll" role="region" aria-label="Classificação atual e posição projetada das equipes da NBB" tabIndex={0}>
          <table className="scouting-table analytics-table standings-table">
            <thead><tr>
              <th scope="col">Pos. atual</th><th scope="col">Equipe</th><th scope="col">J</th>
              <th scope="col">Campanha</th><th scope="col">AP%</th><th scope="col">Projeção 34j V–D</th>
              <th scope="col">Pos. em +1</th><th scope="col">Pos. em +2</th><th scope="col">Pos. em +3</th>
              <th scope="col">Pos. em +4</th><th scope="col">Pos. em +5</th><th scope="col">Pos. final*</th><th scope="col">Variação*</th>
            </tr></thead>
            <tbody>{expectations.map((row) => {
              const progression = progressionByTeam.get(row.team.id);
              return (
              <tr key={row.team.id} className={row.team.id === teamId ? "is-selected" : ""}>
                <td className="standings-rank">{row.currentRank}º</td>
                <th scope="row"><span className="team-name-cell">{row.team.id === teamId && <span className="team-marker team-marker--primary" aria-hidden="true" />}<TeamCrest team={row.team} />{row.team.name}</span></th>
                <td>{row.games}</td>
                <td>{row.wins}–{row.losses}</td>
                <td>{percent(row.games ? row.wins / row.games : 0)}</td>
                <td>{formatNumber(row.projectedWins, 1)}–{formatNumber(row.projectedLosses, 1)}</td>
                {[1, 2, 3, 4, 5].map((step) => <td key={step}>{progression ? progressionCell(progression, step) : <span className="table-muted">—</span>}</td>)}
                <td>{row.projectedRank}º</td>
                <td className={row.positionChange > 0 ? "standings-movement standings-movement--up" : row.positionChange < 0 ? "standings-movement standings-movement--down" : "standings-movement"}>
                  {row.positionChange > 0 ? `↑ ${row.positionChange}` : row.positionChange < 0 ? `↓ ${Math.abs(row.positionChange)}` : "—"}
                </td>
              </tr>
              );
            })}</tbody>
          </table>
          {!expectations.length && <p className="table-empty">A classificação aparecerá quando houver resultados da NBB registrados.</p>}
        </div>
        <p className="standings-step-note">+1 a +5 significam jogos futuros individuais de cada equipe, em ordem cronológica. Setas mostram a mudança desde a coluna anterior. *Posição final e variação usam a campanha estimada até o 34º jogo.</p>
        <div className="standings-progression-heading">
          <div>
            <h3>Evolução esperada da classificação</h3>
            <p>Escudo em “Atual” identifica cada linha; 1º lugar no topo. Selecione uma equipe no filtro para destacá-la.</p>
          </div>
          <span>{rankProgression.length} equipes</span>
        </div>
        <StandingsProgressionChart rows={rankProgression} selectedTeamId={teamId} />
      </section>}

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
          {leader.remainingScheduledGames > 0 && <article className="analytics-kpi">
            <span>Projeção de campanha</span>
            <strong>{formatNumber(leader.projectedWins, 1)}–{formatNumber(leader.projectedLosses, 1)}</strong>
            <small>{percent(leader.projectedWinPct)} ao fim de {leader.projectedGames} jogos projetados · {leader.wins} vitórias atuais</small>
          </article>}
        </div>
      ) : (
        <div className="inline-empty"><Activity size={20} aria-hidden="true" /><p>Não há placares finais suficientes para calcular expectativas nesta temporada.</p></div>
      )}

      {!isNbb && <section className="analytics-section" aria-labelledby="expectation-heading">
        <div className="section-heading">
          <h2 id="expectation-heading">Expectativa por equipe</h2>
            <p>A coluna final aplica o aproveitamento Pythagoreano atual aos jogos ainda publicados no calendário.</p>
        </div>
        <div className="table-scroll analytics-table-scroll" role="region" aria-label="Expectativa de campanha por equipe" tabIndex={0}>
          <table className="scouting-table analytics-table">
            <thead><tr><th scope="col">Equipe</th><th scope="col">Jogos</th><th scope="col">Campanha</th><th scope="col">Marcados / jogo</th><th scope="col">Sofridos / jogo</th><th scope="col">Aproveitamento esperado</th><th scope="col">Vitórias esperadas nesta amostra</th><th scope="col">Vitórias restantes</th><th scope="col">Projeção final V–D</th><th scope="col">V − esperado</th></tr></thead>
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
                  <td>{row.remainingScheduledGames || "—"}</td>
                  <td>{row.remainingScheduledGames ? `${formatNumber(row.projectedWins, 1)}–${formatNumber(row.projectedLosses, 1)} (${percent(row.projectedWinPct)})` : "Agenda restante indisponível"}</td>
                  <td className={row.winResidual >= 0 ? "analytics-positive" : "analytics-negative"}>{row.winResidual > 0 ? "+" : ""}{formatNumber(row.winResidual, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!expectations.length && <p className="table-empty">A expectativa aparecerá quando houver placares finais registrados.</p>}
        </div>
      </section>}

      {isNbb && <section className="analytics-section" aria-labelledby="accuracy-heading">
        <div className="section-heading section-heading--inline">
          <div>
            <h2 id="accuracy-heading">Índice de acerto da plataforma</h2>
            <p>Vencedor previsto pelo placar P50 versus resultado final; erro de placar é a média do erro absoluto dos dois lados.</p>
          </div>
          <Activity size={18} aria-hidden="true" />
        </div>
        {evaluation && evaluation.evaluated_games > 0 ? <>
          <div className="analytics-kpis analytics-kpis--compact">
            <article className="analytics-kpi">
              <span>Acerto do vencedor</span>
              <strong>{evaluation.winner_accuracy === null ? "—" : percent(evaluation.winner_accuracy)}</strong>
              <small>{evaluation.winner_correct}/{evaluation.winner_decisions} vencedores · {evaluation.evaluated_games} jogos avaliados</small>
            </article>
            <article className="analytics-kpi">
              <span>Erro médio do placar P50</span>
              <strong>{evaluation.mean_absolute_points_error === null ? "—" : `${formatNumber(evaluation.mean_absolute_points_error, 1)} pts`}</strong>
              <small>média do erro absoluto por equipe nos jogos avaliados</small>
            </article>
            <article className="analytics-kpi">
              <span>Janela da amostra</span>
              <strong className="analytics-kpi__text">{evaluation.evaluated_games} jogos</strong>
              <small>antes do início · {evaluation.model_ids.join(", ") || "Chronos-2"}</small>
            </article>
          </div>
          {recentEvaluations.length > 0 && <div className="table-scroll analytics-table-scroll" role="region" aria-label="Últimos jogos avaliados" tabIndex={0}>
            <table className="scouting-table analytics-table forecast-games-table">
              <thead><tr><th scope="col">Data</th><th scope="col">Confronto</th><th scope="col">P50 previsto</th><th scope="col">Placar final</th><th scope="col">Vencedor previsto</th><th scope="col">Erro médio</th></tr></thead>
              <tbody>{recentEvaluations.map((record) => (
                <tr key={`${record.season_id}-${record.game_id}`}>
                  <td>{formatDate(record.date, { day: "2-digit", month: "short" })}</td>
                  <td>{record.home_team} × {record.away_team}</td>
                  <td>{Math.round(record.predicted_home_points)}–{Math.round(record.predicted_away_points)}</td>
                  <td>{record.actual_home_points}–{record.actual_away_points}</td>
                  <td>{record.winner_correct === null ? "Sem decisão" : record.winner_correct ? "Acertou" : "Errou"}</td>
                  <td>{formatNumber(record.absolute_score_error, 1)} pts</td>
                </tr>
              ))}</tbody>
            </table>
          </div>}
        </> : <div className="inline-empty"><Activity size={20} aria-hidden="true" /><p>Sem jogos avaliados ainda. O índice começa quando partidas com previsões emitidas antes do início tiverem resultados finais publicados.</p></div>}
      </section>}

      <section className="analytics-section" aria-labelledby="upcoming-heading">
        <div className="section-heading section-heading--inline">
          <div>
            <h2 id="upcoming-heading">Próximos jogos</h2>
              <p>Agenda publicada para 14 dias · referência simples baseada em médias de ataque e defesa.</p>
          </div>
          <CalendarDays size={17} aria-hidden="true" />
        </div>
        {isNbb && nbbForecast && (
          <div className={`forecast-meta${forecastIsOld ? " forecast-meta--stale" : ""}`}>
            <span><strong>{nbbForecast.model_id}</strong> · gerado em {formatTimestamp(nbbForecast.generated_at)}</span>
            <span>Faixa do placar: quantis aproximados de marginais independentes</span>
            <span>Fonte atualizada em {formatTimestamp(nbbForecast.source_updated_at ?? dataset.updated_at)}</span>
            {forecastIsOld && <span className="forecast-meta__warning">Pacote desatualizado em relação à fonte ou com mais de 36 horas.</span>}
            {forecastSeasonMismatch && <span className="forecast-meta__warning">Pacote gerado para {nbbForecast.season_id ?? "temporada não identificada"}; selecione essa temporada para comparar.</span>}
          </div>
        )}
        {isNbb && forecastLoading && <p className="forecast-status" role="status">Carregando cenários Chronos-2…</p>}
        {isNbb && forecastError && (
          <div className="forecast-error" role="status">
            <span>Previsões Chronos-2 indisponíveis: {forecastError}</span>
            <button type="button" onClick={onRetryForecast}><RefreshCw size={14} aria-hidden="true" /> Tentar novamente</button>
          </div>
        )}
        {scheduledGames.length ? (
          <div className="table-scroll analytics-table-scroll" role="region" aria-label="Próximos jogos e previsões" tabIndex={0}>
            <table className="scouting-table analytics-table forecast-games-table">
              <thead><tr><th scope="col">Data e local</th><th scope="col">Confronto</th>{isNbb && <th scope="col">Chronos-2 P10 / P50 / P90</th>}<th scope="col">Referência simples</th><th scope="col">Amostra</th><th scope="col">Leitura</th></tr></thead>
              <tbody>{scheduledGames.map((game) => {
                const reference = referenceByGame.get(game.id);
                const chronos = forecastByGame.get(game.id);
                const methodsDiffer = Boolean(chronos && reference && (
                  Math.abs(chronos.home_points.p50 - reference.homePoints) >= 8 ||
                  Math.abs(chronos.away_points.p50 - reference.awayPoints) >= 8
                ));
                return (
                  <tr key={game.id}>
                    <td className="forecast-date-cell">
                      <span>{formatDate(game.date, { day: "2-digit", month: "short" })}</span>
                      {game.scheduled_time && <small>{game.scheduled_time}</small>}
                      {game.venue && <small>{game.venue}</small>}
                    </td>
                    <td className="forecast-matchup-cell">
                      <span>{game.home_team} <small>casa</small></span>
                      <span>{game.away_team} <small>fora</small></span>
                      {game.source_url && <a href={game.source_url} target="_blank" rel="noreferrer">Fonte oficial</a>}
                    </td>
                    {isNbb && <td className="forecast-quantiles-cell">{chronos ? (
                      <><span>{quantileLine(chronos.home_points)} <small>{chronos.home_team}</small></span><span>{quantileLine(chronos.away_points)} <small>{chronos.away_team}</small></span></>
                    ) : <span className="table-muted">Sem amostra elegível</span>}</td>}
                    <td className="projection-score">{reference ? `${Math.round(reference.homePoints)}–${Math.round(reference.awayPoints)}` : "—"}</td>
                    <td>{chronos ? `${chronos.home_sample_games} / ${chronos.away_sample_games} jogos` : reference ? `${reference.sampleGames} jogos por equipe` : "Sem amostra"}</td>
                    <td>{methodsDiffer ? <span className="forecast-difference">Diferença ≥8 pts</span> : chronos && reference ? "Leituras próximas" : "—"}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : (
          <div className="inline-empty"><CalendarDays size={20} aria-hidden="true" /><p>{teamId ? "Não há jogos publicados para esta equipe nos próximos 14 dias." : "Não há jogos futuros publicados para esta temporada na janela de 14 dias."}</p></div>
        )}
      </section>

      {isNbb && <>
        <section className="analytics-section" aria-labelledby="vulnerability-heading">
          <div className="section-heading section-heading--inline">
            <div>
              <h2 id="vulnerability-heading">Fragilidades defensivas</h2>
              <p>Pontos sofridos por jogo e eFG% dos adversários em partidas com tentativas válidas registradas.</p>
            </div>
            <ShieldAlert size={18} aria-hidden="true" />
          </div>
          {vulnerabilities.length ? (
            <div className="table-scroll analytics-table-scroll" role="region" aria-label="Fragilidades defensivas por equipe" tabIndex={0}>
              <table className="scouting-table analytics-table vulnerability-table">
                <thead><tr><th scope="col">Equipe</th><th scope="col">PTS sofridos / jogo</th><th scope="col">eFG% permitido</th><th scope="col">Jogos</th><th scope="col">Cobertura eFG</th></tr></thead>
                <tbody>{vulnerabilities.slice(0, teamId ? 1 : 10).map((row) => (
                  <tr key={row.team.id} className={row.team.id === teamId ? "is-selected" : ""}>
                    <th scope="row">{row.team.name}</th>
                    <td>{formatNumber(row.pointsAllowedPerGame)}</td>
                    <td>{row.efgAllowed === undefined ? "Indisponível" : percent(row.efgAllowed)}</td>
                    <td>{row.games}</td>
                    <td>{row.efgGames ? `${row.efgGames} jogos com tentativas válidas` : "Sem tentativas válidas"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="inline-empty"><ShieldAlert size={20} aria-hidden="true" /><p>Não há resultados finais suficientes para avaliar a defesa neste recorte.</p></div>}
        </section>

        <section className="analytics-section" aria-labelledby="athlete-watch-heading">
          <div className="section-heading section-heading--inline">
            <div>
              <h2 id="athlete-watch-heading">Atletas em evidência</h2>
              <p>Médias oficiais da temporada, jogos disputados e volume de tentativas publicado pela LNB.</p>
            </div>
            <UserRound size={18} aria-hidden="true" />
          </div>
          {athletes.length ? (
            <div className="table-scroll analytics-table-scroll" role="region" aria-label="Atletas em evidência na NBB" tabIndex={0}>
              <table className="scouting-table analytics-table athlete-watch-table">
                <thead><tr><th scope="col">Atleta</th><th scope="col">Equipe</th><th scope="col">PTS / jogo</th><th scope="col">Jogos</th><th scope="col">3PA / jogo</th><th scope="col">2PA / jogo</th><th scope="col">LLA / jogo</th></tr></thead>
                <tbody>{athletes.slice(0, teamId ? 10 : 12).map((row) => (
                  <tr key={`${row.athlete.team_id}-${row.athlete.id}`}>
                    <th scope="row">{row.athlete.name}</th>
                    <td>{row.athlete.team}</td>
                    <td>{formatNumber(row.pointsPerGame)}</td>
                    <td>{row.games}</td>
                    <td>{formatNumber(row.threeAttempts)}</td>
                    <td>{formatNumber(row.twoAttempts)}</td>
                    <td>{formatNumber(row.freeThrowAttempts)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="inline-empty"><UserRound size={20} aria-hidden="true" /><p>Não há médias oficiais de atletas disponíveis para esta seleção.</p></div>}
        </section>
      </>}

      <p className="analytics-method-note">
        <strong>Como ler:</strong>{" "}
        {isNbb
          ? "Na NBB, a campanha projetada soma as vitórias atuais ao ritmo esperado nos jogos restantes da fase regular de 34 partidas; a posição projetada é exploratória e não substitui a tabela oficial."
          : "A projeção de campanha soma as vitórias atuais às vitórias esperadas nos jogos restantes publicados, aplicando o aproveitamento Pythagoreano dos placares observados."}{" "}
        Seta para cima indica subida na tabela; seta para baixo, queda. O índice de acerto usa a última previsão armazenada antes do início de cada jogo; acerto do vencedor é a quantidade de vencedores corretos dividida pelas decisões, e erro de placar é o erro absoluto médio por equipe. P10/P50/P90 são quantis aproximados das distribuições marginais sob hipótese de independência, não probabilidades calibradas. “Diferença ≥8 pts” compara o P50 Chronos com a referência simples. Fragilidades não identificam esquema defensivo: eFG permitido só aparece com tentativas e cestas válidas. Os modelos não incluem escalações, lesões ou minutos esperados; dados não publicados ficam indisponíveis.
      </p>
    </section>
  );
}
