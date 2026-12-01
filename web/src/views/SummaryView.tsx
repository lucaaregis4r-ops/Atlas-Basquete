import { ArrowRight, ChevronRight } from "lucide-react";
import { CompareTeams } from "../components/CompareTeams";
import { CoverageNote } from "../components/CoverageNote";
import { GameTable } from "../components/GameTable";
import { formatNumber, getTeamSummary } from "../lib/scouting";
import type { Competition, SeasonDataset } from "../types/data";

interface SummaryViewProps {
  dataset: SeasonDataset;
  competition?: Competition;
  teamId: string;
  compareTeamId: string;
  onSectionChange: (section: "jogos") => void;
}

export function SummaryView({ dataset, competition, teamId, compareTeamId, onSectionChange }: SummaryViewProps) {
  const summary = teamId ? getTeamSummary(dataset, teamId) : null;
  const hasObservedGames = Boolean(summary?.games.length);
  const latest = summary?.games.slice(0, 5) ?? [];

  return (
    <section className="view-panel summary-view" id="active-panel" role="tabpanel" aria-labelledby="tab-resumo" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>{summary ? `Campanha · ${summary.team.name}` : "Leia a temporada pelo que foi observado"}</h1>
          <p>{summary
            ? `${dataset.competition_name} · ${dataset.season_id} · ${summary.games.length} jogos com placar final`
            : `${dataset.competition_name} · ${dataset.season_id} · ${dataset.coverage.completed_games} placares finais disponíveis`}</p>
        </div>
      </div>

      {summary && hasObservedGames ? (
        <>
          <div className="season-portrait">
            <section className="campaign-block" aria-label={`Campanha de ${summary.team.name}`}>
              <div className="campaign-block__top">
                <span className="team-marker team-marker--primary" />
                <span>Campanha observada</span>
                <span className="campaign-block__sample">{summary.games.length} jogos</span>
              </div>
              <div className="campaign-record">
                <strong>{summary.wins}<span>V</span></strong>
                <span className="record-separator">—</span>
                <strong>{summary.losses}<span>D</span></strong>
                {summary.ties > 0 && <><span className="record-separator">—</span><strong>{summary.ties}<span>E</span></strong></>}
              </div>
              <div className="recent-form" aria-label="Últimos cinco resultados">
                <span className="recent-form__label">Forma recente</span>
                <div className="recent-form__games">
                  {latest.map(({ game, opponent, result }) => (
                    <span key={game.id} className={`form-result form-result--${result.toLowerCase()}`} title={`${result === "V" ? "Vitória" : result === "D" ? "Derrota" : "Empate"} contra ${opponent} · ${game.home_score}–${game.away_score}`}>
                      {result}
                    </span>
                  ))}
                  {!latest.length && <span className="form-empty">Sem resultados finalizados</span>}
                </div>
                {latest.length > 0 && <span className="recent-form__range">mais recentes primeiro</span>}
              </div>
              <div className="points-ledger">
                <div>
                  <span>Pontos marcados</span>
                  <strong>{formatNumber(summary.averageFor)}<small> por jogo</small></strong>
                </div>
                <div>
                  <span>Pontos sofridos</span>
                  <strong>{formatNumber(summary.averageAgainst)}<small> por jogo</small></strong>
                </div>
                <div>
                  <span>Saldo observado</span>
                  <strong>{summary.pointsDiff > 0 ? "+" : ""}{summary.pointsDiff}<small> pontos</small></strong>
                </div>
              </div>
              <p className="campaign-footnote">Médias calculadas apenas nos {summary.games.length} placares finais registrados para esta equipe.</p>
            </section>

            <CoverageNote dataset={dataset} competition={competition} teamName={summary.team.name} />
          </div>

          {compareTeamId && <CompareTeams dataset={dataset} teamId={teamId} compareTeamId={compareTeamId} />}

          <section className="recent-games-section" aria-labelledby="recent-games-heading">
            <div className="section-heading section-heading--inline">
              <div>
                <h2 id="recent-games-heading">Jogos mais recentes</h2>
                <p>Placar final e registros presentes em cada partida.</p>
              </div>
              <button className="text-button" type="button" onClick={() => onSectionChange("jogos")}>
                Todos os jogos <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
            <GameTable games={latest.map((item) => item.game)} teamId={teamId} compact />
          </section>
        </>
      ) : summary ? (
        <div className="team-prompt">
          <div className="team-prompt__copy">
            <h2>Sem placares finais registrados para {summary.team.name}</h2>
            <p>Esta equipe aparece no calendário da temporada, mas ainda não há resultados finalizados disponíveis para resumir.</p>
          </div>
        </div>
      ) : (
        <div className="team-prompt">
          <div className="team-prompt__copy">
            <h2>Escolha uma equipe para começar a análise</h2>
            <p>O Atlas reúne os placares e registros publicados pela fonte desta competição. Selecione a equipe em foco acima para ver campanha, forma recente, atletas e jogos.</p>
          </div>
          <ChevronRight className="team-prompt__arrow" size={24} aria-hidden="true" />
        </div>
      )}
    </section>
  );
}
