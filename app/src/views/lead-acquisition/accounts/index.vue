<!-- API 密钥管理与个人/公司费用归属切换 -->
<template>
  <div class="page-card lead-accounts-page">
    <div class="page-head">
      <div class="page-eyebrow">INTELLIGENT LEAD ACQUISITION</div>
      <h1 class="page-title">API 密钥管理</h1>
      <p class="page-desc">
        统一管理个人与公司服务商凭证（Tavily / Serper / DeepSeek / SiliconFlow）及费用归属预检切换；仅回显脱敏密钥，严禁明文落盘。
      </p>
    </div>

    <!-- 明文 HTTP 协议安全提示横幅（非 HTTPS 强制显示） -->
    <div v-if="isPlainHttp" class="lead-http-banner" role="alert">
      <AnimalTag type="danger" dot>非 HTTPS 明文连接告警</AnimalTag>
      <span>
        当前浏览器通过明文 HTTP 访问本页，录入或轮换 API 密钥时凭证将在内网 HTTP 链路上未加密传输；请仅在可信内网操作并尽快配置 HTTPS。
      </span>
    </div>

    <!-- 权限拦截保护（严格仅限 radar:keys） -->
    <div v-if="!canManageKeys" class="lead-no-perm-card">
      <div class="lead-no-perm-card__title">无权访问 API 密钥与费用归属管理</div>
      <p class="lead-no-perm-card__desc">
        该页面严格受 <code>radar:keys</code> 权限保护，请联系超级管理员授权后再操作。
      </p>
    </div>

    <template v-else>
      <!-- 1. 个人 <-> 公司费用归属切换卡片 -->
      <section v-loading="billingLoading" class="lead-billing-card">
        <div class="lead-billing-head">
          <div>
            <div class="list-title">当前费用归属与个人/公司一键切换</div>
            <div class="list-sub">
              切换前强制执行只读预检（dry_run=true），核查公司搜索与模型账户就绪度及在途个人任务。
            </div>
          </div>

          <div class="lead-billing-payer">
            <span class="lead-billing-payer__label">当前扣费归属：</span>
            <AnimalTag :type="getOwnerTagType(activeOwner)" dot>
              {{ getOwnerLabel(activeOwner) }}
            </AnimalTag>
            <Button
              v-hasPerm="'radar:keys'"
              type="primary"
              size="small"
              @click="openBillingSwitchModal(activeOwner === 'personal' ? 'company' : 'personal')"
            >
              {{ activeOwner === "personal" ? "预检并切换为公司账户" : "预检并切回个人账户" }}
            </Button>
          </div>
        </div>

        <div v-if="billing" class="lead-readiness-grid">
          <div class="lead-readiness-box">
            <div class="lead-readiness-box__head">
              <AnimalTag type="warning" dot>个人账户池 (personal)</AnimalTag>
              <span v-if="activeOwner === 'personal'" class="lead-active-pill">当前扣费中</span>
            </div>
            <div class="lead-readiness-box__tags">
              <AnimalTag :type="billing.readiness?.personal?.search_ready ? 'success' : 'default'">
                搜索：{{ billing.readiness?.personal?.search_ready ? "已就绪" : "未就绪" }}
              </AnimalTag>
              <AnimalTag
                :type="billing.readiness?.personal?.siliconflow_ready ? 'success' : 'default'"
              >
                SiliconFlow：{{
                  billing.readiness?.personal?.siliconflow_ready ? "已就绪" : "未就绪"
                }}
              </AnimalTag>
            </div>
            <div class="lead-readiness-box__sub cell-mono">
              在途个人任务：运行 {{ billing.personal_tasks?.in_flight?.length ?? 0 }} · 排队
              {{ billing.personal_tasks?.queued?.length ?? 0 }} · 暂停
              {{ billing.personal_tasks?.paused?.length ?? 0 }}
              <template v-if="billing.personal_tasks?.frozen?.length">
                · 已冻结 {{ billing.personal_tasks.frozen.length }}
              </template>
            </div>
          </div>

          <div class="lead-readiness-box">
            <div class="lead-readiness-box__head">
              <AnimalTag type="primary" dot>公司账户池 (company)</AnimalTag>
              <span v-if="activeOwner === 'company'" class="lead-active-pill">当前扣费中</span>
            </div>
            <div class="lead-readiness-box__tags">
              <AnimalTag :type="billing.readiness?.company?.search_ready ? 'success' : 'danger'">
                搜索：{{ billing.readiness?.company?.search_ready ? "已就绪" : "未就绪" }}
              </AnimalTag>
              <AnimalTag
                :type="billing.readiness?.company?.siliconflow_ready ? 'success' : 'warning'"
              >
                SiliconFlow：{{
                  billing.readiness?.company?.siliconflow_ready ? "已就绪" : "未就绪"
                }}
              </AnimalTag>
            </div>
            <div class="lead-readiness-box__sub cell-mono">
              固定只读模型：{{ billing.fixed_ai_model }}
            </div>
          </div>
        </div>
      </section>

      <!-- 2. 服务商账户筛选条 -->
      <div class="filter-bar" style="z-index: 10; margin-top: 16px">
        <div class="filter-field">
          <label class="filter-label">费用归属：</label>
          <AnimalSelect
            v-model="ownerFilterModel"
            class="filter-select"
            placeholder="全部归属"
            :options="ownerOptions"
          />
        </div>
        <div class="filter-field">
          <label class="filter-label">服务商：</label>
          <AnimalSelect
            v-model="providerFilterModel"
            class="filter-select"
            placeholder="全部服务商"
            :options="providerOptions"
          />
        </div>
        <Button type="primary" size="small" @click="fetchAccounts">
          <SystemIco name="search" :size="13" />
          查询
        </Button>
        <Button type="default" size="small" @click="handleResetFilters">重置</Button>
      </div>

      <!-- 3. 脱敏服务商账户表格 -->
      <div class="list-card">
        <div class="list-head">
          <div>
            <div class="list-title">服务商账户列表（仅脱敏展示）</div>
            <div class="list-sub">
              支持登记、编辑元数据、密钥验证（Serper 需显式确认付费）、原子轮换与吊销。
            </div>
          </div>
        </div>

        <div class="toolbar">
          <Button v-hasPerm="'radar:keys'" type="primary" size="small" @click="openAddModal">
            <SystemIco name="plus" :size="13" />
            登记服务商账户
          </Button>
          <div class="toolbar-spacer" />
          <div class="tool-group">
            <Button class="btn-icon" type="default" size="small" title="刷新" @click="loadAll">
              <SystemIco name="refresh" :size="14" />
            </Button>
          </div>
        </div>

        <div v-loading="accountsLoading" class="tbl-wrap lead-tbl-scroll">
          <table class="tbl">
            <thead>
              <tr>
                <th style="text-align: left; min-width: 170px">账户别名 / ID</th>
                <th style="min-width: 120px">服务商</th>
                <th style="min-width: 100px">费用归属</th>
                <th style="min-width: 155px">脱敏密钥 / 版本</th>
                <th style="min-width: 76px">优先级</th>
                <th style="min-width: 85px">启用</th>
                <th style="min-width: 96px">账户状态</th>
                <th style="min-width: 150px">最近校验</th>
                <th style="min-width: 110px">剩余额度</th>
                <th style="min-width: 210px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in accounts" :key="row.account_id">
                <td class="tbl-name-cell">
                  <div class="lead-acc-alias">{{ row.alias }}</div>
                  <div class="lead-acc-id cell-mono">{{ row.account_id }}</div>
                </td>
                <td>
                  <AnimalTag type="primary">{{ getProviderLabel(row.provider) }}</AnimalTag>
                </td>
                <td>
                  <AnimalTag :type="getOwnerTagType(row.owner_type)" dot>
                    {{ getOwnerLabel(row.owner_type) }}
                  </AnimalTag>
                </td>
                <td>
                  <div class="cell-mono">{{ row.masked_key }}</div>
                  <div class="lead-sub-cell cell-mono">v{{ row.key_version }}</div>
                </td>
                <td class="cell-num">{{ row.priority }}</td>
                <td>
                  <Switch
                    :model-value="row.enabled"
                    :loading="toggleLoadingId === row.account_id"
                    :disabled="row.status === 'revoked'"
                    @update:model-value="(val: boolean) => handleToggleEnabled(row, val)"
                  />
                </td>
                <td>
                  <AnimalTag :type="getAccountStatusMeta(row.status).tagType" dot>
                    {{ getAccountStatusMeta(row.status).label }}
                  </AnimalTag>
                </td>
                <td>
                  <div class="cell-mono">{{ formatDateTime(row.last_verified_at || undefined) }}</div>
                  <div v-if="row.last_verify_status" class="lead-sub-cell">
                    {{ row.last_verify_status }}
                  </div>
                </td>
                <td class="cell-mono">{{ formatAccountQuota(row.last_quota) }}</td>
                <td>
                  <span class="tbl-actions lead-acc-actions">
                    <span
                      v-if="row.status !== 'revoked'"
                      v-hasPerm="'radar:keys'"
                      class="action-link act-edit"
                      @click="openEditModal(row)"
                    >
                      编辑
                    </span>
                    <span
                      v-if="row.status !== 'revoked'"
                      v-hasPerm="'radar:keys'"
                      class="action-link act-assign"
                      @click="openVerifyModal(row)"
                    >
                      验证
                    </span>
                    <span
                      v-if="row.status !== 'revoked'"
                      v-hasPerm="'radar:keys'"
                      class="action-link act-edit"
                      @click="openRotateModal(row)"
                    >
                      轮换密钥
                    </span>
                    <span
                      v-if="row.status !== 'revoked'"
                      v-hasPerm="'radar:keys'"
                      class="action-link act-del"
                      @click="handleRevoke(row)"
                    >
                      吊销
                    </span>
                    <span v-if="row.status === 'revoked'" class="cell-empty">已吊销</span>
                  </span>
                </td>
              </tr>
              <tr v-if="!accountsLoading && accounts.length === 0" class="empty-row">
                <td colspan="10">暂无服务商账户，点击「登记服务商账户」录入首条密钥</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 子弹窗组件 -->
      <AccountEditModal v-model:visible="editVisible" :account="editingAccount" @done="loadAll" />
      <AccountRotateModal
        v-model:visible="rotateVisible"
        :account="rotatingAccount"
        @done="loadAll"
      />
      <AccountVerifyModal
        v-model:visible="verifyVisible"
        :account="verifyingAccount"
        @done="loadAll"
      />
      <BillingSwitchModal
        v-model:visible="switchVisible"
        :target-owner="switchTargetOwner"
        @done="loadAll"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { Button, Switch } from "animal-island-vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import AnimalTag from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { useUserStore } from "@/store";
