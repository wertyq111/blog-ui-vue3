<!-- 用量与成本账本 -->
<template>
  <div class="page-card lead-usage-page">
    <div class="page-head">
      <div class="page-eyebrow">INTELLIGENT LEAD ACQUISITION</div>
      <h1 class="page-title">用量与成本</h1>
      <p class="page-desc">
        按 usage_id 幂等归集 113 与本地账本的搜索及模型消耗；未知额度与未知费用严格展示为「未知」，绝不折算为 0。
      </p>
    </div>

    <div class="filter-bar" style="z-index: 10">
      <div class="filter-field">
        <label class="filter-label">日期区间：</label>
        <AnimalDatePicker
          v-model="dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          style="width: 248px"
        />
      </div>
      <div class="filter-field">
        <label class="filter-label">服务商：</label>
        <AnimalSelect
          v-model="providerModel"
          class="filter-select"
          placeholder="全部服务商"
          :options="providerOptions"
        />
      </div>
      <div class="filter-field">
        <label class="filter-label">费用归属：</label>
        <AnimalSelect
          v-model="ownerModel"
          class="filter-select"
          placeholder="全部归属"
          :options="ownerOptions"
        />
      </div>
      <div class="filter-field">
        <label class="filter-label">任务编号：</label>
        <Input
          v-model="filters.task_id"
          class="filter-input"
          placeholder="按 task_id 精确筛选"
          allow-clear
          @keyup.enter="handleQuery"
        />
      </div>
      <div class="filter-field">
        <label class="filter-label">账户编号：</label>
        <Input
          v-model="filters.account_id"
          class="filter-input"
          placeholder="按 account_id 筛选"
          allow-clear
          @keyup.enter="handleQuery"
        />
      </div>
      <Button type="primary" size="small" @click="handleQuery">
        <SystemIco name="search" :size="13" />
        查询
      </Button>
      <Button type="default" size="small" @click="handleReset">重置</Button>
    </div>

    <!-- 今日配额状态条 -->
    <section v-if="dailyLimits?.limits" class="lead-daily-strip">
      <div class="lead-daily-strip__head">
        <AnimalTag :type="dailyLimits.allowed ? 'success' : 'danger'" dot>
          {{ dailyLimits.allowed ? "今日预算正常" : "已触发今日上限" }}
        </AnimalTag>
        <span class="lead-daily-strip__sub">
          归属：{{ getOwnerLabel(dailyLimits.owner_type) }} · 日期：{{ dailyLimits.usage_date || "-" }}
        </span>
        <span v-if="dailyLimits.reason" class="lead-daily-strip__err">{{ dailyLimits.reason }}</span>
      </div>
      <div class="lead-daily-strip__nums cell-mono">
        <span>
          搜索 {{ formatNumber(dailyLimits.used?.search_requests ?? 0) }} /
          {{ formatNumber(dailyLimits.limits.daily_search_limit) }}
        </span>
        <span>
          模型请求 {{ formatNumber(dailyLimits.used?.model_requests ?? 0) }} /
          {{ formatNumber(dailyLimits.limits.daily_model_request_limit) }}
        </span>
        <span>
          模型 Tokens {{ formatNumber(dailyLimits.used?.model_tokens ?? 0) }} /
          {{ formatNumber(dailyLimits.limits.daily_model_token_limit) }}
        </span>
      </div>
    </section>

    <!-- 汇总 KPI 卡片 -->
    <section v-loading="loading" class="lead-usage-kpis">
      <div class="lead-usage-kpi">
        <span class="lead-usage-kpi__label">总调用请求数</span>
        <strong class="lead-usage-kpi__value cell-num">
          {{ formatNumber(summaryRequests) }}
        </strong>
        <span class="lead-usage-kpi__hint">
          明细记录 {{ formatNumber(summary?.records_count ?? entries.length) }} 条
        </span>
      </div>

      <div class="lead-usage-kpi">
        <span class="lead-usage-kpi__label">服务商额度消耗</span>
        <strong class="lead-usage-kpi__value cell-num">
          {{ formatProviderCredits(summary?.provider_credits_used, Boolean(summary?.has_unknown_credits)) }}
        </strong>
        <span class="lead-usage-kpi__hint">
          <template v-if="summary?.has_unknown_credits && summary?.known_provider_credits_used != null">
            已知部分合计 {{ summary.known_provider_credits_used }}（含未知项）
          </template>
          <template v-else>
            仅统计服务商明确回传的额度
          </template>
        </span>
      </div>

      <div class="lead-usage-kpi">
        <span class="lead-usage-kpi__label">模型 Token 消耗</span>
        <strong class="lead-usage-kpi__value cell-num">
          {{ formatNumber(summary?.total_tokens ?? 0) }}
        </strong>
        <span class="lead-usage-kpi__hint">
          输入 {{ formatNumber(summary?.input_tokens ?? 0) }} · 输出
          {{ formatNumber(summary?.output_tokens ?? 0) }}
        </span>
      </div>

      <div class="lead-usage-kpi">
        <span class="lead-usage-kpi__label">估算总费用</span>
        <strong class="lead-usage-kpi__value cell-num">
          {{
            formatEstimatedCost(
              summary?.estimated_cost,
              summary?.cost_currency,
              Boolean(summary?.has_unknown_cost)
            )
          }}
        </strong>
        <span class="lead-usage-kpi__hint">
          <template v-if="summary?.pricing_basis">{{ summary.pricing_basis }}</template>
          <template v-else-if="summary?.has_unknown_cost">存在无明确单价或跨币种调用</template>
          <template v-else>以服务商计费口径为准</template>
        </span>
      </div>

      <div class="lead-usage-kpi">
        <span class="lead-usage-kpi__label">单条有效线索成本</span>
        <strong class="lead-usage-kpi__value cell-num">{{ costPerLead.text }}</strong>
        <span class="lead-usage-kpi__hint">{{ costPerLead.hint }}</span>
      </div>

      <div
        class="lead-usage-kpi"
        :class="{ 'lead-usage-kpi--warn': (summary?.unreconciled_count ?? 0) > 0 }"
      >
        <span class="lead-usage-kpi__label">待对账记录 (pending_reconcile)</span>
        <strong class="lead-usage-kpi__value cell-num">
          {{ formatNumber(summary?.unreconciled_count ?? 0) }}
        </strong>
        <span class="lead-usage-kpi__hint">超时未确认调用需以账单对账</span>
      </div>
    </section>

    <!-- 视图切换与表格卡片 -->
    <div class="list-card">
      <div class="list-head">
        <div>
          <div class="list-title">消耗账本明细与多维汇总</div>
          <div class="list-sub">
            支持按调用明细、服务商、费用归属、任务与账户多维核查消耗与待对账状态。
          </div>
        </div>
        <div class="lead-view-tabs" role="tablist">
          <button
            v-for="tab in viewTabs"
            :key="tab.key"
            type="button"
            role="tab"
            class="lead-view-tab"
            :class="{ 'lead-view-tab--active': activeTab === tab.key }"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <!-- 1. 明细流水表 -->
      <div v-if="activeTab === 'entries'" v-loading="loading" class="tbl-wrap lead-tbl-scroll">
        <table class="tbl">
          <thead>
            <tr>
              <th style="min-width: 145px">记录时间</th>
              <th style="text-align: left; min-width: 160px">任务 / 解析编号</th>
              <th style="min-width: 135px">服务商 / 模型</th>
              <th style="min-width: 135px">费用归属 / 账户</th>
              <th style="min-width: 90px">阶段</th>
              <th style="min-width: 80px">请求数</th>
              <th style="min-width: 100px">服务商额度</th>
              <th style="min-width: 135px">输入 / 输出 Token</th>
              <th style="min-width: 85px">耗时</th>
              <th style="min-width: 120px">估算费用</th>
              <th style="min-width: 145px">状态 / 对账</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in entries" :key="entry.usage_id">
              <td class="cell-mono">
                {{ formatDateTime(entry.recorded_at || entry.created_at || undefined) }}
              </td>
              <td class="tbl-name-cell">
                <div v-if="entry.task_id">
                  <span
                    class="lead-task-link cell-mono"
                    @click="
                      router.push({
                        path: '/lead-acquisition/tasks',
                        query: { taskId: entry.task_id },
                      })
                    "
                  >
                    {{ entry.task_id }}
                  </span>
                </div>
                <div v-if="entry.parse_id" class="lead-sub-cell cell-mono">
                  parse: {{ entry.parse_id }}
                </div>
                <div v-if="!entry.task_id && !entry.parse_id" class="cell-empty">-</div>
              </td>
              <td>
                <AnimalTag type="primary">{{ getProviderLabel(entry.provider) }}</AnimalTag>
                <div v-if="entry.model" class="lead-sub-cell cell-mono">{{ entry.model }}</div>
              </td>
              <td>
                <AnimalTag :type="getOwnerTagType(entry.owner_type)">
                  {{ getOwnerLabel(entry.owner_type) }}
                </AnimalTag>
                <div v-if="entry.account_id" class="lead-sub-cell cell-mono">
                  {{ entry.account_id }}
                  <span v-if="entry.key_version != null">· v{{ entry.key_version }}</span>
                </div>
              </td>
              <td class="cell-mono">{{ entry.stage || "-" }}</td>
              <td class="cell-num">{{ entry.request_count }}</td>
              <td class="cell-mono">{{ formatProviderCredits(entry.provider_credits_used) }}</td>
              <td class="cell-mono">
                {{ formatNumber(entry.input_tokens) }} / {{ formatNumber(entry.output_tokens) }}
              </td>
              <td class="cell-mono">
                {{ entry.latency_ms != null ? `${entry.latency_ms} ms` : "-" }}
              </td>
              <td>
                <div class="cell-mono">
                  {{ formatEstimatedCost(entry.estimated_cost, entry.cost_currency) }}
                </div>
                <div v-if="entry.pricing_basis" class="lead-sub-cell">
                  {{ entry.pricing_basis }}
                </div>
              </td>
              <td>
                <div class="lead-status-stack">
                  <AnimalTag :type="usageStatusTagType(entry.status)">
                    {{ usageStatusLabel(entry.status) }}
                  </AnimalTag>
                  <AnimalTag
                    v-if="
                      entry.reconciliation_status === 'pending_reconcile' ||
                      entry.status === 'timeout_unreconciled'
                    "
                    type="warning"
                    dot
                  >
                    pending_reconcile
                  </AnimalTag>
                </div>
              </td>
            </tr>
            <tr v-if="!loading && entries.length === 0" class="empty-row">
              <td colspan="11">当前筛选条件下暂无用量流水记录</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 2. 多维分组汇总表 -->
      <div v-else v-loading="loading" class="tbl-wrap lead-tbl-scroll">
        <table class="tbl">
          <thead>
            <tr>
              <th style="text-align: left">{{ groupColumnTitle }}</th>
              <th>记录数</th>
              <th>请求数</th>
              <th>服务商额度</th>
              <th>输入 / 输出 Token</th>
              <th>估算费用</th>
              <th>单条线索成本</th>
              <th>待对账</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="group in groupedRows" :key="group.key">
              <td class="tbl-name-cell cell-mono">{{ group.label }}</td>
              <td class="cell-num">{{ formatNumber(group.data.records_count ?? 0) }}</td>
              <td class="cell-num">
                {{ formatNumber(group.data.request_count ?? group.data.total_requests ?? 0) }}
              </td>
              <td class="cell-mono">
                {{
                  formatProviderCredits(
                    group.data.provider_credits_used,
                    Boolean(group.data.has_unknown_credits)
                  )
                }}
              </td>
              <td class="cell-mono">
                {{ formatNumber(group.data.input_tokens ?? 0) }} /
                {{ formatNumber(group.data.output_tokens ?? 0) }}
              </td>
              <td class="cell-mono">
                {{
                  formatEstimatedCost(
                    group.data.estimated_cost,
                    group.data.cost_currency,
                    Boolean(group.data.has_unknown_cost)
                  )
                }}
              </td>
              <td class="cell-mono">{{ formatCostPerLead(group.data).text }}</td>
              <td>
                <AnimalTag
                  v-if="(group.data.unreconciled_count ?? 0) > 0"
                  type="warning"
                  dot
                >
                  {{ group.data.unreconciled_count }} 条待对账
                </AnimalTag>
                <span v-else class="cell-empty">0</span>
              </td>
            </tr>
            <tr v-if="!loading && groupedRows.length === 0" class="empty-row">
              <td colspan="8">暂无分组汇总数据</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { Button, Input } from "animal-island-vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import AnimalDatePicker from "@/components/AnimalDatePicker/index.vue";
