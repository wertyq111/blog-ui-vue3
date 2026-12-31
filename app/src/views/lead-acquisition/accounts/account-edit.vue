<!-- 新增 / 编辑服务商账户弹窗 -->
<template>
  <AdminAnimalModal
    :visible="visible"
    :title="isEdit ? '编辑服务商账户元数据' : '登记新服务商账户'"
    width="680px"
    @update:visible="handleVisibleChange"
  >
    <div class="lead-acc-form">
      <div v-if="isPlainHttp" class="lead-http-inline">
        当前为明文 HTTP 访问，请仅在可信内网环境中录入 API 密钥。
      </div>

      <div class="field-desc">
        {{
          isEdit
            ? "编辑模式仅允许修改别名、优先级与启停状态；服务商与费用归属创建后不可篡改。"
            : "密钥仅提交至后端加密金库，前端不写入 localStorage/sessionStorage 或 URL，提交后立即清空。"
        }}
      </div>

      <!-- 编辑态只读展示服务商与费用归属 -->
      <div v-if="isEdit && account" class="lead-immutable-strip">
        <div class="lead-immutable-item">
          <span>服务商（不可改）</span>
          <AnimalTag type="primary">{{ getProviderLabel(account.provider) }}</AnimalTag>
        </div>
        <div class="lead-immutable-item">
          <span>费用归属（不可改）</span>
          <AnimalTag :type="getOwnerTagType(account.owner_type)" dot>
            {{ getOwnerLabel(account.owner_type) }}
          </AnimalTag>
        </div>
        <div class="lead-immutable-item">
          <span>脱敏密钥</span>
          <span class="cell-mono">{{ account.masked_key }} · v{{ account.key_version }}</span>
        </div>
      </div>

      <div class="lead-modal-grid">
        <template v-if="!isEdit">
          <div class="lead-modal-field">
            <label class="lead-modal-label">服务商 <span class="lead-req">*</span></label>
            <AnimalSelect
              v-model="providerModel"
              :options="providerOptions"
              placeholder="请选择服务商"
            />
          </div>

          <div class="lead-modal-field">
            <label class="lead-modal-label">费用归属 <span class="lead-req">*</span></label>
            <AnimalSelect
              v-model="ownerModel"
              :options="ownerOptions"
              placeholder="请选择费用归属"
            />
          </div>
        </template>

        <div class="lead-modal-field">
          <label class="lead-modal-label">账户别名 <span class="lead-req">*</span></label>
          <Input
            v-model="form.alias"
            placeholder="例如：公司 Tavily 主号 / 个人 SiliconFlow"
            :maxlength="80"
            allow-clear
          />
        </div>

        <div class="lead-modal-field">
          <label class="lead-modal-label">优先级（越小越优先，1 ~ 10000）</label>
          <Input v-model="priorityModel" type="number" placeholder="默认 100" />
        </div>

        <div v-if="!isEdit" class="lead-modal-field lead-modal-field--full">
          <label class="lead-modal-label">API 密钥 <span class="lead-req">*</span></label>
          <Input
            v-model="apiKeyInput"
            type="password"
            placeholder="粘贴对应服务商的 API Key（仅加密落库，绝不明文回显）"
            :maxlength="512"
            autocomplete="new-password"
          />
        </div>

        <div class="lead-modal-field">
          <label class="lead-modal-label">启用状态</label>
          <div class="lead-switch-wrap">
            <Switch v-model="form.enabled">
              <template #checked>启用</template>
              <template #unchecked>停用</template>
            </Switch>
          </div>
        </div>

        <div v-if="!isEdit" class="lead-modal-field">
          <label class="lead-modal-label">登记后立即校验密钥</label>
          <div class="lead-switch-wrap">
            <Switch v-model="form.verify">
              <template #checked>立即校验</template>
              <template #unchecked>仅先登记</template>
            </Switch>
          </div>
        </div>
      </div>

      <!-- Serper 付费校验显式确认框 -->
      <div
        v-if="!isEdit && form.provider === 'serper' && form.verify"
        class="lead-serper-confirm"
      >
        <div class="lead-serper-confirm__title">Serper 付费校验确认</div>
        <p class="lead-serper-confirm__desc">
          Serper 无免费鉴权接口，立即校验将发起 1 次真实搜索查询并消耗 1 Credit。
        </p>
        <label class="lead-check-row">
          <input v-model="form.allow_paid_verify" type="checkbox" />
          <span>我已知晓并同意本次 Serper 校验消耗 1 次付费查询额度 (<code>allow_paid_verify</code>)</span>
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
          @click="handleSubmit"
        >
          {{ isEdit ? "保存修改" : "确认登记" }}
        </Button>
      </div>
    </template>
  </AdminAnimalModal>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { Button, Input, Switch } from "animal-island-vue";
import AdminAnimalModal from "@/components/AdminPage/AdminAnimalModal.vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import AnimalTag from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { message } from "@/utils/feedback";
import {
  ACCOUNT_PROVIDER_LABELS,
  getOwnerLabel,
  getOwnerTagType,
  getProviderLabel,
  isPlainHttpContext,
} from "@/utils/radarAdmin";
import type {
  LeadRadarAccountOwner,
  LeadRadarAccountProvider,
  RadarAccountItem,
} from "@/types/api/radar-admin";

defineOptions({ name: "LeadAccountEditModal" });

const props = defineProps<{
  visible: boolean;
  account: RadarAccountItem | null;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  done: [];
}>();

