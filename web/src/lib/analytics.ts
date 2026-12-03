import type { AthleteRecord, GameBoxscoreTeam, GameRecord, NbbForecastDataset, ForecastQuantiles, SeasonDataset, SeasonShots, ShotRecord, TeamRecord } from "../types/data";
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
  currentRank: number;
  pointsFor: number;
  pointsAgainst: number;
  expectedWinPct: number;
  expectedWins: number;
  winResidual: number;
  remainingScheduledGames: number;
  projectedGames: number;
  projectedWins: number;
  projectedLosses: number;
  projectedWinPct: number;
  projectedPointDiff: number;
  projectedRank: number;
  positionChange: number;
}

const PYTHAGOREAN_EXPONENT = 13.91;

export function getTeamExpectations(dataset: SeasonDataset): TeamExpectation[] {
  const teams = dataset.teams
    .map((team) => {
      const summary = getTeamSummary(dataset, team.id)!;
      const expectedWinPct = summary.games.length && summary.pointsAgainst > 0
        ? summary.pointsFor ** PYTHAGOREAN_EXPONENT /
          (summary.pointsFor ** PYTHAGOREAN_EXPONENT + summary.pointsAgainst ** PYTHAGOREAN_EXPONENT)
        : 0;
      const remainingScheduledGames = dataset.games.filter((game) => (
        game.status === "scheduled" && (game.home_team_id === team.id || game.away_team_id === team.id)
      )).length;
      const regularSeasonGames = dataset.competition_id === "nbb"
        ? Math.max(0, (dataset.teams.length - 1) * 2)
        : 0;
      const remainingProjectedGames = dataset.competition_id === "nbb"
        ? Math.max(remainingScheduledGames, regularSeasonGames - summary.games.length)
        : remainingScheduledGames;
      const projectedGames = summary.games.length + remainingProjectedGames;
      const projectedWins = summary.wins + expectedWinPct * remainingProjectedGames;
      const projectedPointDiff = summary.games.length
        ? (summary.pointsDiff / summary.games.length) * projectedGames
        : 0;
      return {
        team,
        games: summary.games.length,
        wins: summary.wins,
        losses: summary.losses,
        currentRank: 0,
        pointsFor: summary.pointsFor,
        pointsAgainst: summary.pointsAgainst,
        expectedWinPct,
        expectedWins: expectedWinPct * summary.games.length,
        winResidual: summary.wins - expectedWinPct * summary.games.length,
        remainingScheduledGames: remainingProjectedGames,
        projectedGames,
        projectedWins,
        projectedLosses: projectedGames - projectedWins,
        projectedWinPct: projectedGames ? projectedWins / projectedGames : 0,
        projectedPointDiff,
        projectedRank: 0,
        positionChange: 0,
      };
    })
    .sort((a, b) => b.wins / Math.max(1, b.games) - a.wins / Math.max(1, a.games));

  const currentGroups = new Map<string, typeof teams>();
  for (const row of teams) {
    const winPct = row.games ? row.wins / row.games : 0;
    const key = winPct.toFixed(8);
    currentGroups.set(key, [...(currentGroups.get(key) ?? []), row]);
  }
  const rankedCurrent = [...currentGroups.values()]
    .sort((a, b) => {
      const aPct = a[0].games ? a[0].wins / a[0].games : 0;
      const bPct = b[0].games ? b[0].wins / b[0].games : 0;
      return bPct - aPct;
    })
    .flatMap((group) => {
      const groupIds = new Set(group.map((row) => row.team.id));
      const headToHead = new Map(group.map((row) => [row.team.id, { points: 0, scored: 0, allowed: 0 }]));
      if (group.length > 1) {
        for (const game of dataset.games) {
          if (!isFinalScore(game) || !groupIds.has(game.home_team_id) || !groupIds.has(game.away_team_id)) continue;
          const home = headToHead.get(game.home_team_id)!;
          const away = headToHead.get(game.away_team_id)!;
          home.scored += game.home_score!;
          home.allowed += game.away_score!;
          away.scored += game.away_score!;
          away.allowed += game.home_score!;
          if (game.home_score! > game.away_score!) {
            home.points += 2;
            away.points += 1;
          } else if (game.away_score! > game.home_score!) {
            away.points += 2;
            home.points += 1;
          }
        }
      }
      return group.sort((a, b) => {
        const aHead = headToHead.get(a.team.id)!;
        const bHead = headToHead.get(b.team.id)!;
        return bHead.points - aHead.points ||
          (bHead.scored - bHead.allowed) - (aHead.scored - aHead.allowed) ||
          bHead.scored - aHead.scored ||
          (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst) ||
          b.pointsFor - a.pointsFor ||
          a.team.name.localeCompare(b.team.name, "pt-BR");
      });
    });
  rankedCurrent.forEach((row, index) => { row.currentRank = index + 1; });

  const projected = [...rankedCurrent].sort((a, b) => (
    b.projectedWins - a.projectedWins ||
    b.projectedPointDiff - a.projectedPointDiff ||
    b.pointsFor - a.pointsFor ||
    a.team.name.localeCompare(b.team.name, "pt-BR")
  ));
  projected.forEach((row, index) => {
    row.projectedRank = index + 1;
    row.positionChange = row.currentRank - row.projectedRank;
  });
  return rankedCurrent;
}

