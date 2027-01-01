<!-- 智能获客任务中心 -->
<template>
  <div class="page-card lead-tasks-page">
    <div class="page-head">
      <div class="page-eyebrow">INTELLIGENT LEAD ACQUISITION</div>
      <h1 class="page-title">任务中心</h1>
      <p class="page-desc">
        实时追踪 113 远端获客任务执行进度与分片同步状态；严格区分有效新增、已发现与待核实指标。
      </p>
    </div>

    <div class="filter-bar" style="z-index: 10">
      <div class="filter-field">
        <label class="filter-label">业务状态：</label>
        <AnimalSelect
          v-model="statusModel"
          class="filter-select"
          placeholder="全部状态"
          :options="statusOptions"
        />
      </div>
      <div class="filter-field">
        <label class="filter-label">获客模式：</label>
        <AnimalSelect
          v-model="modeModel"
          class="filter-select"
          placeholder="全部模式"
          :options="modeOptions"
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
        <label class="filter-label">决策模式：</label>
        <AnimalSelect
          v-model="decisionModel"
          class="filter-select"
          placeholder="全部决策"
          :options="decisionOptions"
        />
      </div>
      <div class="filter-field">
        <label class="filter-label">关键词：</label>
        <Input
          v-model="queryParams.keyword"
          class="filter-input"
          placeholder="任务编号 / 批次号 / 运行号"
          allow-clear
          @keyup.enter="handleQuery"
        />
      </div>
      <Button type="primary" size="small" @click="handleQuery">
        <SystemIco name="search" :size="13" />
        查询
      </Button>
      <Button type="default" size="small" @click="handleResetQuery">重置</Button>
    </div>

    <div class="list-card">
      <div class="list-head">
        <div>
          <div class="list-title">获客任务列表</div>
          <div class="list-sub">
            仅在存在未终结活跃任务且当前页面可见时每 4 秒自动轮询；切离页面或全部结束立即停止轮询。
          </div>
        </div>
        <AnimalTag :type="pollStatusTag.type" dot>{{ pollStatusTag.text }}</AnimalTag>
      </div>

      <div class="toolbar">
        <Button
          v-hasPerm="'radar:task'"
          type="primary"
          size="small"
          @click="router.push('/lead-acquisition/create')"
        >
          <SystemIco name="plus" :size="13" />
          发起新获客
        </Button>
        <div class="toolbar-spacer" />
        <div class="tool-group">
          <Button
            class="btn-icon"
            type="default"
            size="small"
            title="立即刷新"
            @click="handleManualRefresh"
          >
            <SystemIco name="refresh" :size="14" />
          </Button>
        </div>
      </div>

      <div v-loading="loading" class="tbl-wrap lead-tbl-scroll">
        <table class="tbl">
          <thead>
            <tr>
              <th style="text-align: left; min-width: 185px">任务编号 / 模式</th>
              <th style="min-width: 145px">有效新增 / 目标</th>
              <th style="min-width: 155px">已发现 / 去重 / 待核实</th>
              <th style="min-width: 105px">业务状态</th>
              <th style="min-width: 120px">同步状态</th>
              <th style="min-width: 125px">归属 / 决策</th>
              <th style="min-width: 105px">搜索预算</th>
              <th style="min-width: 150px">创建时间</th>
              <th style="min-width: 210px">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in taskList" :key="row.taskId">
              <td class="tbl-name-cell">
                <div class="lead-task-id cell-mono" @click="openDetail(row.taskId)">
                  {{ row.taskId }}
                </div>
                <div class="lead-task-meta">
                  <span>{{ getModeLabel(row.mode) }}</span>
                  <span v-if="row.currentStage" class="cell-mono">· {{ row.currentStage }}</span>
                  <span v-if="row.ownerFrozen" class="lead-frozen-tag">· 已冻结</span>
                </div>
              </td>
              <td>
                <div v-if="row.mode === 'pending_review'" class="cell-num">
                  复核 {{ row.verifiedCount }} 家 · 转正 {{ row.effectiveNewCount }} 家
                </div>
                <div v-else-if="row.mode === 'snapshot_replay'" class="cell-num">
                  回放 {{ row.verifiedCount }} 家 · 不入库
                </div>
                <div v-else class="lead-progress-wrap">
                  <div class="lead-progress-num">
                    <span class="cell-num">{{ row.effectiveNewCount }} / {{ row.targetCount }}</span>
                    <span class="lead-progress-pct">
                      {{ calcProgressPercent(row.effectiveNewCount, row.targetCount) }}%
                    </span>
                  </div>
                  <div class="lead-progress-bar">
                    <div
                      class="lead-progress-bar__fill"
                      :style="{ width: `${calcProgressPercent(row.effectiveNewCount, row.targetCount)}%` }"
                    />
                  </div>
                </div>
              </td>
              <td>
                <div class="lead-funnel-cell">
                  <span>已发现 <b class="cell-mono">{{ row.discoveredCount }}</b></span>
                  <span>去重 <b class="cell-mono">{{ row.historyDuplicateCount }}</b></span>
                  <span>待核实 <b class="cell-mono">{{ row.pendingCount }}</b></span>
                </div>
              </td>
              <td>
                <AnimalTag :type="getTaskStatusMeta(row.status).tagType" dot>
                  {{ getTaskStatusMeta(row.status).label }}
                </AnimalTag>
                <div v-if="row.pauseReason" class="lead-row-hint" :title="getPauseReasonText(row.pauseReason)">
                  {{ getPauseReasonText(row.pauseReason) }}
                </div>
              </td>
              <td>
                <AnimalTag :type="getSyncStatusMeta(row.syncStatus).tagType">
                  {{ getSyncStatusMeta(row.syncStatus).label }}
                </AnimalTag>
                <div v-if="row.batchKey" class="lead-row-hint cell-mono" :title="row.batchKey">
                  {{ row.batchKey }}
                </div>
              </td>
              <td>
                <div class="lead-owner-cell">
                  <AnimalTag :type="getOwnerTagType(row.accountOwner)">
                    {{ getOwnerLabel(row.accountOwner) }}
                  </AnimalTag>
                  <span class="lead-row-hint">{{ getDecisionModeLabel(row.decisionMode) }}</span>
                </div>
              </td>
              <td class="cell-mono">{{ row.budgetUsed }} / {{ row.budgetLimit ?? "-" }}</td>
              <td class="cell-mono">{{ formatDateTime(row.createdAt || undefined) }}</td>
              <td>
                <span class="tbl-actions lead-task-actions">
                  <span class="action-link act-edit" @click="openDetail(row.taskId)">详情</span>
                  <span
                    v-if="isTaskRunning(row.status)"
                    v-hasPerm="'radar:control'"
                    class="action-link act-edit"
                    @click="handleRowPause(row)"
                  >
                    暂停
                  </span>
                  <span
                    v-if="row.status === 'paused' && !row.ownerFrozen"
                    v-hasPerm="'radar:control'"
                    class="action-link act-assign"
                    @click="openDetail(row.taskId)"
                  >
                    恢复
                  </span>
                  <span
                    v-if="!isTaskTerminal(row.status)"
                    v-hasPerm="'radar:control'"
                    class="action-link act-del"
                    @click="handleRowCancel(row)"
                  >
                    取消
                  </span>
                  <span
                    v-if="(row.status === 'completed' || row.status === 'partial') && row.syncStatus !== 'synced'"
                    v-hasPerm="'radar:control'"
                    class="action-link act-assign"
                    @click="handleRowSync(row)"
                  >
                    补同步
                  </span>
                  <span
                    v-if="row.reportAvailable"
                    v-hasPerm="'radar:report'"
                    class="action-link act-edit"
                    @click="handleRowReport(row)"
                  >
                    报告
                  </span>
                  <span
                    v-if="row.batchKey"
                    class="action-link act-assign"
                    @click="handleJumpToBatch(row.batchKey)"
                  >
                    雷达批次
                  </span>
                </span>
              </td>
            </tr>
            <tr v-if="!loading && taskList.length === 0" class="empty-row">
              <td colspan="9">暂无符合条件的获客任务</td>
            </tr>
          </tbody>
        </table>
      </div>

      <pagination
        v-if="total > 0"
        v-model:total="total"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        @pagination="fetchList"
      />
    </div>

    <TaskDetailModal
      ref="detailModalRef"
      v-model:visible="detailVisible"
      :task-id="selectedTaskId"
      @updated="handleDetailTaskUpdated"
    />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";
