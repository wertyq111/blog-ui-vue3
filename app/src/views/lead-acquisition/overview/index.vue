<!-- 智能获客概览 -->
<template>
  <div class="page-card lead-overview-page">
    <div class="lead-overview-head">
      <div class="page-head">
        <div class="page-eyebrow">INTELLIGENT LEAD ACQUISITION</div>
        <h1 class="page-title">获客概览</h1>
        <p class="page-desc">
          汇总今日有效新增企业、待核实候选池、任务调度进展、服务商消耗与 113 远端执行服务运行状态。
        </p>
      </div>

      <div class="lead-overview-head__actions">
        <Button
          v-hasPerm="'radar:task'"
          type="primary"
          size="small"
          @click="router.push('/lead-acquisition/create')"
        >
          <SystemIco name="plus" :size="13" />
          发起获客任务
        </Button>
        <Button type="default" size="small" :loading="loading" @click="loadAll">
          <SystemIco name="refresh" :size="13" />
          刷新数据
        </Button>
      </div>
    </div>

    <!-- 113 服务健康 + 固定推理模型 + 当前费用归属状态条 -->
    <section v-loading="loading" class="lead-status-strip">
      <div class="lead-status-pill-group">
        <div class="lead-status-chip">
          <span class="lead-status-chip__label">113 执行服务</span>
          <AnimalTag :type="serviceHealthy ? 'success' : 'danger'" dot>
            {{ serviceHealthy ? "运行正常" : "服务异常 / 不可达" }}
          </AnimalTag>
          <span v-if="overview?.service_health?.worker_running" class="lead-status-chip__sub">
            Worker 在线 · 并发 {{ overview.service_health.worker_concurrency ?? 1 }}
          </span>
          <span v-else-if="overview?.service_health?.error" class="lead-status-chip__err">
            {{ overview.service_health.error }}
          </span>
        </div>

        <div class="lead-status-chip">
          <span class="lead-status-chip__label">固定只读模型</span>
          <AnimalTag type="primary">{{ fixedAiModel }}</AnimalTag>
          <span class="lead-status-chip__sub">禁止切换 / 禁止静默降级</span>
        </div>

        <div class="lead-status-chip">
          <span class="lead-status-chip__label">当前费用归属</span>
          <AnimalTag :type="getOwnerTagType(activeOwner)" dot>
            {{ getOwnerLabel(activeOwner) }}
          </AnimalTag>
          <span v-if="overview?.date" class="lead-status-chip__sub">
            统计日（北京时间）：{{ overview.date }}
          </span>
        </div>
      </div>

      <!-- 今日配额使用概览 -->
      <div v-if="todayUsageLimits" class="lead-quota-row">
        <div class="lead-quota-item">
          <span class="lead-quota-item__name">今日搜索配额</span>
          <span class="lead-quota-item__val cell-mono">
            {{ formatNumber(todayUsageUsed.search_requests) }} /
            {{ formatNumber(todayUsageLimits.daily_search_limit) }}
          </span>
          <div class="lead-bar-track">
            <div
              class="lead-bar-fill lead-bar-fill--teal"
              :style="{ width: `${quotaPercent(todayUsageUsed.search_requests, todayUsageLimits.daily_search_limit)}%` }"
            />
          </div>
        </div>

        <div class="lead-quota-item">
          <span class="lead-quota-item__name">今日模型请求</span>
          <span class="lead-quota-item__val cell-mono">
            {{ formatNumber(todayUsageUsed.model_requests) }} /
            {{ formatNumber(todayUsageLimits.daily_model_request_limit) }}
          </span>
          <div class="lead-bar-track">
            <div
              class="lead-bar-fill lead-bar-fill--leaf"
              :style="{ width: `${quotaPercent(todayUsageUsed.model_requests, todayUsageLimits.daily_model_request_limit)}%` }"
            />
          </div>
        </div>

        <div class="lead-quota-item">
          <span class="lead-quota-item__name">今日模型 Tokens</span>
          <span class="lead-quota-item__val cell-mono">
            {{ formatNumber(todayUsageUsed.model_tokens) }} /
            {{ formatNumber(todayUsageLimits.daily_model_token_limit) }}
          </span>
          <div class="lead-bar-track">
            <div
              class="lead-bar-fill lead-bar-fill--info"
              :style="{ width: `${quotaPercent(todayUsageUsed.model_tokens, todayUsageLimits.daily_model_token_limit)}%` }"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- 核心 KPI 卡片 -->
    <section class="lead-kpi-grid">
      <div class="lead-kpi-card lead-kpi-card--teal" @click="router.push('/lead-acquisition/radar')">
        <div class="lead-kpi-card__icon">
          <AnimalMenuIcon name="radar-leaf-badge" :size="28" />
        </div>
        <div class="lead-kpi-card__body">
          <div class="lead-kpi-card__label">今日有效新增</div>
          <div class="lead-kpi-card__value cell-num">{{ formatNumber(kpis.today_effective_new) }}</div>
          <div class="lead-kpi-card__hint">正式池总计 {{ formatNumber(kpis.total_companies) }} 家</div>
        </div>
      </div>

      <div class="lead-kpi-card lead-kpi-card--leaf" @click="router.push('/lead-acquisition/radar')">
        <div class="lead-kpi-card__icon">
          <AnimalMenuIcon name="radar-phone" :size="28" />
        </div>
        <div class="lead-kpi-card__body">
          <div class="lead-kpi-card__label">可联系企业</div>
          <div class="lead-kpi-card__value cell-num">{{ formatNumber(kpis.contactable_count) }}</div>
          <div class="lead-kpi-card__hint">非暂缓可直拨线索</div>
        </div>
      </div>

      <div
        class="lead-kpi-card lead-kpi-card--warn"
        @click="router.push({ path: '/lead-acquisition/radar', query: { drawer: 'pending' } })"
      >
        <div class="lead-kpi-card__icon">
          <AnimalMenuIcon name="radar-loupe-card" :size="28" />
        </div>
        <div class="lead-kpi-card__body">
          <div class="lead-kpi-card__label">待核实企业</div>
          <div class="lead-kpi-card__value cell-num">{{ formatNumber(kpis.pending_count) }}</div>
          <div class="lead-kpi-card__hint">点击直达待核实候选池</div>
        </div>
      </div>

      <div class="lead-kpi-card lead-kpi-card--info" @click="router.push('/lead-acquisition/tasks')">
        <div class="lead-kpi-card__icon">
          <AnimalMenuIcon name="menu-lead-tasks" :size="28" />
        </div>
        <div class="lead-kpi-card__body">
          <div class="lead-kpi-card__label">活跃任务数</div>
          <div class="lead-kpi-card__value cell-num">{{ formatNumber(kpis.active_tasks_count) }}</div>
          <div class="lead-kpi-card__hint">累计任务 {{ formatNumber(kpis.total_tasks_count) }} 个</div>
        </div>
      </div>

      <div class="lead-kpi-card lead-kpi-card--gold" @click="router.push('/lead-acquisition/usage')">
        <div class="lead-kpi-card__icon">
          <AnimalMenuIcon name="menu-lead-usage" :size="28" />
        </div>
        <div class="lead-kpi-card__body">
          <div class="lead-kpi-card__label">今日搜索 / 模型消耗</div>
          <div class="lead-kpi-card__value cell-num">
            {{ formatNumber(kpis.today_search_usage) }}
            <span class="lead-kpi-card__unit">次搜索</span>
          </div>
          <div class="lead-kpi-card__hint">
            模型 {{ formatNumber(kpis.today_model_requests) }} 次 ·
            {{ formatNumber(kpis.today_model_tokens) }} tokens
          </div>
        </div>
      </div>
    </section>

    <!-- 快捷导航条 -->
    <section class="lead-quick-nav">
      <button
        v-hasPerm="'radar:task'"
        type="button"
        class="lead-quick-btn"
        @click="router.push('/lead-acquisition/create')"
      >
        <AnimalMenuIcon name="menu-lead-create" :size="20" />
        <span>自然语言发起获客</span>
      </button>
      <button type="button" class="lead-quick-btn" @click="router.push('/lead-acquisition/tasks')">
        <AnimalMenuIcon name="menu-lead-tasks" :size="20" />
        <span>任务中心</span>
      </button>
      <button type="button" class="lead-quick-btn" @click="router.push('/lead-acquisition/radar')">
        <AnimalMenuIcon name="menu-lead-radar" :size="20" />
        <span>获客雷达企业池</span>
      </button>
      <button
        v-hasPerm="'radar:usage'"
        type="button"
        class="lead-quick-btn"
        @click="router.push('/lead-acquisition/usage')"
      >
        <AnimalMenuIcon name="menu-lead-usage" :size="20" />
        <span>用量与成本账本</span>
      </button>
      <button
        v-hasPerm="'radar:keys'"
        type="button"
        class="lead-quick-btn"
        @click="router.push('/lead-acquisition/accounts')"
      >
        <AnimalMenuIcon name="menu-lead-accounts" :size="20" />
        <span>API 密钥与计费切换</span>
      </button>
      <button
        v-hasPerm="'radar:settings'"
        type="button"
        class="lead-quick-btn"
        @click="router.push('/lead-acquisition/settings')"
      >
        <AnimalMenuIcon name="menu-lead-settings" :size="20" />
        <span>获客设置与审计</span>
      </button>
    </section>

    <!-- 最近任务列表 -->
    <div class="list-card">
      <div class="list-head">
        <div>
          <div class="list-title">最近获客任务</div>
          <div class="list-sub">展示最新 8 条任务进度；严格区分业务状态与同步状态、有效新增与已发现数。</div>
        </div>
        <Button type="default" size="small" @click="router.push('/lead-acquisition/tasks')">
          查看全部任务
        </Button>
      </div>

      <div v-loading="tasksLoading" class="tbl-wrap lead-tbl-scroll">
        <table class="tbl">
          <thead>
            <tr>
              <th style="text-align: left">任务编号 / 模式</th>
              <th>有效新增 / 目标</th>
              <th>已发现 / 待核实</th>
              <th>业务状态</th>
              <th>同步状态</th>
              <th>归属 / 决策</th>
              <th>搜索预算</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="task in recentTasks" :key="task.taskId">
              <td class="tbl-name-cell">
                <div class="lead-task-id cell-mono">{{ task.taskId }}</div>
                <div class="lead-task-sub">
                  {{ getModeLabel(task.mode) }}
                  <span v-if="task.ownerFrozen" class="lead-frozen-note">· 归属已冻结</span>
                </div>
              </td>
              <td>
                <div class="lead-prog-cell">
                  <span class="cell-num">{{ task.effectiveNewCount }} / {{ task.targetCount }}</span>
                  <div class="lead-mini-track">
                    <div
                      class="lead-mini-fill"
                      :style="{ width: `${calcProgressPercent(task.effectiveNewCount, task.targetCount)}%` }"
                    />
                  </div>
                </div>
              </td>
              <td class="cell-mono">
                {{ task.discoveredCount }} / {{ task.pendingCount }}
              </td>
              <td>
                <AnimalTag :type="getTaskStatusMeta(task.status).tagType" dot>
                  {{ getTaskStatusMeta(task.status).label }}
                </AnimalTag>
              </td>
              <td>
                <AnimalTag :type="getSyncStatusMeta(task.syncStatus).tagType">
                  {{ getSyncStatusMeta(task.syncStatus).label }}
                </AnimalTag>
              </td>
              <td>
                <div class="lead-dual-tags">
                  <AnimalTag :type="getOwnerTagType(task.accountOwner)">
                    {{ getOwnerLabel(task.accountOwner) }}
                  </AnimalTag>
                  <span class="lead-sub-meta">{{ getDecisionModeLabel(task.decisionMode) }}</span>
                </div>
              </td>
              <td class="cell-mono">{{ task.budgetUsed }} / {{ task.budgetLimit || "-" }}</td>
              <td class="cell-mono">{{ formatDateTime(task.createdAt || undefined) }}</td>
              <td>
                <span class="tbl-actions">
                  <span
                    class="action-link act-edit"
                    @click="router.push({ path: '/lead-acquisition/tasks', query: { taskId: task.taskId } })"
                  >
                    详情
                  </span>
                  <span
                    v-if="task.batchKey"
                    class="action-link act-assign"
                    @click="
                      router.push({
                        path: '/lead-acquisition/radar',
                        query: { batch: task.batchKey },
                      })
                    "
                  >
                    批次雷达
                  </span>
                </span>
              </td>
            </tr>
            <tr v-if="!tasksLoading && recentTasks.length === 0" class="empty-row">
              <td colspan="9">暂无获客任务，点击右上角「发起获客任务」开始首轮获客</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onActivated, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { Button } from "animal-island-vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import AnimalTag from "@/components/AnimalTag/index.vue";