import { confirm, message } from "@/utils/feedback";
import { formatDateTime } from "@/utils/format";
import {
  ACCOUNT_PROVIDER_LABELS,
  formatAccountQuota,
  getAccountStatusMeta,
  getOwnerLabel,
  getOwnerTagType,
  getProviderLabel,
  hasRadarPermission,
  isPlainHttpContext,
} from "@/utils/radarAdmin";
import type {
  LeadRadarAccountOwner,
  LeadRadarAccountProvider,
  RadarAccountItem,
  RadarAccountQueryParams,
  RadarBillingSettings,
} from "@/types/api/radar-admin";
import AccountEditModal from "./account-edit.vue";
import AccountRotateModal from "./account-rotate.vue";
import AccountVerifyModal from "./account-verify.vue";
import BillingSwitchModal from "./billing-switch-modal.vue";

defineOptions({ name: "lead-acquisition-accounts" });

const userStore = useUserStore();

const billingLoading = ref(false);
const accountsLoading = ref(false);
const toggleLoadingId = ref<string>("");

const billing = ref<RadarBillingSettings | null>(null);
const accounts = ref<RadarAccountItem[]>([]);

const filters = reactive<RadarAccountQueryParams>({
  owner_type: "",
  provider: "",
});

const editVisible = ref(false);
const editingAccount = ref<RadarAccountItem | null>(null);

