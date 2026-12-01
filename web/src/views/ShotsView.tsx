import { Crosshair, MapPinOff } from "lucide-react";
import { useMemo, useState } from "react";
import { ShotCourt } from "../components/ShotCourt";
import { ShotTacticalAnalysis, type TeamShotSample } from "../components/ShotTacticalAnalysis";
import type { AthleteRecord, GameRecord, SeasonDataset, SeasonShots, ShotRecord } from "../types/data";
import { formatDate, formatNumber } from "../lib/scouting";

interface ShotsViewProps {
  dataset: SeasonDataset;
  teamId: string;
  compareTeamId?: string;
  shots?: SeasonShots;
  shotsLoading: boolean;
  shotsError?: string;
  retryShots: () => void;
}

interface GameShotSet {
  game: GameRecord;
  shots: ShotRecord[];
}

function tacticalSample(sets: GameShotSet[]): TeamShotSample[] {
  return sets.map(({ game, shots: gameShots }) => ({ gameId: game.id, shots: gameShots }));
}

function teamShotSets(dataset: SeasonDataset, seasonShots: SeasonShots | undefined, teamId: string): GameShotSet[] {
  if (!seasonShots || !teamId) return [];
  return dataset.games.flatMap((game) => {
    const side = game.home_team_id === teamId ? 0 : game.away_team_id === teamId ? 1 : -1;
    if (side < 0) return [];
    const shots = (seasonShots.games[game.id] ?? []).filter((shot) => shot.team_index === side);
    return shots.length ? [{ game, shots }] : [];
  });
}

