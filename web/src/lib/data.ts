import type { Manifest, NbbForecastDataset, NbbForecastEvaluationRecord, SeasonDataset, SeasonShots } from "../types/data";

export class DataLoadError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "DataLoadError";
  }
}

const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin);

function dataUrl(relativePath: string): URL {
  const segments = relativePath.split("/");
  if (
    !relativePath ||
    relativePath.startsWith("/") ||
    relativePath.includes("\\") ||
    segments.some((segment) => !/^[a-zA-Z0-9._-]+$/.test(segment) || segment === "." || segment === "..")
  ) {
    throw new DataLoadError("O manifesto contém um caminho de dados inválido.");
  }

  return new URL(`data/${segments.map(encodeURIComponent).join("/")}`, baseUrl);
}

async function loadJson<T>(path: string, label: string, isValid: (value: unknown) => value is T): Promise<T> {
  const url = dataUrl(path);
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-cache" });
  } catch (error) {
    throw new DataLoadError(`Não foi possível conectar ao arquivo de ${label}. Verifique sua conexão e tente novamente.`, { cause: error });
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new DataLoadError(`O arquivo de ${label} não está publicado. Atualize os dados ou tente novamente mais tarde.`);
    }
    throw new DataLoadError(`Falha ao abrir ${label} (HTTP ${response.status}). Tente novamente.`);
  }

  let value: unknown;
  try {
    value = await response.json();
  } catch (error) {
    throw new DataLoadError(`O arquivo de ${label} está ilegível. Ele precisa ser exportado novamente.`, { cause: error });
  }

  if (!isValid(value)) {
    throw new DataLoadError(`O arquivo de ${label} não corresponde ao formato esperado. Atualize os dados publicados.`);
  }
  return value;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isForecastQuantiles(value: unknown): boolean {
  return isObject(value) && [value.p10, value.p50, value.p90].every(isFiniteNumber);
}

function isNbbGameForecast(value: unknown): boolean {
  return isObject(value) &&
    typeof value.game_id === "string" &&
    typeof value.date === "string" &&
    isNullableString(value.scheduled_time) &&
    isNullableString(value.venue) &&
    isNullableString(value.source_url) &&
    typeof value.home_team_id === "string" &&
    typeof value.home_team === "string" &&
    typeof value.away_team_id === "string" &&
    typeof value.away_team === "string" &&
    isForecastQuantiles(value.home_points) &&
    isForecastQuantiles(value.away_points) &&
    Number.isInteger(value.home_sample_games) && Number(value.home_sample_games) >= 0 &&
    Number.isInteger(value.away_sample_games) && Number(value.away_sample_games) >= 0;
}

function isForecastEvaluationRecord(value: unknown): value is NbbForecastEvaluationRecord {
  return isObject(value) &&
    typeof value.season_id === "string" &&
    typeof value.game_id === "string" &&
    typeof value.date === "string" &&
    typeof value.generated_at === "string" &&
    typeof value.model_id === "string" &&
    typeof value.home_team_id === "string" &&
    typeof value.home_team === "string" &&
    typeof value.away_team_id === "string" &&
    typeof value.away_team === "string" &&
    isFiniteNumber(value.predicted_home_points) &&
    isFiniteNumber(value.predicted_away_points) &&
    isFiniteNumber(value.actual_home_points) &&
    isFiniteNumber(value.actual_away_points) &&
    (value.winner_correct === null || typeof value.winner_correct === "boolean") &&
    isFiniteNumber(value.absolute_score_error);
}

function isNbbForecastEvaluation(value: unknown): boolean {
  return isObject(value) &&
    Number.isInteger(value.evaluated_games) && Number(value.evaluated_games) >= 0 &&
    Number.isInteger(value.winner_decisions) && Number(value.winner_decisions) >= 0 &&
    Number.isInteger(value.winner_correct) && Number(value.winner_correct) >= 0 &&
    (value.winner_accuracy === null || isFiniteNumber(value.winner_accuracy)) &&
    (value.mean_absolute_points_error === null || isFiniteNumber(value.mean_absolute_points_error)) &&
    Array.isArray(value.model_ids) && value.model_ids.every((item) => typeof item === "string") &&
    Array.isArray(value.records) && value.records.every(isForecastEvaluationRecord);
}