import AnimalTag, { type AnimalTagType } from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { formatDateTime, formatNumber } from "@/utils/format";
import {
  ACCOUNT_PROVIDER_LABELS,
  formatCostPerLead,
  formatEstimatedCost,
  formatProviderCredits,
  getOwnerLabel,
  getOwnerTagType,
  getProviderLabel,
} from "@/utils/radarAdmin";
import type {
  LeadRadarAccountOwner,
  LeadRadarAccountProvider,
  RadarUsageAggregate,
  RadarUsageQueryParams,
  RadarUsageReport,
} from "@/types/api/radar-admin";

defineOptions({ name: "lead-acquisition-usage" });

type UsageViewTab = "entries" | "by_provider" | "by_owner" | "by_task" | "by_account";

const router = useRouter();

const loading = ref(false);
const report = ref<RadarUsageReport | null>(null);
const dateRange = ref<[string, string] | null>(null);
const activeTab = ref<UsageViewTab>("entries");

const filters = reactive<RadarUsageQueryParams>({
  provider: "",
  owner_type: "",
  task_id: "",
  account_id: "",
  limit: 200,
});

const viewTabs: Array<{ key: UsageViewTab; label: string }> = [
  { key: "entries", label: "调用明细" },
  { key: "by_provider", label: "按服务商" },
  { key: "by_owner", label: "按费用归属" },
  { key: "by_task", label: "按任务" },
  { key: "by_account", label: "按账户" },
];

