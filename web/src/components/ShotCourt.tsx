import type { ShotRecord } from "../types/data";

interface ShotCourtProps {
  shots: ShotRecord[];
  teamName: string;
}

export function ShotCourt({ shots, teamName }: ShotCourtProps) {
  const mapped = shots.filter((shot) => shot.x !== null && shot.y !== null && shot.x >= 0 && shot.x <= 100 && shot.y >= 0 && shot.y <= 100);
  const made = mapped.filter((shot) => shot.made).length;
  const missed = mapped.length - made;

  return (
    <div className="court-figure">
      <svg className="court-plot" viewBox="0 0 623 345" role="img" aria-label={`Quadra com ${mapped.length} arremessos identificados de ${teamName}`}>
        <title>{mapped.length} arremessos com posição no mapa original da LNB</title>
        <rect width="623" height="345" fill="#111d29" />
        <rect x="12" y="10" width="599" height="323" fill="none" stroke="#8996a1" strokeWidth="2" />
        <rect x="12" y="123" width="120" height="98" fill="#203243" stroke="#8996a1" strokeWidth="2" />
        <rect x="491" y="123" width="120" height="98" fill="#203243" stroke="#8996a1" strokeWidth="2" />
        <g fill="none" stroke="#8996a1" strokeWidth="2">
          <path d="M312 10v323" />
          <circle cx="312" cy="172" r="40" />
          <path d="M12 32h78c58 0 107 67 107 140S148 312 90 312H12" />
          <path d="M611 32h-78c-58 0-107 67-107 140s49 140 107 140h78" />
          <path d="M132 132a40 40 0 0 1 0 80m359-80a40 40 0 0 0 0 80" strokeDasharray="8 6" />
          <path d="M45 145a27 27 0 0 1 0 54m533-54a27 27 0 0 0 0 54" />
          <path d="M0 150h12m599 0h12M0 195h12m599 0h12" />
        </g>
        {mapped.map((shot, index) => {
          const x = shot.x! * 6.23;
          const y = shot.y! * 3.45;
          return shot.made ? (
            <circle key={`${shot.player_id}-${shot.period}-${index}`} cx={x} cy={y} r={shot.points === 3 ? 4.3 : 3.4} className={shot.points === 3 ? "shot-marker shot-marker--three" : "shot-marker shot-marker--two"}>
              <title>{shot.points} pontos convertidos · {shot.period}º período</title>
            </circle>
          ) : (
            <path key={`${shot.player_id}-${shot.period}-${index}`} d={`M${x - 3.4} ${y - 3.4}l6.8 6.8m0-6.8-6.8 6.8`} className="shot-marker shot-marker--miss">
              <title>Tentativa de {shot.points} pontos não convertida · {shot.period}º período</title>
            </path>
          );
        })}
      </svg>
      <div className="court-legend">
        <span><i className="legend-dot legend-dot--made" /> Convertido <strong>{made}</strong></span>
        <span><i className="legend-x" aria-hidden="true">×</i> Não convertido <strong>{missed}</strong></span>
        <span>Posição disponível <strong>{mapped.length}</strong> / {shots.length}</span>
      </div>
      <p className="court-caption">Coordenadas percentuais do gráfico original da LNB, sem espelhamento. Elas indicam localização aproximada, não distância exata. Tentativas sem coordenadas não aparecem na quadra.</p>
    </div>
  );
}
