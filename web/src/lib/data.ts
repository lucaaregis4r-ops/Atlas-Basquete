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

function isManifest(value: unknown): value is Manifest {
  return isObject(value) && value.schema_version === 1 && Array.isArray(value.competitions);
}

function isSeasonDataset(value: unknown): value is SeasonDataset {
  return (
    isObject(value) &&
    typeof value.competition_id === "string" &&
    typeof value.season_id === "string" &&
    isObject(value.coverage) &&
    Array.isArray(value.games) &&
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