const providerOptions = [
  { key: "", label: "全部服务商" },
  ...Object.entries(ACCOUNT_PROVIDER_LABELS).map(([key, label]) => ({ key, label })),
];

const ownerOptions = [
  { key: "", label: "全部归属" },
  { key: "personal", label: "个人账户" },
  { key: "company", label: "公司账户" },
];

const providerModel = computed<string>({
  get: () => filters.provider || "",
  set: (v) => {
    filters.provider = (v || "") as LeadRadarAccountProvider | "";
  },
});

const ownerModel = computed<string>({
  get: () => filters.owner_type || "",
  set: (v) => {
    filters.owner_type = (v || "") as LeadRadarAccountOwner | "";
  },
});

const summary = computed<RadarUsageAggregate | null>(() => report.value?.summary ?? null);
const dailyLimits = computed(() => report.value?.daily_limits ?? null);
const entries = computed(() => report.value?.entries ?? []);

const summaryRequests = computed<number>(
  () => summary.value?.request_count ?? summary.value?.total_requests ?? 0
);

const costPerLead = computed(() => formatCostPerLead(summary.value));

const groupColumnTitle = computed(() => {
  switch (activeTab.value) {
    case "by_provider":
      return "服务商";
    case "by_owner":
      return "费用归属";
    case "by_task":
      return "任务编号";
    case "by_account":
      return "账户编号";
    default:
      return "分组";
  }
});