const rotateVisible = ref(false);
const rotatingAccount = ref<RadarAccountItem | null>(null);

const verifyVisible = ref(false);
const verifyingAccount = ref<RadarAccountItem | null>(null);

const switchVisible = ref(false);
const switchTargetOwner = ref<LeadRadarAccountOwner>("company");

const canManageKeys = computed(() => hasRadarPermission(userStore.userInfo, "radar:keys"));
const isPlainHttp = computed(() => isPlainHttpContext());
const activeOwner = computed<LeadRadarAccountOwner>(() => billing.value?.active_owner ?? "personal");

const ownerOptions = [
  { key: "", label: "全部归属" },
  { key: "personal", label: "个人账户" },
  { key: "company", label: "公司账户" },
];

const providerOptions = [
  { key: "", label: "全部服务商" },
  ...Object.entries(ACCOUNT_PROVIDER_LABELS).map(([key, label]) => ({ key, label })),
];

const ownerFilterModel = computed<string>({
  get: () => filters.owner_type || "",
  set: (v) => {
    filters.owner_type = (v || "") as LeadRadarAccountOwner | "";
  },
});

const providerFilterModel = computed<string>({
  get: () => filters.provider || "",
  set: (v) => {
    filters.provider = (v || "") as LeadRadarAccountProvider | "";
  },
});

async function fetchBilling(): Promise<void> {
  if (!canManageKeys.value) return;
  billingLoading.value = true;
  try {
    billing.value = await RadarAdminAPI.getBillingSettings(true);
  } catch {
    billing.value = null;
  } finally {
    billingLoading.value = false;
  }
}

