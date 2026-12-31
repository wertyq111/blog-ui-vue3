<!-- 个人 / 公司费用归属切换预检与确认弹窗 -->
<template>
  <AdminAnimalModal
    :visible="visible"
    :title="`费用归属切换预检 → ${getOwnerLabel(targetOwner)}`"
    width="660px"
    @update:visible="handleVisibleChange"
  >
    <div v-loading="preflightLoading" class="lead-switch-body">
      <template v-if="preflight">
        <div class="lead-switch-summary">
          <div class="lead-switch-pair">
            <span class="lead-switch-k">当前扣费主体</span>
            <AnimalTag :type="getOwnerTagType(preflight.current_settings.active_owner)" dot>
              {{ getOwnerLabel(preflight.current_settings.active_owner) }}
            </AnimalTag>
          </div>
          <span class="lead-switch-arrow">→</span>
          <div class="lead-switch-pair">
            <span class="lead-switch-k">切换后扣费主体</span>
            <AnimalTag :type="getOwnerTagType(preflight.target_owner)" dot>
              {{ getOwnerLabel(preflight.target_owner) }}
            </AnimalTag>
          </div>
        </div>

        <!-- 公司账户就绪检查（切向公司时重点展示） -->
        <div v-if="targetOwner === 'company'" class="lead-ready-panel">
          <div class="lead-ready-panel__title">公司账户就绪状态</div>
          <div class="lead-ready-row">
            <AnimalTag :type="preflight.company_readiness.search_ready ? 'success' : 'danger'" dot>
              搜索账户：{{ preflight.company_readiness.search_ready ? "已就绪" : "未就绪（必须至少 1 个）" }}
            </AnimalTag>
            <AnimalTag
              :type="preflight.company_readiness.siliconflow_ready ? 'success' : 'warning'"
              dot
            >
              SiliconFlow 模型账户：{{
                preflight.company_readiness.siliconflow_ready ? "已就绪" : "未配置（AI 解析/决策暂不可用）"
              }}
            </AnimalTag>
          </div>
          <p v-if="!preflight.company_readiness.siliconflow_ready" class="lead-ready-note">
            提示：公司 SiliconFlow 账户未就绪时仍可切换到公司计费（纯程序任务正常运行），但自然语言解析与 DeepSeek 分阶段决策将受阻，直到登记公司 SiliconFlow 密钥。
          </p>
        </div>

        <!-- 阻塞项说明 -->
        <div v-if="hardBlockers.length" class="lead-blocker-box lead-blocker-box--danger">
          <div class="lead-blocker-box__title">存在硬性阻塞项（请先处理后再切换）</div>
          <ul class="lead-blocker-list">
            <li v-for="code in hardBlockers" :key="code">
              {{ BILLING_BLOCKER_LABELS[code] || code }}
            </li>
          </ul>
        </div>

        <!-- 在途运行中个人任务 -->
        <div
          v-if="targetOwner === 'company' && inFlightTasks.length"
          class="lead-tasks-box lead-tasks-box--danger"
        >
          <div class="lead-tasks-box__title">
            运行中 / 决策中的个人任务（{{ inFlightTasks.length }} 个，必须先暂停或等待结束）
          </div>
          <div class="lead-task-chips">
            <AnimalTag v-for="item in inFlightTasks" :key="item.key" type="danger">
              {{ item.label }}
            </AnimalTag>
          </div>
        </div>

        <!-- 待执行 / 已暂停的个人任务（需要显式勾选确认冻结） -->
        <div
          v-if="targetOwner === 'company' && waitingTasks.length"
          class="lead-tasks-box lead-tasks-box--warn"
        >
          <div class="lead-tasks-box__title">
            排队中 / 已暂停的个人任务（{{ waitingTasks.length }} 个）
          </div>
          <div class="lead-task-chips">
            <AnimalTag v-for="item in waitingTasks" :key="item.key" type="warning">
              {{ item.label }}
            </AnimalTag>
          </div>
          <label class="lead-freeze-check">
            <input v-model="freezePersonalTasks" type="checkbox" />
            <span>
              我明确确认冻结上述个人任务（<code>freeze_personal_tasks = true</code>）；冻结后这些个人任务不可继续消费公司或个人额度，确保账目严格隔离。
            </span>
          </label>
        </div>

        <div
          v-if="!hardBlockers.length && (!waitingTasks.length || targetOwner === 'personal')"
          class="lead-pass-box"
        >
          预检通过：当前无阻塞在途任务，确认后将立即切换服务端付费归属至
          <strong>{{ getOwnerLabel(targetOwner) }}</strong>。
        </div>
      </template>
    </div>

    <template #footer>
      <div class="develop-dialog-footer">
        <Button type="default" @click="closeModal">取消</Button>
        <Button
          type="default"
          size="small"
          :loading="preflightLoading"
          @click="runPreflight"
        >
          重新预检
        </Button>
        <Button
          type="primary"
          :loading="submitting"
          :disabled="confirmDisabled"
          @click="handleConfirmSwitch"
        >
          确认切换为{{ getOwnerLabel(targetOwner) }}
        </Button>
      </div>
    </template>
  </AdminAnimalModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Button } from "animal-island-vue";
