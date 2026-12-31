/**
 * 智能获客中心纯函数工具：状态映射、标签配色、费用/额度严谨展示、任务编号生成与兼容校验
 */

import { ROLE_ROOT } from "@/constants";
import type { AnimalTagType } from "@/components/AnimalTag/index.vue";
import type { UserInfo } from "@/types/api";
import type {
  LeadRadarAccountOwner,
  LeadRadarAccountProvider,
  LeadRadarDecisionFormMode,
  LeadRadarGoalMode,
  LeadRadarMatchMode,
  LeadRadarSearchProvider,
  LeadRadarSyncStatus,
  LeadRadarTaskMode,
  LeadRadarTaskStatus,
  RadarAdminCapabilities,
  RadarPersonalTaskRef,
  RadarUsageAggregate,
} from "@/types/api/radar-admin";

export const FIXED_AI_MODEL_DEFAULT = "deepseek-ai/DeepSeek-V4.1-Flash";

export const ACTIVE_TASK_STATUSES: ReadonlySet<string> = new Set([
  "queued",
  "running",
  "deciding",
  "paused",
]);

export const RUNNING_TASK_STATUSES: ReadonlySet<string> = new Set([
  "queued",
  "running",
  "deciding",
]);

export const TERMINAL_TASK_STATUSES: ReadonlySet<string> = new Set([
  "completed",
  "partial",
  "cancelled",
  "failed",
]);

export const TASK_STATUS_META: Record<
  LeadRadarTaskStatus,
  { label: string; tagType: AnimalTagType }
> = {
  queued: { label: "排队中", tagType: "info" },
  running: { label: "执行中", tagType: "primary" },
  deciding: { label: "AI 决策中", tagType: "primary" },
  paused: { label: "已暂停", tagType: "warning" },
  completed: { label: "已完成", tagType: "success" },
  partial: { label: "部分完成", tagType: "warning" },
  cancelled: { label: "已取消", tagType: "default" },
  failed: { label: "执行失败", tagType: "danger" },
};

export const SYNC_STATUS_META: Record<
  LeadRadarSyncStatus,
  { label: string; tagType: AnimalTagType }
> = {
  not_ready: { label: "待产出", tagType: "default" },
  pending: { label: "待同步", tagType: "info" },
  syncing: { label: "同步中", tagType: "primary" },
  synced: { label: "已同步", tagType: "success" },
  failed: { label: "同步失败", tagType: "danger" },
};

export const ACCOUNT_STATUS_META: Record<string, { label: string; tagType: AnimalTagType }> = {
  active: { label: "已激活", tagType: "success" },
  unverified: { label: "待校验", tagType: "warning" },
  disabled: { label: "已停用", tagType: "default" },
  revoked: { label: "已吊销", tagType: "danger" },
};

export const TASK_MODE_LABELS: Record<string, string> = {
  snapshot_replay: "离线回放",
  pending_review: "待查复核",
  autonomous: "自主探索",
  material_reverse: "原料反推下游",
  product: "按产品定向",
  category27: "27大类目定向",
  item: "品种词定向",
  query: "自定义查询",
  url: "MIC 分类链接",
  all27: "全 27 类探索",
};

export const SEARCH_PROVIDER_LABELS: Record<string, string> = {
  auto: "自动选择 (auto)",
  smart: "智能搜索 (smart)",
  tavily: "Tavily",
  deepseek: "DeepSeek 检索",
  serper: "Serper (Google)",
  free: "免费摘要 (free)",
};

export const ACCOUNT_PROVIDER_LABELS: Record<string, string> = {
  tavily: "Tavily",
  serper: "Serper",
  deepseek: "DeepSeek",
  siliconflow: "SiliconFlow (硅基流动)",
};

export const DECISION_MODE_LABELS: Record<string, string> = {
  deepseek: "DeepSeek 分阶段决策",
  program: "纯程序规则",
  none: "纯程序规则",
};

export const GOAL_MODE_LABELS: Record<string, string> = {
  broad_market: "泛行情主名单",
  self_purchase: "指定自购原料",
  recent_demand: "近期明确需求",
  processing_factory: "仅找实际加工厂",
};

export const MATCH_MODE_LABELS: Record<string, string> = {
  tiered: "分层核验 (tiered)",
  strict: "严格匹配 (strict)",
};

export const OWNER_LABELS: Record<string, string> = {
  personal: "个人账户",
  company: "公司账户",
};

