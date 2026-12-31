/**
 * 智能获客中心（Intelligent Lead Acquisition）后台管理接口类型定义
 *
 * 约定：
 * - Eloquent BaseResource 接口（tasks 分页/详情/控制、audit-logs）返回小驼峰字段；
 * - 113 透传/汇总接口（overview、capabilities、parse、events、sync、accounts*、settings/billing、usage）返回下划线字段。
 */

import type { BaseQueryParams } from "./common";

export type LeadRadarAccountOwner = "personal" | "company";

export type LeadRadarDecisionMode = "program" | "deepseek";

export type LeadRadarDecisionFormMode = "deepseek" | "none" | "program";

export type LeadRadarVisibility = "private" | "public";

export type LeadRadarSearchProvider =
  | "auto"
  | "smart"
  | "tavily"
  | "deepseek"
  | "serper"
  | "free";

export type LeadRadarAccountProvider = "tavily" | "serper" | "deepseek" | "siliconflow";

export type LeadRadarTaskStatus =
  | "queued"
  | "running"
  | "deciding"
  | "paused"
  | "completed"
  | "partial"
  | "cancelled"
  | "failed";

export type LeadRadarSyncStatus = "not_ready" | "pending" | "syncing" | "synced" | "failed";

export type LeadRadarTaskMode =
  | "autonomous"
  | "item"
  | "query"
  | "url"
  | "product"
  | "category27"
  | "material_reverse"
  | "all27";

export type LeadRadarGoalMode =
  | "broad_market"
  | "self_purchase"
  | "recent_demand"
  | "processing_factory";

export type LeadRadarMatchMode = "tiered" | "strict";

export type LeadRadarReportKind = "default" | "excel" | "html";

/* ======================== 1. 概览与健康 ======================== */

export interface RadarServiceHealth {
  status: string;
  service?: string;
  version?: string;
  worker_running?: boolean;
  worker_concurrency?: number;
  fixed_ai_model?: string;
  sync_configured?: boolean;
  decision_configured?: boolean;
  error?: string;
}

export interface RadarOverviewKpis {
  today_effective_new: number;
  total_companies: number;
  contactable_count: number;
  pending_count: number;
  active_tasks_count: number;
  total_tasks_count: number;
  today_search_usage: number;
  today_model_requests: number;
  today_model_tokens: number;
}

export interface RadarOwnerReadiness {
  owner_type?: LeadRadarAccountOwner;
  search_ready: boolean;
  search_providers?: string[];
  siliconflow_ready: boolean;
  counts?: Record<string, number>;
}

export interface RadarPersonalTaskBrief {
  task_id: string;
  run_id?: string | null;
  status?: LeadRadarTaskStatus | string;
  stage?: string | null;
  owner_frozen?: boolean;
  pause_requested?: boolean;
  budget_used?: number;
}

export type RadarPersonalTaskRef = string | RadarPersonalTaskBrief;

export interface RadarPersonalTasksSummary {
  in_flight: RadarPersonalTaskRef[];
  queued: RadarPersonalTaskRef[];
  paused: RadarPersonalTaskRef[];
  frozen?: RadarPersonalTaskRef[];
}

export interface RadarDailyUsageStatus {
  allowed: boolean;
  reason?: string | null;
  owner_type?: LeadRadarAccountOwner;
  usage_date?: string;
  used?: {
    search_requests: number;
    model_requests: number;
    model_tokens: number;
  };
  limits?: {
    daily_search_limit: number;
    daily_model_request_limit: number;
    daily_model_token_limit: number;
  };
  remaining?: {
    search_requests: number;
    model_requests: number;
    model_tokens: number;
  };
}

export interface RadarBillingSettings {
  active_owner: LeadRadarAccountOwner;
  daily_search_limit: number;
  daily_model_request_limit: number;
  daily_model_token_limit: number;
  default_max_searches: number;
  fixed_ai_model: string;
  updated_at?: string | null;
  readiness?: {
    personal: RadarOwnerReadiness;
    company: RadarOwnerReadiness;
  };
  personal_tasks?: RadarPersonalTasksSummary;
  today_usage?: RadarDailyUsageStatus;
}

