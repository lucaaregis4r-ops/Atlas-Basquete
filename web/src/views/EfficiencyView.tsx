import { Activity, Crosshair, MapPinOff, Percent, TrendingUp } from "lucide-react";
import { useMemo } from "react";
import { TeamEfficiencyAnalysis } from "../components/TeamEfficiencyAnalysis";
import {
  getRecentTeamShootingGames,
  getTeamPeriodShootingSplits,
  getTeamShootingProfiles,
  teamShootingRates,
  type RecentGameShooting,
  type ShootingSource,
} from "../lib/analytics";
import { formatDate, formatNumber } from "../lib/scouting";
import type { SeasonDataset, SeasonShots } from "../types/data";

interface EfficiencyViewProps {
  dataset: SeasonDataset;
  teamId: string;
  compareTeamId?: string;
  shots?: SeasonShots;
  shotsLoading: boolean;
  shotsError?: string;
  retryShots: () => void;
}

function percent(value: number | undefined): string {
  return value === undefined ? "—" : `${formatNumber(value * 100, 1)}%`;
}

function pair(made: number, attempted: number): string {
  return `${formatNumber(made, 0)} / ${formatNumber(attempted, 0)}`;
}

function sourceName(source: ShootingSource | undefined): string {
  if (source === "event_shots") return "Relatório de arremessos";
  if (source === "individual_boxscores") return "Súmula CBI";
  if (source === "season_averages") return "Médias publicadas";
  return "—";
}

function sourceSample(dataset: SeasonDataset, source: ShootingSource | undefined, profiles: ReturnType<typeof getTeamShootingProfiles>): { value: number | string; label: string } {
  if (source === "event_shots") return { value: dataset.coverage.games_with_shots ?? "—", label: "jogos com tentativas registradas" };
  if (source === "individual_boxscores") return { value: dataset.coverage.games_with_individual_boxscores ?? "—", label: "jogos com súmula individual" };
  if (source === "season_averages") {
    return { value: profiles.reduce((total, profile) => total + profile.contributors, 0), label: "atletas com linha completa" };
  }
  return { value: "—", label: "sem amostra publicada" };
}

function opponentAndScore(row: RecentGameShooting, teamId: string): { opponent: string; venue: string; score: string; result: string } {
  const home = row.game.home_team_id === teamId;
  const opponent = home ? row.game.away_team : row.game.home_team;
  const pointsFor = home ? row.game.home_score : row.game.away_score;
  const pointsAgainst = home ? row.game.away_score : row.game.home_score;
  const result = pointsFor === null || pointsAgainst === null ? "—" : pointsFor > pointsAgainst ? "V" : pointsFor < pointsAgainst ? "D" : "E";
  return { opponent, venue: home ? "Casa" : "Fora", score: `${pointsFor}–${pointsAgainst}`, result };
}

function percentagePointDelta(value: number | undefined, baseline: number | undefined): string {
  if (value === undefined || baseline === undefined) return "—";
  const delta = (value - baseline) * 100;
  return `${delta > 0 ? "+" : ""}${formatNumber(delta, 1)} p.p.`;
}

