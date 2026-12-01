import type { Competition, GameRecord, Manifest, SeasonDataset, TeamRecord } from "../types/data";

export interface TeamGame {
  game: GameRecord;
  opponent: string;
  opponentId: string;
  home: boolean;
  pointsFor: number;
  pointsAgainst: number;
  result: "V" | "D" | "E";
}

export interface TeamSummary {
  team: TeamRecord;
  games: TeamGame[];
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  pointsDiff: number;
  averageFor: number | null;
  averageAgainst: number | null;
}

export function isFinalScore(game: GameRecord): boolean {
  return game.status === "final" && game.home_score !== null && game.away_score !== null;
}

export function getTeamGames(dataset: SeasonDataset, teamId?: string): TeamGame[] {
  return dataset.games
    .filter((game) => isFinalScore(game) && (!teamId || game.home_team_id === teamId || game.away_team_id === teamId))
    .map((game) => {
      const home = !teamId || game.home_team_id === teamId;
      const pointsFor = home ? game.home_score! : game.away_score!;
      const pointsAgainst = home ? game.away_score! : game.home_score!;
      return {
        game,
        opponent: home ? game.away_team : game.home_team,
        opponentId: home ? game.away_team_id : game.home_team_id,
        home,
        pointsFor,
        pointsAgainst,
        result: (pointsFor > pointsAgainst ? "V" : pointsFor < pointsAgainst ? "D" : "E") as TeamGame["result"],
      };
    })
    .sort((a, b) => (b.game.date ?? "").localeCompare(a.game.date ?? "") || b.game.id.localeCompare(a.game.id));
}

export function getTeamSummary(dataset: SeasonDataset, teamId: string): TeamSummary | null {
  const team = dataset.teams.find((record) => record.id === teamId);
  if (!team) return null;
  const games = getTeamGames(dataset, teamId);
  const wins = games.filter((game) => game.result === "V").length;
  const losses = games.filter((game) => game.result === "D").length;
  const ties = games.length - wins - losses;
  const pointsFor = games.reduce((sum, item) => sum + item.pointsFor, 0);
  const pointsAgainst = games.reduce((sum, item) => sum + item.pointsAgainst, 0);
  return {
    team,
    games,
    wins,
    losses,
    ties,
    pointsFor,
    pointsAgainst,
    pointsDiff: pointsFor - pointsAgainst,
    averageFor: games.length ? pointsFor / games.length : null,
    averageAgainst: games.length ? pointsAgainst / games.length : null,
  };
}

export function getTeamSummaries(dataset: SeasonDataset): TeamSummary[] {
  return dataset.teams
    .map((team) => getTeamSummary(dataset, team.id)!)
    .sort((a, b) => b.wins - a.wins || b.pointsDiff - a.pointsDiff || b.pointsFor - a.pointsFor || a.team.name.localeCompare(b.team.name, "pt-BR"));
}

export function getInitialSelection(manifest: Manifest): { competition: Competition; seasonId: string } | null {
  const candidates = manifest.competitions.flatMap((competition) =>
    competition.seasons.map((season) => ({ competition, season })),
  );
  candidates.sort((a, b) => {
    const yearOrder = seasonYear(b.season.id) - seasonYear(a.season.id);
    if (yearOrder) return yearOrder;
    const nbbFirst = Number(b.competition.id === "nbb") - Number(a.competition.id === "nbb");
    if (nbbFirst) return nbbFirst;
    const updated = (b.season.updated_at || "").localeCompare(a.season.updated_at || "");
    if (updated) return updated;
    return b.season.coverage.completed_games - a.season.coverage.completed_games;
  });
  const selected = candidates.find(({ season }) => season.coverage.completed_games > 0) ?? candidates[0];
  return selected ? { competition: selected.competition, seasonId: selected.season.id } : null;
}

function seasonYear(id: string): number {
  const year = id.match(/^(\d{4})/)?.[1];
  return year ? Number(year) : 0;
}

export function latestSeasonId(competition?: Competition): string {
  if (!competition?.seasons.length) return "";
  return [...competition.seasons].sort((a, b) => {
    const yearOrder = seasonYear(b.id) - seasonYear(a.id);
    if (yearOrder) return yearOrder;
    const updated = (b.updated_at || "").localeCompare(a.updated_at || "");
    return updated || b.coverage.completed_games - a.coverage.completed_games;
  })[0].id;
}

export function formatDate(value: string | null | undefined, options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }): string {
  if (!value) return "Data não informada";
  const parsed = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(parsed.valueOf())) return "Data não informada";
  return new Intl.DateTimeFormat("pt-BR", options).format(parsed);
}

export function formatNumber(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: Number.isInteger(value) ? 0 : Math.min(digits, 1) }).format(value);
}

export function getSourceType(competitionId?: string): "lnb" | "cbi" | "unknown" {
  if (!competitionId) return "unknown";
  return competitionId === "nbb" || competitionId === "ldb" ? "lnb" : "cbi";
}
