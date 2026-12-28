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
  cn_manual_count: number;
  cn_api_count: number;
  cn_sunsirs_count: number;
  en_count: number;
}

export interface PublicStatsSummary {
  days: number;
  total_sum: number;
  cn_manual_sum: number;
  cn_api_sum: number;
  cn_sunsirs_sum: number;
  en_sum: number;
  cn_manual_ratio: number;
  cn_api_ratio: number;
  cn_sunsirs_ratio: number;
  en_ratio: number;
  daily_avg_cn_manual: number;
  daily_avg_cn_api: number;
  daily_avg_cn_sunsirs: number;
  daily_avg_en: number;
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