export interface RadarAdminOverview {
  date: string;
  kpis: RadarOverviewKpis;
  billing: RadarBillingSettings | null;
  service_health: RadarServiceHealth;
  fixed_ai_model: string;
}

/* ======================== 2. 能力声明与自然语言解析 ======================== */

export interface RadarIncompatibleRule {
  search_providers?: string[];
  disallowed_decision_modes?: string[];
  disallowed_modes?: string[];
  disallowed_goal_modes?: string[];
  decision_modes?: string[];
  disallowed_flags?: string[];
  reason: string;
}

export interface RadarTavilyAccount {
  account_id: string;
  alias: string;
  remaining: number | null;
  plan_limit: number | null;
  checked_at: string | null;
}

export interface RadarAdminCapabilities {
  sources: string[];
  default_source: string;
  modes: LeadRadarTaskMode[];
  search_providers: LeadRadarSearchProvider[];
  tavily_accounts: RadarTavilyAccount[];
  decision_modes: LeadRadarDecisionMode[];
  account_owners: LeadRadarAccountOwner[];
  roles: string[];
  goal_modes: LeadRadarGoalMode[];
  match_modes: LeadRadarMatchMode[];
  fixed_ai_model?: string;
  ai_decision?: {
    provider: string;
    model: string;
    fixed_model: boolean;
    auto_fallback_forbidden: boolean;
  };
  mutually_exclusive_rules?: string[];
  incompatible_combinations?: RadarIncompatibleRule[];
  limits?: {
    min_target: number;
    max_target: number;
    min_max_searches: number;
    max_max_searches: number;
    max_region_items: number;
  };
}

export interface RadarParseDraft {
  source?: string;
  mode?: LeadRadarTaskMode | string;
  material?: string;
  product?: string;
  category27?: string;
  query?: string;
  item?: string;
  url?: string;
  region?: string[] | string;
  target?: number;
  search_provider?: LeadRadarSearchProvider | string;
  max_searches?: number;
  decision_mode?: LeadRadarDecisionFormMode | string;
  role?: string | null;
  goal_mode?: LeadRadarGoalMode | string;
  match_mode?: LeadRadarMatchMode | string;
  offer?: string | null;
  original_only?: boolean;
  chain?: boolean;
  downstream?: boolean;
  v37_explore?: boolean;
  low_credit?: boolean;
  interval?: number;
  scan_limit?: number | null;
}

export interface RadarParseResponse {
  parse_id: string;
  owner_type: LeadRadarAccountOwner;
  provider: string;
  model: string;
  draft: RadarParseDraft;
  ambiguities: string[];
  unrecognized: string[];
  warnings: string[];
  provider_request_id?: string | null;
  latency_ms?: number | null;
  usage?: {
    request_count?: number;
    input_tokens?: number;
    output_tokens?: number;
    provider_credits_used?: number | null;
    estimated_cost?: number | null;
    cost_currency?: string | null;
    pricing_basis?: string | null;
  };
}

/* ======================== 3. 任务管理（BaseResource 驼峰 + 透传下划线） ======================== */

export interface RadarTaskQueryParams extends BaseQueryParams {
  status?: LeadRadarTaskStatus | "";
  source?: string;
  mode?: LeadRadarTaskMode | "";
  account_owner?: LeadRadarAccountOwner | "";
  decision_mode?: LeadRadarDecisionMode | "";
  visibility?: LeadRadarVisibility | "";
  keyword?: string;
}

