<!-- 获客设置与审计日志 -->
<template>
  <div class="page-card lead-settings-page">
    <div class="lead-settings-head">
      <div class="page-head">
        <div class="page-eyebrow">INTELLIGENT LEAD ACQUISITION</div>
        <h1 class="page-title">获客设置</h1>
        <p class="page-desc">
          查看固定只读推理模型、当前费用归属与 113 服务运行状态，配置每日安全限额并查阅关键操作审计日志。
        </p>
      </div>
      <div class="lead-settings-head__actions">
        <Button
          v-hasPerm="'radar:keys'"
          type="default"
          size="small"
          @click="router.push('/lead-acquisition/accounts')"
        >
          前往密钥与计费切换
        </Button>
        <Button type="default" size="small" :loading="loading" @click="loadAll">
          <SystemIco name="refresh" :size="13" />
          刷新
        </Button>
      </div>
    </div>

    <!-- 1. 只读系统契约与 113 服务状态 -->
    <section v-loading="loading" class="lead-settings-card">
      <div class="list-head">
        <div>
          <div class="list-title">固定模型契约与执行服务状态</div>
          <div class="list-sub">
            推理模型由服务端强制锁定，不支持在前端修改或静默降级至其他模型。
          </div>
        </div>
      </div>

      <div class="lead-readonly-grid">
        <div class="lead-readonly-box">
          <span class="lead-readonly-box__label">固定只读 AI 推理模型</span>
          <div class="lead-readonly-box__val">
            <AnimalTag type="primary">{{ fixedAiModel }}</AnimalTag>
            <span class="lead-readonly-tag">只读锁定</span>
          </div>
          <p class="lead-readonly-box__desc">
            用于自然语言需求解析与 DeepSeek 分阶段决策（经由 SiliconFlow 凭证鉴权）。
          </p>
        </div>

        <div class="lead-readonly-box">
          <span class="lead-readonly-box__label">当前费用归属 (account_owner)</span>
          <div class="lead-readonly-box__val">
            <AnimalTag :type="getOwnerTagType(billing?.active_owner)" dot>
              {{ getOwnerLabel(billing?.active_owner) }}
            </AnimalTag>
            <span
              v-if="canManageKeys"
              class="action-link act-edit"
              @click="router.push('/lead-acquisition/accounts')"
            >
              预检并切换归属 →
            </span>
          </div>
          <p class="lead-readonly-box__desc">
            所有新发起的获客任务与自然语言解析均按服务端当前归属扣费，个人与公司凭证严格隔离。
          </p>
        </div>

        <div class="lead-readonly-box">
          <span class="lead-readonly-box__label">113 远端执行服务状态</span>
          <div class="lead-readonly-box__val">
            <AnimalTag :type="serviceHealthy ? 'success' : 'danger'" dot>
              {{ serviceHealthy ? "运行正常" : "服务异常 / 不可达" }}
            </AnimalTag>
            <span v-if="serviceHealth?.worker_running" class="cell-mono">
              Worker 在线 · 并发 {{ serviceHealth.worker_concurrency ?? 1 }}
            </span>
          </div>
          <p class="lead-readonly-box__desc">
            同步回调：{{ serviceHealth?.sync_configured ? "已配置" : "未配置" }} · AI 决策引擎：{{
              serviceHealth?.decision_configured ? "已连接" : "未配置"
            }}
          </p>
        </div>
      </div>
    </section>

    <!-- 2. 默认单任务预算与每日安全上限配置 -->
    <section class="lead-settings-card">
      <div class="list-head">
        <div>
          <div class="list-title">单任务默认预算与每日安全上限</div>
          <div class="list-sub">
            超过每日搜索次数、模型请求数或 Token 上限时，服务端将自动拦截新付费请求以防失控。
          </div>
        </div>
        <span v-if="billing?.updated_at" class="cell-mono lead-updated-at">
          最近更新：{{ formatDateTime(billing.updated_at) }}
        </span>
      </div>

      <div v-if="!canManageKeys" class="lead-perm-notice">
        当前账号为只读查看模式；修改每日限额与默认搜索预算需要具备 <code>radar:keys</code> 权限。
      </div>

      <div class="lead-limits-grid">
        <div class="lead-limit-field">
          <label class="lead-limit-label">单任务默认最大搜索次数 (default_max_searches)</label>
          <Input
            v-model="defaultMaxSearchesModel"
            type="number"
            :disabled="!canManageKeys"
            placeholder="1 ~ 1000"
          />
          <span class="lead-limit-hint">范围 1 ~ 1,000，新建任务未显式指定时默认采用该上限。</span>
        </div>

        <div class="lead-limit-field">
          <label class="lead-limit-label">每日搜索请求上限 (daily_search_limit)</label>
          <Input
            v-model="dailySearchLimitModel"
            type="number"
            :disabled="!canManageKeys"
            placeholder="1 ~ 1000000"
          />
          <span class="lead-limit-hint">
            今日已用：{{ formatNumber(billing?.today_usage?.used?.search_requests ?? 0) }} 次
          </span>
        </div>

        <div class="lead-limit-field">
          <label class="lead-limit-label">每日模型请求上限 (daily_model_request_limit)</label>
          <Input
            v-model="dailyModelReqLimitModel"
            type="number"
            :disabled="!canManageKeys"
            placeholder="1 ~ 1000000"
          />
          <span class="lead-limit-hint">
            今日已用：{{ formatNumber(billing?.today_usage?.used?.model_requests ?? 0) }} 次
          </span>
        </div>

        <div class="lead-limit-field">
          <label class="lead-limit-label">每日模型 Token 上限 (daily_model_token_limit)</label>
          <Input
            v-model="dailyModelTokenLimitModel"
            type="number"
            :disabled="!canManageKeys"
            placeholder="1 ~ 1000000000"
          />
          <span class="lead-limit-hint">
            今日已用：{{ formatNumber(billing?.today_usage?.used?.model_tokens ?? 0) }} tokens
          </span>
        </div>
      </div>

      <div v-if="canManageKeys" class="lead-limits-actions">
        <Button type="default" size="small" @click="syncFormFromBilling">还原当前值</Button>
        <Button
          v-hasPerm="'radar:keys'"
          type="primary"
          size="small"
          :loading="savingLimits"
          @click="handleSaveLimits"
        >
          保存预算与限额设置
        </Button>
      </div>
    </section>

    <!-- 3. 审计日志（严格仅限 radar:keys 权限展示与查询） -->
    <section v-if="canManageKeys" class="list-card">
      <div class="list-head">
        <div>
          <div class="list-title">安全操作审计日志</div>
          <div class="list-sub">
            完整记录账户密钥登记/校验/轮换、费用归属切换、任务发起控制与报告下载；所有密钥字段已脱敏。
          </div>
        </div>
      </div>

      <div class="filter-bar lead-audit-filter" style="z-index: 10">
        <div class="filter-field">
          <label class="filter-label">动作：</label>
          <AnimalSelect
            v-model="auditActionModel"
            class="filter-select"
            placeholder="全部动作"
            :options="auditActionOptions"
          />
        </div>
        <div class="filter-field">
          <label class="filter-label">费用归属：</label>
          <AnimalSelect
            v-model="auditOwnerModel"
            class="filter-select"
            placeholder="全部归属"
            :options="auditOwnerOptions"
          />
        </div>
        <div class="filter-field">
          <label class="filter-label">目标编号：</label>
          <Input
            v-model="auditQuery.target_id"
            class="filter-input"
            placeholder="任务号 / 账户号"
            allow-clear
            @keyup.enter="handleAuditQuery"
          />
        </div>
        <Button type="primary" size="small" @click="handleAuditQuery">
          <SystemIco name="search" :size="13" />
          查询
        </Button>
        <Button type="default" size="small" @click="handleAuditReset">重置</Button>
      </div>

      <div v-loading="auditLoading" class="tbl-wrap lead-tbl-scroll" style="margin-top: 14px">
        <table class="tbl">
          <thead>
            <tr>
              <th style="min-width: 150px">操作时间</th>
              <th style="min-width: 110px">操作人</th>
              <th style="min-width: 140px">审计动作</th>
              <th style="text-align: left; min-width: 180px">目标类型 / 编号</th>
              <th style="min-width: 100px">费用归属</th>
              <th style="min-width: 120px">来源 IP</th>
              <th style="min-width: 90px">快照</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in auditLogs" :key="log.id">
              <td class="cell-mono">{{ formatDateTime(log.createdAt || undefined) }}</td>
              <td>{{ log.actorName || `#${log.actorId ?? "-"}` }}</td>
              <td>
                <AnimalTag :type="auditActionTagType(log.action)">{{ log.action }}</AnimalTag>
              </td>
              <td class="tbl-name-cell cell-mono">
                {{ log.targetType || "-" }} / {{ log.targetId || "-" }}
              </td>
              <td>
                <AnimalTag v-if="log.ownerType" :type="getOwnerTagType(log.ownerType)">
                  {{ getOwnerLabel(log.ownerType) }}
                </AnimalTag>
                <span v-else class="cell-empty">-</span>
              </td>
              <td class="cell-mono">{{ log.ipAddress || "-" }}</td>
              <td>
                <span class="action-link act-edit" @click="openSnapshot(log)">查看详情</span>
              </td>
            </tr>
            <tr v-if="!auditLoading && auditLogs.length === 0" class="empty-row">
              <td colspan="7">暂无审计日志记录</td>
            </tr>
          </tbody>
        </table>
      </div>

      <pagination
        v-if="auditTotal > 0"
        v-model:total="auditTotal"
        v-model:page="auditQuery.pageNum"
        v-model:limit="auditQuery.pageSize"
        @pagination="fetchAuditLogs"
      />
    </section>

    <!-- 审计日志快照弹窗 -->
    <AdminAnimalModal
      v-model:visible="snapshotVisible"
      :title="`审计日志详情 #${activeSnapshot?.id ?? ''}`"
      width="720px"
      :show-footer="false"
    >
      <div v-if="activeSnapshot" class="lead-snapshot-body">
        <div class="lead-snapshot-meta">
          <AnimalTag type="primary">{{ activeSnapshot.action }}</AnimalTag>
          <span class="cell-mono">操作人：{{ activeSnapshot.actorName || "-" }}</span>
          <span class="cell-mono">IP：{{ activeSnapshot.ipAddress || "-" }}</span>
          <span class="cell-mono">{{ formatDateTime(activeSnapshot.createdAt || undefined) }}</span>
        </div>
        <div class="lead-snapshot-block">
          <div class="lead-snapshot-block__title">变更前 (beforeJson)</div>
          <pre class="lead-json-pre">{{ formatJson(activeSnapshot.beforeJson) }}</pre>
        </div>
        <div class="lead-snapshot-block">
          <div class="lead-snapshot-block__title">变更后 / 结果 (afterJson)</div>
          <pre class="lead-json-pre">{{ formatJson(activeSnapshot.afterJson) }}</pre>
        </div>
      </div>
    </AdminAnimalModal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { Button, Input } from "animal-island-vue";