import AdminAnimalModal from "@/components/AdminPage/AdminAnimalModal.vue";
import AnimalTag from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { message } from "@/utils/feedback";
import {
  BILLING_BLOCKER_LABELS,
  getOwnerLabel,
  getOwnerTagType,
  normalizeBlockingTaskRef,
} from "@/utils/radarAdmin";
import type {
  LeadRadarAccountOwner,
  RadarBillingPreflightResponse,
} from "@/types/api/radar-admin";

defineOptions({ name: "LeadBillingSwitchModal" });

const props = defineProps<{
  visible: boolean;
  targetOwner: LeadRadarAccountOwner;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  done: [];
}>();

const preflightLoading = ref(false);
const submitting = ref(false);
const preflight = ref<RadarBillingPreflightResponse | null>(null);
const freezePersonalTasks = ref(false);

const inFlightTasks = computed(() =>
  (preflight.value?.blocking_tasks?.in_flight ?? []).map((item, idx) =>
    normalizeBlockingTaskRef(item, idx)
  )
);
const waitingTasks = computed(() =>
  (preflight.value?.blocking_tasks?.waiting ?? []).map((item, idx) =>
    normalizeBlockingTaskRef(item, idx)
  )
);

const hardBlockers = computed(() =>
  (preflight.value?.blockers ?? []).filter((code) => code !== "personal_tasks_require_freeze")
);

const confirmDisabled = computed(() => {
  if (preflightLoading.value || submitting.value || !preflight.value) return true;
  if (hardBlockers.value.length > 0) return true;
  if (props.targetOwner === "company" && inFlightTasks.value.length > 0) return true;
  if (
    props.targetOwner === "company" &&
    waitingTasks.value.length > 0 &&
    !freezePersonalTasks.value
  ) {
    return true;
  }
  return false;
});

async function runPreflight(): Promise<void> {
  preflightLoading.value = true;
  freezePersonalTasks.value = false;
  try {
    preflight.value = await RadarAdminAPI.preflightBillingSwitch({
      active_owner: props.targetOwner,
    });
  } catch {
    preflight.value = null;
  } finally {
    preflightLoading.value = false;
  }
}

async function handleConfirmSwitch(): Promise<void> {
  if (confirmDisabled.value) return;
  submitting.value = true;
  try {
    const res = await RadarAdminAPI.updateBillingSettings({
      active_owner: props.targetOwner,
      freeze_personal_tasks:
        props.targetOwner === "company" && waitingTasks.value.length > 0
          ? freezePersonalTasks.value
          : false,
    });
    const frozenCount = res.frozen_task_ids?.length ?? 0;
    message.success(
      frozenCount > 0
        ? `费用归属已切换至${getOwnerLabel(props.targetOwner)}，并已冻结 ${frozenCount} 个历史个人任务`
        : `费用归属已切换至${getOwnerLabel(props.targetOwner)}`
    );
    emit("done");
    closeModal();
  } finally {
    submitting.value = false;
  }
}

function handleVisibleChange(val: boolean): void {
  emit("update:visible", val);
}

function closeModal(): void {
  emit("update:visible", false);
}

watch(
  () => [props.visible, props.targetOwner] as const,
  ([vis]) => {
    if (vis) {
      runPreflight();
    }
  }
);
</script>

<style scoped lang="scss">
.lead-switch-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 120px;
}

.lead-switch-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 14px 20px;
  padding: 14px 16px;
  background: var(--ai-paper);
  border: 2px dashed var(--ai-border);
  border-radius: 16px;
}

.lead-switch-pair {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.lead-switch-k {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-switch-arrow {
  font-size: 20px;
  font-weight: 900;
  color: var(--ai-primary-active);
}

.lead-ready-panel {
  padding: 12px 14px;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 14px;
}

.lead-ready-panel__title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-ready-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lead-ready-note {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--ai-text-2);
}

.lead-blocker-box,
.lead-tasks-box {
  padding: 12px 14px;
  border-radius: 14px;
  border: 1.5px solid var(--ai-border);
}

.lead-blocker-box--danger,
.lead-tasks-box--danger {
  background: color-mix(in srgb, var(--ai-red) 10%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-red) 45%, transparent);
}

.lead-tasks-box--warn {
  background: color-mix(in srgb, var(--ai-warning) 18%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-warning) 70%, transparent);
}

.lead-blocker-box__title,
.lead-tasks-box__title {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  margin-bottom: 6px;
}

.lead-blocker-list {
  margin: 0;
  padding-left: 18px;
  list-style: disc;

  li {
    list-style: disc;
    font-size: 12.5px;
    line-height: 1.6;
  }
}

.lead-task-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.lead-freeze-check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.55;
  color: var(--ai-text);
  cursor: pointer;

  input {
    margin-top: 3px;
    accent-color: var(--ai-primary);
  }
}

.lead-pass-box {
  padding: 12px 14px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ai-text);
  background: color-mix(in srgb, var(--ai-success) 12%, #ffffff);
  border: 1.5px solid color-mix(in srgb, var(--ai-success) 45%, transparent);
  border-radius: 14px;
}
</style>