import AnimalMenuIcon from "@/components/AnimalMenuIcon/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { formatDateTime, formatNumber } from "@/utils/format";
import {
  calcProgressPercent,
  FIXED_AI_MODEL_DEFAULT,
  getDecisionModeLabel,
  getModeLabel,
  getOwnerLabel,
  getOwnerTagType,
  getSyncStatusMeta,
  getTaskStatusMeta,
} from "@/utils/radarAdmin";
import type {
  LeadRadarTaskItem,
  RadarAdminOverview,
  RadarOverviewKpis,
} from "@/types/api/radar-admin";

defineOptions({ name: "lead-acquisition-overview" });

const router = useRouter();

const loading = ref(false);
const tasksLoading = ref(false);
const overview = ref<RadarAdminOverview | null>(null);
const recentTasks = ref<LeadRadarTaskItem[]>([]);

const EMPTY_KPIS: RadarOverviewKpis = {
  today_effective_new: 0,
  total_companies: 0,
  contactable_count: 0,
  pending_count: 0,
  active_tasks_count: 0,
  total_tasks_count: 0,
  today_search_usage: 0,
  today_model_requests: 0,
  today_model_tokens: 0,
};

const kpis = computed<RadarOverviewKpis>(() => overview.value?.kpis ?? EMPTY_KPIS);