export const PAUSE_REASON_LABELS: Record<string, string> = {
  user_requested: "人工暂停",
  account_key_revoked: "绑定密钥已吊销或失效，请核对原账户",
  tavily_quota_exhausted: "Tavily 额度已耗尽，待原账户额度恢复后再续跑",
  tavily_quota_unavailable: "暂时无法核实 Tavily 额度，请稍后用原账户续跑",
  tavily_service_unavailable: "Tavily 服务暂不可用，请稍后用原账户续跑",
  tavily_account_restricted: "Tavily 账户受限，请先检查原账户及密钥状态",
  owner_switched_to_company: "费用归属已切换至公司账户，历史个人任务已冻结",
  decision_engine_not_configured: "AI 决策服务未配置或暂不可用",
  decision_failed: "AI 决策阶段调用异常",
  decision_timeout: "AI 决策调用超时",
  missing_siliconflow_account: "当前费用归属下无可用的 SiliconFlow 密钥",
  daily_limit_exceeded: "已触发每日用量上限",
  search_quota_exhausted: "检索额度不足",
};

export const BILLING_BLOCKER_LABELS: Record<string, string> = {
  company_accounts_not_ready: "公司账户尚未就绪：请先登记并激活至少一个公司搜索账户（Tavily / Serper / DeepSeek）",
  personal_tasks_in_flight: "仍有运行中或决策中的个人任务在途，需等待其暂停或结束后再切换",
  personal_tasks_require_freeze: "存在排队中或已暂停的个人任务，需勾选确认冻结这些个人任务后方可切换",
};

export const COMMON_CHINA_REGIONS: string[] = [
  "江苏",
  "浙江",
  "上海",
  "广东",
  "山东",
  "福建",
  "安徽",
  "河北",
  "河南",
  "湖北",
  "湖南",
  "四川",
  "重庆",
  "天津",
  "北京",
  "辽宁",
  "陕西",
  "江西",
  "广西",
  "云南",
];

export const REGION_PRESETS: Array<{ label: string; regions: string[] }> = [
  { label: "江浙沪", regions: ["江苏", "浙江", "上海"] },
  { label: "珠三角 / 广东", regions: ["广东"] },
  { label: "京津冀", regions: ["北京", "天津", "河北"] },
  { label: "华东重点", regions: ["江苏", "浙江", "上海", "山东", "安徽", "福建"] },
];

export function isTaskActive(status?: string | null): boolean {
  return Boolean(status && ACTIVE_TASK_STATUSES.has(status));
}

export function isTaskRunning(status?: string | null): boolean {
  return Boolean(status && RUNNING_TASK_STATUSES.has(status));
}

export function isTaskTerminal(status?: string | null): boolean {
  return Boolean(status && TERMINAL_TASK_STATUSES.has(status));
}

export function getTaskStatusMeta(status?: string | null): {
  label: string;
  tagType: AnimalTagType;
} {
  if (status && status in TASK_STATUS_META) {
    return TASK_STATUS_META[status as LeadRadarTaskStatus];
  }
  return { label: status || "未知", tagType: "default" };
}

export function getSyncStatusMeta(status?: string | null): {
  label: string;
  tagType: AnimalTagType;
} {
  if (status && status in SYNC_STATUS_META) {
    return SYNC_STATUS_META[status as LeadRadarSyncStatus];
  }
  return { label: status || "未知", tagType: "default" };
}

export function getAccountStatusMeta(status?: string | null): {
  label: string;
  tagType: AnimalTagType;
} {
  if (status && status in ACCOUNT_STATUS_META) {
    return ACCOUNT_STATUS_META[status];
  }
  return { label: status || "未知", tagType: "default" };
}

export function getOwnerLabel(owner?: string | null): string {
  if (!owner) return "未归属";
  return OWNER_LABELS[owner] || owner;
}

export function getOwnerTagType(owner?: string | null): AnimalTagType {
  if (owner === "company") return "primary";
  if (owner === "personal") return "warning";
  return "default";
}

export function getModeLabel(mode?: string | null): string {
  if (!mode) return "-";
  return TASK_MODE_LABELS[mode] || mode;
}

export function getProviderLabel(provider?: string | null): string {
  if (!provider) return "-";
  return ACCOUNT_PROVIDER_LABELS[provider] || SEARCH_PROVIDER_LABELS[provider] || provider;
}

export function getDecisionModeLabel(mode?: string | null): string {
  if (!mode) return "-";
  return DECISION_MODE_LABELS[mode] || mode;
}

export function getPauseReasonText(reason?: string | null): string {
  if (!reason) return "";
  return PAUSE_REASON_LABELS[reason] || reason;
}

export function isAiRelatedPause(pauseReason?: string | null, decisionMode?: string | null): boolean {
  if (decisionMode !== "deepseek") return false;
  if (!pauseReason) return true;
  const lower = pauseReason.toLowerCase();
  if (lower.startsWith("tavily_")) return false;
  return (
    lower.includes("decision") ||
    lower.includes("siliconflow") ||
    lower.includes("model") ||
    lower.includes("ai") ||
    lower.includes("llm") ||
    lower.includes("timeout") ||
    lower.includes("quota") ||
    lower.includes("limit")
  );
}

