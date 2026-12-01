import type { AthleteRecord, GameRecord, SeasonDataset, SeasonShots, ShotRecord, TeamRecord } from "../types/data";
import { getTeamSummary, isFinalScore } from "./scouting";

export type AthleteRateKey = "fg_pct" | "efg_pct" | "ts_pct" | "three_pct" | "free_throw_pct" | "three_attempt_rate" | "free_throw_rate" | "points_per_36";

export interface AthleteShootingRates {
  fg_pct?: number;
  efg_pct?: number;
  ts_pct?: number;
  three_pct?: number;
  free_throw_pct?: number;
  three_attempt_rate?: number;
  free_throw_rate?: number;
  points_per_36?: number;
}

function ratio(numerator: number | undefined, denominator: number | undefined): number | undefined {
  if (numerator === undefined || denominator === undefined || denominator <= 0) return undefined;
  return numerator / denominator;
}

export function getAthleteShootingRates(athlete: AthleteRecord): AthleteShootingRates {
  const stats = athlete.stats;
  const made2 = stats[athlete.stat_scope === "season_average" ? "two_made_per_game" : "two_made_total"];
  const attempted2 = stats[athlete.stat_scope === "season_average" ? "two_attempted_per_game" : "two_attempted_total"];
  const made3 = stats[athlete.stat_scope === "season_average" ? "three_made_per_game" : "three_made_total"];
  const attempted3 = stats[athlete.stat_scope === "season_average" ? "three_attempted_per_game" : "three_attempted_total"];
  const madeFt = stats[athlete.stat_scope === "season_average" ? "free_throws_made_per_game" : "free_throws_made_total"];
  const attemptedFt = stats[athlete.stat_scope === "season_average" ? "free_throws_attempted_per_game" : "free_throws_attempted_total"];
  const points = stats[athlete.stat_scope === "season_average" ? "points_per_game" : "points_total"];
  const fga = made2 === undefined || attempted2 === undefined || made3 === undefined || attempted3 === undefined
    ? undefined
    : attempted2 + attempted3;
  const fgm = made2 === undefined || made3 === undefined ? undefined : made2 + made3;
  const fta = attemptedFt;
  const minutes = stats.minutes_per_game;

  return {
    fg_pct: ratio(fgm, fga),
    efg_pct: fga === undefined || fgm === undefined ? undefined : ratio(fgm + 0.5 * made3!, fga),
    ts_pct: points === undefined || fga === undefined || fta === undefined
      ? undefined
      : ratio(points, 2 * (fga + 0.44 * fta)),
    three_pct: ratio(made3, attempted3),
    free_throw_pct: ratio(madeFt, attemptedFt),
    three_attempt_rate: ratio(attempted3, fga),
    free_throw_rate: ratio(fta, fga),
    points_per_36: minutes === undefined || minutes <= 0 || points === undefined ? undefined : (points / minutes) * 36,
  };
}

export interface TeamExpectation {
  team: TeamRecord;
  games: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  expectedWinPct: number;
  expectedWins: number;
  winResidual: number;
}

const PYTHAGOREAN_EXPONENT = 13.91;

export function getTeamExpectations(dataset: SeasonDataset): TeamExpectation[] {
  return dataset.teams
    .map((team) => {
      const summary = getTeamSummary(dataset, team.id)!;
      if (!summary.games.length || summary.pointsAgainst <= 0) return null;
      const expectedWinPct = summary.pointsFor ** PYTHAGOREAN_EXPONENT /
        (summary.pointsFor ** PYTHAGOREAN_EXPONENT + summary.pointsAgainst ** PYTHAGOREAN_EXPONENT);
      return {
        team,
        games: summary.games.length,
        wins: summary.wins,
        losses: summary.losses,
        pointsFor: summary.pointsFor,
        pointsAgainst: summary.pointsAgainst,
        expectedWinPct,
        expectedWins: expectedWinPct * summary.games.length,
        winResidual: summary.wins - expectedWinPct * summary.games.length,
      };
    })
    .filter((row): row is TeamExpectation => row !== null)
    .sort((a, b) => b.expectedWinPct - a.expectedWinPct || b.wins - a.wins || a.team.name.localeCompare(b.team.name, "pt-BR"));
}