export interface TeamRankProgression {
  team: TeamRecord;
  currentRank: number;
  positions: Array<number | null>;
  coveredGames: number;
}

interface ProjectedFixture {
  homeWinProbability: number;
  pointMargin: number;
}

function localDateInSaoPaulo(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function quantileSamples(quantiles: ForecastQuantiles): number[] {
  const knots: Array<[number, number]> = [
    [0, quantiles.p10], [0.1, quantiles.p10], [0.5, quantiles.p50],
    [0.9, quantiles.p90], [1, quantiles.p90],
  ];
  const sampleCount = 101;
  const samples: number[] = [];
  for (let index = 0; index < sampleCount; index += 1) {
    const level = (index + 0.5) / sampleCount;
    for (let knotIndex = 0; knotIndex < knots.length - 1; knotIndex += 1) {
      const [leftLevel, leftValue] = knots[knotIndex];
      const [rightLevel, rightValue] = knots[knotIndex + 1];
      if (level < leftLevel || level > rightLevel) continue;
      const fraction = (level - leftLevel) / (rightLevel - leftLevel);
      samples.push(leftValue + fraction * (rightValue - leftValue));
      break;
    }
  }
  return samples;
}

function lowerBound(values: number[], target: number): number {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (values[middle] < target) low = middle + 1;
    else high = middle;
  }
  return low;
}

function estimateHomeWinProbability(home: ForecastQuantiles, away: ForecastQuantiles): number {
  const homeScores = quantileSamples(home);
  const awayScores = quantileSamples(away).sort((a, b) => a - b);
  if (!homeScores.length || !awayScores.length) return 0.5;
  let expectedHomeWins = 0;
  for (const score of homeScores) {
    const below = lowerBound(awayScores, score - 0.001);
    const atOrBelow = lowerBound(awayScores, score + 0.001);
    expectedHomeWins += below + (atOrBelow - below) * 0.5;
  }
  return expectedHomeWins / (homeScores.length * awayScores.length);
}