export interface RadarTaskCreatePayload {
  task_id: string;
  source?: "mic" | "mic-radar";
  mode: LeadRadarTaskMode;
  material?: string;
  product?: string;
  category27?: string;
  query?: string;
  item?: string;
  url?: string;
  region?: string[];
  target?: number;
  search_provider?: LeadRadarSearchProvider;
  tavily_account_id?: string;
  max_searches?: number;
  decision_mode?: LeadRadarDecisionFormMode;
  role?: string;
  goal_mode?: LeadRadarGoalMode;
  match_mode?: LeadRadarMatchMode;
  parse_id?: string;
  offer?: string;
  original_only?: boolean;
  chain?: boolean;
  downstream?: boolean;
  v37_explore?: boolean;
  low_credit?: boolean;
  interval?: number;
  scan_limit?: number;
  visibility?: LeadRadarVisibility;
}

export interface LeadRadarTaskItem {
  id: number;
  taskId: string;
  runId: string | null;
  batchKey: string | null;
  source: string;
  mode: LeadRadarTaskMode | string;
  paramsJson: Record<string, unknown> | null;
  accountOwner: LeadRadarAccountOwner | null;
  decisionMode: LeadRadarDecisionMode | string;
  visibility: LeadRadarVisibility | string;
  parseId: string | null;
  createdBy: number | null;
  status: LeadRadarTaskStatus;
  syncStatus: LeadRadarSyncStatus;
  currentStage: string | null;
  discoveredCount: number;
  historyDuplicateCount: number;
  verifiedCount: number;
  effectiveNewCount: number;
  pendingCount: number;
  targetCount: number;
  budgetUsed: number;
  budgetLimit: number;
  shortfallReason: string | null;
  pauseReason: string | null;
  errorMessage: string | null;
  lastEventSeq: number;
  usageSummaryJson: Record<string, unknown> | null;
  accountBindingJson: Record<string, unknown> | null;
  syncChunksTotal: number | null;
  syncChunksAckedJson: number[] | null;
  ownerFrozen: boolean;
  reportAvailable: boolean;
  reportFilename: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  syncedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  /** 仅创建任务响应附带 */
  idempotentReplay?: boolean;
  remoteStatus?: number;
}

export interface RadarTaskResumePayload {
  rebind_same_owner?: boolean;
  override_decision_mode?: "none" | "program";
}

export interface RadarTaskEventItem {
  seq: number;
  event_type: string;
  stage?: string | null;
  summary: string;
  payload?: Record<string, unknown> | null;
  created_at?: string | null;
}

export interface RadarTaskEventsResponse {
  task_id: string;
  after: number;
  last_seq: number;
  events: RadarTaskEventItem[];
}

export interface RadarTaskSyncResponse {
  task_id: string;
  sync_status: LeadRadarSyncStatus | string;
  chunks_total?: number;
  acked_count?: number;
  batch_key?: string | null;
  detail?: string | null;
}

/* ======================== 4. 用量与成本账本 ======================== */

export interface RadarUsageQueryParams {
  from?: string;
  to?: string;
  task_id?: string;
  parse_id?: string;
  provider?: LeadRadarAccountProvider | "";
  owner_type?: LeadRadarAccountOwner | "";
  account_id?: string;
  limit?: number;
}

export interface RadarUsageAggregate {
  records_count?: number;
  request_count?: number;
  total_requests?: number;
  provider_credits_used?: number | "unknown" | null;
  known_provider_credits_used?: number | null;
  has_unknown_credits?: boolean;
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
  estimated_cost?: number | "unknown" | null;
  known_estimated_cost?: number | null;
  has_unknown_cost?: boolean;
  cost_currency?: string | null;
  pricing_basis?: string | null;
  unreconciled_count?: number;
  effective_new_count?: number | null;
  cost_per_effective_lead?: number | null;
  cost_per_effective_lead_status?: string | null;
}

export interface RadarUsageEntry {
  usage_id: string;
  task_id: string | null;
  parse_id: string | null;
  provider: string;
  owner_type: LeadRadarAccountOwner | string;
  account_id: string | null;
  key_version: number | null;
  stage: string;
  model: string | null;
  request_count: number;
  provider_credits_used: number | null;
  input_tokens: number;
  output_tokens: number;
  latency_ms: number | null;
  status: "ok" | "failed" | "timeout_unreconciled" | string;
  reconciliation_status: "confirmed" | "pending_reconcile" | string;
  error_code: string | null;
  provider_request_id: string | null;
  estimated_cost: number | null;
  cost_currency: string | null;
  pricing_basis: string | null;
  usage_date?: string | null;
  created_at?: string | null;
  recorded_at?: string | null;
}

