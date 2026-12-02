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
  games_with_team_stats: number | null;
  games_with_player_game_stats: number | null;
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

export type StatQuality = "complete" | "partial" | "inconsistent" | "unavailable";

export interface GameShootingStats {
  points: number | null;
  two_made: number | null;
  two_attempted: number | null;
  three_made: number | null;
  three_attempted: number | null;
  free_throws_made: number | null;
  free_throws_attempted: number | null;
}

export interface GameBoxscorePlayer {
  id: string;
  name: string;
  played: boolean | null;
  stats: GameShootingStats;
}

export interface GameBoxscoreTeam {
  team_id: string;
  team_name: string;
  stats: GameShootingStats;
  stats_quality: StatQuality;
  players: GameBoxscorePlayer[];
  period_shooting: Array<{
    period: number;
    two_made: number;
    two_attempted: number;
    three_made: number;
    three_attempted: number;
  }>;
}

export interface GameBoxscore {
  scope: "game";
  source: "cbi_individual_boxscore" | "lnb_game_report";
  period_scores: { home: number[]; away: number[] } | null;
  home: GameBoxscoreTeam;
  away: GameBoxscoreTeam;
}

export interface GameRecord {
  id: string;
  date: string | null;
  scheduled_time?: string | null;
  venue?: string | null;
  home_team_id: string;
  home_team: string;
  away_team_id: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  source_url: string;
  status: GameStatus;
  boxscore?: GameBoxscore;
  coverage: {
    period_scores: StatQuality;
    team_stats: StatQuality;
    player_stats: StatQuality;
    shots: StatQuality;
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

export interface ForecastQuantiles {
  p10: number;
  p50: number;
  p90: number;
}

export interface NbbGameForecast {
  game_id: string;
  date: string;
  scheduled_time: string | null;
  venue: string | null;
  source_url: string | null;
  home_team_id: string;
  home_team: string;
  away_team_id: string;
  away_team: string;
  home_points: ForecastQuantiles;
  away_points: ForecastQuantiles;
  home_sample_games: number;
  away_sample_games: number;
}

export interface NbbForecastEvaluationRecord {
  season_id: string;
  game_id: string;
  date: string;
  generated_at: string;
  model_id: string;
  home_team_id: string;
  home_team: string;
  away_team_id: string;
  away_team: string;
  predicted_home_points: number;
  predicted_away_points: number;
  actual_home_points: number;
  actual_away_points: number;
  winner_correct: boolean | null;
  absolute_score_error: number;
}

export interface NbbForecastEvaluation {
  evaluated_games: number;
  winner_decisions: number;
  winner_correct: number;
  winner_accuracy: number | null;
  mean_absolute_points_error: number | null;
  model_ids: string[];
  records: NbbForecastEvaluationRecord[];
}

export interface NbbForecastDataset {
  schema_version: 1 | 2;
  competition_id: "nbb";
  season_id: string | null;
  model_id: string;
  score_quantile_method?: string;
  generated_at: string;
  source_updated_at: string | null;
  forecast_window_days: number;
  min_history_games: number;
  home_advantage_points: number;
  games: NbbGameForecast[];
  evaluation?: NbbForecastEvaluation;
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
