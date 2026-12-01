import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import type { Competition, SeasonReference, TeamRecord } from "../types/data";

interface CompetitionControlsProps {
  competitions: Competition[];
  competition?: Competition;
  season?: SeasonReference;
  teams: TeamRecord[];
  teamId: string;
  compareTeamId: string;
  onCompetitionChange: (id: string) => void;
  onSeasonChange: (id: string) => void;
  onTeamChange: (id: string) => void;
  onCompareTeamChange: (id: string) => void;
}

function SelectControl({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="context-select" htmlFor={id}>
      <span className="context-select__label">{label}</span>
      <span className="context-select__field">
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
          {children}
        </select>
        <ChevronDown size={15} aria-hidden="true" />
      </span>
    </label>
  );
}

export function CompetitionControls({
  competitions,
  competition,
  season,
  teams,
  teamId,
  compareTeamId,
  onCompetitionChange,
  onSeasonChange,
  onTeamChange,
  onCompareTeamChange,
}: CompetitionControlsProps) {
  const availableOpponents = teams.filter((team) => team.id !== teamId);

  return (
    <section className="context-controls" aria-label="Recorte de análise">
      <SelectControl id="competition" label="Competição" value={competition?.id ?? ""} onChange={onCompetitionChange}>
        {competitions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </SelectControl>

      <SelectControl id="season" label="Temporada" value={season?.id ?? ""} onChange={onSeasonChange}>
        {(competition?.seasons ?? []).map((item) => (
          <option key={item.id} value={item.id}>{item.label} · {item.coverage.completed_games} jogos</option>
        ))}
      </SelectControl>

      <SelectControl id="team" label="Equipe em foco" value={teamId} onChange={onTeamChange}>
        <option value="">Selecione uma equipe</option>
        {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
      </SelectControl>

      <SelectControl id="compare-team" label="Comparar com" value={compareTeamId} onChange={onCompareTeamChange}>
        <option value="">Sem comparação</option>
        {availableOpponents.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
      </SelectControl>
    </section>
  );
}