interface TeamScoringProfile {
  games: number;
  pointsFor: number;
  pointsAgainst: number;
}

export interface GameProjection {
  game: GameRecord;
  homePoints: number;
  awayPoints: number;
  homeWinPct: number;
  sampleGames: number;
}

function scoringProfiles(dataset: SeasonDataset): Map<string, TeamScoringProfile> {
  const profiles = new Map<string, TeamScoringProfile>();
  for (const game of dataset.games) {
    if (!isFinalScore(game)) continue;
    const home = profiles.get(game.home_team_id) ?? { games: 0, pointsFor: 0, pointsAgainst: 0 };
    const away = profiles.get(game.away_team_id) ?? { games: 0, pointsFor: 0, pointsAgainst: 0 };
    home.games += 1;
    home.pointsFor += game.home_score!;
    home.pointsAgainst += game.away_score!;
    away.games += 1;
    away.pointsFor += game.away_score!;
    away.pointsAgainst += game.home_score!;
    profiles.set(game.home_team_id, home);
    profiles.set(game.away_team_id, away);
  }
  return profiles;
}

function normalCdf(value: number): number {
  const z = Math.abs(value);
  const t = 1 / (1 + 0.2316419 * z);
  const density = 0.3989423 * Math.exp(-0.5 * z * z);
  const tail = density * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return value >= 0 ? 1 - tail : tail;
}

export function getUpcomingGameProjections(dataset: SeasonDataset): GameProjection[] {
  const profiles = scoringProfiles(dataset);
  const completed = dataset.games.filter(isFinalScore);
  if (completed.length < 8) return [];

  const homeAdvantage = completed.reduce((total, game) => total + game.home_score! - game.away_score!, 0) / completed.length;
  const margins = completed.map((game) => game.home_score! - game.away_score!);
  const marginMean = margins.reduce((sum, value) => sum + value, 0) / margins.length;
  const marginVariance = margins.reduce((sum, value) => sum + (value - marginMean) ** 2, 0) / Math.max(1, margins.length - 1);
  const marginDeviation = Math.sqrt(marginVariance) || 15;

  return dataset.games
    .filter((game) => game.status === "scheduled")
    .flatMap((game) => {
      const home = profiles.get(game.home_team_id);
      const away = profiles.get(game.away_team_id);
      if (!home || !away || home.games < 3 || away.games < 3) return [];
      const homeFor = home.pointsFor / home.games;
      const homeAgainst = home.pointsAgainst / home.games;
      const awayFor = away.pointsFor / away.games;
      const awayAgainst = away.pointsAgainst / away.games;
      const homePoints = Math.max(0, (homeFor + awayAgainst) / 2 + homeAdvantage / 2);
      const awayPoints = Math.max(0, (awayFor + homeAgainst) / 2 - homeAdvantage / 2);
      const homeWinPct = normalCdf((homePoints - awayPoints) / marginDeviation);
      return [{
        game,
        homePoints,
        awayPoints,
        homeWinPct,
        sampleGames: Math.min(home.games, away.games),
      }];
    })
    .sort((a, b) => (a.game.date ?? "").localeCompare(b.game.date ?? "") || a.game.id.localeCompare(b.game.id));
}

export type ShootingSource = "event_shots" | "individual_boxscores" | "season_averages";

export interface ShootingProfile {
  team: TeamRecord;
  source: ShootingSource;
  games: number;
  contributors: number;
  twoMade: number;
  twoAttempted: number;
  threeMade: number;
  threeAttempted: number;
  freeThrowsMade?: number;
  freeThrowsAttempted?: number;
  points?: number;
}