/**
 * 检查当前用户是否具备指定获客权限（超级管理员与 *:*:* 自动放行）
 */
export function hasRadarPermission(
  userInfo: Partial<UserInfo> | null | undefined,
  required: string | string[]
): boolean {
  const roles = userInfo?.roles ?? [];
  const perms = userInfo?.perms ?? [];
  if (roles.includes(ROLE_ROOT) || perms.includes("*:*:*")) {
    return true;
  }
  const list = Array.isArray(required) ? required : [required];
  return list.some((perm) => perms.includes(perm));
}

/**
 * 格式化服务商消耗额度：未知一律返回「未知」，绝不把 null/unknown 显示为 0
 */
export function formatProviderCredits(
  value: number | string | null | undefined,
  hasUnknown = false
): string {
  if (value === null || value === undefined || value === "" || value === "unknown" || hasUnknown) {
    return "未知";
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return "未知";
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, "");
}

/**
 * 格式化估算费用：未知或缺失一律返回「未知」，绝不显示为 0
 */
export function formatEstimatedCost(
  value: number | string | null | undefined,
  currency?: string | null,
  hasUnknown = false
): string {
  if (value === null || value === undefined || value === "" || value === "unknown" || hasUnknown) {
    return "未知";
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return "未知";
  const prefix =
    currency === "CNY" || currency === "RMB" ? "¥" : currency === "USD" ? "$" : currency ? `${currency} ` : "";
  return `${prefix}${num.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}`;
}

/**
 * 格式化单条有效线索成本：有效新增为 0 或费用未知时严格显示「不可计算」
 */
export function formatCostPerLead(summary?: RadarUsageAggregate | null): {
  text: string;
  hint: string;
  computable: boolean;
} {
  if (!summary) {
    return { text: "不可计算", hint: "暂无统计数据", computable: false };
  }
  const status = summary.cost_per_effective_lead_status;
  const val = summary.cost_per_effective_lead;
  if (
    status === "unavailable_zero_leads" ||
    summary.effective_new_count === 0
  ) {
    return { text: "不可计算", hint: "区间内有效新增企业为 0", computable: false };
  }
  if (
    status === "unavailable_unknown_cost" ||
    summary.has_unknown_cost ||
    val === null ||
    val === undefined ||
    !Number.isFinite(Number(val))
  ) {
    return { text: "不可计算", hint: "存在未知费用的调用记录", computable: false };
  }
  if (status === "unavailable_no_lead_count") {
    return { text: "不可计算", hint: "缺少关联任务有效新增数", computable: false };
  }
  return {
    text: formatEstimatedCost(val, summary.cost_currency, false),
    hint: `按 ${summary.effective_new_count ?? "-"} 家有效新增核算`,
    computable: true,
  };
}

/**
 * 格式化账户剩余额度 JSON（空对象或无已知字段时返回「未知」）
 */
export function formatAccountQuota(quota: Record<string, unknown> | null | undefined): string {
  if (!quota || typeof quota !== "object") return "未知";
  const keys = Object.keys(quota);
  if (!keys.length) return "未知";

  const remaining =
    quota.remaining ??
    quota.credits_remaining ??
    quota.balance ??
    quota.available ??
    quota.quota_remaining;
  const limit = quota.limit ?? quota.plan_limit ?? quota.total;
  const currency = typeof quota.currency === "string" ? quota.currency : "";

  if (remaining !== undefined && remaining !== null && remaining !== "") {
    if (limit !== undefined && limit !== null && limit !== "") {
      return `${remaining} / ${limit}${currency ? ` ${currency}` : ""}`;
    }
    return `${remaining}${currency ? ` ${currency}` : ""}`;
  }

  const parts = keys
    .slice(0, 2)
    .map((k) => {
      const v = quota[k];
      if (v === null || v === undefined || typeof v === "object") return "";
      return `${k}: ${String(v)}`;
    })
    .filter(Boolean);
  return parts.length ? parts.join(" · ") : "未知";
}

/**
 * 生成符合 113 规范（^[A-Za-z0-9_-]{1,80}$）的稳定任务草稿编号
 */
export function generateDraftTaskId(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const dateStr = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 8; i++) {
      suffix += chars[bytes[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 8; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `MIC-${dateStr}-${suffix}`;
}

/**
 * 从响应头 Content-Disposition 解析下载文件名（兼容 RFC 5987 filename* 与普通 filename）
 */
export function extractContentDispositionFilename(
  header: string | undefined | null,
  fallback: string
): string {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ""));
      if (decoded) return decoded;
    } catch {
      // 忽略非法编码，回退普通 filename
    }
  }
  const plainMatch = header.match(/filename\s*=\s*"?([^";]+)"?/i);
  if (plainMatch?.[1]) {
    const cleaned = plainMatch[1].trim();
    if (cleaned) return cleaned;
  }
  return fallback;
}