import AdminAnimalModal from "@/components/AdminPage/AdminAnimalModal.vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import AnimalTag, { type AnimalTagType } from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { useUserStore } from "@/store";
import { message } from "@/utils/feedback";
import { formatDateTime, formatNumber } from "@/utils/format";
import {
  FIXED_AI_MODEL_DEFAULT,
  getOwnerLabel,
  getOwnerTagType,
  hasRadarPermission,
} from "@/utils/radarAdmin";
import type {
  LeadRadarAccountOwner,
  LeadRadarAuditLogItem,
  RadarAuditLogQueryParams,
  RadarBillingSettings,
  RadarServiceHealth,
} from "@/types/api/radar-admin";

defineOptions({ name: "lead-acquisition-settings" });

const router = useRouter();
const userStore = useUserStore();

const loading = ref(false);
const savingLimits = ref(false);
const auditLoading = ref(false);

const billing = ref<RadarBillingSettings | null>(null);
const serviceHealth = ref<RadarServiceHealth | null>(null);

const limitForm = reactive({
  default_max_searches: 100,
  daily_search_limit: 500,
  daily_model_request_limit: 200,
  daily_model_token_limit: 500000,
});

const auditTotal = ref(0);
const auditLogs = ref<LeadRadarAuditLogItem[]>([]);
const auditQuery = reactive<RadarAuditLogQueryParams>({
  pageNum: 1,
  pageSize: 10,
  action: "",
  owner_type: "",
  target_id: "",
});

