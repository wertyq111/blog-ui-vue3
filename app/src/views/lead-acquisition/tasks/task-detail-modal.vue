<!-- 智能获客任务详情弹窗 -->
<template>
  <AdminAnimalModal
    :visible="visible"
    :title="modalTitle"
    width="920px"
    @update:visible="handleVisibleChange"
  >
    <div v-loading="loading" class="lead-detail-body">
      <template v-if="task">
        <!-- 顶部状态徽章条 -->
        <div class="lead-detail-tags">
          <AnimalTag :type="getTaskStatusMeta(task.status).tagType" dot>
            业务：{{ getTaskStatusMeta(task.status).label }}
          </AnimalTag>
          <AnimalTag :type="getSyncStatusMeta(task.syncStatus).tagType">
            同步：{{ getSyncStatusMeta(task.syncStatus).label }}
          </AnimalTag>
          <AnimalTag :type="getOwnerTagType(task.accountOwner)">
            归属：{{ getOwnerLabel(task.accountOwner) }}
          </AnimalTag>
          <AnimalTag type="info">模式：{{ getModeLabel(task.mode) }}</AnimalTag>
          <AnimalTag type="info">决策：{{ getDecisionModeLabel(task.decisionMode) }}</AnimalTag>
          <AnimalTag :type="task.visibility === 'public' ? 'success' : 'default'">
            {{ task.visibility === "public" ? "公开可见" : "仅后台私密" }}
          </AnimalTag>
          <AnimalTag v-if="task.ownerFrozen" type="danger" dot>归属已冻结</AnimalTag>
        </div>

        <!-- 异常 / 暂停 / 缺口原因提示 -->
        <div v-if="task.ownerFrozen" class="lead-detail-alert lead-detail-alert--danger">
          该任务的费用归属已被冻结（通常是切换至公司账户时冻结历史个人任务），不可直接恢复执行。
        </div>
        <div v-if="task.pauseReason" class="lead-detail-alert lead-detail-alert--warn">
          <strong>暂停原因：</strong>{{ getPauseReasonText(task.pauseReason) }}
          <span class="cell-mono">({{ task.pauseReason }})</span>
        </div>
        <div v-if="task.shortfallReason" class="lead-detail-alert lead-detail-alert--info">
          <strong>缺口说明：</strong>{{ task.shortfallReason }}
        </div>
        <div v-if="task.errorMessage" class="lead-detail-alert lead-detail-alert--danger">
          <strong>错误信息：</strong>{{ task.errorMessage }}
        </div>

        <!-- 进度与漏斗计数卡片 -->
        <div class="lead-detail-metrics">
          <div
            v-if="task.mode === 'pending_review' || task.mode === 'snapshot_replay'"
            class="lead-detail-metric lead-detail-metric--wide"
          >
            <span>{{ task.mode === "pending_review" ? "待查复核" : "离线回放 · 不入库" }}</span>
            <strong>{{ task.shortfallReason || getTaskStatusMeta(task.status).label }}</strong>
          </div>
          <div v-else class="lead-detail-metric lead-detail-metric--wide">
            <div class="lead-detail-metric__head">
              <span>有效新增 / 目标数</span>
              <span class="cell-num">
                {{ task.effectiveNewCount }} / {{ task.targetCount }}（{{
                  calcProgressPercent(task.effectiveNewCount, task.targetCount)
                }}%）
              </span>
            </div>
            <div class="lead-detail-track">
              <div
                class="lead-detail-fill"
                :style="{ width: `${calcProgressPercent(task.effectiveNewCount, task.targetCount)}%` }"
              />
            </div>
          </div>

          <div class="lead-detail-metric">
            <span class="lead-detail-metric__k">已发现线索</span>
            <strong class="lead-detail-metric__v cell-num">{{ task.discoveredCount }}</strong>
          </div>
          <div class="lead-detail-metric">
            <span class="lead-detail-metric__k">历史去重</span>
            <strong class="lead-detail-metric__v cell-num">{{ task.historyDuplicateCount }}</strong>
          </div>
          <div class="lead-detail-metric">
            <span class="lead-detail-metric__k">已核验企业</span>
            <strong class="lead-detail-metric__v cell-num">{{ task.verifiedCount }}</strong>
          </div>
          <div class="lead-detail-metric">
            <span class="lead-detail-metric__k">待核实候选</span>
            <strong class="lead-detail-metric__v cell-num">{{ task.pendingCount }}</strong>
          </div>
          <div class="lead-detail-metric">
            <span class="lead-detail-metric__k">搜索预算消耗</span>
            <strong class="lead-detail-metric__v cell-mono">
              {{ task.budgetUsed }} / {{ task.budgetLimit ?? "-" }}
            </strong>
          </div>
          <div class="lead-detail-metric">
            <span class="lead-detail-metric__k">当前阶段</span>
            <strong class="lead-detail-metric__v cell-mono">{{ task.currentStage || "-" }}</strong>
          </div>
        </div>

        <!-- 元数据、AI 决策与用量摘要 -->
        <div class="lead-detail-grid">
          <div class="lead-detail-panel">
            <div class="lead-detail-panel__title">任务元数据</div>
            <div class="lead-kv-list">
              <div class="lead-kv"><span>任务编号</span><b class="cell-mono">{{ task.taskId }}</b></div>
              <div class="lead-kv"><span>运行编号</span><b class="cell-mono">{{ task.runId || "-" }}</b></div>
              <div class="lead-kv"><span>批次标识</span><b class="cell-mono">{{ task.batchKey || "-" }}</b></div>
              <div class="lead-kv"><span>解析编号</span><b class="cell-mono">{{ task.parseId || "-" }}</b></div>
              <div class="lead-kv">
                <span>分片确认</span>
                <b class="cell-mono">
                  {{
                    task.syncChunksTotal
                      ? `${task.syncChunksAckedJson?.length ?? 0} / ${task.syncChunksTotal}`
                      : "-"
                  }}
                </b>
              </div>
              <div class="lead-kv"><span>开始时间</span><b class="cell-mono">{{ formatDateTime(task.startedAt || undefined) }}</b></div>
              <div class="lead-kv"><span>结束时间</span><b class="cell-mono">{{ formatDateTime(task.finishedAt || undefined) }}</b></div>
              <div class="lead-kv"><span>同步时间</span><b class="cell-mono">{{ formatDateTime(task.syncedAt || undefined) }}</b></div>
            </div>
          </div>

          <div class="lead-detail-panel">
            <div class="lead-detail-panel__title">AI 决策与消耗摘要</div>
            <div v-if="usageSummaryEntries.length" class="lead-kv-list">
              <div v-for="entry in usageSummaryEntries" :key="entry.key" class="lead-kv">
                <span>{{ entry.label }}</span>
                <b class="cell-mono">{{ entry.value }}</b>
              </div>
            </div>
            <div v-else class="lead-detail-empty">暂无服务端回传的用量摘要，可前往「用量与成本」按任务号核查。</div>

            <div v-if="bindingSummaryList.length" class="lead-binding-box">
              <div class="lead-binding-box__title">绑定账户版本（脱敏）</div>
              <div class="lead-binding-chips">
                <AnimalTag v-for="b in bindingSummaryList" :key="b" type="info">{{ b }}</AnimalTag>
              </div>
            </div>
          </div>
        </div>

        <!-- 已暂停任务恢复参数区（仅具备 radar:control 且未冻结时展示） -->
        <div
          v-if="canControl && task.status === 'paused' && !task.ownerFrozen"
          class="lead-resume-panel"
        >
          <div class="lead-resume-panel__title">恢复执行选项</div>
          <p v-if="boundTavily" class="lead-warn-txt">
            续跑沿用 Tavily 账户 {{ boundTavily.alias || boundTavily.accountId }} 和原密钥版本。
            若原密钥已失效，不能改用其他密钥续跑。
          </p>
          <div class="lead-resume-checks">
            <label class="lead-check-label">
              <input v-model="resumeRebindSameOwner" type="checkbox" />
              <span>
                重新绑定同归属有效密钥{{ boundTavily ? "（不含 Tavily）" : "" }}
                <strong
                  v-if="task.pauseReason === 'account_key_revoked' && !boundTavily"
                  class="lead-warn-txt"
                >
                  （当前因绑定密钥吊销暂停，必须勾选）
                </strong>
              </span>
            </label>
            <label v-if="task.decisionMode === 'deepseek'" class="lead-check-label">
              <input v-model="resumeOverridePureProgram" type="checkbox" />
              <span>
                显式改用纯程序模式继续执行（关闭 AI 分阶段决策，<code>override_decision_mode="none"</code>）
                <strong v-if="isAiRelatedPause(task.pauseReason, task.decisionMode)" class="lead-warn-txt">
                  （AI 暂停时可手动勾选降级继续，系统不会自动静默降级）
                </strong>
              </span>
            </label>
          </div>
        </div>

        <!-- 增量事件日志流 -->
        <div class="lead-events-panel">
          <div class="lead-events-head">
            <div>
              <span class="lead-detail-panel__title">增量事件日志流</span>
              <span class="lead-events-meta cell-mono">
                共 {{ events.length }} 条 · 最新序号 #{{ lastEventSeq }}
              </span>
            </div>
            <Button type="default" size="small" :loading="eventsLoading" @click="fetchEvents(false)">
              <SystemIco name="refresh" :size="12" />
              拉取新事件
            </Button>
          </div>

          <div class="lead-events-list">
            <div v-for="ev in reversedEvents" :key="ev.seq" class="lead-event-row">
              <span class="lead-event-seq cell-mono">#{{ ev.seq }}</span>
              <AnimalTag :type="eventTagType(ev.event_type)">{{ ev.event_type }}</AnimalTag>
              <span v-if="ev.stage" class="lead-event-stage cell-mono">{{ ev.stage }}</span>
              <span class="lead-event-summary">{{ ev.summary || "-" }}</span>
              <span class="lead-event-time cell-mono">{{ formatDateTime(ev.created_at || undefined) }}</span>
            </div>
            <div v-if="!eventsLoading && events.length === 0" class="lead-detail-empty">
              暂无事件日志
            </div>
          </div>
        </div>
      </template>
    </div>

    <template #footer>
      <div class="lead-detail-footer">
        <div class="lead-detail-footer__left">
          <Button
            v-if="task && isTaskRunning(task.status)"
            v-hasPerm="'radar:control'"
            type="default"
            size="small"
            :loading="actionLoading === 'pause'"
            @click="handlePause"
          >
            暂停
          </Button>
          <Button
            v-if="task && task.status === 'paused' && !task.ownerFrozen"
            v-hasPerm="'radar:control'"
            type="primary"
            size="small"
            :loading="actionLoading === 'resume'"
            @click="handleResume"
          >
            恢复执行
          </Button>
          <Button
            v-if="task && !isTaskTerminal(task.status)"
            v-hasPerm="'radar:control'"
            type="default"
            size="small"
            danger
            :loading="actionLoading === 'cancel'"
            @click="handleCancel"
          >
            取消任务
          </Button>
          <Button
            v-if="task && (task.status === 'completed' || task.status === 'partial') && task.syncStatus !== 'synced'"
            v-hasPerm="'radar:control'"
            type="default"
            size="small"
            :loading="actionLoading === 'sync'"
            @click="handleResync"
          >
            补同步分片
          </Button>
          <Button
            v-if="task && task.reportAvailable"
            v-hasPerm="'radar:report'"
            type="default"
            size="small"
            :loading="actionLoading === 'excel'"
            @click="handleDownloadReport('excel')"
          >
            下载 Excel 报告
          </Button>
          <Button
            v-if="task && task.reportAvailable"
            v-hasPerm="'radar:report'"
            type="default"
            size="small"
            :loading="actionLoading === 'html'"
            @click="handleDownloadReport('html')"
          >
            下载 HTML 报告
          </Button>
          <Button
            v-if="task && task.batchKey"
            type="default"
            size="small"
            @click="handleJumpBatch(false)"
          >
            后台批次雷达
          </Button>
          <Button
            v-if="task && task.batchKey"
            type="default"
            size="small"
            @click="handleJumpBatch(true)"
          >
            公开雷达页
          </Button>
        </div>
        <Button type="default" size="small" @click="handleVisibleChange(false)">关闭</Button>
      </div>
    </template>
  </AdminAnimalModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { Button } from "animal-island-vue";