import { useRoute, useRouter } from "vue-router";
import { Button, Input } from "animal-island-vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import AnimalTag, { type AnimalTagType } from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { confirm, message } from "@/utils/feedback";
import { formatDateTime } from "@/utils/format";
import {
  calcProgressPercent,
  getDecisionModeLabel,
  getModeLabel,
  getOwnerLabel,
  getOwnerTagType,
  getPauseReasonText,
  getSyncStatusMeta,
  getTaskStatusMeta,
  isTaskActive,
  isTaskRunning,
  isTaskTerminal,
  TASK_MODE_LABELS,
  TASK_STATUS_META,
} from "@/utils/radarAdmin";
import type {
  LeadRadarAccountOwner,
  LeadRadarDecisionMode,
  LeadRadarTaskItem,
  LeadRadarTaskMode,
  LeadRadarTaskStatus,
  RadarTaskQueryParams,
} from "@/types/api/radar-admin";
import TaskDetailModal from "./task-detail-modal.vue";

defineOptions({ name: "lead-acquisition-tasks" });

const POLL_INTERVAL_MS = 4000;

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const total = ref(0);
const taskList = ref<LeadRadarTaskItem[]>([]);

const detailVisible = ref(false);
const selectedTaskId = ref("");
const detailTaskActive = ref(false);
const detailModalRef = ref<InstanceType<typeof TaskDetailModal> | null>(null);

