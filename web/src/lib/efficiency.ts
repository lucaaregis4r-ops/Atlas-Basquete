import { isFinalScore } from "./scouting";
import type { AthleteRecord, GameBoxscoreTeam, GameRecord, SeasonDataset, SeasonShots, TeamRecord } from "../types/data";

export interface ShootingLine {
  twoMade: number | null;
  twoAttempted: number | null;
  threeMade: number;
  threeAttempted: number;
}

export interface ThreePointTotals {
  games: number;
  twoGames: number;
  twoMade: number;
  twoAttempted: number;
  threeMade: number;
  threeAttempted: number;
}

export interface TeamThreePointProfile {
  team: TeamRecord;
  offense: ThreePointTotals;
  defense: ThreePointTotals;
  pointsFor: number;
  pointsAgainst: number;
  scoreGames: number;
  source: "game_reports" | "season_averages" | "unavailable";
  contributors: number;
}

export interface ThreePointLeader {
  id: string;
  name: string;
  made: number;
  attempted: number;
  games: number;
  perGame: boolean;
}

export interface ThreePointLeaderReport {
  source: "event_shots" | "game_boxscores" | "season_averages" | "unavailable";
  leaders: ThreePointLeader[];
}

export interface PeriodShootingPattern {
  period: number;
  games: number;
  fieldGoalPoints: number;
  gamesWithThree: number;
  threeMade: number;
  threeAttempted: number;
  officialScoreGames: number;
  officialPoints: number;
}

export interface RecentOpponentThreePointLine {
  game: GameRecord;
  made: number;
  attempted: number;
}

function emptyTotals(): ThreePointTotals {
  return { games: 0, twoGames: 0, twoMade: 0, twoAttempted: 0, threeMade: 0, threeAttempted: 0 };
}

function sumLine(totals: ThreePointTotals, line: ShootingLine): void {
  totals.games += 1;
  if (line.twoMade !== null && line.twoAttempted !== null) {
    totals.twoGames += 1;
    totals.twoMade += line.twoMade;
    totals.twoAttempted += line.twoAttempted;
  }
  totals.threeMade += line.threeMade;
  totals.threeAttempted += line.threeAttempted;
}

function eventLine(game: GameRecord, teamId: string, shots: SeasonShots | undefined): ShootingLine | null {
  const side = game.home_team_id === teamId ? 0 : game.away_team_id === teamId ? 1 : -1;
  if (side < 0 || !shots) return null;
  const teamShots = (shots.games[game.id] ?? []).filter((shot) => shot.team_index === side);
  if (!teamShots.length) return null;
  const twos = teamShots.filter((shot) => shot.points === 2);
  const threes = teamShots.filter((shot) => shot.points === 3);
  return {
    twoMade: twos.filter((shot) => shot.made).length,
    twoAttempted: twos.length,
    threeMade: threes.filter((shot) => shot.made).length,
    threeAttempted: threes.length,
  };
}

function boxscoreTeam(game: GameRecord, teamId: string): GameBoxscoreTeam | null {
  const boxscore = game.boxscore;
  if (!boxscore) return null;
  const team = boxscore.home.team_id === teamId ? boxscore.home : boxscore.away.team_id === teamId ? boxscore.away : null;
  return team;
}

function boxscoreLine(game: GameRecord, teamId: string): ShootingLine | null {
  const team = boxscoreTeam(game, teamId);
  if (!team || team.stats_quality === "inconsistent" || team.stats_quality === "unavailable") return null;
  const stats = team.stats;
  if (stats.three_made === null || stats.three_attempted === null) return null;
  if (stats.three_made < 0 || stats.three_attempted < stats.three_made) return null;
  if (stats.two_made !== null && stats.two_attempted !== null && (stats.two_made < 0 || stats.two_attempted < stats.two_made)) return null;
  return {
    twoMade: stats.two_made,
    twoAttempted: stats.two_attempted,
    threeMade: stats.three_made,
    threeAttempted: stats.three_attempted,
  };
}

function teamLine(game: GameRecord, teamId: string, shots?: SeasonShots): ShootingLine | null {
  return eventLine(game, teamId, shots) ?? boxscoreLine(game, teamId);
}