import AdminAnimalModal from "@/components/AdminPage/AdminAnimalModal.vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import AnimalTag, { type AnimalTagType } from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { useUserStore } from "@/store";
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
  hasRadarPermission,
  isAiRelatedPause,
  isTaskActive,
  isTaskRunning,
  isTaskTerminal,
} from "@/utils/radarAdmin";
import type {
  LeadRadarReportKind,
  LeadRadarTaskItem,
  RadarTaskEventItem,
  RadarTaskResumePayload,
} from "@/types/api/radar-admin";

defineOptions({ name: "LeadTaskDetailModal" });

const props = defineProps<{
  visible: boolean;
  taskId: string;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  updated: [task: LeadRadarTaskItem];
}>();

const router = useRouter();
const userStore = useUserStore();

const loading = ref(false);
const eventsLoading = ref(false);
const actionLoading = ref<string>("");
const task = ref<LeadRadarTaskItem | null>(null);
const events = ref<RadarTaskEventItem[]>([]);
const lastEventSeq = ref<number>(0);

const resumeRebindSameOwner = ref(false);
const resumeOverridePureProgram = ref(false);

const canControl = computed(() => hasRadarPermission(userStore.userInfo, "radar:control"));

const modalTitle = computed(() =>
  props.taskId ? `任务详情 · ${props.taskId}` : "获客任务详情"
);