const snapshotVisible = ref(false);
const activeSnapshot = ref<LeadRadarAuditLogItem | null>(null);

const canManageKeys = computed(() => hasRadarPermission(userStore.userInfo, "radar:keys"));

const fixedAiModel = computed(
  () =>
    billing.value?.fixed_ai_model ||
    serviceHealth.value?.fixed_ai_model ||
    FIXED_AI_MODEL_DEFAULT
);

const serviceHealthy = computed(() => serviceHealth.value?.status === "ok");

const auditActionOptions = [
  { key: "", label: "全部动作" },
  { key: "account.create", label: "account.create (登记账户)" },
  { key: "account.update", label: "account.update (更新账户)" },
  { key: "account.verify", label: "account.verify (校验密钥)" },
  { key: "account.rotate", label: "account.rotate (轮换密钥)" },
  { key: "billing.update", label: "billing.update (计费/限额变更)" },
  { key: "task.parse", label: "task.parse (需求解析)" },
  { key: "task.create", label: "task.create (创建任务)" },
  { key: "task.pause", label: "task.pause (暂停任务)" },
  { key: "task.resume", label: "task.resume (恢复任务)" },
  { key: "task.cancel", label: "task.cancel (取消任务)" },
  { key: "task.sync", label: "task.sync (补同步)" },
  { key: "task.report.download", label: "task.report.download (报告下载)" },
];

