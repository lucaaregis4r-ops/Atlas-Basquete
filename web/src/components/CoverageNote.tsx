import { useState } from "react";
import { ChevronDown, CircleCheck, CircleHelp } from "lucide-react";
import type { Competition, SeasonDataset } from "../types/data";

interface CoverageNoteProps {
  dataset: SeasonDataset;
  competition?: Competition;
  teamName?: string;
}

export function CoverageNote({ dataset, competition, teamName }: CoverageNoteProps) {
  const [opened, setOpened] = useState(false);
  const coverage = dataset.coverage;
  const updatedAt = new Date(dataset.updated_at);
  const updatedLabel = Number.isNaN(updatedAt.valueOf())
    ? "Não informado"
    : new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" }).format(updatedAt);

  const entries = [
    { label: "Placar final", value: `${coverage.completed_games} de ${coverage.games} jogos`, known: true },
    { label: "Relatórios consultados", value: coverage.checked_reports, known: coverage.checked_reports !== null },
    { label: "Parciais por período", value: coverage.games_with_period_scores, known: coverage.games_with_period_scores !== null },
    { label: "Súmulas individuais conferidas", value: coverage.games_with_individual_boxscores, known: coverage.games_with_individual_boxscores !== null },
    { label: "Jogos com estatísticas de equipe", value: coverage.games_with_team_stats, known: coverage.games_with_team_stats !== null },
    { label: "Jogos com estatísticas individuais", value: coverage.games_with_player_game_stats, known: coverage.games_with_player_game_stats !== null },
    { label: "Jogos com arremessos mapeados", value: coverage.games_with_shots, known: coverage.games_with_shots !== null },
    { label: "Atletas registrados", value: coverage.athlete_records, known: coverage.athlete_records !== null },
  ];
  const sampleParts = [`${coverage.completed_games}/${coverage.games} jogos com placar final`];
  if (coverage.checked_reports !== null) sampleParts.push(`${coverage.checked_reports} relatórios consultados`);
  if (coverage.games_with_individual_boxscores !== null) sampleParts.push(`${coverage.games_with_individual_boxscores} súmulas individuais`);
  if (coverage.games_with_team_stats !== null) sampleParts.push(`${coverage.games_with_team_stats} jogos com estatísticas de equipe`);
  const sampleText = sampleParts.join(" · ");

  return (
    <section className="evidence-panel" aria-label="Cobertura e origem dos dados">
      <div className="evidence-panel__topline">
        <span className="evidence-panel__rule" aria-hidden="true" />
        <span>Base de evidências</span>
        <CircleCheck size={16} aria-hidden="true" />
      </div>
      <p className="evidence-panel__sample">{sampleText}</p>
      <p className="evidence-panel__context">{teamName ? `Cobertura da competição · ${teamName} em foco` : "Cobertura disponível nesta competição"}</p>
      <button
        type="button"
        className="evidence-panel__toggle"
        aria-expanded={opened}
        onClick={() => setOpened((value) => !value)}
      >
        <span>{opened ? "Fechar cobertura" : "Ver cobertura e origem"}</span>
        <ChevronDown size={15} className={opened ? "is-rotated" : ""} aria-hidden="true" />
      </button>
      {opened && (
        <div className="evidence-details">
          <dl>
            {entries.map(({ label, value, known }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{known ? value : <span className="unknown-value"><CircleHelp size={13} aria-hidden="true" /> Não informado</span>}</dd>
              </div>
            ))}
            <div>
              <dt>Atualização</dt>
              <dd><time dateTime={dataset.updated_at}>{updatedLabel}</time></dd>
            </div>
            <div>
              <dt>Fonte</dt>
              <dd>{competition?.source ?? "Fonte não identificada"}</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