const reversedEvents = computed(() => [...events.value].sort((a, b) => b.seq - a.seq));

const USAGE_KEY_LABELS: Record<string, string> = {
  searchRequests: "搜索请求数",
  search_requests: "搜索请求数",
  modelRequests: "AI 决策请求数",
  model_requests: "AI 决策请求数",
  decisionCalls: "AI 决策轮次",
  decision_calls: "AI 决策轮次",
  inputTokens: "输入 Tokens",
  input_tokens: "输入 Tokens",
  outputTokens: "输出 Tokens",
  output_tokens: "输出 Tokens",
  totalTokens: "总 Tokens",
  total_tokens: "总 Tokens",
  estimatedCost: "估算费用",
  estimated_cost: "估算费用",
  providerCreditsUsed: "服务商额度",
  provider_credits_used: "服务商额度",
};

const usageSummaryEntries = computed(() => {
  const summary = task.value?.usageSummaryJson;
  if (!summary || typeof summary !== "object") return [];
  const entries: Array<{ key: string; label: string; value: string }> = [];
  for (const [k, v] of Object.entries(summary)) {
    if (v === undefined) continue;
    const label = USAGE_KEY_LABELS[k] || k;
    let display: string;
    if (v === null || v === "unknown") {
      display = "未知";
    } else if (typeof v === "object") {
      display = JSON.stringify(v);
    } else {
      display = String(v);
    }
    entries.push({ key: k, label, value: display });
  }
  return entries;
});

