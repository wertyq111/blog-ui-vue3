export type PublicStatsDays = 7 | 30 | 90;

export type PublicStatsStatus = "all" | "active";

export interface PublicStatsStatusOption {
  value: PublicStatsStatus;
  label: string;
}

export interface PublicStatsBoardMeta {
  key: string;
  title: string;
  subtitle: string;
  category: string;
  default_days: PublicStatsDays;
  supported_days: PublicStatsDays[];
  default_status: PublicStatsStatus;
  supported_statuses: PublicStatsStatusOption[];
}

export interface PublicStatsBoardsData {
  default_board: string;
  boards: PublicStatsBoardMeta[];
}

export interface PublicStatsSeriesItem {
  date: string;
  total_count: number;
  api_count: number;
  api_ratio: number;
}

export interface PublicStatsSummary {
  days: number;
  total_sum: number;
  api_sum: number;
  api_ratio: number;
  daily_avg_total: number;
  daily_avg_api: number;
  latest_day: PublicStatsSeriesItem;
}

export interface PublicStatsBoardData {
  board: string;
  title: string;
  subtitle: string;
  days: PublicStatsDays;
  status: PublicStatsStatus;
  start_date: string;
  end_date: string;
  updated_at: string;
  summary: PublicStatsSummary;
  series: PublicStatsSeriesItem[];
}

export interface PublicStatsQueryParams {
  days?: PublicStatsDays;
  status?: PublicStatsStatus;
}