export function EfficiencyView({ dataset, teamId, compareTeamId, shots, shotsLoading, shotsError, retryShots }: EfficiencyViewProps) {
  const profiles = useMemo(() => getTeamShootingProfiles(dataset, shots), [dataset, shots]);
  const profileSource = profiles[0]?.source;
  const hasSource = profiles.some((item) => item.twoAttempted + item.threeAttempted > 0);
  const selectedTeam = dataset.teams.find((team) => team.id === teamId);
  const selectedProfile = profiles.find((profile) => profile.team.id === teamId);
  const selectedRates = selectedProfile ? teamShootingRates(selectedProfile) : undefined;
  const periodSplits = useMemo(() => getTeamPeriodShootingSplits(dataset, shots, teamId), [dataset, shots, teamId]);
  const recentGames = useMemo(() => getRecentTeamShootingGames(dataset, shots, teamId), [dataset, shots, teamId]);
  const sample = sourceSample(dataset, profileSource, profiles);
  const hasEventStats = profileSource === "event_shots";

  return (
    <section className="view-panel analytics-view" id="active-panel" role="tabpanel" aria-labelledby="tab-eficiencia" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>Eficiência e tendências</h1>
          <p>{dataset.competition_name} · {dataset.season_id} · indicadores calculados apenas com tentativas, médias e súmulas publicadas.</p>
        </div>
        {selectedTeam && <span className="page-heading__date"><Crosshair size={16} aria-hidden="true" /> {selectedTeam.name} em foco</span>}
      </div>

      {shotsLoading ? (
        <div className="shot-loading" aria-live="polite"><span className="skeleton-line" /><span className="skeleton-line" /><span className="skeleton-block" /><p>Carregando tentativas registradas nesta temporada…</p></div>
      ) : shotsError ? (
        <div className="inline-error" role="alert"><p>{shotsError}</p><button className="text-button" type="button" onClick={retryShots}>Tentar carregar novamente</button></div>
      ) : hasSource ? (
        <>
          <div className="analytics-kpis analytics-kpis--compact">
            <article className="analytics-kpi"><span>Equipes com arremessos</span><strong>{profiles.filter((item) => item.twoAttempted + item.threeAttempted > 0).length}</strong><small>neste recorte</small></article>
            <article className="analytics-kpi"><span>{profileSource === "season_averages" ? "Amostra de atletas" : "Amostra da fonte"}</span><strong>{sample.value}</strong><small>{sample.label}</small></article>
            <article className="analytics-kpi"><span>Tipo de registro</span><strong className="analytics-kpi__text">{sourceName(profileSource)}</strong><small>indicadores limitados à cobertura disponível</small></article>
          </div>

          <TeamEfficiencyAnalysis dataset={dataset} teamId={teamId} compareTeamId={compareTeamId} shots={shots} />

          <section className="analytics-section" aria-labelledby="season-efficiency-heading">
            <div className="section-heading">
              <h2 id="season-efficiency-heading">Perfil de arremesso por equipe</h2>
              <p>Eficiência e seleção de arremessos na amostra publicada. FTA/FGA completa o recorte observável dos Four Factors quando há tentativas de lance livre.</p>
            </div>
            <div className="table-scroll analytics-table-scroll" role="region" aria-label="Eficiência e perfil de arremesso por equipe" tabIndex={0}>
              <table className="scouting-table analytics-table efficiency-table">
                <thead><tr>
                  <th scope="col">Equipe</th>
                  <th scope="col">{profileSource === "season_averages" ? "Jogos máx. atleta" : "Jogos cobertos"}</th>
                  <th scope="col">Atletas completos</th>
                  <th scope="col">2P convertidos / tentados</th><th scope="col">2P%</th>
                  <th scope="col">3P convertidos / tentados</th><th scope="col">3P%</th>
                  <th scope="col">eFG%</th><th scope="col">TS%</th><th scope="col">3PA/FGA</th><th scope="col">FTA/FGA</th>
                </tr></thead>
                <tbody>{profiles.map((profile) => {
                  const rates = teamShootingRates(profile);
                  const selected = profile.team.id === teamId;
                  return (
                    <tr key={profile.team.id} className={selected ? "is-selected" : ""}>
                      <th scope="row"><span className="team-name-cell">{selected && <span className="team-marker team-marker--primary" aria-hidden="true" />}{profile.team.name}</span></th>
                      <td>{profile.games || "—"}</td>
                      <td>{profile.source === "event_shots" ? "—" : profile.contributors || "—"}</td>
                      <td>{pair(profile.twoMade, profile.twoAttempted)}</td>
                      <td>{percent(profile.twoAttempted > 0 ? profile.twoMade / profile.twoAttempted : undefined)}</td>
                      <td>{pair(profile.threeMade, profile.threeAttempted)}</td>
                      <td>{percent(rates.three_pct)}</td><td>{percent(rates.efg_pct)}</td><td>{percent(rates.ts_pct)}</td>
                      <td>{percent(rates.three_attempt_rate)}</td><td>{percent(rates.free_throw_rate)}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          </section>

          {hasEventStats && (
            <>
              <section className="analytics-section" aria-labelledby="period-splits-heading">
                <div className="section-heading section-heading--inline">
                  <div>
                    <h2 id="period-splits-heading">Eficiência por período</h2>
                    <p>Separação entre 1º e 2º tempo e prorrogação nos jogos com eventos de arremesso.</p>
                  </div>
                  <Percent size={17} aria-hidden="true" />
                </div>
                {teamId ? periodSplits.length ? (
                  <div className="table-scroll analytics-table-scroll" role="region" aria-label={`Eficiência por período de ${selectedTeam?.name ?? "equipe"}`} tabIndex={0}>
                    <table className="scouting-table analytics-table period-splits-table">
                      <thead><tr><th scope="col">Período</th><th scope="col">Jogos com evento</th><th scope="col">FGA</th><th scope="col">2P C / T</th><th scope="col">2P%</th><th scope="col">3P C / T</th><th scope="col">3P%</th><th scope="col">eFG%</th><th scope="col">3PA/FGA</th></tr></thead>
                      <tbody>{periodSplits.map((split) => (
                        <tr key={split.id}>
                          <th scope="row">{split.label}</th><td>{split.games}</td><td>{split.twoAttempted + split.threeAttempted}</td>
                          <td>{pair(split.twoMade, split.twoAttempted)}</td><td>{percent(split.twoPct)}</td>
                          <td>{pair(split.threeMade, split.threeAttempted)}</td><td>{percent(split.threePct)}</td>
                          <td>{percent(split.efgPct)}</td><td>{percent(split.threeAttemptRate)}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : (
                  <div className="inline-empty"><Activity size={20} aria-hidden="true" /><p>Não há tentativas registradas por período para esta equipe na amostra consultada.</p></div>
                ) : (
                  <div className="inline-empty"><Activity size={20} aria-hidden="true" /><p>Escolha uma equipe no cabeçalho para abrir os recortes por período e jogo.</p></div>
                )}
              </section>

              <section className="analytics-section" aria-labelledby="recent-shooting-heading">
                <div className="section-heading section-heading--inline">
                  <div>
                    <h2 id="recent-shooting-heading">Últimos jogos com relatório</h2>
                    <p>Até cinco jogos recentes com tentativas registradas; a variação mostra eFG% contra a amostra completa da equipe.</p>
                  </div>
                  <TrendingUp size={17} aria-hidden="true" />
                </div>
                {teamId ? recentGames.length ? (
                  <div className="table-scroll analytics-table-scroll" role="region" aria-label={`Tendência recente de arremessos de ${selectedTeam?.name ?? "equipe"}`} tabIndex={0}>
                    <table className="scouting-table analytics-table recent-shooting-table">
                      <thead><tr><th scope="col">Data</th><th scope="col">Adversário</th><th scope="col">Local</th><th scope="col">Placar</th><th scope="col">FGA</th><th scope="col">2P C / T</th><th scope="col">2P%</th><th scope="col">3P C / T</th><th scope="col">3P%</th><th scope="col">eFG%</th><th scope="col">3PA/FGA</th><th scope="col">Δ eFG</th></tr></thead>
                      <tbody>{recentGames.map((row) => {
                        const matchup = opponentAndScore(row, teamId);
                        const delta = selectedRates?.efg_pct === undefined || row.efgPct === undefined ? undefined : row.efgPct - selectedRates.efg_pct;
                        return (
                          <tr key={row.game.id}>
                            <td>{formatDate(row.game.date, { day: "2-digit", month: "short" })}</td><td>{matchup.opponent}</td><td>{matchup.venue}</td>
                            <td className="projection-score">{matchup.score} <span className="table-muted">{matchup.result}</span></td>
                            <td>{row.twoAttempted + row.threeAttempted}</td><td>{pair(row.twoMade, row.twoAttempted)}</td><td>{percent(row.twoPct)}</td>
                            <td>{pair(row.threeMade, row.threeAttempted)}</td><td>{percent(row.threePct)}</td><td>{percent(row.efgPct)}</td>
                            <td>{percent(row.threeAttemptRate)}</td>
                            <td className={delta === undefined ? "" : delta >= 0 ? "analytics-positive" : "analytics-negative"}>{percentagePointDelta(row.efgPct, selectedRates?.efg_pct)}</td>
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  </div>
                ) : (
                  <div className="inline-empty"><Activity size={20} aria-hidden="true" /><p>Não há jogos recentes com tentativas registradas para esta equipe.</p></div>
                ) : (
                  <div className="inline-empty"><Activity size={20} aria-hidden="true" /><p>Escolha uma equipe no cabeçalho para ver o histórico dos últimos relatórios.</p></div>
                )}
              </section>
            </>
          )}

          <p className="analytics-method-note"><strong>Como ler:</strong> eFG% pondera cestas de três; TS% inclui lances livres; 3PA/FGA mede a seleção de arremessos de três; FTA/FGA indica a frequência de lances livres. {profileSource === "event_shots" ? "Os eventos LNB não incluem lances livres; por isso TS% e FTA/FGA ficam indisponíveis nesta amostra. Recortes por período e jogo usam apenas relatórios publicados." : profileSource === "individual_boxscores" ? "Totais somam atletas com linha completa nas súmulas disponíveis. TOV% e rebote ofensivo não são exibidos porque a captura não contém valores confiáveis." : "Os totais aproximados multiplicam as médias individuais pelos jogos registrados de cada atleta; podem divergir dos totais oficiais arredondados e não permitem cortes por partida."} PTS/36 aparece na tabela de atletas quando há minutos publicados.</p>
        </>
      ) : shotsLoading ? null : shotsError ? null : (
        <>
          <TeamEfficiencyAnalysis dataset={dataset} teamId={teamId} compareTeamId={compareTeamId} shots={shots} />
          <div className="no-court-panel">
            <div className="no-court-panel__intro"><MapPinOff size={22} aria-hidden="true" /><div><h2>Sem tentativas detalhadas neste recorte</h2><p>A fonte não publicou dados suficientes para calcular eficiência de arremesso por equipe nesta temporada.</p></div></div>
            <div className="efficiency-definitions">
              <div><Percent size={16} aria-hidden="true" /><span><strong>eFG%</strong> · aproveitamento ajustado pelo valor extra das bolas de três.</span></div>
              <div><Percent size={16} aria-hidden="true" /><span><strong>TS%</strong> · eficiência de pontuação que inclui tentativas de lance livre.</span></div>
              <div><Percent size={16} aria-hidden="true" /><span><strong>FTA/FGA</strong> · frequência de lances livres por tentativa de quadra.</span></div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
