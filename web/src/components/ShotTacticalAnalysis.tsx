import { useMemo } from "react";
import { formatNumber } from "../lib/scouting";
import type { ShotRecord } from "../types/data";

export interface TeamShotSample {
  gameId: string;
  shots: ShotRecord[];
}

interface ShotTacticalAnalysisProps {
  teamName: string;
  teamSample: TeamShotSample[];
  comparisonName?: string;
  comparisonSample?: TeamShotSample[];
}

type ShotZone = "paint" | "midrange" | "corner" | "above";

const ZONES: { id: ShotZone; label: string }[] = [
  { id: "paint", label: "Garrafão" },
  { id: "midrange", label: "Meia distância" },
  { id: "corner", label: "Cantos de 3" },
  { id: "above", label: "Acima do arco" },
];

function isMapped(shot: ShotRecord): boolean {
  return shot.x !== null && shot.y !== null && shot.x >= 0 && shot.x <= 100 && shot.y >= 0 && shot.y <= 100;
}

function getZone(shot: ShotRecord): ShotZone | null {
  if (!isMapped(shot)) return null;
  const x = shot.x!;
  const y = shot.y!;
  if (shot.points === 3) return y <= 12 || y >= 88 ? "corner" : "above";
  const insidePaint = ((x >= 2 && x <= 21) || (x >= 79 && x <= 98)) && y >= 35 && y <= 65;
  return insidePaint ? "paint" : "midrange";
}

interface ShootingSummary {
  games: number;
  attempts: number;
  threeAttempts: number;
  threeMade: number;
  efg: number | null;
  threePct: number | null;
  threeShare: number | null;
}

function summarize(sample: TeamShotSample[]): ShootingSummary {
  const shots = sample.flatMap((game) => game.shots);
  const twoAttempts = shots.filter((shot) => shot.points === 2).length;
  const threeShots = shots.filter((shot) => shot.points === 3);
  const attempts = twoAttempts + threeShots.length;
  const twoMade = shots.filter((shot) => shot.points === 2 && shot.made).length;
  const threeMade = threeShots.filter((shot) => shot.made).length;
  return {
    games: sample.length,
    attempts,
    threeAttempts: threeShots.length,
    threeMade,
    efg: attempts ? (twoMade + 1.5 * threeMade) / attempts : null,
    threePct: threeShots.length ? threeMade / threeShots.length : null,
    threeShare: attempts ? threeShots.length / attempts : null,
  };
}

interface ZoneSummary {
  attempts: number;
  made: number;
  perGame: number;
  pct: number | null;
}

function summarizeZone(sample: TeamShotSample[], zone: ShotZone): ZoneSummary {
  const shots = sample.flatMap((game) => game.shots).filter((shot) => getZone(shot) === zone);
  const attempts = shots.length;
  const made = shots.filter((shot) => shot.made).length;
  return {
    attempts,
    made,
    perGame: sample.length ? attempts / sample.length : 0,
    pct: attempts ? made / attempts : null,
  };
}

interface PeriodSummary {
  period: number;
  attempts: number;
  made: number;
  games: number;
  perGame: number;
  pct: number | null;
}

function summarizePeriod(sample: TeamShotSample[], period: number): PeriodSummary {
  const eligibleGames = sample.filter((game) => game.shots.some((shot) => shot.period === period));
  const threes = eligibleGames.flatMap((game) => game.shots.filter((shot) => shot.period === period && shot.points === 3));
  const made = threes.filter((shot) => shot.made).length;
  return {
    period,
    attempts: threes.length,
    made,
    games: eligibleGames.length,
    perGame: eligibleGames.length ? threes.length / eligibleGames.length : 0,
    pct: threes.length ? made / threes.length : null,
  };
}

function pct(value: number | null): string {
  return value === null ? "—" : `${formatNumber(value * 100, 1)}%`;
}

function MetricCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="tactical-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