async function fetchAccounts(): Promise<void> {
  if (!canManageKeys.value) return;
  accountsLoading.value = true;
  try {
    const res = await RadarAdminAPI.getAccounts(filters);
    accounts.value = res.items || [];
  } catch {
    accounts.value = [];
  } finally {
    accountsLoading.value = false;
  }
}

async function loadAll(): Promise<void> {
  await Promise.all([fetchBilling(), fetchAccounts()]);
}

function handleResetFilters(): void {
  filters.owner_type = "";
  filters.provider = "";
  fetchAccounts();
}

function openAddModal(): void {
  editingAccount.value = null;
  editVisible.value = true;
}

function openEditModal(row: RadarAccountItem): void {
  editingAccount.value = row;
  editVisible.value = true;
}

function openRotateModal(row: RadarAccountItem): void {
  rotatingAccount.value = row;
  rotateVisible.value = true;
}

function openVerifyModal(row: RadarAccountItem): void {
  verifyingAccount.value = row;
  verifyVisible.value = true;
}

function openBillingSwitchModal(target: LeadRadarAccountOwner): void {
  switchTargetOwner.value = target;
  switchVisible.value = true;
}

async function handleToggleEnabled(row: RadarAccountItem, nextVal: boolean): Promise<void> {
  if (row.status === "revoked") return;
  toggleLoadingId.value = row.account_id;
  try {
    const res = await RadarAdminAPI.updateAccount(row.account_id, { enabled: nextVal });
    row.enabled = res.account?.enabled ?? nextVal;
    if (res.account?.status) row.status = res.account.status;
    message.success(nextVal ? `已启用账户 ${row.alias}` : `已停用账户 ${row.alias}`);
    await fetchBilling();
  } catch {
    // 失败时单向绑定保持原值自动回滚
  } finally {
    toggleLoadingId.value = "";
  }
}

async function handleRevoke(row: RadarAccountItem): Promise<void> {
  try {
    await confirm(
      `确定吊销账户「${row.alias}」(${row.masked_key}) 吗？吊销后该密钥立即失效，绑定此密钥的在途任务将暂停并需重绑同归属密钥。`,
      "吊销服务商密钥",
      { confirmButtonText: "确认吊销", cancelButtonText: "取消", type: "warning" }
    );
  } catch {
    return;
  }

  try {
    await RadarAdminAPI.updateAccount(row.account_id, { revoke: true });
    message.success(`账户 ${row.alias} 已吊销`);
    await loadAll();
  } catch {
    // 拦截器已提示
  }
}

onMounted(() => {
  if (canManageKeys.value) {
    loadAll();
  }
});
</script>

<style scoped lang="scss">
.lead-http-banner {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 12px;
  margin-bottom: 16px;
  padding: 12px 16px;
  font-size: 12.5px;
  font-weight: 800;
  line-height: 1.55;
  color: var(--ai-text);
  background: color-mix(in srgb, var(--ai-red) 10%, #ffffff);
  border: 2px dashed color-mix(in srgb, var(--ai-red) 55%, transparent);
  border-radius: 18px;
}

.lead-no-perm-card {
  position: relative;
  z-index: 2;
  padding: 36px 24px;
  text-align: center;
  background: var(--ai-paper);
  border: 2px dashed var(--ai-border);
  border-radius: 22px;
}

.lead-no-perm-card__title {
  font-size: 17px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-no-perm-card__desc {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--ai-text-2);
}

.lead-billing-card {
  position: relative;
  z-index: 2;
  padding: 18px 22px;
  background: rgba(255, 255, 255, 0.9);
  border: 2px solid var(--ai-border);
  border-radius: 24px;
  box-shadow: 0 3px 0 0 color-mix(in srgb, var(--ai-leaf-d) 8%, transparent);
}

.lead-billing-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  margin-bottom: 14px;
}

.lead-billing-payer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.lead-billing-payer__label {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.lead-readiness-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.lead-readiness-box {
  padding: 14px 16px;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 18px;
}

.lead-readiness-box__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lead-active-pill {
  padding: 2px 10px;
  font-size: 11px;
  font-weight: 800;
  color: var(--ai-primary-active);
  background: var(--ai-primary-bg);
  border-radius: 999px;
}

.lead-readiness-box__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.lead-readiness-box__sub {
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--ai-text-2);
}

.lead-tbl-scroll {
  overflow-x: auto;
}

.lead-acc-alias {
  font-weight: 800;
  color: var(--ai-text);
}

.lead-acc-id {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--ai-text-2);
}

.lead-sub-cell {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--ai-text-2);
}

.lead-acc-actions {
  flex-wrap: wrap;
  gap: 8px 10px;
}

@media (max-width: 820px) {
  .lead-readiness-grid {
    grid-template-columns: 1fr;
  }
}
</style>