const boundAccounts = computed(
  () =>
    task.value?.accountBindingJson?.accounts as
      | Record<
          string,
          {
            alias?: string;
            accountId?: string;
            account_id?: string;
            keyVersion?: number;
            key_version?: number;
          }
        >
      | undefined
);
const boundTavily = computed(() => boundAccounts.value?.tavily);
const bindingSummaryList = computed<string[]>(() => {
  const out: string[] = [];
  for (const [prov, info] of Object.entries(boundAccounts.value || {})) {
    if (info && typeof info === "object") {
      const label = info.alias || info.accountId || info.account_id;
      const version = info.keyVersion ?? info.key_version;
      out.push(`${prov}: ${label}${version != null ? ` (v${version})` : ""}`);
    }
  }
  return out;
});

function eventTagType(eventType: string): AnimalTagType {
  const lower = (eventType || "").toLowerCase();
  if (lower.includes("error") || lower.includes("fail")) return "danger";
  if (lower.includes("pause") || lower.includes("warn")) return "warning";
  if (lower.includes("complete") || lower.includes("sync")) return "success";
  if (lower.includes("decision") || lower.includes("progress")) return "primary";
  return "info";
}

function syncResumeDefaults(current: LeadRadarTaskItem): void {
  resumeRebindSameOwner.value = current.pauseReason === "account_key_revoked" && !boundTavily.value;
  resumeOverridePureProgram.value = false;
}