export function getTeamThreePointProfile(dataset: SeasonDataset, shots: SeasonShots | undefined, team: TeamRecord): TeamThreePointProfile {
  const offense = emptyTotals();
  const defense = emptyTotals();
  let pointsFor = 0;
  let pointsAgainst = 0;
  let scoreGames = 0;
  let source: TeamThreePointProfile["source"] = "unavailable";
  let contributors = 0;

  for (const game of dataset.games) {
    if (!isFinalScore(game)) continue;
    const home = game.home_team_id === team.id;
    const away = game.away_team_id === team.id;
    if (!home && !away) continue;
    const opponentId = home ? game.away_team_id : game.home_team_id;
    const forLine = teamLine(game, team.id, shots);
    const againstLine = teamLine(game, opponentId, shots);
    if (forLine) {
      sumLine(offense, forLine);
      source = "game_reports";
    }
    if (forLine && againstLine) sumLine(defense, againstLine);
    pointsFor += home ? game.home_score! : game.away_score!;
    pointsAgainst += home ? game.away_score! : game.home_score!;
    scoreGames += 1;
  }

  if (!offense.games) {
    const complete = dataset.athletes.filter((athlete) => athlete.team_id === team.id && athlete.stat_scope === "season_average" &&
      athlete.games !== null && athlete.games > 0 && athlete.stats.three_made_per_game !== undefined && athlete.stats.three_attempted_per_game !== undefined);
    if (complete.length) {
      const weighted = (key: "two_made_per_game" | "two_attempted_per_game" | "three_made_per_game" | "three_attempted_per_game") =>
        complete.reduce((total, athlete) => total + (athlete.stats[key] ?? 0) * (athlete.games ?? 0), 0);
      const games = Math.max(...complete.map((athlete) => athlete.games ?? 0));
      offense.games = games;
      offense.threeMade = weighted("three_made_per_game");
      offense.threeAttempted = weighted("three_attempted_per_game");
      const withTwoPointRates = complete.filter((athlete) => athlete.stats.two_made_per_game !== undefined && athlete.stats.two_attempted_per_game !== undefined);
      if (withTwoPointRates.length === complete.length) {
        offense.twoGames = games;
        offense.twoMade = weighted("two_made_per_game");
        offense.twoAttempted = weighted("two_attempted_per_game");
      }
      source = "season_averages";
      contributors = complete.length;
    }
  }

  return { team, offense, defense, pointsFor, pointsAgainst, scoreGames, source, contributors };
}

export function getTeamThreePointProfiles(dataset: SeasonDataset, shots?: SeasonShots): TeamThreePointProfile[] {
  return dataset.teams.map((team) => getTeamThreePointProfile(dataset, shots, team));
}

function nameForPlayer(game: GameRecord, playerId: string): string | undefined {
  const boxscore = game.boxscore;
  if (!boxscore) return undefined;
  return [...boxscore.home.players, ...boxscore.away.players].find((player) => player.id === playerId)?.name;
}

function averageLeaderRows(athletes: AthleteRecord[], teamId: string): ThreePointLeader[] {
  return athletes.flatMap((athlete) => {
    if (athlete.team_id !== teamId || athlete.stat_scope !== "season_average") return [];
    const made = athlete.stats.three_made_per_game;
    const attempted = athlete.stats.three_attempted_per_game;
    if (made === undefined || attempted === undefined || attempted <= 0) return [];
    return [{ id: athlete.id, name: athlete.name, made, attempted, games: athlete.games ?? 0, perGame: true }];
  }).sort((a, b) => b.made - a.made || b.attempted - a.attempted || a.name.localeCompare(b.name, "pt-BR"));
}

export function getThreePointLeaders(dataset: SeasonDataset, shots: SeasonShots | undefined, teamId: string, limit = 8): ThreePointLeaderReport {
  if (!teamId) return { source: "unavailable", leaders: [] };
  const eventLeaders = new Map<string, ThreePointLeader>();
  let eventGames = 0;
  if (shots) {
    for (const game of dataset.games) {
      if (!isFinalScore(game)) continue;
      const side = game.home_team_id === teamId ? 0 : game.away_team_id === teamId ? 1 : -1;
      if (side < 0) continue;
      const seenInGame = new Set<string>();
      for (const shot of shots.games[game.id] ?? []) {
        if (shot.team_index !== side || shot.points !== 3) continue;
        const name = nameForPlayer(game, shot.player_id);
        if (!name) continue;
        const leader = eventLeaders.get(shot.player_id) ?? { id: shot.player_id, name, made: 0, attempted: 0, games: 0, perGame: false };
        leader.attempted += 1;
        leader.made += Number(shot.made);
        seenInGame.add(shot.player_id);
        eventLeaders.set(shot.player_id, leader);
      }
      if (seenInGame.size) eventGames += 1;
      for (const playerId of seenInGame) {
        const leader = eventLeaders.get(playerId);
        if (leader) leader.games += 1;
      }
    }
  }
  const mappedEventLeaders = [...eventLeaders.values()].sort((a, b) => b.made - a.made || b.attempted - a.attempted || a.name.localeCompare(b.name, "pt-BR"));
  if (mappedEventLeaders.length && eventGames) return { source: "event_shots", leaders: mappedEventLeaders.slice(0, limit) };

  const boxscoreLeaders = new Map<string, ThreePointLeader>();
  for (const game of dataset.games) {
    if (!isFinalScore(game)) continue;
    const side = game.home_team_id === teamId ? "home" : game.away_team_id === teamId ? "away" : null;
    if (!side || !game.boxscore) continue;
    for (const player of game.boxscore[side].players) {
      const made = player.stats.three_made;
      const attempted = player.stats.three_attempted;
      if (made === null || attempted === null || made < 0 || attempted < made || (made === 0 && attempted === 0) || player.played === false) continue;
      const leader = boxscoreLeaders.get(player.id) ?? { id: player.id, name: player.name, made: 0, attempted: 0, games: 0, perGame: false };
      leader.made += made;
      leader.attempted += attempted;
      leader.games += 1;
      boxscoreLeaders.set(player.id, leader);
    }
  }
  const mappedBoxscoreLeaders = [...boxscoreLeaders.values()].sort((a, b) => b.made - a.made || b.attempted - a.attempted || a.name.localeCompare(b.name, "pt-BR"));
  if (mappedBoxscoreLeaders.length) return { source: "game_boxscores", leaders: mappedBoxscoreLeaders.slice(0, limit) };
  const averages = averageLeaderRows(dataset.athletes, teamId).slice(0, limit);
  return { source: averages.length ? "season_averages" : "unavailable", leaders: averages };
}

