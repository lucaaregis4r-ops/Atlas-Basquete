import { ArrowUpRight, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { Fragment, useState } from "react";
import type { GameRecord } from "../types/data";
import { formatDate } from "../lib/scouting";
import { GameBoxscore } from "./GameBoxscore";

interface GameTableProps {
  games: GameRecord[];
  teamId?: string;
  compact?: boolean;
}

function CoverageMarks({ game }: { game: GameRecord }) {
  const marks = [
    { quality: game.coverage.team_stats, label: "Arremessos da equipe" },
    { quality: game.coverage.player_stats, label: "Arremessos individuais" },
    { quality: game.coverage.period_scores, label: "Placar por quarto" },
    { quality: game.coverage.shots, label: "Mapa de arremessos" },
  ];
  const qualityLabel = (quality: string, label: string) => quality === "partial"
    ? `${label} parcial`
    : quality === "inconsistent" ? `${label} conferir` : label;
  const observed = marks.filter((mark) => mark.quality !== "unavailable");
  const accessible = marks.map((mark) => `${qualityLabel(mark.quality, mark.label)}${mark.quality === "unavailable" ? " indisponível" : ""}`);

  return observed.length ? (
    <span className="coverage-marks" aria-label={accessible.join(", ")}>
      {observed.map((mark) => (
        <span className={`coverage-mark coverage-mark--${mark.quality}`} key={mark.label} title={`${mark.label}: ${mark.quality}`}>
          {qualityLabel(mark.quality, mark.label)}
        </span>
      ))}
    </span>
  ) : <span className="table-muted">Sem estatísticas</span>;
}

export function GameTable({ games, teamId, compact = false }: GameTableProps) {
  const [expandedGameId, setExpandedGameId] = useState<string | null>(null);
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
              <Fragment key={game.id}>
              <tr>
                <td className="game-date">{formatDate(game.date, { day: "2-digit", month: "short" })}</td>
                <td className="game-matchup">
                  <span className={homeFocus ? "team-name is-focus" : "team-name"}>{game.home_team}</span>
                  <span className="game-matchup__separator" aria-hidden="true">×</span>
                  <span className={awayFocus ? "team-name is-focus" : "team-name"}>{game.away_team}</span>
                </td>
                <td className="game-score">
                  {final ? `${game.home_score}–${game.away_score}` : <span className="table-muted">{game.status === "scheduled" ? "Agendado" : "Sem placar"}</span>}
                </td>
                <td>
                  <div className="game-records-cell">
                    <CoverageMarks game={game} />
                    {game.boxscore && (
                      <button
                        className="boxscore-toggle"
                        type="button"
                        aria-expanded={expandedGameId === game.id}
                        aria-controls={expandedGameId === game.id ? `boxscore-${game.id}` : undefined}
                        onClick={() => setExpandedGameId((current) => current === game.id ? null : game.id)}
                      >
                        {expandedGameId === game.id ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                        {expandedGameId === game.id ? "Fechar" : "Ver estatísticas"}
                      </button>
                    )}
                  </div>
                </td>
                <td className="source-cell">
                  {game.source_url.startsWith("https://")
                    ? <a href={game.source_url} target="_blank" rel="noreferrer" aria-label={`Abrir fonte de ${game.home_team} contra ${game.away_team}`} title="Abrir fonte oficial"><ArrowUpRight size={17} aria-hidden="true" /></a>
                    : <span className="table-muted" title="Link da fonte não informado"><ExternalLink size={15} aria-hidden="true" /></span>}
                </td>
              </tr>
              {game.boxscore && expandedGameId === game.id && (
                <tr className="boxscore-details-row">
                  <td colSpan={5}><GameBoxscore game={game} /></td>
                </tr>
              )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {!games.length && <p className="table-empty">Nenhum jogo corresponde a este recorte.</p>}
    </div>
  );
}