const auditOwnerOptions = [
  { key: "", label: "全部归属" },
  { key: "personal", label: "个人账户" },
  { key: "company", label: "公司账户" },
];

const defaultMaxSearchesModel = computed<string>({
  get: () => String(limitForm.default_max_searches),
  set: (v) => {
    limitForm.default_max_searches = Math.trunc(Number(v) || 0);
  },
});

const dailySearchLimitModel = computed<string>({
  get: () => String(limitForm.daily_search_limit),
  set: (v) => {
    limitForm.daily_search_limit = Math.trunc(Number(v) || 0);
  },
});

const dailyModelReqLimitModel = computed<string>({
  get: () => String(limitForm.daily_model_request_limit),
  set: (v) => {
    limitForm.daily_model_request_limit = Math.trunc(Number(v) || 0);
  },
});

const dailyModelTokenLimitModel = computed<string>({
  get: () => String(limitForm.daily_model_token_limit),
  set: (v) => {
    limitForm.daily_model_token_limit = Math.trunc(Number(v) || 0);
  },
});

const auditActionModel = computed<string>({
  get: () => auditQuery.action || "",
  set: (v) => {
    auditQuery.action = v || "";
  },
});

const auditOwnerModel = computed<string>({
  get: () => auditQuery.owner_type || "",
  set: (v) => {
    auditQuery.owner_type = (v || "") as LeadRadarAccountOwner | "";
  },
});

function auditActionTagType(action: string): AnimalTagType {
  if (action.startsWith("account.rotate") || action.startsWith("billing.")) return "warning";
  if (action.startsWith("account.")) return "primary";
  if (action.includes("cancel")) return "danger";
  return "info";
}

function formatJson(obj: Record<string, unknown> | null): string {
  if (!obj || Object.keys(obj).length === 0) return "（空）";
  return JSON.stringify(obj, null, 2);
}

function openSnapshot(log: LeadRadarAuditLogItem): void {
  activeSnapshot.value = log;
  snapshotVisible.value = true;
}

function syncFormFromBilling(): void {
  if (!billing.value) return;
  limitForm.default_max_searches = billing.value.default_max_searches;
  limitForm.daily_search_limit = billing.value.daily_search_limit;
  limitForm.daily_model_request_limit = billing.value.daily_model_request_limit;
  limitForm.daily_model_token_limit = billing.value.daily_model_token_limit;
}

async function fetchSettings(): Promise<void> {
  loading.value = true;
  try {
    const [billRes, overviewRes] = await Promise.allSettled([
      RadarAdminAPI.getBillingSettings(true),
      RadarAdminAPI.getOverview(true),
    ]);
    if (billRes.status === "fulfilled") {
      billing.value = billRes.value;
      syncFormFromBilling();
    }
    if (overviewRes.status === "fulfilled") {
      serviceHealth.value = overviewRes.value.service_health;
    }
  } finally {
    loading.value = false;
  }
}