const isPageActive = ref(false);
const isDocumentVisible = ref(
  typeof document === "undefined" ? true : document.visibilityState === "visible"
);
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let pollInFlight = false;

const queryParams = reactive<RadarTaskQueryParams>({
  pageNum: 1,
  pageSize: 10,
  status: "",
  mode: "",
  account_owner: "",
  decision_mode: "",
  keyword: "",
});

const statusOptions = [
  { key: "", label: "全部状态" },
  ...Object.entries(TASK_STATUS_META).map(([key, meta]) => ({ key, label: meta.label })),
];

const modeOptions = [
  { key: "", label: "全部模式" },
  ...Object.entries(TASK_MODE_LABELS).map(([key, label]) => ({ key, label })),
];

const ownerOptions = [
  { key: "", label: "全部归属" },
  { key: "personal", label: "个人账户" },
  { key: "company", label: "公司账户" },
];

const decisionOptions = [
  { key: "", label: "全部决策" },
  { key: "deepseek", label: "DeepSeek 分阶段决策" },
  { key: "program", label: "纯程序规则" },
];

const statusModel = computed<string>({
  get: () => queryParams.status || "",
  set: (v) => {
    queryParams.status = (v || "") as LeadRadarTaskStatus | "";
  },
});

const modeModel = computed<string>({
  get: () => queryParams.mode || "",
  set: (v) => {
    queryParams.mode = (v || "") as LeadRadarTaskMode | "";
  },
});

const ownerModel = computed<string>({
  get: () => queryParams.account_owner || "",
  set: (v) => {
    queryParams.account_owner = (v || "") as LeadRadarAccountOwner | "";
  },
});

const decisionModel = computed<string>({
  get: () => queryParams.decision_mode || "",
  set: (v) => {
    queryParams.decision_mode = (v || "") as LeadRadarDecisionMode | "";
  },
});