function mergeEvents(incoming: RadarTaskEventItem[]): void {
  if (!incoming.length) return;
  const map = new Map<number, RadarTaskEventItem>();
  for (const item of events.value) {
    map.set(item.seq, item);
  }
  for (const item of incoming) {
    map.set(item.seq, item);
  }
  events.value = Array.from(map.values()).sort((a, b) => a.seq - b.seq);
}

async function fetchDetail(silent = false): Promise<void> {
  if (!props.taskId) return;
  if (!silent) loading.value = true;
  try {
    const info = await RadarAdminAPI.getTaskInfo(props.taskId, silent);
    task.value = info;
    if (!silent) {
      syncResumeDefaults(info);
    }
    emit("updated", info);
  } catch {
    // 拦截器已提示
  } finally {
    if (!silent) loading.value = false;
  }
}

async function fetchEvents(silent = false): Promise<void> {
  if (!props.taskId) return;
  if (!silent) eventsLoading.value = true;
  try {
    const batch = await RadarAdminAPI.getTaskEvents(props.taskId, lastEventSeq.value, 100, silent);
    mergeEvents(batch.events || []);
    if (batch.last_seq > lastEventSeq.value) {
      lastEventSeq.value = batch.last_seq;
    }
  } catch {
    // 静默轮询时忽略临时抖动
  } finally {
    if (!silent) eventsLoading.value = false;
  }
}

async function pollActiveUpdate(): Promise<void> {
  if (!props.visible || !props.taskId) return;
  if (task.value && !isTaskActive(task.value.status)) return;
  await Promise.all([fetchDetail(true), fetchEvents(true)]);
}

async function handlePause(): Promise<void> {
  if (!task.value) return;
  actionLoading.value = "pause";
  try {
    const updated = await RadarAdminAPI.pauseTask(task.value.taskId);
    task.value = updated;
    syncResumeDefaults(updated);
    emit("updated", updated);
    message.success("已发送暂停指令");
    await fetchEvents(true);
  } finally {
    actionLoading.value = "";
  }
}

async function handleResume(): Promise<void> {
  if (!task.value) return;
  const payload: RadarTaskResumePayload = {};
  if (resumeRebindSameOwner.value) {
    payload.rebind_same_owner = true;
  }
  if (resumeOverridePureProgram.value) {
    payload.override_decision_mode = "none";
  }
  actionLoading.value = "resume";
  try {
    const updated = await RadarAdminAPI.resumeTask(task.value.taskId, payload);
    task.value = updated;
    emit("updated", updated);
    message.success(
      payload.override_decision_mode
        ? "任务已切换纯程序模式并恢复排队"
        : "任务已恢复排队执行"
    );
    await fetchEvents(true);
  } finally {
    actionLoading.value = "";
  }
}

async function handleCancel(): Promise<void> {
  if (!task.value) return;
  try {
    await confirm(
      `确定取消任务 ${task.value.taskId} 吗？取消后不可恢复，已消耗的搜索与模型额度不会退回。`,
      "取消获客任务",
      { confirmButtonText: "确认取消", cancelButtonText: "暂不取消", type: "warning" }
    );
  } catch {
    return;
  }
  actionLoading.value = "cancel";
  try {
    const updated = await RadarAdminAPI.cancelTask(task.value.taskId);
    task.value = updated;
    emit("updated", updated);
    message.success("任务已取消");
    await fetchEvents(true);
  } finally {
    actionLoading.value = "";
  }
}

async function handleResync(): Promise<void> {
  if (!task.value) return;
  actionLoading.value = "sync";
  try {
    const res = await RadarAdminAPI.syncTask(task.value.taskId);
    message.success(`补同步完成，状态：${getSyncStatusMeta(res.sync_status).label}`);
    await fetchDetail(true);
    await fetchEvents(true);
  } finally {
    actionLoading.value = "";
  }
}

async function handleDownloadReport(kind: LeadRadarReportKind): Promise<void> {
  if (!task.value) return;
  actionLoading.value = kind;
  try {
    const { filename } = await RadarAdminAPI.downloadTaskReport(task.value.taskId, kind);
    message.success(`已开始下载报告：${filename}`);
  } catch (err: any) {
    message.error(err?.message || "报告下载失败");
  } finally {
    actionLoading.value = "";
  }
}