export function getTeamShootingProfiles(dataset: SeasonDataset, shots?: SeasonShots): ShootingProfile[] {
  if (shots && dataset.coverage.games_with_shots !== null && dataset.coverage.games_with_shots > 0) {
    const profiles = new Map<string, ShootingProfile>();
    const trackedGames = new Map<string, Set<string>>();
    for (const game of dataset.games) {
      if (!isFinalScore(game)) continue;
      const records = shots.games[game.id];
      if (!records?.length) continue;
      for (const side of [0, 1] as const) {
        const teamId = side === 0 ? game.home_team_id : game.away_team_id;
        if (!teamId) continue;
        const team = dataset.teams.find((item) => item.id === teamId);
        if (!team) continue;
        const profile = profiles.get(teamId) ?? {
          team, source: "event_shots", games: 0, contributors: 0,
          twoMade: 0, twoAttempted: 0, threeMade: 0, threeAttempted: 0,
        };
        const teamShots = records.filter((shot) => shot.team_index === side);
        if (!teamShots.length) continue;
        for (const shot of teamShots) {
          if (shot.points === 2) {
            profile.twoAttempted += 1;
            profile.twoMade += Number(shot.made);
          } else {
            profile.threeAttempted += 1;
            profile.threeMade += Number(shot.made);
          }
        }
        const games = trackedGames.get(teamId) ?? new Set<string>();
        games.add(game.id);
        trackedGames.set(teamId, games);
        profile.games = games.size;
        profiles.set(teamId, profile);
      }
    }
    return dataset.teams.map((team) => profiles.get(team.id) ?? {
      team, source: "event_shots", games: 0, contributors: 0,
      twoMade: 0, twoAttempted: 0, threeMade: 0, threeAttempted: 0,
    });
  }

  const isLnb = dataset.competition_id === "nbb" || dataset.competition_id === "ldb";
  if (isLnb) {
    return dataset.teams.map((team) => {
      const complete = dataset.athletes.filter((athlete) => athlete.team_id === team.id && hasCompleteSeasonShootingLine(athlete));
      const weightedSum = (key: keyof AthleteRecord["stats"]) => complete.reduce((total, athlete) =>
        total + (athlete.stats[key] ?? 0) * (athlete.games ?? 0), 0);
      return {
        team,
        source: "season_averages" as const,
        games: Math.max(0, ...complete.map((athlete) => athlete.games ?? 0)),
        contributors: complete.length,
        twoMade: weightedSum("two_made_per_game"),
        twoAttempted: weightedSum("two_attempted_per_game"),
        threeMade: weightedSum("three_made_per_game"),
        threeAttempted: weightedSum("three_attempted_per_game"),
        freeThrowsMade: weightedSum("free_throws_made_per_game"),
        freeThrowsAttempted: weightedSum("free_throws_attempted_per_game"),
        points: weightedSum("points_per_game"),
      };
    });
  }

  return dataset.teams.map((team) => {
    const complete = dataset.athletes.filter((athlete) => athlete.team_id === team.id && hasCompleteShootingLine(athlete));
    const sum = (key: keyof AthleteRecord["stats"]) => complete.reduce((total, athlete) => total + (athlete.stats[key] ?? 0), 0);
    return {
      team,
      source: "individual_boxscores" as const,
      games: dataset.coverage.games_with_individual_boxscores ?? 0,
      contributors: complete.length,
      twoMade: sum("two_made_total"),
      twoAttempted: sum("two_attempted_total"),
      threeMade: sum("three_made_total"),
      threeAttempted: sum("three_attempted_total"),
      freeThrowsMade: sum("free_throws_made_total"),
      freeThrowsAttempted: sum("free_throws_attempted_total"),
      points: sum("points_total"),
    };
  });
}

function hasCompleteShootingLine(athlete: AthleteRecord): boolean {
  const keys = [
    "points_total", "two_made_total", "two_attempted_total", "three_made_total",
    "three_attempted_total", "free_throws_made_total", "free_throws_attempted_total",
  ] as const;
  return keys.every((key) => athlete.stats[key] !== undefined);
}

function hasCompleteSeasonShootingLine(athlete: AthleteRecord): boolean {
  if (athlete.stat_scope !== "season_average" || !athlete.games || athlete.games <= 0) return false;
  const keys = [
    "points_per_game", "two_made_per_game", "two_attempted_per_game", "three_made_per_game",
    "three_attempted_per_game", "free_throws_made_per_game", "free_throws_attempted_per_game",
  ] as const;
  return keys.every((key) => athlete.stats[key] !== undefined);
}

