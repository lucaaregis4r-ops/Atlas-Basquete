import { Crosshair, MapPinOff, Percent } from "lucide-react";
import { useMemo } from "react";
import { getTeamShootingProfiles, teamShootingRates } from "../lib/analytics";
import { formatNumber } from "../lib/scouting";
import type { SeasonDataset, SeasonShots } from "../types/data";

interface EfficiencyViewProps {
  dataset: SeasonDataset;
  teamId: string;
  shots?: SeasonShots;
  shotsLoading: boolean;
  shotsError?: string;
  retryShots: () => void;
}

function percent(value: number | undefined): string {
  return value === undefined ? "—" : `${formatNumber(value * 100, 1)}%`;
}

export function EfficiencyView({ dataset, teamId, shots, shotsLoading, shotsError, retryShots }: EfficiencyViewProps) {
  const profiles = useMemo(() => getTeamShootingProfiles(dataset, shots), [dataset, shots]);
  const profileSource = profiles[0]?.source;
  const hasSource = profiles.some((item) => item.games > 0 || item.twoAttempted + item.threeAttempted > 0);
  const selectedTeam = dataset.teams.find((team) => team.id === teamId);

  return (
    <section className="view-panel analytics-view" id="active-panel" role="tabpanel" aria-labelledby="tab-eficiencia" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>Eficiência de arremesso</h1>
          <p>{dataset.competition_name} · {dataset.season_id} · aproveitamento calculado só com tentativas presentes nas súmulas ou relatórios.</p>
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
            <article className="analytics-kpi"><span>Equipes com dados</span><strong>{profiles.filter((item) => item.twoAttempted + item.threeAttempted > 0).length}</strong><small>neste recorte</small></article>
            <article className="analytics-kpi"><span>Jogos cobertos</span><strong>{profileSource === "event_shots" ? dataset.coverage.games_with_shots ?? "—" : dataset.coverage.games_with_individual_boxscores ?? "—"}</strong><small>com tentativas ou súmulas</small></article>
            <article className="analytics-kpi"><span>Tipo de fonte</span><strong className="analytics-kpi__text">{profileSource === "event_shots" ? "Relatório LNB" : "Súmula CBI"}</strong><small>amostra parcial quando indicada</small></article>
          </div>

          <div className="table-scroll analytics-table-scroll" role="region" aria-label="Eficiência de arremesso por equipe" tabIndex={0}>
            <table className="scouting-table analytics-table efficiency-table">
              <thead><tr><th scope="col">Equipe</th><th scope="col">Jogos cobertos</th><th scope="col">Atletas completos</th><th scope="col">2P convertidos / tentados</th><th scope="col">2P%</th><th scope="col">3P convertidos / tentados</th><th scope="col">3P%</th><th scope="col">eFG%</th><th scope="col">TS%</th><th scope="col">3PA / FGA</th></tr></thead>
              <tbody>{profiles.map((profile) => {
                const rates = teamShootingRates(profile);
                const selected = profile.team.id === teamId;
                return (
                  <tr key={profile.team.id} className={selected ? "is-selected" : ""}>
                    <th scope="row"><span className="team-name-cell">{selected && <span className="team-marker team-marker--primary" aria-hidden="true" />}{profile.team.name}</span></th>
                    <td>{profile.games || "—"}</td>
                    <td>{profile.source === "individual_boxscores" ? profile.contributors || "—" : "—"}</td>
                    <td>{formatNumber(profile.twoMade, 0)} / {formatNumber(profile.twoAttempted, 0)}</td>
                    <td>{percent(profile.twoAttempted > 0 ? profile.twoMade / profile.twoAttempted : undefined)}</td>
                    <td>{formatNumber(profile.threeMade, 0)} / {formatNumber(profile.threeAttempted, 0)}</td>
                    <td>{percent(rates.three_pct)}</td>
                    <td>{percent(rates.efg_pct)}</td>
                    <td>{percent(rates.ts_pct)}</td>
                    <td>{percent(rates.three_attempt_rate)}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          <p className="analytics-method-note"><strong>Como ler:</strong> eFG% pondera cestas de três; TS% inclui lances livres quando a súmula publica tentativas e pontos. 3PA/FGA mede a proporção dos arremessos de quadra tentados de três. {profileSource === "event_shots" ? "A amostra não inclui lances livres e pode não cobrir todas as partidas." : "Totais somam atletas com linha completa nas súmulas disponíveis; não representam necessariamente a temporada inteira."} TOV%, rebotes ofensivos e outras partes dos Four Factors não são estimados sem dados de boxscore confiáveis.</p>
        </>
      ) : (
        <div className="no-court-panel">
          <div className="no-court-panel__intro"><MapPinOff size={22} aria-hidden="true" /><div><h2>Sem tentativas detalhadas neste recorte</h2><p>A fonte não publicou dados suficientes para calcular eficiência de arremesso por equipe nesta temporada.</p></div></div>
          <div className="efficiency-definitions">
            <div><Percent size={16} aria-hidden="true" /><span><strong>eFG%</strong> · aproveitamento ajustado pelo valor extra das bolas de três.</span></div>
            <div><Percent size={16} aria-hidden="true" /><span><strong>TS%</strong> · eficiência de pontuação que inclui tentativas de lance livre.</span></div>
            <div><Percent size={16} aria-hidden="true" /><span><strong>3PA/FGA</strong> · participação dos arremessos de três no volume de quadra.</span></div>
          </div>
        </div>
      )}
    </section>
  );
}