async function handleSaveLimits(): Promise<void> {
  if (limitForm.default_max_searches < 1 || limitForm.default_max_searches > 1000) {
    message.warning("单任务默认最大搜索次数需在 1 ~ 1000 之间");
    return;
  }
  if (limitForm.daily_search_limit < 1 || limitForm.daily_search_limit > 1000000) {
    message.warning("每日搜索请求上限需在 1 ~ 1,000,000 之间");
    return;
  }
  if (limitForm.daily_model_request_limit < 1 || limitForm.daily_model_request_limit > 1000000) {
    message.warning("每日模型请求上限需在 1 ~ 1,000,000 之间");
    return;
  }
  if (limitForm.daily_model_token_limit < 1 || limitForm.daily_model_token_limit > 1000000000) {
    message.warning("每日模型 Token 上限需在 1 ~ 1,000,000,000 之间");
    return;
  }

  savingLimits.value = true;
  try {
    await RadarAdminAPI.updateBillingSettings({
      default_max_searches: limitForm.default_max_searches,
      daily_search_limit: limitForm.daily_search_limit,
      daily_model_request_limit: limitForm.daily_model_request_limit,
      daily_model_token_limit: limitForm.daily_model_token_limit,
    });
    message.success("获客预算与每日安全上限已更新");
    await fetchSettings();
    if (canManageKeys.value) {
      await fetchAuditLogs();
    }
  } finally {
    savingLimits.value = false;
  }
}

async function fetchAuditLogs(): Promise<void> {
  if (!canManageKeys.value) return;
  auditLoading.value = true;
  try {
    const page = await RadarAdminAPI.getAuditLogPage(auditQuery);
    auditLogs.value = page.list;
    auditTotal.value = page.total;
  } catch {
    auditLogs.value = [];
    auditTotal.value = 0;
  } finally {
    auditLoading.value = false;
  }
}

function handleAuditQuery(): void {
  auditQuery.pageNum = 1;
  fetchAuditLogs();
}

function handleAuditReset(): void {
  auditQuery.pageNum = 1;
  auditQuery.action = "";
  auditQuery.owner_type = "";
  auditQuery.target_id = "";
  fetchAuditLogs();
}

async function loadAll(): Promise<void> {
  await fetchSettings();
  if (canManageKeys.value) {
    await fetchAuditLogs();
  }
}

onMounted(() => {
  loadAll();
});
</script>

<style scoped lang="scss">
.lead-settings-head {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px 20px;
}

.lead-settings-head__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 6px;
}

.lead-settings-card {
  position: relative;
  z-index: 2;
  margin-top: 16px;
  padding: 20px 22px;
  background: rgba(255, 255, 255, 0.88);
  border: 2px solid var(--ai-border);
  border-radius: 24px;
  box-shadow: 0 3px 0 0 color-mix(in srgb, var(--ai-leaf-d) 8%, transparent);
}

.lead-readonly-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.lead-readonly-box {
  padding: 14px 16px;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 18px;
}

.lead-readonly-box__label {
  display: block;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.lead-readonly-box__val {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.lead-readonly-tag {
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 800;
  color: var(--ai-text-2);
  background: var(--ai-bg-2);
  border-radius: 999px;
}

.lead-readonly-box__desc {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--ai-text-2);
}

.lead-updated-at {
  font-size: 12px;
  color: var(--ai-text-2);
}

.lead-perm-notice {
  margin-bottom: 14px;
  padding: 10px 14px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text);
  background: color-mix(in srgb, var(--ai-warning) 18%, #ffffff);
  border: 1.5px dashed color-mix(in srgb, var(--ai-warning) 70%, transparent);
  border-radius: 14px;
}

.lead-limits-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.lead-limit-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lead-limit-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-limit-hint {
  font-size: 11.5px;
  color: var(--ai-text-2);
}

.lead-limits-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1.5px dashed var(--ai-border);
}

.lead-audit-filter {
  margin-top: 4px;
}

.lead-tbl-scroll {
  overflow-x: auto;
}

.lead-snapshot-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lead-snapshot-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--ai-text-2);
}

.lead-snapshot-block__title {
  margin-bottom: 6px;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-json-pre {
  margin: 0;
  padding: 12px 14px;
  max-height: 220px;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  color: var(--ai-text);
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 14px;
  white-space: pre-wrap;
  word-break: break-all;
}

@media (max-width: 960px) {
  .lead-readonly-grid,
  .lead-limits-grid {
    grid-template-columns: 1fr;
  }
}
</style>