/**
 * 评估获客表单参数组合是否命中 113 能力声明中的互斥/不兼容规则（纯检测，绝不篡改用户输入）
 */
export function evaluateTaskIncompatibilities(
  params: {
    mode: LeadRadarTaskMode;
    search_provider: LeadRadarSearchProvider;
    decision_mode: LeadRadarDecisionFormMode;
    goal_mode: LeadRadarGoalMode;
    match_mode: LeadRadarMatchMode;
    low_credit: boolean;
  },
  capabilities: RadarAdminCapabilities | null
): string[] {
  const issues: string[] = [];
  const normalizedDecision = params.decision_mode === "none" ? "program" : params.decision_mode;
  const rules = capabilities?.incompatible_combinations;

  if (rules && rules.length > 0) {
    for (const rule of rules) {
      const providerHit =
        !rule.search_providers?.length || rule.search_providers.includes(params.search_provider);
      const decisionRuleHit =
        !rule.decision_modes?.length || rule.decision_modes.includes(normalizedDecision);

      if (!providerHit || !decisionRuleHit) continue;

      if (rule.disallowed_decision_modes?.includes(normalizedDecision)) {
        issues.push(rule.reason);
        continue;
      }
      if (rule.disallowed_modes?.includes(params.mode)) {
        issues.push(rule.reason);
        continue;
      }
      if (rule.disallowed_goal_modes?.includes(params.goal_mode)) {
        issues.push(rule.reason);
        continue;
      }
      if (rule.disallowed_flags?.length) {
        const hitFlag = rule.disallowed_flags.some((flag) => {
          if (flag === "low_credit") return params.low_credit;
          if (flag === "match_mode=strict") return params.match_mode === "strict";
          return false;
        });
        if (hitFlag) {
          issues.push(rule.reason);
        }
      }
    }
    return Array.from(new Set(issues));
  }

  // 默认兜底规则（capabilities 未返回时仍提供等价校验提示）
  const isSummaryProvider = params.search_provider === "serper" || params.search_provider === "free";
  if (isSummaryProvider && normalizedDecision === "deepseek") {
    issues.push("serper / free 为摘要检索流程，不支持 DeepSeek 分阶段决策，请自行切换检索渠道或改选纯程序模式");
  }
  if (
    isSummaryProvider &&
    (["product", "category27", "material_reverse", "all27"].includes(params.mode) ||
      ["self_purchase", "recent_demand", "processing_factory"].includes(params.goal_mode))
  ) {
    issues.push("serper / free 不支持 V3.7 产品/原料反推/全类探索模式或严格目标参数");
  }
  if (normalizedDecision === "deepseek" && (params.low_credit || params.match_mode === "strict")) {
    issues.push("DeepSeek 分阶段决策仅适用于标准分层获客（tiered 且未开启低额度模式）");
  }

  return issues;
}

/**
 * 计算有效新增完成百分比（0 ~ 100）
 */
export function calcProgressPercent(effectiveNew: number, target: number): number {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((Math.max(0, effectiveNew) / target) * 100)));
}

/**
 * 判断当前页面是否通过明文 HTTP 访问（提示密钥安全风险）
 */
export function isPlainHttpContext(): boolean {
  if (typeof window === "undefined") return false;
  return window.location.protocol !== "https:";
}

export function getOwnerTypeOptionLabel(owner: LeadRadarAccountOwner): string {
  return OWNER_LABELS[owner] || owner;
}

export function getAccountProviderOptionLabel(provider: LeadRadarAccountProvider): string {
  return ACCOUNT_PROVIDER_LABELS[provider] || provider;
}

/**
 * 归一化 113 / 后端返回的阻塞任务条目（兼容字符串任务号与对象快照），确保稳定原始键与简洁可读标签
 */
export function normalizeBlockingTaskRef(
  item: RadarPersonalTaskRef,
  fallbackIndex = 0
): { key: string; taskId: string; label: string } {
  if (typeof item === "string") {
    const clean = item.trim() || `task-${fallbackIndex}`;
    return { key: clean, taskId: clean, label: clean };
  }
  const taskId = String(item?.task_id || item?.run_id || `task-${fallbackIndex}`).trim();
  const parts = [taskId];
  if (item?.status) {
    parts.push(getTaskStatusMeta(item.status).label);
  }
  if (item?.stage && item.stage !== item.status) {
    parts.push(item.stage);
  }
  return {
    key: taskId,
    taskId,
    label: parts.join(" · "),
  };
}