const serviceHealthy = computed<boolean>(() => overview.value?.service_health?.status === "ok");

const fixedAiModel = computed<string>(
  () =>
    overview.value?.fixed_ai_model ||
    overview.value?.service_health?.fixed_ai_model ||
    FIXED_AI_MODEL_DEFAULT
);

const activeOwner = computed<string | null>(() => overview.value?.billing?.active_owner ?? null);

const todayUsageLimits = computed(() => overview.value?.billing?.today_usage?.limits ?? null);

const todayUsageUsed = computed(
  () =>
    overview.value?.billing?.today_usage?.used ?? {
      search_requests: kpis.value.today_search_usage,
      model_requests: kpis.value.today_model_requests,
      model_tokens: kpis.value.today_model_tokens,
    }
);

function quotaPercent(used: number, limit: number): number {
  if (!limit || limit <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((Math.max(0, used) / limit) * 100)));
}

async function fetchOverview(): Promise<void> {
  loading.value = true;
  try {
    overview.value = await RadarAdminAPI.getOverview();
  } catch {
    // 全局拦截器已提示错误
  } finally {
    loading.value = false;
  }
}

async function fetchRecentTasks(): Promise<void> {
  tasksLoading.value = true;
  try {
    const page = await RadarAdminAPI.getTaskPage({ pageNum: 1, pageSize: 8 }, true);
    recentTasks.value = page.list;
  } catch {
    recentTasks.value = [];
  } finally {
    tasksLoading.value = false;
  }
}

