<!-- 原子轮换服务商 API 密钥弹窗 -->
<template>
  <AdminAnimalModal
    :visible="visible"
    title="原子轮换 API 密钥"
    width="560px"
    @update:visible="handleVisibleChange"
  >
    <div v-if="account" class="lead-rotate-body">
      <div v-if="isPlainHttp" class="lead-http-inline">
        当前为明文 HTTP 访问，请仅在可信内网环境中轮换密钥。
      </div>

      <div class="lead-rotate-meta">
        <div class="lead-rotate-row">
          <span>目标账户</span>
          <strong>{{ account.alias }}</strong>
        </div>
        <div class="lead-rotate-row">
          <span>服务商 / 归属</span>
          <div class="lead-rotate-tags">
            <AnimalTag type="primary">{{ getProviderLabel(account.provider) }}</AnimalTag>
            <AnimalTag :type="getOwnerTagType(account.owner_type)" dot>
              {{ getOwnerLabel(account.owner_type) }}
            </AnimalTag>
          </div>
        </div>
        <div class="lead-rotate-row">
          <span>当前脱敏密钥与版本</span>
          <span class="cell-mono">{{ account.masked_key }} · v{{ account.key_version }}</span>
        </div>
      </div>

      <div class="lead-rotate-field">
        <label class="lead-rotate-label">新 API 密钥（绝不回填旧密钥） <span class="lead-req">*</span></label>
        <Input
          v-model="newApiKey"
          type="password"
          placeholder="请输入新的 API Key（将携带期望版本号原子校验并切换）"
          :maxlength="512"
          autocomplete="new-password"
        />
        <span class="lead-rotate-hint">
          轮换提交时将携带 <code>expected_key_version={{ account.key_version }}</code> 防止并发覆盖；新密钥验证失败不会破坏当前生效版本。
        </span>
      </div>

      <div v-if="isSerper" class="lead-serper-confirm">
        <div class="lead-serper-confirm__title">Serper 付费轮换校验确认</div>
        <p class="lead-serper-confirm__desc">
          轮换 Serper 密钥时需执行 1 次真实查询校验新密钥有效性，将消耗 1 Credit。
        </p>
        <label class="lead-check-row">
          <input v-model="allowPaidVerify" type="checkbox" />
          <span>我已知晓并同意本次 Serper 轮换校验消耗 1 次付费查询额度 (<code>allow_paid_verify</code>)</span>
        </label>
      </div>
    </div>

    <template #footer>
      <div class="develop-dialog-footer">
        <Button type="default" @click="closeModal">取消</Button>
        <Button
          type="primary"
          :loading="submitting"
          :disabled="submitDisabled"
          @click="handleRotate"
        >
          确认校验并轮换密钥
        </Button>
      </div>
    </template>
  </AdminAnimalModal>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { Button, Input } from "animal-island-vue";
import AdminAnimalModal from "@/components/AdminPage/AdminAnimalModal.vue";
import AnimalTag from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { message } from "@/utils/feedback";
import {
  getOwnerLabel,
  getOwnerTagType,
  getProviderLabel,
  isPlainHttpContext,
} from "@/utils/radarAdmin";
import type { RadarAccountItem } from "@/types/api/radar-admin";

defineOptions({ name: "LeadAccountRotateModal" });

const props = defineProps<{
  visible: boolean;
  account: RadarAccountItem | null;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  done: [];
}>();

const submitting = ref(false);
// 明文新密钥绝不持久化，关闭或成功后立即置空
const newApiKey = ref("");
const allowPaidVerify = ref(false);

const isPlainHttp = computed(() => isPlainHttpContext());
const isSerper = computed(() => props.account?.provider === "serper");

const submitDisabled = computed(() => {
  if (submitting.value || !props.account) return true;
  if (newApiKey.value.trim().length < 4) return true;
  if (isSerper.value && !allowPaidVerify.value) return true;
  return false;
});

function clearSecrets(): void {
  newApiKey.value = "";
  allowPaidVerify.value = false;
}

function handleVisibleChange(val: boolean): void {
  if (!val) clearSecrets();
  emit("update:visible", val);
}

function closeModal(): void {
  clearSecrets();
  emit("update:visible", false);
}

async function handleRotate(): Promise<void> {
  if (!props.account) return;
  const cleanKey = newApiKey.value.trim();
  if (cleanKey.length < 4) {
    message.warning("请输入有效的新 API 密钥（至少 4 位）");
    return;
  }
  if (isSerper.value && !allowPaidVerify.value) {
    message.warning("请先勾选确认 Serper 付费校验提示");
    return;
  }

  submitting.value = true;
  try {
    const res = await RadarAdminAPI.rotateAccount(props.account.account_id, {
      new_api_key: cleanKey,
      expected_key_version: props.account.key_version,
      allow_paid_verify: isSerper.value ? allowPaidVerify.value : false,
    });
    clearSecrets();
    const newVer = res.account?.key_version ?? (props.account.key_version + 1);
    message.success(`密钥轮换成功，当前生效版本已升级为 v${newVer}`);
    emit("done");
    closeModal();
  } finally {
    submitting.value = false;
  }
}

watch(
  () => [props.visible, props.account?.account_id] as const,
  () => {
    clearSecrets();
  }
);

onBeforeUnmount(() => {
  clearSecrets();
});
</script>

<style scoped lang="scss">
.lead-rotate-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lead-http-inline {
  padding: 9px 12px;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-red);
  background: color-mix(in srgb, var(--ai-red) 10%, #ffffff);
  border: 1.5px solid color-mix(in srgb, var(--ai-red) 40%, transparent);
  border-radius: 12px;
}

.lead-rotate-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  background: var(--ai-paper);
  border: 1.5px dashed var(--ai-border);
  border-radius: 14px;
}

.lead-rotate-row {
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

.lead-rotate-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lead-rotate-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lead-rotate-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-req {
  color: var(--ai-red);
}

.lead-rotate-hint {
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--ai-text-2);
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
</style>
