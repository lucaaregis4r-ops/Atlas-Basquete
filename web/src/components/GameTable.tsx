import { ArrowUpRight, ExternalLink } from "lucide-react";
import type { GameRecord } from "../types/data";
import { formatDate } from "../lib/scouting";

interface GameTableProps {
  games: GameRecord[];
  teamId?: string;
  compact?: boolean;
}

function CoverageMarks({ game }: { game: GameRecord }) {
  const marks = [
    { value: game.coverage.period_scores, label: "Parciais", missing: "Sem parciais" },
    { value: game.coverage.individual_boxscore, label: "Súmula", missing: "Sem súmula" },
    { value: game.coverage.shots, label: "Arremessos", missing: "Sem arremessos" },
  ].filter((mark) => mark.value !== null);

  const available = marks.filter((mark) => mark.value === true);
  const missing = marks.filter((mark) => mark.value === false);
  const text = [...available.map((mark) => mark.label), ...missing.map((mark) => mark.missing)];

  return marks.length ? (
    <span className="coverage-marks" aria-label={text.length ? text.join(", ") : "Cobertura não informada"}>
      {available.map((mark) => <span className={`coverage-mark coverage-mark--${mark.label.toLowerCase()}`} key={mark.label}>{mark.label}</span>)}
      {missing.map((mark) => <span className="coverage-mark coverage-mark--missing" key={mark.label}>{mark.missing}</span>)}
    </span>
  ) : <span className="table-muted">—</span>;
}

export function GameTable({ games, teamId, compact = false }: GameTableProps) {
  return (
    <div className="table-scroll" role="region" aria-label="Resultados observados" tabIndex={0}>
      <table className={`game-table${compact ? " game-table--compact" : ""}`}>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Confronto</th>
            <th scope="col">Placar</th>
            <th scope="col">Registros</th>
            <th scope="col"><span className="visually-hidden">Fonte do resultado</span></th>
          </tr>
        </thead>
        <tbody>
          {games.map((game) => {
            const final = game.status === "final" && game.home_score !== null && game.away_score !== null;
            const homeFocus = teamId && game.home_team_id === teamId;
            const awayFocus = teamId && game.away_team_id === teamId;
            return (
              <tr key={game.id}>
                <td className="game-date">{formatDate(game.date, { day: "2-digit", month: "short" })}</td>
                <td className="game-matchup">
                  <span className={homeFocus ? "team-name is-focus" : "team-name"}>{game.home_team}</span>
                  <span className="game-matchup__separator" aria-hidden="true">×</span>
                  <span className={awayFocus ? "team-name is-focus" : "team-name"}>{game.away_team}</span>
                </td>
                <td className="game-score">
                  {final ? `${game.home_score}–${game.away_score}` : <span className="table-muted">{game.status === "scheduled" ? "Agendado" : "Sem placar"}</span>}
                </td>
                <td><CoverageMarks game={game} /></td>
                <td className="source-cell">
                  {game.source_url.startsWith("https://")
                    ? <a href={game.source_url} target="_blank" rel="noreferrer" aria-label={`Abrir fonte de ${game.home_team} contra ${game.away_team}`} title="Abrir fonte oficial"><ArrowUpRight size={17} aria-hidden="true" /></a>
                    : <span className="table-muted" title="Link da fonte não informado"><ExternalLink size={15} aria-hidden="true" /></span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!games.length && <p className="table-empty">Nenhum jogo corresponde a este recorte.</p>}
    </div>
  );
}