async function loadAll(): Promise<void> {
  await Promise.all([fetchOverview(), fetchRecentTasks()]);
}

onMounted(() => {
  loadAll();
});

onActivated(() => {
  loadAll();
});
</script>

<style scoped lang="scss">
.lead-overview-head {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px 20px;
}

.lead-overview-head__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding-top: 6px;
}

.lead-status-strip {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 20px;
  background: var(--ai-paper);
  border: 2px solid var(--ai-border);
  border-radius: 22px;
  box-shadow: 0 3px 0 0 color-mix(in srgb, var(--ai-leaf-d) 8%, transparent);
}

.lead-status-pill-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
}

.lead-status-chip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.lead-status-chip__label {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.lead-status-chip__sub {
  font-size: 12px;
  font-weight: 600;
  color: var(--ai-text-2);
}

.lead-status-chip__err {
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-red);
}

.lead-quota-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  padding-top: 12px;
  border-top: 1.5px dashed var(--ai-border);
}

.lead-quota-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lead-quota-item__name {
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-quota-item__val {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text);
}

.lead-bar-track {
  height: 8px;
  overflow: hidden;
  background: var(--ai-bg-2);
  border-radius: 999px;
}

.lead-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.35s ease;
}

.lead-bar-fill--teal {
  background: var(--ai-primary);
}