const activeRunningTaskIds = computed<string[]>(() =>
  taskList.value.filter((t) => isTaskRunning(t.status)).map((t) => t.taskId)
);

const hasActiveTasks = computed<boolean>(
  () =>
    taskList.value.some((t) => isTaskActive(t.status)) ||
    (detailVisible.value && detailTaskActive.value)
);

const shouldPoll = computed<boolean>(
  () => isPageActive.value && isDocumentVisible.value && hasActiveTasks.value
);

const pollStatusTag = computed<{ type: AnimalTagType; text: string }>(() => {
  if (!isPageActive.value) return { type: "default", text: "页面未激活 · 轮询已停" };
  if (!isDocumentVisible.value) return { type: "warning", text: "标签页不可见 · 已暂停轮询" };
  if (hasActiveTasks.value) return { type: "primary", text: "自动轮询中 · 每 4 秒" };
  return { type: "success", text: "无活跃任务 · 已停止轮询" };
});

function clearPollTimer(): void {
  if (pollTimer !== null) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}

function scheduleNextPoll(): void {
  clearPollTimer();
  if (!shouldPoll.value) return;
  pollTimer = setTimeout(async () => {
    pollTimer = null;
    if (!shouldPoll.value || pollInFlight) return;
    pollInFlight = true;
    try {
      // 触发后端对当前页进行中任务向 113 单调拉取最新进度
      const targets = activeRunningTaskIds.value.slice(0, 5);
      if (targets.length > 0) {
        await Promise.allSettled(targets.map((id) => RadarAdminAPI.getTaskInfo(id, true)));
      }
      await fetchList(true);
      if (detailVisible.value && detailModalRef.value) {
        await detailModalRef.value.pollActiveUpdate();
      }
    } finally {
      pollInFlight = false;
      if (shouldPoll.value) {
        scheduleNextPoll();
      }
    }
  }, POLL_INTERVAL_MS);
}

async function fetchList(silent = false): Promise<void> {
  if (!silent) loading.value = true;
  try {
    const res = await RadarAdminAPI.getTaskPage(queryParams, silent);
    taskList.value = res.list;
    total.value = res.total;
  } catch {
    if (!silent) {
      taskList.value = [];
      total.value = 0;
    }
  } finally {
    if (!silent) loading.value = false;
  }
}

function handleQuery(): void {
  queryParams.pageNum = 1;
  fetchList();
}

function handleResetQuery(): void {
  queryParams.pageNum = 1;
  queryParams.status = "";
  queryParams.mode = "";
  queryParams.account_owner = "";
  queryParams.decision_mode = "";
  queryParams.keyword = "";
  fetchList();
}

async function handleManualRefresh(): Promise<void> {
  const targets = activeRunningTaskIds.value.slice(0, 5);
  if (targets.length > 0) {
    await Promise.allSettled(targets.map((id) => RadarAdminAPI.getTaskInfo(id, true)));
  }
  await fetchList();
}

function openDetail(taskId: string): void {
  selectedTaskId.value = taskId;
  detailTaskActive.value = true;
  detailVisible.value = true;
}

function handleDetailTaskUpdated(updated: LeadRadarTaskItem): void {
  if (updated.taskId === selectedTaskId.value) {
    detailTaskActive.value = isTaskActive(updated.status);
  }
  const idx = taskList.value.findIndex((item) => item.taskId === updated.taskId);
  if (idx !== -1) {
    taskList.value[idx] = { ...taskList.value[idx], ...updated };
  }
}

async function handleRowPause(row: LeadRadarTaskItem): Promise<void> {
  try {
    const updated = await RadarAdminAPI.pauseTask(row.taskId);
    handleDetailTaskUpdated(updated);
    message.success(`任务 ${row.taskId} 已发送暂停指令`);
  } catch {
    // 拦截器已处理
  }
}