function periodEventRows(game: GameRecord, teamId: string, shots: SeasonShots | undefined): Map<number, { twoMade: number; twoAttempted: number; threeMade: number; threeAttempted: number }> {
  const result = new Map<number, { twoMade: number; twoAttempted: number; threeMade: number; threeAttempted: number }>();
  const side = game.home_team_id === teamId ? 0 : game.away_team_id === teamId ? 1 : -1;
  if (side < 0 || !shots) return result;
  const records = (shots.games[game.id] ?? []).filter((shot) => shot.team_index === side);
  for (const shot of records) {
    const row = result.get(shot.period) ?? { twoMade: 0, twoAttempted: 0, threeMade: 0, threeAttempted: 0 };
    if (shot.points === 2) {
      row.twoAttempted += 1;
      row.twoMade += Number(shot.made);
    } else {
      row.threeAttempted += 1;
      row.threeMade += Number(shot.made);
    }
    result.set(shot.period, row);
  }
  return result;
}

export function getTeamPeriodShootingPattern(dataset: SeasonDataset, shots: SeasonShots | undefined, teamId: string): PeriodShootingPattern[] {
  if (!teamId) return [];
  const grouped = new Map<number, PeriodShootingPattern>();
  for (const game of dataset.games) {
    if (!isFinalScore(game)) continue;
    if (game.home_team_id !== teamId && game.away_team_id !== teamId) continue;
    const team = boxscoreTeam(game, teamId);
    const eventRows = periodEventRows(game, teamId, shots);
    const boxRows = team?.period_shooting ?? [];
    const eventPeriodRows = [...eventRows.entries()].map(([period, row]) => ({ period, two_made: row.twoMade, two_attempted: row.twoAttempted, three_made: row.threeMade, three_attempted: row.threeAttempted }));
    const rows = boxRows.length >= 4 ? boxRows : eventPeriodRows.length ? eventPeriodRows : boxRows;
    for (const row of rows) {
      const current = grouped.get(row.period) ?? { period: row.period, games: 0, fieldGoalPoints: 0, gamesWithThree: 0, threeMade: 0, threeAttempted: 0, officialScoreGames: 0, officialPoints: 0 };
      current.games += 1;
      current.fieldGoalPoints += row.two_made * 2 + row.three_made * 3;
      current.gamesWithThree += Number(row.three_made > 0);
      current.threeMade += row.three_made;
      current.threeAttempted += row.three_attempted;
      grouped.set(row.period, current);
    }
    const home = game.home_team_id === teamId;
    const periodScores = home ? game.boxscore?.period_scores?.home : game.boxscore?.period_scores?.away;
    periodScores?.forEach((score, index) => {
      if (score === null || !Number.isFinite(score)) return;
      const period = index + 1;
      const current = grouped.get(period) ?? { period, games: 0, fieldGoalPoints: 0, gamesWithThree: 0, threeMade: 0, threeAttempted: 0, officialScoreGames: 0, officialPoints: 0 };
      current.officialScoreGames += 1;
      current.officialPoints += score;
      grouped.set(period, current);
    });
  }
  return [...grouped.values()].sort((a, b) => a.period - b.period);
}

export function getRecentOpponentThreePointLines(dataset: SeasonDataset, shots: SeasonShots | undefined, teamId: string, limit = 5): RecentOpponentThreePointLine[] {
  if (!teamId) return [];
  return dataset.games
    .filter((game) => isFinalScore(game) && (game.home_team_id === teamId || game.away_team_id === teamId))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || b.id.localeCompare(a.id))
    .flatMap((game) => {
      const opponentId = game.home_team_id === teamId ? game.away_team_id : game.home_team_id;
      const line = teamLine(game, opponentId, shots);
      return line ? [{ game, made: line.threeMade, attempted: line.threeAttempted }] : [];
    })
    .slice(0, limit);
}