const submitting = ref(false);
// 明文密钥仅暂存于组件内存 ref，关闭/提交/卸载立即置空
const apiKeyInput = ref("");

const form = reactive<{
  provider: LeadRadarAccountProvider;
  owner_type: LeadRadarAccountOwner;
  alias: string;
  priority: number;
  enabled: boolean;
  verify: boolean;
  allow_paid_verify: boolean;
}>({
  provider: "tavily",
  owner_type: "personal",
  alias: "",
  priority: 100,
  enabled: true,
  verify: false,
  allow_paid_verify: false,
});

const isEdit = computed(() => Boolean(props.account));
const isPlainHttp = computed(() => isPlainHttpContext());

const providerOptions = Object.entries(ACCOUNT_PROVIDER_LABELS).map(([key, label]) => ({
  key,
  label,
}));

const ownerOptions = [
  { key: "personal", label: "个人账户 (personal)" },
  { key: "company", label: "公司账户 (company)" },
];

const providerModel = computed<string>({
  get: () => form.provider,
  set: (v) => {
    form.provider = (v || "tavily") as LeadRadarAccountProvider;
    form.allow_paid_verify = false;
  },
});

const ownerModel = computed<string>({
  get: () => form.owner_type,
  set: (v) => {
    form.owner_type = (v || "personal") as LeadRadarAccountOwner;
  },
});

const priorityModel = computed<string>({
  get: () => String(form.priority),
  set: (v) => {
    const n = Math.trunc(Number(v));
    form.priority = Number.isFinite(n) ? n : 100;
  },
});

const needsSerperPaidAck = computed(
  () => !isEdit.value && form.provider === "serper" && form.verify && !form.allow_paid_verify
);

const submitDisabled = computed(() => {
  if (submitting.value) return true;
  if (!form.alias.trim()) return true;
  if (!isEdit.value && apiKeyInput.value.trim().length < 4) return true;
  if (needsSerperPaidAck.value) return true;
  return false;
});

function clearSensitiveInput(): void {
  apiKeyInput.value = "";
}

function resetState(): void {
  clearSensitiveInput();
  if (props.account) {
    form.provider = props.account.provider;
    form.owner_type = props.account.owner_type;
    form.alias = props.account.alias;
    form.priority = props.account.priority;
    form.enabled = props.account.enabled;
    form.verify = false;
    form.allow_paid_verify = false;
  } else {
    form.provider = "tavily";
    form.owner_type = "personal";
    form.alias = "";
    form.priority = 100;
    form.enabled = true;
    form.verify = false;
    form.allow_paid_verify = false;
  }
}

function handleVisibleChange(val: boolean): void {
  if (!val) clearSensitiveInput();
  emit("update:visible", val);
}

function closeModal(): void {
  clearSensitiveInput();
  emit("update:visible", false);
}

async function handleSubmit(): Promise<void> {
  const alias = form.alias.trim();
  if (!alias) {
    message.warning("请输入账户别名");
    return;
  }
  if (form.priority < 1 || form.priority > 10000) {
    message.warning("优先级需在 1 ~ 10000 之间");
    return;
  }

  submitting.value = true;
  try {
    if (isEdit.value && props.account) {
      // 严禁在编辑请求中传 provider 或 owner_type
      await RadarAdminAPI.updateAccount(props.account.account_id, {
        alias,
        priority: form.priority,
        enabled: form.enabled,
      });
      message.success("账户元数据已更新");
    } else {
      const key = apiKeyInput.value.trim();
      if (key.length < 4) {
        message.warning("请输入有效的 API 密钥（至少 4 位）");
        return;
      }
      if (needsSerperPaidAck.value) {
        message.warning("请先勾选确认 Serper 付费校验提示");
        return;
      }
      const res = await RadarAdminAPI.createAccount({
        provider: form.provider,
        owner_type: form.owner_type,
        alias,
        api_key: key,
        priority: form.priority,
        enabled: form.enabled,
        verify: form.verify,
        allow_paid_verify: form.provider === "serper" && form.verify ? form.allow_paid_verify : false,
      });
      clearSensitiveInput();
      if (res.verification) {
        message.success(
          res.verification.ok
            ? "账户已登记且密钥校验通过"
            : `账户已登记，但校验未通过：${res.verification.detail || res.verification.message || ""}`
        );
      } else {
        message.success("服务商账户已登记，请执行校验以激活");
      }
    }
    emit("done");
    closeModal();
  } finally {
    submitting.value = false;
  }
}

watch(
  () => [props.visible, props.account?.account_id] as const,
  ([vis]) => {
    if (vis) {
      resetState();
    } else {
      clearSensitiveInput();
    }
  }
);

onBeforeUnmount(() => {
  clearSensitiveInput();
});
</script>

<style scoped lang="scss">
.lead-acc-form {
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

.lead-immutable-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  padding: 12px 14px;
  background: var(--ai-paper);
  border: 1.5px dashed var(--ai-border);
  border-radius: 14px;
}

.lead-immutable-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}

.lead-modal-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lead-modal-field--full {
  grid-column: 1 / -1;
}

.lead-modal-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-req {
  color: var(--ai-red);
}

.lead-switch-wrap {
  display: flex;
  align-items: center;
  min-height: 36px;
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

@media (max-width: 640px) {
  .lead-modal-grid {
    grid-template-columns: 1fr;
  }
}
</style>