function handleJumpBatch(openPublic: boolean): void {
  if (!task.value?.batchKey) return;
  if (openPublic) {
    const resolved = router.resolve({
      path: "/radar/mic-radar",
      query: { batch: task.value.batchKey },
    });
    window.open(resolved.href, "_blank", "noopener,noreferrer");
    return;
  }
  handleVisibleChange(false);
  router.push({
    path: "/lead-acquisition/radar",
    query: { batch: task.value.batchKey },
  });
}

function handleVisibleChange(val: boolean): void {
  emit("update:visible", val);
}

watch(
  () => [props.visible, props.taskId] as const,
  ([vis, id]) => {
    if (!vis || !id) return;
    task.value = null;
    events.value = [];
    lastEventSeq.value = 0;
    resumeRebindSameOwner.value = false;
    resumeOverridePureProgram.value = false;
    Promise.all([fetchDetail(false), fetchEvents(false)]);
  }
);

defineExpose({
  pollActiveUpdate,
});
</script>

<style scoped lang="scss">
.lead-detail-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lead-detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lead-detail-alert {
  padding: 10px 14px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--ai-text);
  border: 1.5px solid var(--ai-border);
  border-radius: 14px;
}

.lead-detail-alert--danger {
  background: color-mix(in srgb, var(--ai-red) 10%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-red) 45%, transparent);
}

.lead-detail-alert--warn {
  background: color-mix(in srgb, var(--ai-warning) 20%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-warning) 60%, transparent);
}

.lead-detail-alert--info {
  background: color-mix(in srgb, var(--ai-info) 12%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-info) 45%, transparent);
}

.lead-detail-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.lead-detail-metric {
  padding: 10px 14px;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 14px;
}

.lead-detail-metric--wide {
  grid-column: 1 / -1;
}

.lead-detail-metric__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-detail-track {
  height: 10px;
  margin-top: 8px;
  overflow: hidden;
  background: var(--ai-bg-2);
  border-radius: 999px;
}

.lead-detail-fill {
  height: 100%;
  background: var(--ai-primary);
  border-radius: 999px;
  transition: width 0.3s ease;
}

.lead-detail-metric__k {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-detail-metric__v {
  display: block;
  margin-top: 3px;
  font-size: 16px;
  color: var(--ai-text);
}

.lead-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.lead-detail-panel {
  padding: 12px 14px;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 16px;
}

.lead-detail-panel__title {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-kv-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 10px;
}

.lead-kv {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;

  span {
    color: var(--ai-text-2);
    white-space: nowrap;
  }

  b {
    color: var(--ai-text);
    text-align: right;
    word-break: break-all;
  }
}

.lead-binding-box {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--ai-border);
}

.lead-binding-box__title {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-binding-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lead-resume-panel {
  padding: 12px 14px;
  background: color-mix(in srgb, var(--ai-warning) 14%, #ffffff);
  border: 1.5px dashed color-mix(in srgb, var(--ai-warning) 70%, transparent);
  border-radius: 16px;
}

.lead-resume-panel__title {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  margin-bottom: 8px;
}

.lead-resume-checks {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lead-check-label {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ai-text);
  cursor: pointer;

  input {
    margin-top: 3px;
    accent-color: var(--ai-primary);
  }
}

.lead-warn-txt {
  color: var(--ai-red);
}

.lead-events-panel {
  padding: 12px 14px;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 16px;
}

.lead-events-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.lead-events-meta {
  margin-left: 10px;
  font-size: 12px;
  color: var(--ai-text-2);
}

.lead-events-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 240px;
  overflow-y: auto;
}

.lead-event-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  font-size: 12px;
  background: #ffffff;
  border: 1px solid var(--ai-border);
  border-radius: 10px;
}

.lead-event-seq {
  font-weight: 800;
  color: var(--ai-text-2);
}

.lead-event-stage {
  padding: 1px 8px;
  background: var(--ai-bg-card);
  border-radius: 999px;
}

.lead-event-summary {
  flex: 1;
  min-width: 160px;
  color: var(--ai-text);
}

.lead-event-time {
  color: var(--ai-text-2);
}

.lead-detail-empty {
  padding: 14px 0;
  font-size: 12.5px;
  color: var(--ai-text-3);
  text-align: center;
}

.lead-detail-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
}

.lead-detail-footer__left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

@media (max-width: 720px) {
  .lead-detail-metrics,
  .lead-detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