export interface RadarUsageReport {
  filters?: Record<string, string | null>;
  summary: RadarUsageAggregate;
  by_provider: Record<string, RadarUsageAggregate>;
  by_owner: Record<string, RadarUsageAggregate>;
  by_account: Record<string, RadarUsageAggregate>;
  by_task: Record<string, RadarUsageAggregate>;
  daily_limits?: RadarDailyUsageStatus;
  entries: RadarUsageEntry[];
  local_synced_count?: number;
  local_total_count?: number;
}

/* ======================== 5. 账户密钥、费用归属与审计日志 ======================== */

export interface RadarAccountItem {
  account_id: string;
  provider: LeadRadarAccountProvider;
  owner_type: LeadRadarAccountOwner;
  alias: string;
  key_version: number;
  masked_key: string;
  enabled: boolean;
  priority: number;
  status: "active" | "unverified" | "disabled" | "revoked" | string;
  last_verified_at: string | null;
  last_verify_status: string | null;
  last_verify_detail: string | null;
  last_used_at: string | null;
  last_quota: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RadarAccountQueryParams {
  owner_type?: LeadRadarAccountOwner | "";
  provider?: LeadRadarAccountProvider | "";
}

export interface RadarAccountListResponse {
  items: RadarAccountItem[];
  total: number;
}

export interface RadarAccountCreatePayload {
  provider: LeadRadarAccountProvider;
  owner_type: LeadRadarAccountOwner;
  alias: string;
  api_key: string;
  priority?: number;
  enabled?: boolean;
  verify?: boolean;
  allow_paid_verify?: boolean;
}

export interface RadarAccountUpdatePayload {
  alias?: string;
  priority?: number;
  enabled?: boolean;
  revoke?: boolean;
}

export interface RadarAccountVerifyPayload {
  allow_paid_verify?: boolean;
}

export interface RadarAccountRotatePayload {
  new_api_key: string;
  expected_key_version?: number;
  allow_paid_verify?: boolean;
}

export interface RadarVerificationResult {
  ok: boolean;
  paid_call?: boolean;
  detail?: string;
  message?: string;
  quota?: Record<string, unknown> | null;
}

export interface RadarAccountActionResponse {
  account: RadarAccountItem;
  verification?: RadarVerificationResult | null;
  rotation?: {
    ok: boolean;
    previous_version?: number;
    new_version?: number;
    paid_call?: boolean;
    detail?: string;
  } | null;
}

export interface RadarBillingUpdatePayload {
  active_owner?: LeadRadarAccountOwner;
  dry_run?: boolean;
  freeze_personal_tasks?: boolean;
  daily_search_limit?: number;
  daily_model_request_limit?: number;
  daily_model_token_limit?: number;
  default_max_searches?: number;
}

export interface RadarBillingPreflightResponse {
  dry_run: true;
  target_owner: LeadRadarAccountOwner;
  can_switch: boolean;
  blockers: string[];
  blocking_tasks: {
    in_flight: RadarPersonalTaskRef[];
    waiting: RadarPersonalTaskRef[];
  };
  company_readiness: RadarOwnerReadiness;
  current_settings: RadarBillingSettings;
}

export interface RadarBillingUpdateResponse extends RadarBillingSettings {
  frozen_task_ids?: string[];
  company_readiness?: RadarOwnerReadiness;
}

export interface RadarAuditLogQueryParams extends BaseQueryParams {
  action?: string;
  target_type?: string;
  target_id?: string;
  owner_type?: LeadRadarAccountOwner | "";
}

export interface LeadRadarAuditLogItem {
  id: number;
  actorId: number | null;
  actorName: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  ownerType: LeadRadarAccountOwner | string | null;
  beforeJson: Record<string, unknown> | null;
  afterJson: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string | null;
}