const groupedRows = computed(() => {
  const r = report.value;
  if (!r || activeTab.value === "entries") return [];
  const dict = r[activeTab.value] || {};
  return Object.entries(dict).map(([key, data]) => {
    let label = key;
    if (activeTab.value === "by_provider") label = getProviderLabel(key);
    if (activeTab.value === "by_owner") label = getOwnerLabel(key);
    return { key, label, data };
  });
});

function usageStatusTagType(status: string): AnimalTagType {
  if (status === "ok") return "success";
  if (status === "timeout_unreconciled") return "warning";
  return "danger";
}

function usageStatusLabel(status: string): string {
  if (status === "ok") return "成功";
  if (status === "timeout_unreconciled") return "超时待对账";
  if (status === "failed") return "失败";
  return status;
}

async function fetchUsage(): Promise<void> {
  loading.value = true;
  try {
    const params: RadarUsageQueryParams = {
      ...filters,
      from: dateRange.value?.[0] || undefined,
      to: dateRange.value?.[1] || undefined,
    };
    report.value = await RadarAdminAPI.getUsage(params);
  } catch {
    report.value = null;
  } finally {
    loading.value = false;
  }
}

function handleQuery(): void {
  fetchUsage();
}

function handleReset(): void {
  dateRange.value = null;
  filters.provider = "";
  filters.owner_type = "";
  filters.task_id = "";
  filters.account_id = "";
  fetchUsage();
}

onMounted(() => {
  fetchUsage();
});
</script>

<style scoped lang="scss">
.lead-daily-strip {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-top: 16px;
  padding: 12px 18px;
  background: var(--ai-paper);
  border: 2px solid var(--ai-border);
  border-radius: 18px;
}

.lead-daily-strip__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.lead-daily-strip__sub {
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-daily-strip__err {
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-red);
}

.lead-daily-strip__nums {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 18px;
  font-size: 12px;
  color: var(--ai-text);
}

.lead-usage-kpis {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-top: 16px;
}

.lead-usage-kpi {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 16px 18px;
  background: var(--ai-paper);
  border: 2px solid var(--ai-border);
  border-radius: 20px;
  box-shadow: 0 3px 0 0 color-mix(in srgb, var(--ai-shadow-color) 24%, transparent);
}

.lead-usage-kpi--warn {
  background: color-mix(in srgb, var(--ai-warning) 16%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-warning) 65%, transparent);
}

.lead-usage-kpi__label {
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.lead-usage-kpi__value {
  font-size: 22px;
  color: var(--ai-text);
}

.lead-usage-kpi__hint {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ai-text-2);
}

.lead-view-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lead-view-tab {
  padding: 6px 14px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ai-text-2);
  background: var(--ai-bg-card);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.18s ease;

  &:hover {
    color: var(--ai-text);
    border-color: var(--ai-primary);
  }
}

.lead-view-tab--active {
  color: #ffffff;
  background: var(--ai-primary);
  border-color: var(--ai-primary-active);
}

.lead-tbl-scroll {
  overflow-x: auto;
}

.lead-task-link {
  color: var(--ai-primary-active);
  font-weight: 700;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}

.lead-sub-cell {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--ai-text-2);
}

.lead-status-stack {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

@media (max-width: 1024px) {
  .lead-usage-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .lead-usage-kpis {
    grid-template-columns: 1fr;
  }
}
</style>