function CbiShootingSummary({ athletes }: { athletes: AthleteRecord[] }) {
  const lines = [
    { label: "Arremessos de 2", made: "two_made_total", attempted: "two_attempted_total" },
    { label: "Arremessos de 3", made: "three_made_total", attempted: "three_attempted_total" },
    { label: "Lances livres", made: "free_throws_made_total", attempted: "free_throws_attempted_total" },
  ] as const;

  return (
    <div className="cbi-shooting-summary">
      <p className="table-explainer">A CBI não publica coordenadas. Estes totais vêm das estatísticas individuais disponíveis; cada atleta só entra quando sua métrica está completa nas súmulas conferidas. Os grupos podem ter amostras diferentes.</p>
      <div className="shooting-rows">
        {lines.map((line) => {
          const contributors = athletes.filter((athlete) => athlete.stats[line.made] !== undefined && athlete.stats[line.attempted] !== undefined);
          const made = contributors.reduce((sum, athlete) => sum + athlete.stats[line.made]!, 0);
          const attempted = contributors.reduce((sum, athlete) => sum + athlete.stats[line.attempted]!, 0);
          return (
            <div className="shooting-row" key={line.label}>
              <span>{line.label}</span>
              <strong>{contributors.length ? `${formatNumber(made, 0)} / ${formatNumber(attempted, 0)}` : "—"}</strong>
              <span>{contributors.length ? `${contributors.length} atleta(s) com dado completo` : "Dado indisponível"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ShotsView({ dataset, teamId, compareTeamId, shots, shotsLoading, shotsError, retryShots }: ShotsViewProps) {
  const [period, setPeriod] = useState("all");
  const [shotType, setShotType] = useState("all");
  const [result, setResult] = useState("all");
  const allSets = useMemo(() => teamShotSets(dataset, shots, teamId), [dataset, shots, teamId]);
  const comparisonSets = useMemo(() => teamShotSets(dataset, shots, compareTeamId ?? ""), [dataset, shots, compareTeamId]);
  const tacticalSampleForTeam = useMemo(() => tacticalSample(allSets), [allSets]);
  const tacticalComparisonSample = useMemo(() => tacticalSample(comparisonSets), [comparisonSets]);
  const allShots = allSets.flatMap(({ shots: gameShots }) => gameShots);
  const team = dataset.teams.find((item) => item.id === teamId);
  const comparisonTeam = dataset.teams.find((item) => item.id === compareTeamId);
  const isCbi = dataset.competition_id !== "nbb" && dataset.competition_id !== "ldb";
  const coveredGameIds = new Set(allSets.map(({ game }) => game.id));
  const availableCount = allShots.length;
  const filtered = allShots.filter((shot) =>
    (period === "all" || (period === "extra" ? shot.period >= 5 : shot.period === Number(period))) &&
    (shotType === "all" || shot.points === Number(shotType)) &&
    (result === "all" || (result === "made" ? shot.made : !shot.made)),
  );
  const mappedCount = filtered.filter((shot) => shot.x !== null && shot.y !== null).length;
  const cbiAthletes = dataset.athletes.filter((athlete) => athlete.team_id === teamId);

  return (
    <section className="view-panel shots-view" id="active-panel" role="tabpanel" aria-labelledby="tab-arremessos" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>Arremessos e leitura tática</h1>
          <p>{team ? `${team.name} · ${dataset.competition_name} · ${dataset.season_id}` : "Selecione uma equipe para consultar o perfil de finalização."}</p>
        </div>
        {team && <span className="page-heading__date"><Crosshair size={16} aria-hidden="true" /> Dados por partida</span>}
      </div>

      {!team ? (
        <div className="inline-empty"><MapPinOff size={21} aria-hidden="true" /><p>Escolha uma equipe em foco no cabeçalho para ver o recorte de arremessos.</p></div>
      ) : isCbi ? (
        <section className="no-court-panel" aria-labelledby="no-court-heading">
          <div className="no-court-panel__intro">
            <MapPinOff size={22} aria-hidden="true" />
            <div>
              <h2 id="no-court-heading">A fonte não registra a posição na quadra</h2>
              <p>As súmulas do CBI confirmam algumas cestas e tentativas, mas não informam as coordenadas. Por isso, não há mapa de arremessos para esta competição.</p>
            </div>
          </div>
          <CbiShootingSummary athletes={cbiAthletes} />
          <p className="shot-source-note">Amostra da competição: {dataset.coverage.games_with_individual_boxscores ?? "não informada"} jogos com súmula individual conferida. Valores de atletas são totais observados, não médias de temporada.</p>
        </section>
      ) : shotsLoading ? (
        <div className="shot-loading" aria-live="polite"><span className="skeleton-line" /><span className="skeleton-line" /><span className="skeleton-block" /><p>Carregando posições registradas nesta temporada…</p></div>
      ) : shotsError ? (
        <div className="inline-error" role="alert"><p>{shotsError}</p><button className="text-button" type="button" onClick={retryShots}>Tentar carregar novamente</button></div>
      ) : dataset.coverage.games_with_shots === 0 ? (
        <div className="no-court-panel">
          <div className="no-court-panel__intro">
            <MapPinOff size={22} aria-hidden="true" />
            <div>
              <h2>Sem arremessos mapeados neste recorte</h2>
              <p>A fonte não publicou coordenadas válidas para a temporada selecionada. O mapa fica vazio até que existam relatórios com posições verificadas.</p>
            </div>
          </div>
          <p className="shot-source-note">{dataset.coverage.checked_reports ?? "Não informado"} relatórios foram consultados; isso não garante coordenadas em todas as partidas.</p>
        </div>
      ) : (
        <>
          <ShotTacticalAnalysis
            teamName={team.name}
            teamSample={tacticalSampleForTeam}
            comparisonName={comparisonTeam?.name}
            comparisonSample={tacticalComparisonSample}
          />

          <div className="shot-controls">
            <label><span>Período</span><select value={period} onChange={(event) => setPeriod(event.target.value)}><option value="all">Todos</option><option value="1">1º período</option><option value="2">2º período</option><option value="3">3º período</option><option value="4">4º período</option><option value="extra">Prorrogação</option></select></label>
            <label><span>Arremesso</span><select value={shotType} onChange={(event) => setShotType(event.target.value)}><option value="all">2 e 3 pontos</option><option value="2">2 pontos</option><option value="3">3 pontos</option></select></label>
            <label><span>Resultado</span><select value={result} onChange={(event) => setResult(event.target.value)}><option value="all">Convertidos e errados</option><option value="made">Convertidos</option><option value="missed">Não convertidos</option></select></label>
          </div>

          <div className="shot-analysis">
            <div className="shot-counts" aria-live="polite">
              <div><strong>{filtered.length}</strong><span>tentativas filtradas</span></div>
              <div><strong>{mappedCount}</strong><span>com posição no mapa</span></div>
              <div><strong>{coveredGameIds.size}</strong><span>jogos cobertos</span></div>
            </div>
            {filtered.length
              ? <ShotCourt shots={filtered} teamName={team.name} />
              : <div className="inline-empty"><MapPinOff size={21} aria-hidden="true" /><p>Nenhum arremesso identificado para estes filtros. A amostra completa contém {availableCount} tentativas mapeadas.</p></div>}
          </div>
          <div className="shot-method-note"><strong>Como ler:</strong> a quadra mantém a orientação do relatório original, sem espelhamento. Os pontos mostram apenas tentativas registradas; jogos sem relatório consultado não aparecem neste mapa.</div>
          <div className="shot-game-footnote">Fonte: relatórios públicos da LNB · posições relativas do mapa publicado · {formatDate(dataset.updated_at)} · {formatNumber(dataset.coverage.games_with_shots, 0)} jogos da temporada têm tentativas mapeadas.</div>
        </>
      )}
    </section>
  );
}
