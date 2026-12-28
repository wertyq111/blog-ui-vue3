export type PublicStatsDays = 7 | 30 | 90;

export type PublicStatsStatus = "all" | "active";

export interface PublicStatsStatusOption {
  value: PublicStatsStatus;
  label: string;
}

export interface PublicStatsBoardMeta {
  key: string;
  group_key: string;
  group_title: string;
  title: string;
  subtitle: string;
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
  cn_total_count: number;
  cn_api_count: number;
  en_total_count: number;
  cn_api_ratio: number;
}

export interface PublicStatsSummary {
  days: number;
  cn_total_sum: number;
  cn_api_sum: number;
  en_total_sum: number;
  cn_api_ratio: number;
  daily_avg_cn_total: number;
  daily_avg_cn_api: number;
  daily_avg_en_total: number;
  latest_day: PublicStatsSeriesItem;
}

export interface PublicStatsBoardData {
  board: string;
  group_key: string;
  group_title: string;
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
