import { useEffect, useMemo, useState } from "react";
import { AppHeader } from "./components/AppHeader";
import { CompetitionControls } from "./components/CompetitionControls";
import { SectionNav, type Section } from "./components/SectionNav";
import { StatusMessage } from "./components/StatusMessage";
import { AthletesView } from "./views/AthletesView";
import { EfficiencyView } from "./views/EfficiencyView";
import { GamesView } from "./views/GamesView";
import { PredictionsView } from "./views/PredictionsView";
import { ShotsView } from "./views/ShotsView";
import { SummaryView } from "./views/SummaryView";
import { TeamsView } from "./views/TeamsView";
import { fetchManifest, fetchNbbForecasts, fetchSeason, fetchShots } from "./lib/data";
import { getInitialSelection, latestSeasonId } from "./lib/scouting";
import type { Manifest, NbbForecastDataset, SeasonDataset, SeasonShots } from "./types/data";
import { formatDate } from "./lib/scouting";

export default function App() {
  const [manifest, setManifest] = useState<Manifest>();
  const [manifestLoading, setManifestLoading] = useState(true);
  const [manifestError, setManifestError] = useState<string>();
  const [season, setSeason] = useState<SeasonDataset>();
  const [seasonLoading, setSeasonLoading] = useState(false);
  const [seasonError, setSeasonError] = useState<string>();
  const [competitionId, setCompetitionId] = useState("");
  const [seasonId, setSeasonId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [compareTeamId, setCompareTeamId] = useState("");
  const [activeSection, setActiveSection] = useState<Section>("resumo");
  const [showMethodology, setShowMethodology] = useState(false);
  const [manifestRetry, setManifestRetry] = useState(0);
  const [seasonRetry, setSeasonRetry] = useState(0);
  const [shotRetry, setShotRetry] = useState(0);
  const [shotCache, setShotCache] = useState<Record<string, SeasonShots>>({});
  const [shotErrors, setShotErrors] = useState<Record<string, string>>({});
  const [nbbForecast, setNbbForecast] = useState<NbbForecastDataset>();
  const [nbbForecastLoading, setNbbForecastLoading] = useState(false);
  const [nbbForecastError, setNbbForecastError] = useState<string>();
  const [nbbForecastRetry, setNbbForecastRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setManifestLoading(true);
    setManifestError(undefined);
    fetchManifest()
      .then((value) => {
        if (!active) return;
        setManifest(value);
        const initial = getInitialSelection(value);
        if (initial) {
          setCompetitionId(initial.competition.id);
          setSeasonId(initial.seasonId);
        }
      })
      .catch((error: unknown) => {
        if (active) setManifestError(error instanceof Error ? error.message : "Não foi possível abrir a lista de competições.");
      })
      .finally(() => { if (active) setManifestLoading(false); });
    return () => { active = false; };
  }, [manifestRetry]);

  const competition = useMemo(
    () => manifest?.competitions.find((item) => item.id === competitionId),
    [manifest, competitionId],
  );
  const seasonReference = useMemo(
    () => competition?.seasons.find((item) => item.id === seasonId),
    [competition, seasonId],
  );

  useEffect(() => {
    if (!seasonReference?.file) {
      setSeason(undefined);
      setSeasonLoading(false);
      setSeasonError(undefined);
      return;
    }
    let active = true;
    setSeason(undefined);
    setSeasonLoading(true);
    setSeasonError(undefined);
    fetchSeason(seasonReference.file)
      .then((value) => { if (active) setSeason(value); })
      .catch((error: unknown) => {
        if (active) setSeasonError(error instanceof Error ? error.message : "Não foi possível abrir os dados desta temporada.");
      })
      .finally(() => { if (active) setSeasonLoading(false); });
    return () => { active = false; };
  }, [seasonReference?.file, seasonRetry]);

  useEffect(() => {
    if (!season || !teamId || season.teams.some((team) => team.id === teamId)) return;
    setTeamId("");
    setCompareTeamId("");
  }, [season, teamId]);

  const shotsFile = seasonReference?.shots_file;
  const cachedShots = shotsFile ? shotCache[shotsFile] : undefined;
  const usesShotData = activeSection === "arremessos" || activeSection === "eficiencia";
  const datasetTimestamp = season ? Date.parse(season.updated_at) : Number.NaN;
  const dataAgeDays = Number.isFinite(datasetTimestamp)
    ? Math.max(0, Math.floor((Date.now() - datasetTimestamp) / 86_400_000))
    : null;
  const datasetOutdated = dataAgeDays !== null && dataAgeDays > 7;
  useEffect(() => {
    if (!usesShotData || !shotsFile || cachedShots) return;
    let active = true;
    setShotErrors((current) => { const next = { ...current }; delete next[shotsFile]; return next; });
    fetchShots(shotsFile)
      .then((value) => {
        if (active) setShotCache((current) => ({ ...current, [shotsFile]: value }));
      })
      .catch((error: unknown) => {
        if (active) setShotErrors((current) => ({ ...current, [shotsFile]: error instanceof Error ? error.message : "Falha ao carregar os arremessos." }));
      });
    return () => { active = false; };
  }, [usesShotData, shotsFile, cachedShots, shotRetry]);

  useEffect(() => {
    if (activeSection !== "previsoes" || competitionId !== "nbb") {
      setNbbForecastLoading(false);
      return;
    }
    let active = true;
    setNbbForecastLoading(true);
    setNbbForecastError(undefined);
    fetchNbbForecasts()
      .then((value) => { if (active) setNbbForecast(value); })
      .catch((error: unknown) => {
        if (active) setNbbForecastError(error instanceof Error ? error.message : "Não foi possível carregar as previsões NBB.");
      })
      .finally(() => { if (active) setNbbForecastLoading(false); });
    return () => { active = false; };
  }, [activeSection, competitionId, nbbForecastRetry]);

  const selectedShots = shotsFile ? shotCache[shotsFile] : undefined;
  const selectedShotError = shotsFile ? shotErrors[shotsFile] : undefined;
  const shotsLoading = usesShotData && Boolean(shotsFile && !selectedShots && !selectedShotError);

  function changeCompetition(id: string) {
    const next = manifest?.competitions.find((item) => item.id === id);
    setCompetitionId(id);
    setSeasonId(latestSeasonId(next));
    setTeamId("");
    setCompareTeamId("");
  }

  function changeTeam(id: string) {
    setTeamId(id);
    if (compareTeamId === id) setCompareTeamId("");
  }

  function changeComparison(id: string) {
    setCompareTeamId(id === teamId ? "" : id);
  }

  function retryShots() {
    if (shotsFile) setShotErrors((current) => { const next = { ...current }; delete next[shotsFile]; return next; });
    setShotRetry((value) => value + 1);
  }

  return (
    <div className="app-shell">
      <div className="sticky-chrome">
        <div className="wide-wrap">
          <AppHeader competition={competition} season={seasonReference} aboutOpen={showMethodology} onAbout={() => setShowMethodology((value) => !value)} />
          <SectionNav active={activeSection} onChange={setActiveSection} />
        </div>
      </div>

      <div className="wide-wrap app-content">
        {manifest && (
          <CompetitionControls
            competitions={manifest.competitions}
            competition={competition}
            season={seasonReference}
            teams={season?.teams ?? []}
            teamId={teamId}
            compareTeamId={compareTeamId}
            onCompetitionChange={changeCompetition}
            onSeasonChange={(id) => { setSeasonId(id); setTeamId(""); setCompareTeamId(""); }}
            onTeamChange={changeTeam}
            onCompareTeamChange={changeComparison}
          />
        )}

        {season && (
          <div className="dataset-meta" aria-label="Atualização e cobertura da temporada">
            <span><i className="observed-dot" aria-hidden="true" />Dados da fonte</span>
            <span>{season.coverage.completed_games} placares finais de {season.coverage.games} jogos</span>
            <span className={datasetOutdated ? "dataset-meta__stale" : ""}>
              {dataAgeDays === null
                ? "Atualização não informada"
                : datasetOutdated
                  ? `Sem atualização há ${dataAgeDays} dias`
                  : `Atualizado em ${formatDate(season.updated_at)}`}
            </span>
          </div>
        )}

        {showMethodology && (
          <aside className="methodology-panel" id="methodology-panel">
            <div>
              <h2>O que o Atlas mostra</h2>
            <p>O Atlas organiza placares, relatórios públicos da LNB e súmulas individuais do CBI. Cada número acompanha sua amostra. As projeções usam apenas os placares publicados e variam conforme a cobertura de cada competição.</p>
          </div>
          <ul>
            <li>As projeções são exploratórias; não incluem escalações, lesões ou utilização.</li>
            <li>Arremessos só aparecem quando a fonte publica coordenadas.</li>
            <li>Ausência de informação aparece como indisponível, nunca como zero.</li>
            </ul>
            <button className="methodology-close" type="button" onClick={() => setShowMethodology(false)}>Fechar</button>
          </aside>
        )}

        <main className="main-content">
          {manifestLoading && <StatusMessage kind="loading" title="Abrindo competições" detail="Buscando o catálogo de temporadas publicadas." />}
          {!manifestLoading && manifestError && <StatusMessage kind="error" title="Não foi possível abrir o catálogo" detail={manifestError} onRetry={() => setManifestRetry((value) => value + 1)} />}
          {!manifestLoading && !manifestError && manifest && !competition && (
            <StatusMessage kind="empty" title="Ainda não há temporadas publicadas" detail="Quando uma competição tiver dados disponíveis, ela aparecerá neste seletor." />
          )}
          {!manifestLoading && !manifestError && competition && !seasonReference && (
            <StatusMessage kind="empty" title="Esta competição não tem temporadas publicadas" detail="Escolha outra competição para continuar." />
          )}
          {seasonLoading && <StatusMessage kind="loading" title="Carregando temporada" detail="Apenas os dados do recorte selecionado são baixados." />}
          {!seasonLoading && seasonError && <StatusMessage kind="error" title="Não foi possível abrir esta temporada" detail={seasonError} onRetry={() => setSeasonRetry((value) => value + 1)} />}
          {!seasonLoading && season && (
            <div id="active-panel">
              {activeSection === "resumo" && <SummaryView dataset={season} competition={competition} teamId={teamId} compareTeamId={compareTeamId} onSectionChange={setActiveSection} />}
              {activeSection === "equipes" && <TeamsView dataset={season} teamId={teamId} onSelectTeam={changeTeam} />}
              {activeSection === "eficiencia" && <EfficiencyView dataset={season} teamId={teamId} compareTeamId={compareTeamId} shots={selectedShots} shotsLoading={shotsLoading} shotsError={selectedShotError} retryShots={retryShots} />}
              {activeSection === "arremessos" && <ShotsView dataset={season} teamId={teamId} compareTeamId={compareTeamId} shots={selectedShots} shotsLoading={shotsLoading} shotsError={selectedShotError} retryShots={retryShots} />}
              {activeSection === "atletas" && <AthletesView dataset={season} teamId={teamId} />}
              {activeSection === "jogos" && <GamesView dataset={season} teamId={teamId} />}
              {activeSection === "previsoes" && <PredictionsView
                dataset={season}
                teamId={teamId}
                nbbForecast={competitionId === "nbb" ? nbbForecast : undefined}
                forecastLoading={competitionId === "nbb" && nbbForecastLoading}
                forecastError={competitionId === "nbb" ? nbbForecastError : undefined}
                onRetryForecast={() => setNbbForecastRetry((value) => value + 1)}
              />}
            </div>
          )}
        </main>

        <footer className="app-footer">
          <span>Atlas Basquete · scouting por registros observados</span>
          {competition?.source && <span>{competition.source}</span>}
        </footer>
      </div>
    </div>
  );
}