.lead-bar-fill--leaf {
  background: var(--ai-leaf);
}

.lead-bar-fill--info {
  background: var(--ai-info);
}

.lead-kpi-grid {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 14px;
  margin-top: 16px;
}

.lead-kpi-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--ai-paper);
  border: 2px solid var(--ai-border);
  border-radius: 22px;
  box-shadow: 0 4px 0 0 color-mix(in srgb, var(--ai-shadow-color) 28%, transparent);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease;

  &:hover {
    transform: translateY(-2px);
    border-color: var(--ai-primary);
  }
}

.lead-kpi-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  background: var(--ai-bg-card);
  border: 1.5px solid var(--ai-border);
  border-radius: 16px;
}

.lead-kpi-card--teal .lead-kpi-card__icon {
  background: var(--ai-primary-bg);
}

.lead-kpi-card--leaf .lead-kpi-card__icon {
  background: var(--ai-leaf-l);
}

.lead-kpi-card--warn .lead-kpi-card__icon {
  background: color-mix(in srgb, var(--ai-warning) 28%, #ffffff);
}

.lead-kpi-card--info .lead-kpi-card__icon {
  background: color-mix(in srgb, var(--ai-info) 16%, #ffffff);
}

.lead-kpi-card--gold .lead-kpi-card__icon {
  background: color-mix(in srgb, var(--ai-warning) 24%, #ffffff);
}

.lead-kpi-card__body {
  min-width: 0;
}

.lead-kpi-card__label {
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.lead-kpi-card__value {
  margin-top: 2px;
  font-size: 24px;
  line-height: 1.2;
  color: var(--ai-text);
}

.lead-kpi-card__unit {
  font-family: "M PLUS Rounded 1c", sans-serif;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-kpi-card__hint {
  margin-top: 4px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ai-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lead-quick-nav {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.lead-quick-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--ai-paper);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 color-mix(in srgb, var(--ai-shadow-color) 25%, transparent);
  cursor: pointer;
  transition:
    transform 0.18s ease,
    border-color 0.18s ease,
    background-color 0.18s ease;

  &:hover {
    transform: translateY(-1px);
    border-color: var(--ai-primary);
    background: var(--ai-primary-bg);
  }
}

.lead-tbl-scroll {
  overflow-x: auto;
}

.lead-task-id {
  font-weight: 800;
  color: var(--ai-text);
}

.lead-task-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--ai-text-2);
}

.lead-frozen-note {
  color: var(--ai-red);
  font-weight: 700;
}

.lead-prog-cell {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 90px;
}

.lead-mini-track {
  width: 84px;
  height: 6px;
  overflow: hidden;
  background: var(--ai-bg-2);
  border-radius: 999px;
}

.lead-mini-fill {
  height: 100%;
  background: var(--ai-primary);
  border-radius: 999px;
}

.lead-dual-tags {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}

.lead-sub-meta {
  font-size: 11.5px;
  color: var(--ai-text-2);
}

@media (max-width: 1280px) {
  .lead-kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .lead-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lead-quota-row {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .lead-kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