export function teamShootingRates(profile: ShootingProfile): AthleteShootingRates {
  const fga = profile.twoAttempted + profile.threeAttempted;
  const fgm = profile.twoMade + profile.threeMade;
  return {
    fg_pct: ratio(fgm, fga),
    efg_pct: fga > 0 ? (fgm + 0.5 * profile.threeMade) / fga : undefined,
    ts_pct: profile.points === undefined || profile.freeThrowsAttempted === undefined
      ? undefined
      : ratio(profile.points, 2 * (fga + 0.44 * profile.freeThrowsAttempted)),
    three_pct: ratio(profile.threeMade, profile.threeAttempted),
    free_throw_pct: ratio(profile.freeThrowsMade, profile.freeThrowsAttempted),
    three_attempt_rate: ratio(profile.threeAttempted, fga),
    free_throw_rate: ratio(profile.freeThrowsAttempted, fga),
  };
}

export interface ShotEfficiencyLine {
  twoMade: number;
  twoAttempted: number;
  threeMade: number;
  threeAttempted: number;
  games: number;
  efgPct?: number;
  twoPct?: number;
  threePct?: number;
  threeAttemptRate?: number;
}

export interface PeriodShootingSplit extends ShotEfficiencyLine {
  id: "first_half" | "second_half" | "overtime";
  label: string;
}

function shotEfficiencyLine(shots: ShotRecord[], games: number): ShotEfficiencyLine {
  const line: ShotEfficiencyLine = {
    twoMade: 0,
    twoAttempted: 0,
    threeMade: 0,
    threeAttempted: 0,
    games,
  };
  for (const shot of shots) {
    if (shot.points === 2) {
      line.twoAttempted += 1;
      line.twoMade += Number(shot.made);
    } else {
      line.threeAttempted += 1;
      line.threeMade += Number(shot.made);
    }
  }
  const fga = line.twoAttempted + line.threeAttempted;
  const fgm = line.twoMade + line.threeMade;
  line.efgPct = fga > 0 ? (fgm + 0.5 * line.threeMade) / fga : undefined;
  line.twoPct = ratio(line.twoMade, line.twoAttempted);
  line.threePct = ratio(line.threeMade, line.threeAttempted);
  line.threeAttemptRate = ratio(line.threeAttempted, fga);
  return line;
}

function teamShotGames(dataset: SeasonDataset, shots: SeasonShots | undefined, teamId: string): Array<{ game: GameRecord; shots: ShotRecord[] }> {
  if (!shots || !teamId) return [];
  return dataset.games.flatMap((game) => {
    if (!isFinalScore(game)) return [];
    const side = game.home_team_id === teamId ? 0 : game.away_team_id === teamId ? 1 : -1;
    if (side < 0) return [];
    const records = (shots.games[game.id] ?? []).filter((shot) => shot.team_index === side);
    return records.length ? [{ game, shots: records }] : [];
  });
}

export function getTeamPeriodShootingSplits(dataset: SeasonDataset, shots: SeasonShots | undefined, teamId: string): PeriodShootingSplit[] {
  const groups: Array<{ id: PeriodShootingSplit["id"]; label: string; periods?: number[] }> = [
    { id: "first_half", label: "1º tempo", periods: [1, 2] },
    { id: "second_half", label: "2º tempo", periods: [3, 4] },
    { id: "overtime", label: "Prorrogação" },
  ];
  const games = teamShotGames(dataset, shots, teamId);
  return groups.flatMap((group) => {
    const selected = games.flatMap(({ game, shots: records }) => {
      const periodShots = records.filter((shot) => group.id === "overtime" ? shot.period >= 5 : group.periods!.includes(shot.period));
      return periodShots.length ? [{ gameId: game.id, shots: periodShots }] : [];
    });
    const records = selected.flatMap((item) => item.shots);
    if (!records.length) return [];
    return [{ id: group.id, label: group.label, ...shotEfficiencyLine(records, new Set(selected.map((item) => item.gameId)).size) }];
  });
}

export interface RecentGameShooting extends ShotEfficiencyLine {
  game: GameRecord;
}

export function getRecentTeamShootingGames(dataset: SeasonDataset, shots: SeasonShots | undefined, teamId: string, limit = 5): RecentGameShooting[] {
  return teamShotGames(dataset, shots, teamId)
    .sort((a, b) => (b.game.date ?? "").localeCompare(a.game.date ?? "") || b.game.id.localeCompare(a.game.id))
    .slice(0, Math.max(0, limit))
    .map(({ game, shots: records }) => ({ game, ...shotEfficiencyLine(records, 1) }));
}
