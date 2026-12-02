import type { GameBoxscorePlayer, GameBoxscoreTeam } from "../types/data";

export interface ShootingRates {
  twoPct?: number;
  threePct?: number;
  freeThrowPct?: number;
  efgPct?: number;
  tsPct?: number;
  threeAttemptRate?: number;
  freeThrowRate?: number;
}

export interface TeamShootingTotals {
  points: number | null;
  twoMade: number | null;
  twoAttempted: number | null;
  threeMade: number | null;
  threeAttempted: number | null;
  freeThrowsMade: number | null;
  freeThrowsAttempted: number | null;
}

export type TeamShootingSummary =
  | { state: "complete" | "partial"; totals: TeamShootingTotals; playerPoints: number | null }
  | { state: "unavailable"; totals: TeamShootingTotals; playerPoints: number | null }
  | { state: "inconsistent"; totals: TeamShootingTotals; playerPoints: number | null }
  | { state: "score_mismatch"; totals: TeamShootingTotals; playerPoints: number; officialPoints: number };

function isCount(value: number | null): value is number {
  return value !== null && Number.isInteger(value) && value >= 0;
}

function ratio(numerator: number | null, denominator: number | null): number | undefined {
  if (numerator === null || denominator === null || denominator <= 0) return undefined;
  return numerator / denominator;
}

function validPair(made: number | null, attempted: number | null): boolean {
  return isCount(made) && isCount(attempted) && made <= attempted;
}

export function getPlayerShootingRates(player: GameBoxscorePlayer): ShootingRates {
  const stats = player.stats;
  const hasTwo = validPair(stats.two_made, stats.two_attempted);
  const hasThree = validPair(stats.three_made, stats.three_attempted);
  const hasFreeThrows = validPair(stats.free_throws_made, stats.free_throws_attempted);
  const hasAttempts = isCount(stats.two_attempted) && isCount(stats.three_attempted);
  const fga = !hasAttempts
    ? null
    : stats.two_attempted! + stats.three_attempted!;
  const fgm = !hasTwo || !hasThree
    ? null
    : stats.two_made! + stats.three_made!;
  const threeMade = stats.three_made;
  const threeAttempted = stats.three_attempted;
  const scoringConsistent = isCount(stats.points) && hasTwo && hasThree && hasFreeThrows &&
    stats.points === 2 * stats.two_made! + 3 * stats.three_made! + stats.free_throws_made!;

  return {
    twoPct: hasTwo ? ratio(stats.two_made, stats.two_attempted) : undefined,
    threePct: hasThree ? ratio(threeMade, threeAttempted) : undefined,
    freeThrowPct: hasFreeThrows ? ratio(stats.free_throws_made, stats.free_throws_attempted) : undefined,
    efgPct: fga === null || fgm === null || threeMade === null
      ? undefined
      : ratio(fgm + 0.5 * threeMade, fga),
    tsPct: !scoringConsistent || fga === null || !isCount(stats.free_throws_attempted)
      ? undefined
      : ratio(stats.points, 2 * (fga + 0.44 * stats.free_throws_attempted)),
    threeAttemptRate: fga === null || !isCount(threeAttempted) ? undefined : ratio(threeAttempted, fga),
    freeThrowRate: fga === null || !isCount(stats.free_throws_attempted)
      ? undefined
      : ratio(stats.free_throws_attempted, fga),
  };
}

function isCompleteShootingLine(player: GameBoxscorePlayer): boolean {
  const stats = player.stats;
  const values = [
    stats.points,
    stats.two_made,
    stats.two_attempted,
    stats.three_made,
    stats.three_attempted,
    stats.free_throws_made,
    stats.free_throws_attempted,
  ];
  if (!values.every(isCount)) return false;
  if (stats.two_made! > stats.two_attempted! || stats.three_made! > stats.three_attempted!) return false;
  if (stats.free_throws_made! > stats.free_throws_attempted!) return false;
  return stats.points === 2 * stats.two_made! + 3 * stats.three_made! + stats.free_throws_made!;
}

export function getTeamShootingSummary(
  team: GameBoxscoreTeam,
  officialPoints: number | null,
): TeamShootingSummary {
  const participants = team.players.filter((player) => player.played !== false);
  const playerPoints = participants.every((player) => isCount(player.stats.points))
    ? participants.reduce((sum, player) => sum + player.stats.points!, 0)
    : null;
  const totals: TeamShootingTotals = {
    points: team.stats.points,
    twoMade: team.stats.two_made,
    twoAttempted: team.stats.two_attempted,
    threeMade: team.stats.three_made,
    threeAttempted: team.stats.three_attempted,
    freeThrowsMade: team.stats.free_throws_made,
    freeThrowsAttempted: team.stats.free_throws_attempted,
  };

  if (team.stats_quality === "inconsistent") {
    return { state: "inconsistent", totals, playerPoints };
  }

  if (team.stats_quality === "unavailable") {
    return { state: "unavailable", totals, playerPoints };
  }

  if (team.stats_quality === "complete" && (!participants.length || !participants.every(isCompleteShootingLine))) {
    return { state: "inconsistent", totals, playerPoints };
  }

  if (team.stats_quality === "complete") {
    if (officialPoints !== null && playerPoints !== null && playerPoints !== officialPoints) {
      return { state: "score_mismatch", totals, playerPoints, officialPoints };
    }
  }

  return { state: team.stats_quality, totals, playerPoints };
}

export function getTeamShootingRates(totals: TeamShootingTotals): ShootingRates {
  const hasTwo = validPair(totals.twoMade, totals.twoAttempted);
  const hasThree = validPair(totals.threeMade, totals.threeAttempted);
  const hasFreeThrows = validPair(totals.freeThrowsMade, totals.freeThrowsAttempted);
  const fga = hasTwo && hasThree ? totals.twoAttempted! + totals.threeAttempted! : null;
  const fgm = hasTwo && hasThree ? totals.twoMade! + totals.threeMade! : null;
  return {
    twoPct: hasTwo ? ratio(totals.twoMade, totals.twoAttempted) : undefined,
    threePct: hasThree ? ratio(totals.threeMade, totals.threeAttempted) : undefined,
    freeThrowPct: hasFreeThrows ? ratio(totals.freeThrowsMade, totals.freeThrowsAttempted) : undefined,
    efgPct: fgm === null || totals.threeMade === null ? undefined : ratio(fgm + 0.5 * totals.threeMade, fga),
    tsPct: totals.points === null || fga === null || !isCount(totals.freeThrowsAttempted)
      ? undefined
      : ratio(totals.points, 2 * (fga + 0.44 * totals.freeThrowsAttempted)),
    threeAttemptRate: fga === null ? undefined : ratio(totals.threeAttempted, fga),
    freeThrowRate: fga === null || !isCount(totals.freeThrowsAttempted)
      ? undefined
      : ratio(totals.freeThrowsAttempted, fga),
  };
}
