<!-- 校验服务商 API 密钥弹窗（Serper 强制显式确认付费查询） -->
<template>
  <AdminAnimalModal
    :visible="visible"
    title="校验服务商 API 密钥"
    width="540px"
    @update:visible="handleVisibleChange"
  >
    <div v-if="account" class="lead-verify-body">
      <div class="lead-verify-meta">
        <div class="lead-verify-row">
          <span>账户别名</span>
          <strong>{{ account.alias }}</strong>
        </div>
        <div class="lead-verify-row">
          <span>服务商 / 归属</span>
          <div class="lead-verify-tags">
            <AnimalTag type="primary">{{ getProviderLabel(account.provider) }}</AnimalTag>
            <AnimalTag :type="getOwnerTagType(account.owner_type)" dot>
              {{ getOwnerLabel(account.owner_type) }}
            </AnimalTag>
          </div>
        </div>
        <div class="lead-verify-row">
          <span>脱敏密钥与版本</span>
          <span class="cell-mono">{{ account.masked_key }} · v{{ account.key_version }}</span>
        </div>
      </div>

      <div v-if="isSerper" class="lead-serper-confirm">
        <div class="lead-serper-confirm__title">注意：Serper 校验为付费查询</div>
        <p class="lead-serper-confirm__desc">
          Serper 未提供免费的密钥探活端点，执行验证将发送 1 次最小化搜索请求并消耗 1 Credit，消耗将记入账本。
        </p>
        <label class="lead-check-row">
          <input v-model="allowPaidVerify" type="checkbox" />
          <span>我已知晓并确认允许本次 Serper 付费校验 (<code>allow_paid_verify=true</code>)</span>
        </label>
      </div>

      <div v-else class="lead-verify-note">
        将通过 113 执行服务向 {{ getProviderLabel(account.provider) }} 发起只读鉴权校验，不会暴露明文密钥。
      </div>

      <div
        v-if="lastResult"
        class="lead-verify-result"
        :class="lastResult.ok ? 'lead-verify-result--ok' : 'lead-verify-result--err'"
      >
        <AnimalTag :type="lastResult.ok ? 'success' : 'danger'" dot>
          {{ lastResult.ok ? "校验通过" : "校验失败" }}
        </AnimalTag>
        <span v-if="lastResult.detail || lastResult.message">
          {{ lastResult.detail || lastResult.message }}
        </span>
      </div>
    </div>

    <template #footer>
      <div class="develop-dialog-footer">
        <Button type="default" @click="closeModal">关闭</Button>
        <Button
          type="primary"
          :loading="submitting"
          :disabled="submitting || (isSerper && !allowPaidVerify)"
          @click="handleVerify"
        >
          {{ submitting ? "校验中..." : "开始校验" }}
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
import { getOwnerLabel, getOwnerTagType, getProviderLabel } from "@/utils/radarAdmin";
import type { RadarAccountItem, RadarVerificationResult } from "@/types/api/radar-admin";

defineOptions({ name: "LeadAccountVerifyModal" });

const props = defineProps<{
  visible: boolean;
  account: RadarAccountItem | null;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  done: [];
}>();

const submitting = ref(false);
const allowPaidVerify = ref(false);
const lastResult = ref<RadarVerificationResult | null>(null);

const isSerper = computed(() => props.account?.provider === "serper");

function handleVisibleChange(val: boolean): void {
  emit("update:visible", val);
}

function closeModal(): void {
  emit("update:visible", false);
}

async function handleVerify(): Promise<void> {
  if (!props.account) return;
  if (isSerper.value && !allowPaidVerify.value) {
    message.warning("请先勾选同意 Serper 付费校验确认框");
    return;
  }

  submitting.value = true;
  lastResult.value = null;
  try {
    const res = await RadarAdminAPI.verifyAccount(props.account.account_id, {
      allow_paid_verify: isSerper.value ? allowPaidVerify.value : false,
    });
    lastResult.value = res.verification ?? { ok: true };
    if (lastResult.value.ok) {
      message.success("密钥校验通过，账户已激活");
      emit("done");
    } else {
      message.warning(lastResult.value.detail || lastResult.value.message || "密钥校验未通过");
      emit("done");
    }
  } finally {
    submitting.value = false;
  }
}

watch(
  () => [props.visible, props.account?.account_id] as const,
  () => {
    allowPaidVerify.value = false;
    lastResult.value = null;
  }
);
</script>

<style scoped lang="scss">
.lead-verify-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lead-verify-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  background: var(--ai-paper);
  border: 1.5px dashed var(--ai-border);
  border-radius: 14px;
}

.lead-verify-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;

  > span:first-child {
    color: var(--ai-text-2);
    font-weight: 700;
  }
}

.lead-verify-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lead-verify-note {
  padding: 10px 14px;
  font-size: 12.5px;
  color: var(--ai-text-2);
  background: var(--ai-bg-card);
  border: 1.5px solid var(--ai-border);
  border-radius: 12px;
}

.lead-serper-confirm {
  padding: 12px 14px;
  background: color-mix(in srgb, var(--ai-warning) 20%, #ffffff);
  border: 1.5px dashed color-mix(in srgb, var(--ai-warning) 75%, transparent);
  border-radius: 14px;
}

.lead-serper-confirm__title {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-serper-confirm__desc {
  margin: 4px 0 8px;
  font-size: 12px;
  color: var(--ai-text-2);
}

.lead-check-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text);
  cursor: pointer;

  input {
    margin-top: 3px;
    accent-color: var(--ai-primary);
  }
}

.lead-verify-result {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  font-size: 12.5px;
  font-weight: 700;
  border-radius: 12px;
  border: 1.5px solid var(--ai-border);
}

.lead-verify-result--ok {
  background: color-mix(in srgb, var(--ai-success) 12%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-success) 45%, transparent);
}

.lead-verify-result--err {
  background: color-mix(in srgb, var(--ai-red) 10%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-red) 45%, transparent);
}
</style>