async function handleRowCancel(row: LeadRadarTaskItem): Promise<void> {
  try {
    await confirm(
      `确定取消任务 ${row.taskId} 吗？取消后不可恢复，已消耗额度不会退回。`,
      "取消获客任务",
      { confirmButtonText: "确认取消", cancelButtonText: "暂不取消", type: "warning" }
    );
  } catch {
    return;
  }
  try {
    const updated = await RadarAdminAPI.cancelTask(row.taskId);
    handleDetailTaskUpdated(updated);
    message.success(`任务 ${row.taskId} 已取消`);
  } catch {
    // 拦截器已处理
  }
}

async function handleRowSync(row: LeadRadarTaskItem): Promise<void> {
  try {
    const res = await RadarAdminAPI.syncTask(row.taskId);
    message.success(`任务 ${row.taskId} 补同步完成：${getSyncStatusMeta(res.sync_status).label}`);
    await fetchList(true);
  } catch {
    // 拦截器已处理
  }
}

async function handleRowReport(row: LeadRadarTaskItem): Promise<void> {
  try {
    const { filename } = await RadarAdminAPI.downloadTaskReport(row.taskId, "excel");
    message.success(`已开始下载报告：${filename}`);
  } catch (err: any) {
    message.error(err?.message || "报告下载失败");
  }
}

function handleJumpToBatch(batchKey: string): void {
  router.push({ path: "/lead-acquisition/radar", query: { batch: batchKey } });
}

function handleVisibilityChange(): void {
  isDocumentVisible.value = document.visibilityState === "visible";
  if (shouldPoll.value) {
    scheduleNextPoll();
  } else {
    clearPollTimer();
  }
}

function openTaskFromRouteQuery(): void {
  const raw = route.query.taskId;
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (typeof val === "string" && val.trim()) {
    openDetail(val.trim());
  }
}

// 所有 watch 放在依赖声明之后（lessons #l10）
watch(shouldPoll, (active) => {
  if (active) {
    scheduleNextPoll();
  } else {
    clearPollTimer();
  }
});

watch(
  () => route.query.taskId,
  () => {
    openTaskFromRouteQuery();
  }
);

onMounted(async () => {
  isPageActive.value = true;
  document.addEventListener("visibilitychange", handleVisibilityChange);
  await fetchList();
  openTaskFromRouteQuery();
  if (shouldPoll.value) {
    scheduleNextPoll();
  }
});

onActivated(async () => {
  isPageActive.value = true;
  isDocumentVisible.value = document.visibilityState === "visible";
  await fetchList(true);
  openTaskFromRouteQuery();
  if (shouldPoll.value) {
    scheduleNextPoll();
  }
});

onDeactivated(() => {
  isPageActive.value = false;
  clearPollTimer();
});

onBeforeUnmount(() => {
  isPageActive.value = false;
  clearPollTimer();
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});
</script>

<style scoped lang="scss">
.lead-tbl-scroll {
  overflow-x: auto;
}

.lead-task-id {
  font-weight: 800;
  color: var(--ai-primary-active);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}

.lead-task-meta {
  margin-top: 3px;
  font-size: 12px;
  color: var(--ai-text-2);
}

.lead-frozen-tag {
  color: var(--ai-red);
  font-weight: 800;
}

.lead-progress-wrap {
  display: inline-flex;
  flex-direction: column;
  gap: 5px;
  min-width: 112px;
}

.lead-progress-num {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.lead-progress-pct {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-progress-bar {
  height: 7px;
  overflow: hidden;
  background: var(--ai-bg-2);
  border-radius: 999px;
}

.lead-progress-bar__fill {
  height: 100%;
  background: var(--ai-primary);
  border-radius: 999px;
  transition: width 0.3s ease;
}

.lead-funnel-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--ai-text-2);

  b {
    color: var(--ai-text);
  }
}

.lead-owner-cell {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.lead-row-hint {
  max-width: 130px;
  margin: 4px auto 0;
  overflow: hidden;
  font-size: 11px;
  color: var(--ai-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lead-task-actions {
  flex-wrap: wrap;
  gap: 8px 10px;
}
</style>