export function getTeamRankProgression(
  dataset: SeasonDataset,
  forecast: NbbForecastDataset | undefined,
  horizon = 5,
): TeamRankProgression[] {
  const expectations = getTeamExpectations(dataset);
  const boundedHorizon = Math.max(0, Math.floor(horizon));
  const rows = expectations.map((expectation) => ({
    team: expectation.team,
    currentRank: expectation.currentRank,
    positions: Array<number | null>(boundedHorizon + 1).fill(null),
    coveredGames: 0,
    currentWins: expectation.wins,
    currentGames: expectation.games,
    currentPointDiff: expectation.pointsFor - expectation.pointsAgainst,
    fixtures: [] as ProjectedFixture[],
  }));
  for (const row of rows) row.positions[0] = row.currentRank;

  if (dataset.competition_id !== "nbb" || !forecast || forecast.season_id !== dataset.season_id || boundedHorizon === 0) {
    return rows.map(({ team, currentRank, positions, coveredGames }) => ({ team, currentRank, positions, coveredGames }));
  }

  const forecastsByGame = new Map(forecast.games.map((game) => [game.game_id, game]));
  const teamRows = new Map(rows.map((row) => [row.team.id, row]));
  const blockedTeams = new Set<string>();
  const today = localDateInSaoPaulo();
  const upcoming = dataset.games
    .filter((game) => game.status === "scheduled" && game.date && game.date >= today)
    .sort((left, right) => (left.date ?? "").localeCompare(right.date ?? "") ||
      (left.scheduled_time ?? "").localeCompare(right.scheduled_time ?? "") || left.id.localeCompare(right.id));

  for (const game of upcoming) {
    const home = teamRows.get(game.home_team_id);
    const away = teamRows.get(game.away_team_id);
    if (!home || !away) continue;
    const needsHome = home.coveredGames < boundedHorizon && !blockedTeams.has(home.team.id);
    const needsAway = away.coveredGames < boundedHorizon && !blockedTeams.has(away.team.id);
    if (!needsHome && !needsAway) continue;
    const predicted = forecastsByGame.get(game.id);
    if (!predicted || predicted.home_team_id !== game.home_team_id || predicted.away_team_id !== game.away_team_id) {
      if (needsHome) blockedTeams.add(home.team.id);
      if (needsAway) blockedTeams.add(away.team.id);
      continue;
    }
    const homeWinProbability = estimateHomeWinProbability(predicted.home_points, predicted.away_points);
    if (needsHome) home.fixtures.push({
      homeWinProbability,
      pointMargin: predicted.home_points.p50 - predicted.away_points.p50,
    });
    if (needsAway) away.fixtures.push({
      homeWinProbability: 1 - homeWinProbability,
      pointMargin: predicted.away_points.p50 - predicted.home_points.p50,
    });
    if (needsHome) home.coveredGames += 1;
    if (needsAway) away.coveredGames += 1;
  }

  for (let step = 1; step <= boundedHorizon; step += 1) {
    // A checkpoint is a league-wide classification; stop at the first step
    // where any team lacks one of its forecasted games.
    if (rows.some((row) => row.fixtures.length < step)) break;
    const projected = rows.map((row) => {
      const fixtures = row.fixtures.slice(0, step);
      const wins = row.currentWins + fixtures.reduce((sum, fixture) => sum + fixture.homeWinProbability, 0);
      const games = row.currentGames + step;
      const pointDiff = row.currentPointDiff + fixtures.reduce((sum, fixture) => sum + fixture.pointMargin, 0);
      return { row, wins, games, winPct: games ? wins / games : 0, pointDiff };
    }).sort((left, right) => right.winPct - left.winPct || right.wins - left.wins ||
      right.pointDiff - left.pointDiff || left.row.team.name.localeCompare(right.row.team.name, "pt-BR"));
    projected.forEach(({ row }, index) => { row.positions[step] = index + 1; });
  }

  return rows.map(({ team, currentRank, positions, coveredGames }) => ({ team, currentRank, positions, coveredGames }));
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

export interface DefensiveVulnerability {
  team: TeamRecord;
  games: number;
  pointsAllowedPerGame: number;
  efgAllowed?: number;
  efgGames: number;
}

function validAttemptLine(stats: GameBoxscoreTeam["stats"]): { made: number; attempts: number } | null {
  const values = [stats.two_made, stats.two_attempted, stats.three_made, stats.three_attempted];
  if (values.some((value) => value === null || !Number.isInteger(value) || value < 0)) return null;
  const [twoMade, twoAttempts, threeMade, threeAttempts] = values as number[];
  if (twoMade > twoAttempts || threeMade > threeAttempts) return null;
  const attempts = twoAttempts + threeAttempts;
  if (!attempts) return null;
  return { made: twoMade + threeMade + 0.5 * threeMade, attempts };
}

export function getDefensiveVulnerabilities(dataset: SeasonDataset, teamId?: string): DefensiveVulnerability[] {
  return dataset.teams.flatMap((team) => {
    if (teamId && team.id !== teamId) return [];
    const games = dataset.games.filter((game) => (
      isFinalScore(game) && (game.home_team_id === team.id || game.away_team_id === team.id)
    ));
    if (!games.length) return [];
    let pointsAllowed = 0;
    let efgMadeTotal = 0;
    let efgAttemptsTotal = 0;
    let efgGames = 0;
    for (const game of games) {
      const isHome = game.home_team_id === team.id;
      pointsAllowed += isHome ? game.away_score! : game.home_score!;
      const opposingBoxscore = isHome ? game.boxscore?.away : game.boxscore?.home;
      if (!opposingBoxscore || !["complete", "partial"].includes(opposingBoxscore.stats_quality)) continue;
      const line = validAttemptLine(opposingBoxscore.stats);
      if (!line) continue;
      efgMadeTotal += line.made;
      efgAttemptsTotal += line.attempts;
      efgGames += 1;
    }
    return [{
      team,
      games: games.length,
      pointsAllowedPerGame: pointsAllowed / games.length,
      efgAllowed: efgAttemptsTotal ? efgMadeTotal / efgAttemptsTotal : undefined,
      efgGames,
    }];
  }).sort((a, b) => b.pointsAllowedPerGame - a.pointsAllowedPerGame || (b.efgAllowed ?? -1) - (a.efgAllowed ?? -1));
}

export interface AthleteToWatch {
  athlete: AthleteRecord;
  pointsPerGame: number;
  games: number;
  threeAttempts?: number;
  twoAttempts?: number;
  freeThrowAttempts?: number;
}

export function getAthletesToWatch(dataset: SeasonDataset, teamId?: string): AthleteToWatch[] {
  if (dataset.competition_id !== "nbb") return [];
  return dataset.athletes.flatMap((athlete) => {
    const pointsPerGame = athlete.stats.points_per_game;
    const games = athlete.games;
    if (athlete.stat_scope !== "season_average" ||
        (teamId && athlete.team_id !== teamId) ||
        typeof pointsPerGame !== "number" || !Number.isFinite(pointsPerGame) || pointsPerGame < 0 ||
        typeof games !== "number" || !Number.isInteger(games) || games < 1) return [];
    const validAttempts = (value: number | undefined) => (
      typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined
    );
    return [{
      athlete,
      pointsPerGame,
      games,
      threeAttempts: validAttempts(athlete.stats.three_attempted_per_game),
      twoAttempts: validAttempts(athlete.stats.two_attempted_per_game),
      freeThrowAttempts: validAttempts(athlete.stats.free_throws_attempted_per_game),
    }];
  }).sort((a, b) => b.pointsPerGame - a.pointsPerGame || b.games - a.games || a.athlete.name.localeCompare(b.athlete.name, "pt-BR"));
}
