export type SourceType = "lnb" | "cbi";

export type MetricId =
  | "minutes_per_game"
  | "points_per_game"
  | "three_made_per_game"
  | "three_attempted_per_game"
  | "two_made_per_game"
  | "two_attempted_per_game"
  | "free_throws_made_per_game"
  | "free_throws_attempted_per_game"
  | "points_total"
  | "rebounds_total"
  | "assists_total"
  | "turnovers_total"
  | "three_made_total"
  | "three_attempted_total"
  | "two_made_total"
  | "two_attempted_total"
  | "free_throws_made_total"
  | "free_throws_attempted_total";

export interface Coverage {
  games: number;
  completed_games: number;
  games_with_period_scores: number | null;
  games_with_individual_boxscores: number | null;
  games_with_shots: number | null;
  athlete_records: number | null;
  checked_reports: number | null;
}

export interface SeasonReference {
  id: string;
  label: string;
  updated_at: string;
  games_count: number;
  coverage: Coverage;
  file: string;
  shots_file?: string;
}

export interface Competition {
  id: string;
  name: string;
  source: string;
  seasons: SeasonReference[];
}

export interface Manifest {
  schema_version: number;
  generated_at: string;
  competitions: Competition[];
}

export interface TeamRecord {
  id: string;
  name: string;
}

export type GameStatus = "final" | "scheduled" | "unknown";

export interface GameRecord {
  id: string;
  date: string | null;
  home_team_id: string;
  home_team: string;
  away_team_id: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  source_url: string;
  status: GameStatus;
  coverage: {
    period_scores: boolean | null;
    individual_boxscore: boolean | null;
    shots: boolean | null;
  };
}

export interface AthleteRecord {
  id: string;
  name: string;
  team_id: string;
  team: string;
  source_url?: string;
  games: number | null;
  stat_scope: "season_average" | "observed_total";
  stats: Partial<Record<MetricId, number>>;
}

export interface SeasonDataset {
  competition_id: string;
  competition_name: string;
  season_id: string;
  updated_at: string;
  coverage: Coverage;
  teams: TeamRecord[];
  games: GameRecord[];
  athletes: AthleteRecord[];
}

export interface ShotRecord {
  team_index: 0 | 1;
  player_id: string;
  period: number;
  points: 2 | 3;
  made: boolean;
  x: number | null;
  y: number | null;
}

export interface SeasonShots {
  competition_id: string;
  season_id: string;
  games: Record<string, ShotRecord[]>;
}
