import type { TeamRankProgression } from "../lib/analytics";
import { getNbbTeamBrand } from "../lib/nbbTeamLogos";
import { TeamCrest } from "./TeamCrest";

interface StandingsProgressionChartProps {
  rows: TeamRankProgression[];
  selectedTeamId: string;
}

const COLORS = [
  "#36c9bd", "#fb7185", "#60a5fa", "#fbbf24", "#a78bfa", "#4ade80",
  "#fb923c", "#22d3ee", "#e879f9", "#f87171", "#a3e635", "#818cf8",
  "#f472b6", "#38bdf8", "#facc15", "#2dd4bf", "#c084fc", "#bef264",
];

const WIDTH = 1000;
const HEIGHT = 410;
const PLOT = { left: 62, right: 972, top: 18, bottom: 347 };

function xAt(step: number, maxStep: number): number {
  return PLOT.left + (maxStep > 0 ? (step / maxStep) * (PLOT.right - PLOT.left) : 0);
}

function yAt(rank: number, teamCount: number): number {
  return PLOT.top + (teamCount > 1 ? ((rank - 1) / (teamCount - 1)) * (PLOT.bottom - PLOT.top) : 0);
}

function pointTitle(row: TeamRankProgression, step: number, rank: number): string {
  return `${row.team.name}: ${step === 0 ? "posição atual" : `após ${step} jogo${step === 1 ? "" : "s"}`} — ${rank}º lugar`;
}

export function StandingsProgressionChart({ rows, selectedTeamId }: StandingsProgressionChartProps) {
  if (!rows.length) return <p className="table-empty">A classificação da NBB ainda não tem equipes para projetar.</p>;

  const maxStep = Math.min(5, ...rows.map((row) => row.coveredGames));
  const teamCount = rows.length;
  const ticks = Array.from({ length: teamCount }, (_, index) => index + 1)
    .filter((rank) => rank === 1 || rank === teamCount || rank % 2 === 1);
  const orderedRows = [...rows].sort((left, right) => (
    Number(left.team.id === selectedTeamId) - Number(right.team.id === selectedTeamId)
  ));

  return (
    <div className="standings-chart" aria-label="Gráfico da progressão projetada das equipes da NBB">
      <>
        <div className="standings-chart-scroll" role="region" aria-label="Trajetórias de posição por equipe" tabIndex={0}>
          <svg className="standings-chart__svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-labelledby="standings-chart-title standings-chart-description">
            <title id="standings-chart-title">Progressão projetada da classificação NBB</title>
            <desc id="standings-chart-description">Cada linha mostra a posição atual e a posição esperada de uma equipe após os próximos jogos previstos. O primeiro lugar fica no topo.</desc>
            {ticks.map((rank) => (
              <g key={`rank-${rank}`}>
                <line className="standings-chart__grid" x1={PLOT.left} x2={PLOT.right} y1={yAt(rank, teamCount)} y2={yAt(rank, teamCount)} />
                <text className="standings-chart__axis-text" x={PLOT.left - 12} y={yAt(rank, teamCount) + 4} textAnchor="end">{rank}º</text>
              </g>
            ))}
            {Array.from({ length: maxStep + 1 }, (_, step) => (
              <g key={`step-${step}`}>
                <line className="standings-chart__tick" x1={xAt(step, maxStep)} x2={xAt(step, maxStep)} y1={PLOT.bottom} y2={PLOT.bottom + 5} />
                <text className="standings-chart__axis-text" x={xAt(step, maxStep)} y={PLOT.bottom + 24} textAnchor="middle">{step === 0 ? "Atual" : `+${step}`}</text>
              </g>
            ))}
            <line className="standings-chart__axis" x1={PLOT.left} x2={PLOT.left} y1={PLOT.top} y2={PLOT.bottom} />
            <line className="standings-chart__axis" x1={PLOT.left} x2={PLOT.right} y1={PLOT.bottom} y2={PLOT.bottom} />
            <text className="standings-chart__axis-label" transform={`translate(16 ${(PLOT.top + PLOT.bottom) / 2}) rotate(-90)`} textAnchor="middle">Posição na classificação</text>
            <text className="standings-chart__axis-label" x={(PLOT.left + PLOT.right) / 2} y={HEIGHT - 11} textAnchor="middle">Próximos jogos de cada equipe</text>
            {orderedRows.map((row) => {
              const color = COLORS[rows.findIndex((item) => item.team.id === row.team.id) % COLORS.length];
              const points = row.positions.slice(0, maxStep + 1)
                .flatMap((rank, step) => rank === null ? [] : [`${xAt(step, maxStep)},${yAt(rank, teamCount)}`]).join(" ");
              const isSelected = row.team.id === selectedTeamId;
              const { logoUrl, abbreviation } = getNbbTeamBrand(row.team);
              const currentX = xAt(0, maxStep);
              const currentY = yAt(row.currentRank, teamCount);
              return <g key={row.team.id}>
                <polyline
                  points={points}
                  fill="none"
                  stroke={color}
                  strokeWidth={isSelected ? 3.5 : 1.8}
                  strokeOpacity={isSelected ? 1 : 0.66}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <title>{`${row.team.name}: ${row.positions.slice(0, maxStep + 1).map((rank, step) => `${step === 0 ? "Atual" : `+${step}`} ${rank}º`).join(" · ")}`}</title>
                </polyline>
                <g aria-label={`${row.team.name}, posição atual ${row.currentRank}º`}>
                  <title>{`${row.team.name}: posição atual ${row.currentRank}º`}</title>
                  <circle className="standings-chart__crest-backdrop" cx={currentX} cy={currentY} r="9" stroke={color} />
                  {logoUrl
                    ? <image href={logoUrl} x={currentX - 7} y={currentY - 7} width="14" height="14" preserveAspectRatio="xMidYMid meet" />
                    : <text className="standings-chart__crest-fallback" x={currentX} y={currentY + 2} textAnchor="middle">{abbreviation}</text>}
                </g>
                {row.positions.slice(0, maxStep + 1).map((rank, step) => rank === null ? null : (
                  step === 0 ? null : (
                    <circle key={`${row.team.id}-${step}`} cx={xAt(step, maxStep)} cy={yAt(rank, teamCount)} r={isSelected ? 4.2 : 3} fill={color} stroke="var(--surface)" strokeWidth="1.5">
                      <title>{pointTitle(row, step, rank)}</title>
                    </circle>
                  )
                ))}
              </g>;
            })}
          </svg>
        </div>
        <ul className="standings-chart-legend" aria-label="Equipes e cores do gráfico">
          {rows.map((row, index) => (
            <li key={row.team.id} className={row.team.id === selectedTeamId ? "is-selected" : ""}>
              <span className="standings-chart-legend__swatch" style={{ backgroundColor: COLORS[index % COLORS.length] }} aria-hidden="true" />
              <TeamCrest team={row.team} />
              <span>{row.team.name}</span>
            </li>
          ))}
        </ul>
        {maxStep === 0 && <p className="standings-chart__empty">O gráfico mostra a classificação atual. As linhas projetadas aparecem quando houver previsões Chronos-2 para os próximos jogos de todas as equipes.</p>}
      </>
    </div>
  );
}