function isNbbForecastDataset(value: unknown): value is NbbForecastDataset {
  return isObject(value) &&
    (value.schema_version === 1 || value.schema_version === 2) &&
    value.competition_id === "nbb" &&
    isNullableString(value.season_id) &&
    typeof value.model_id === "string" &&
    (value.score_quantile_method === undefined || typeof value.score_quantile_method === "string") &&
    typeof value.generated_at === "string" &&
    isNullableString(value.source_updated_at) &&
    Number.isInteger(value.forecast_window_days) && Number(value.forecast_window_days) > 0 &&
    Number.isInteger(value.min_history_games) && Number(value.min_history_games) >= 0 &&
    isFiniteNumber(value.home_advantage_points) &&
    Array.isArray(value.games) && value.games.every(isNbbGameForecast) &&
    (value.evaluation === undefined || isNbbForecastEvaluation(value.evaluation));
}

function isNullableCount(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isInteger(value) && value >= 0);
}

const statQualities = new Set(["complete", "partial", "inconsistent", "unavailable"]);
const shootingFields = [
  "points", "two_made", "two_attempted", "three_made", "three_attempted",
  "free_throws_made", "free_throws_attempted",
];

function isGameShootingStats(value: unknown): boolean {
  return isObject(value) && shootingFields.every((field) => isNullableCount(value[field]));
}

function isPeriodShooting(value: unknown): boolean {
  return Array.isArray(value) && value.every((period) => (
    isObject(period) && Number.isInteger(period.period) && Number(period.period) >= 1 &&
    [period.two_made, period.two_attempted, period.three_made, period.three_attempted].every(isNullableCount)
  ));
}

function isGameBoxscore(value: unknown): boolean {
  if (!isObject(value) || value.scope !== "game" ||
      !["cbi_individual_boxscore", "lnb_game_report"].includes(String(value.source))) return false;
  const periods = value.period_scores;
  if (periods !== null && (!isObject(periods) || ![periods.home, periods.away].every((side) => (
    Array.isArray(side) && side.length >= 4 && side.every(isNullableCount)
  )))) return false;
  return [value.home, value.away].every((team) => (
    isObject(team) &&
    typeof team.team_id === "string" &&
    typeof team.team_name === "string" &&
    statQualities.has(String(team.stats_quality)) &&
    isGameShootingStats(team.stats) &&
    isPeriodShooting(team.period_shooting) &&
    Array.isArray(team.players) &&
    team.players.every((player) => (
      isObject(player) &&
      typeof player.id === "string" &&
      typeof player.name === "string" &&
      (typeof player.played === "boolean" || player.played === null) &&
      isGameShootingStats(player.stats)
    ))
  ));
}

function isGameCoverage(value: unknown): boolean {
  return isObject(value) && [value.period_scores, value.team_stats, value.player_stats, value.shots]
    .every((quality) => statQualities.has(String(quality)));
}

function hasValidOptionalBoxscores(games: unknown[]): boolean {
  return games.every((game) => (
    isObject(game) && isGameCoverage(game.coverage) &&
    (game.boxscore === undefined || isGameBoxscore(game.boxscore))
  ));
}

function isManifest(value: unknown): value is Manifest {
  return isObject(value) && value.schema_version === 2 && Array.isArray(value.competitions);
}

function isSeasonDataset(value: unknown): value is SeasonDataset {
  return (
    isObject(value) &&
    typeof value.competition_id === "string" &&
    typeof value.season_id === "string" &&
    isObject(value.coverage) &&
    Array.isArray(value.games) &&
    hasValidOptionalBoxscores(value.games) &&
    Array.isArray(value.teams) &&
    Array.isArray(value.athletes)
  );
}

function isSeasonShots(value: unknown): value is SeasonShots {
  return (
    isObject(value) &&
    typeof value.competition_id === "string" &&
    typeof value.season_id === "string" &&
    isObject(value.games)
  );
}

export function fetchManifest(): Promise<Manifest> {
  return loadJson("manifest.json", "competições", isManifest);
}

export function fetchSeason(file: string): Promise<SeasonDataset> {
  return loadJson(file, "temporada selecionada", isSeasonDataset);
}

export function fetchShots(file: string): Promise<SeasonShots> {
  return loadJson(file, "arremessos da temporada", isSeasonShots);
}

export function fetchNbbForecasts(): Promise<NbbForecastDataset> {
  return loadJson("forecasts/nbb.json", "previsões NBB", isNbbForecastDataset);
}