export function ShotTacticalAnalysis({ teamName, teamSample, comparisonName, comparisonSample = [] }: ShotTacticalAnalysisProps) {
  const teamSummary = useMemo(() => summarize(teamSample), [teamSample]);
  const comparisonAvailable = Boolean(comparisonName && comparisonSample.length);
  const series = [
    { id: "focus", name: teamName, sample: teamSample, color: "focus" as const },
    ...(comparisonAvailable ? [{ id: "comparison", name: comparisonName!, sample: comparisonSample, color: "comparison" as const }] : []),
  ];
  const zoneData = useMemo(() => ZONES.map((zone) => ({
    ...zone,
    values: series.map((item) => ({
      ...item,
      summary: summarizeZone(item.sample, zone.id),
    })),
  })), [teamSample, comparisonSample, teamName, comparisonName]);
  const periods = useMemo(() => {
    const all = [...teamSample, ...comparisonSample].flatMap((game) => game.shots.map((shot) => shot.period));
    return [...new Set(all)].sort((a, b) => a - b);
  }, [teamSample, comparisonSample]);
  const periodData = useMemo(() => periods.map((period) => ({
    period,
    values: series.map((item) => ({
      ...item,
      summary: summarizePeriod(item.sample, period),
    })),
  })), [periods, teamSample, comparisonSample, teamName, comparisonName]);
  const maxZoneAttempts = Math.max(1, ...zoneData.flatMap((row) => row.values.map((value) => value.summary.perGame)));
  const maxPeriodAttempts = Math.max(1, ...periodData.flatMap((row) => row.values.map((value) => value.summary.perGame)));
  const mappedAttempts = teamSample.flatMap((game) => game.shots).filter(isMapped).length;
  const focusZones = zoneData.map((zone) => ({ ...zone, summary: zone.values[0].summary }));
  const mostUsedZone = [...focusZones].sort((a, b) => b.summary.attempts - a.summary.attempts)[0];
  const bestSampledZone = focusZones
    .filter((zone) => zone.summary.attempts >= 10 && zone.summary.pct !== null)
    .sort((a, b) => (b.summary.pct ?? 0) - (a.summary.pct ?? 0))[0];
  const topThreePointPeriod = periodData
    .map((period) => ({ period: period.period, summary: period.values[0].summary }))
    .filter(({ summary }) => summary.attempts > 0)
    .sort((a, b) => b.summary.perGame - a.summary.perGame)[0];

  if (!teamSample.length || !mappedAttempts) {
    return (
      <section className="tactical-analysis" aria-labelledby="tactical-heading">
        <div className="section-heading">
          <h2 id="tactical-heading">Leitura tática dos arremessos</h2>
          <p>Seleção e aproveitamento por zona e período, a partir dos registros disponíveis.</p>
        </div>
        <div className="inline-empty"><p>Não há coordenadas suficientes para montar os gráficos táticos desta equipe.</p></div>
      </section>
    );
  }

  return (
    <section className="tactical-analysis" aria-labelledby="tactical-heading">
      <div className="section-heading">
        <div>
          <h2 id="tactical-heading">Leitura tática dos arremessos</h2>
          <p>Perfil da equipe em foco e, quando disponível, comparação com a equipe rival selecionada.</p>
        </div>
      </div>

      <div className="tactical-metrics">
        <MetricCard label="3PA por jogo coberto" value={formatNumber(teamSummary.threeAttempts / teamSummary.games, 1)} detail={`${teamSummary.threeAttempts} tentativas · ${teamSummary.games} jogos`} />
        <MetricCard label="Conversão de 3 pontos" value={pct(teamSummary.threePct)} detail={`${teamSummary.threeMade} convertidas em ${teamSummary.threeAttempts}`} />
        <MetricCard label="Participação de 3PA" value={pct(teamSummary.threeShare)} detail="parte das tentativas de quadra registradas" />
        <MetricCard label="eFG% observado" value={pct(teamSummary.efg)} detail="pondera as cestas de 3 pontos" />
      </div>

      <section className="tactical-signals" aria-label="Padrões observados no recorte">
        <div>
          <span>Maior concentração</span>
          <strong>{mostUsedZone.label}</strong>
          <small>{mostUsedZone.summary.attempts} de {mappedAttempts} arremessos mapeados · {pct(mappedAttempts ? mostUsedZone.summary.attempts / mappedAttempts : null)}</small>
        </div>
        <div>
          <span>Melhor aproveitamento por zona</span>
          <strong>{bestSampledZone ? `${bestSampledZone.label} · ${pct(bestSampledZone.summary.pct)}` : "Amostra curta"}</strong>
          <small>{bestSampledZone ? `${bestSampledZone.summary.attempts} tentativas; mínimo de 10 por zona` : "Nenhuma zona chegou a 10 tentativas"}</small>
        </div>
        <div>
          <span>Período com mais 3PA</span>
          <strong>{topThreePointPeriod ? `${topThreePointPeriod.period <= 4 ? `${topThreePointPeriod.period}º período` : `${topThreePointPeriod.period - 4}ª prorrogação`} · ${formatNumber(topThreePointPeriod.summary.perGame, 1)}/j` : "Sem amostra por período"}</strong>
          <small>{topThreePointPeriod ? `${pct(topThreePointPeriod.summary.pct)} em ${topThreePointPeriod.summary.attempts} tentativas` : "Não há tentativas de 3 identificadas por período"}</small>
        </div>
      </section>

      <div className="tactical-chart-grid">
        <section className="tactical-chart-card" aria-labelledby="zone-chart-heading">
          <div className="tactical-chart-heading">
            <div>
              <h3 id="zone-chart-heading">Onde a equipe finaliza</h3>
              <p>Tentativas por jogo coberto e aproveitamento por zona.</p>
            </div>
          </div>
          <div className="tactical-legend" aria-label="Legenda das equipes">
            {series.map((item) => <span key={item.id}><i className={`tactical-legend-dot tactical-legend-dot--${item.color}`} />{item.name} · {item.sample.length} jogos</span>)}
          </div>
          <div className="tactical-zone-list">
            {zoneData.map((row) => (
              <div className="tactical-zone-row" key={row.id}>
                <strong>{row.label}</strong>
                <div className="tactical-zone-values">
                  {row.values.map((item) => (
                    <div className="tactical-zone-value" key={item.id}>
                      <span className="tactical-zone-team" title={item.name}>{item.name}</span>
                      <div className="tactical-bar-track" role="img" aria-label={`${item.name}: ${formatNumber(item.summary.perGame, 1)} tentativas por jogo e ${pct(item.summary.pct)} de aproveitamento em ${row.label}`}>
                        <span className={`tactical-bar-fill tactical-bar-fill--${item.color}`} style={{ width: `${Math.min(100, item.summary.perGame / maxZoneAttempts * 100)}%` }} />
                      </div>
                      <span className="tactical-zone-stat">{formatNumber(item.summary.perGame, 1)}/j · {pct(item.summary.pct)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="tactical-chart-card" aria-labelledby="period-chart-heading">
          <div className="tactical-chart-heading">
            <div>
              <h3 id="period-chart-heading">Volume de 3 pontos por período</h3>
              <p>Tentativas por jogo coberto; o percentual aparece junto de cada barra.</p>
            </div>
          </div>
          <div className="tactical-legend" aria-label="Legenda das equipes">
            {series.map((item) => <span key={item.id}><i className={`tactical-legend-dot tactical-legend-dot--${item.color}`} />{item.name}</span>)}
          </div>
          <div className="tactical-period-chart">
            {periodData.map(({ period, values }) => (
              <div className="tactical-period-column" key={period}>
                <strong className="tactical-period-label">{period <= 4 ? `${period}º` : `${period - 4}ª prorrogação`}</strong>
                <div className="tactical-period-bars">
                  {values.map((item) => (
                    <div className="tactical-period-series" key={item.id}>
                      <div className="tactical-period-track" role="img" aria-label={`${item.name}, ${period}º período: ${formatNumber(item.summary.perGame, 1)} tentativas de três por jogo coberto, ${pct(item.summary.pct)}, ${item.summary.games} jogos`}>
                        <span className={`tactical-period-fill tactical-period-fill--${item.color}`} style={{ height: `${Math.min(100, item.summary.perGame / maxPeriodAttempts * 100)}%` }} />
                      </div>
                      <strong>{formatNumber(item.summary.perGame, 1)}</strong>
                      <small>{pct(item.summary.pct)} · n={item.summary.attempts}</small>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="tactical-period-caption">Amostra da equipe em foco: {teamSummary.games} jogos com relatório de arremessos. Os valores por período usam apenas jogos com tentativas registradas naquele período.</p>
        </section>
      </div>

      <p className="tactical-method-note"><strong>Como ler:</strong> as zonas são aproximadas a partir das coordenadas do gráfico publicado. Garrafão usa o retângulo da quadra; cantos de 3 usam as faixas próximas às laterais. “Por jogo” considera apenas partidas com relatório de arremessos; não representa posse nem ritmo oficial. {comparisonAvailable ? `A comparação de ${comparisonName} usa a amostra própria dessa equipe.` : "A comparação aparece quando uma equipe rival está selecionada e tem relatórios de arremessos."}</p>
    </section>
  );
}
