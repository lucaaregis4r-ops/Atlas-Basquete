import type { Manifest, SeasonDataset, SeasonShots } from "../types/data";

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
