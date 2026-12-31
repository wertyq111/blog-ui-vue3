<!-- 发起获客（自然语言解析 + 能力驱动参数表单） -->
<template>
  <div class="page-card lead-create-page">
    <div class="lead-create-head">
      <div class="page-head">
        <div class="page-eyebrow">INTELLIGENT LEAD ACQUISITION</div>
        <h1 class="page-title">发起获客</h1>
        <p class="page-desc">
          支持自然语言解析生成可编辑草稿，或直接通过能力驱动表单配置获客任务；确认预算与费用归属后再提交执行。
        </p>
      </div>
      <div class="lead-create-head__actions">
        <Button type="default" size="small" @click="router.push('/lead-acquisition/tasks')">
          返回任务中心
        </Button>
        <Button type="default" size="small" @click="handleResetDraft">重置新草稿</Button>
      </div>
    </div>

    <!-- 提交成功后的快捷引导条 -->
    <div v-if="submittedTask" class="lead-submit-banner">
      <div class="lead-submit-banner__text">
        <AnimalTag type="success" dot>
          {{ submittedTask.idempotentReplay ? "已命中幂等任务" : "任务已提交排队" }}
        </AnimalTag>
        <span class="cell-mono">{{ submittedTask.taskId }}</span>
        <span>
          目标 {{ submittedTask.targetCount }} 家 · 归属
          {{ getOwnerLabel(submittedTask.accountOwner) }} · 搜索上限
          {{ submittedTask.budgetLimit }} 次
        </span>
      </div>
      <div class="lead-submit-banner__actions">
        <Button
          type="primary"
          size="small"
          @click="
            router.push({
              path: '/lead-acquisition/tasks',
              query: { taskId: submittedTask.taskId },
            })
          "
        >
          查看任务进度与日志
        </Button>
        <Button type="default" size="small" @click="handleStartNextDraft">发起下一条</Button>
      </div>
    </div>

    <!-- 1. 自然语言需求解析卡片 -->
    <section class="lead-section-card">
      <div class="list-head">
        <div>
          <div class="list-title">自然语言需求解析（生成可编辑草稿）</div>
          <div class="list-sub">
            使用固定模型 {{ fixedAiModel }} 将口语需求转换为结构化表单草稿；解析本身不会自动发起搜索。
          </div>
        </div>
        <Button type="default" size="small" @click="fillExampleQuery">填入示例需求</Button>
      </div>

      <div class="lead-nl-box">
        <AnimalTextarea
          v-model="nlQuery"
          :rows="3"
          :maxlength="1000"
          placeholder="例如：帮我找 30 家江浙沪使用聚乙烯的下游工厂，排除历史客户，最多搜索 100 次"
        />

        <div class="lead-nl-bar">
          <div class="lead-nl-bar__tips">
            <AnimalTag :type="siliconflowReady ? 'success' : 'warning'" dot>
              {{
                siliconflowReady
                  ? `AI 解析可用（${getOwnerLabel(activeOwner)}）`
                  : `${getOwnerLabel(activeOwner)}未配置可用 SiliconFlow 密钥，可直接用下方表单以纯程序模式发起`
              }}
            </AnimalTag>
            <span class="lead-muted">解析草稿仅填充下方表单，需您核对并点击提交才会启动任务。</span>
          </div>
          <Button
            v-hasPerm="'radar:task'"
            type="primary"
            size="small"
            :loading="parsing"
            :disabled="!nlQuery.trim() || parsing"
            @click="handleParseRequirement"
          >
            {{ parsing ? "解析中..." : "AI 解析填充草稿" }}
          </Button>
        </div>

        <!-- 解析结果元数据与澄清/告警 -->
        <div v-if="parseResult" class="lead-parse-feedback">
          <div class="lead-parse-meta">
            <AnimalTag type="primary">解析编号：{{ parseResult.parse_id }}</AnimalTag>
            <AnimalTag type="info">模型：{{ parseResult.model || fixedAiModel }}</AnimalTag>
            <AnimalTag :type="getOwnerTagType(parseResult.owner_type)">
              扣费归属：{{ getOwnerLabel(parseResult.owner_type) }}
            </AnimalTag>
            <span v-if="parseResult.usage" class="lead-parse-tokens cell-mono">
              Token：输入 {{ parseResult.usage.input_tokens ?? 0 }} / 输出
              {{ parseResult.usage.output_tokens ?? 0 }}
            </span>
            <span v-if="parseResult.latency_ms != null" class="lead-parse-tokens cell-mono">
              耗时 {{ parseResult.latency_ms }} ms
            </span>
          </div>

          <div v-if="parseResult.ambiguities.length" class="lead-alert-box lead-alert-box--warn">
            <div class="lead-alert-box__title">待澄清项（请核对下方表单字段）</div>
            <ul class="lead-alert-list">
              <li v-for="(item, idx) in parseResult.ambiguities" :key="`amb-${idx}`">{{ item }}</li>
            </ul>
          </div>

          <div v-if="parseResult.unrecognized.length" class="lead-alert-box lead-alert-box--info">
            <div class="lead-alert-box__title">未识别 / 未映射条件</div>
            <ul class="lead-alert-list">
              <li v-for="(item, idx) in parseResult.unrecognized" :key="`unr-${idx}`">
                {{ item }}
              </li>
            </ul>
          </div>

          <div v-if="parseResult.warnings.length" class="lead-alert-box lead-alert-box--danger">
            <div class="lead-alert-box__title">草稿校验告警</div>
            <ul class="lead-alert-list">
              <li v-for="(item, idx) in parseResult.warnings" :key="`warn-${idx}`">{{ item }}</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. 能力驱动结构化表单 -->
    <section v-loading="initLoading" class="lead-section-card">
      <div class="list-head">
        <div>
          <div class="list-title">获客任务参数配置</div>
          <div class="list-sub">
            字段选项由 113 能力声明动态驱动；互斥与不兼容组合仅作明确提示，绝不静默篡改您的选择。
          </div>
        </div>
        <span class="lead-draft-badge cell-mono">草稿号：{{ draftTaskId }}</span>
      </div>

      <!-- 实时不兼容与环境告警（绝不自动篡改用户输入） -->
      <div v-if="incompatibilities.length" class="lead-alert-box lead-alert-box--danger">
        <div class="lead-alert-box__title">参数组合不兼容（请手动调整后再提交）</div>
        <ul class="lead-alert-list">
          <li v-for="(msg, idx) in incompatibilities" :key="`inc-${idx}`">{{ msg }}</li>
        </ul>
      </div>

      <div v-if="readinessWarnings.length" class="lead-alert-box lead-alert-box--warn">
        <div class="lead-alert-box__title">当前归属密钥就绪提醒</div>
        <ul class="lead-alert-list">
          <li v-for="(msg, idx) in readinessWarnings" :key="`rdy-${idx}`">{{ msg }}</li>
        </ul>
      </div>

      <div class="lead-form-layout">
        <!-- 行 1：模式 + 对应模式主参数 -->
        <div class="lead-form-item">
          <label class="lead-form-label">获客模式 <span class="lead-req">*</span></label>
          <AnimalSelect v-model="modeModel" :options="modeOptions" placeholder="请选择获客模式" />
        </div>

        <div class="lead-form-item">
          <label class="lead-form-label">
            {{ modeTargetFieldMeta.label }}
            <span v-if="modeTargetFieldMeta.required" class="lead-req">*</span>
          </label>
          <Input
            v-if="form.mode === 'material_reverse'"
            v-model="form.material"
            placeholder="例如：聚乙烯、PP、电解铝、不锈钢卷"
            allow-clear
          />
          <Input
            v-else-if="form.mode === 'product'"
            v-model="form.product"
            placeholder="例如：吹膜机、塑料桶、铝型材"
            allow-clear
          />
          <Input
            v-else-if="form.mode === 'category27'"
            v-model="form.category27"
            placeholder="请输入 27 大类目名称"
            allow-clear
          />
          <Input
            v-else-if="form.mode === 'item'"
            v-model="form.item"
            placeholder="请输入品种词或行业关键词"
            allow-clear
          />
          <Input
            v-else-if="form.mode === 'query'"
            v-model="form.query"
            placeholder="请输入自定义检索词"
            allow-clear
          />
          <Input
            v-else-if="form.mode === 'url'"
            v-model="form.url"
            placeholder="https://www.made-in-china.com/..."
            allow-clear
          />
          <div v-else class="lead-readonly-hint">
            {{
              form.mode === "all27"
                ? "全 27 类自主探索模式，无需填写定向关键词"
                : "自主探索模式将自动规划高潜品种，无需额外填写定向词"
            }}
          </div>
        </div>

        <!-- 行 2：地区选择（占满整行） -->
        <div class="lead-form-item lead-form-item--full">
          <div class="lead-label-row">
            <label class="lead-form-label">
              目标地区（可选，最多 {{ maxRegionItems }} 项）
            </label>
            <div class="lead-preset-pills">
              <button
                v-for="preset in REGION_PRESETS"
                :key="preset.label"
                type="button"
                class="lead-preset-pill"
                @click="applyRegionPreset(preset.regions)"
              >
                + {{ preset.label }}
              </button>
              <button
                v-if="form.region.length"
                type="button"
                class="lead-preset-pill lead-preset-pill--clear"
                @click="form.region = []"
              >
                清空地区
              </button>
            </div>
          </div>

          <div class="lead-region-controls">
            <AnimalMultiSelect
              v-model="form.region"
              :options="regionOptions"
              placeholder="不限地区（可多选省份或直辖市）"
            />
            <div class="lead-custom-region">
              <Input
                v-model="customRegionInput"
                placeholder="补充城市/地区后回车"
                allow-clear
                @keyup.enter="handleAddCustomRegion"
              />
              <Button type="default" size="small" @click="handleAddCustomRegion">添加</Button>
            </div>
          </div>
        </div>

        <!-- 行 3：企业角色 / 目标口径 / 匹配严格度 -->
        <div class="lead-form-item">
          <label class="lead-form-label">目标企业角色</label>
          <AnimalSelect v-model="roleModel" :options="roleOptions" placeholder="不限角色" />
        </div>

        <div class="lead-form-item">
          <label class="lead-form-label">获客目标口径 (goal_mode)</label>
          <AnimalSelect
            v-model="goalModeModel"
            :options="goalModeOptions"
            placeholder="请选择目标口径"
          />
        </div>

        <!-- 行 4：目标有效新增 / 最大搜索次数 -->
        <div class="lead-form-item">
          <label class="lead-form-label">
            目标有效新增企业数（{{ minTarget }} ~ {{ maxTarget }}）
          </label>
          <Input
            v-model="targetModel"
            type="number"
            :placeholder="`默认 20，上限 ${maxTarget}`"
          />
        </div>

        <div class="lead-form-item">
          <label class="lead-form-label">
            单任务最大搜索次数（{{ minMaxSearches }} ~ {{ maxMaxSearches }}）
          </label>
          <Input
            v-model="maxSearchesModel"
            type="number"
            :placeholder="`默认 ${defaultMaxSearches}`"
          />
        </div>

        <!-- 行 5：检索渠道 / AI 决策模式 -->
        <div class="lead-form-item">
          <label class="lead-form-label">检索渠道 (search_provider)</label>
          <AnimalSelect
            v-model="searchProviderModel"
            :options="searchProviderOptions"
            placeholder="请选择检索渠道"
          />
        </div>

        <div class="lead-form-item">
          <label class="lead-form-label">决策引擎模式 (decision_mode)</label>
          <AnimalSelect
            v-model="decisionModeModel"
            :options="decisionModeOptions"
            placeholder="请选择决策模式"
          />
        </div>

        <div v-if="mayUseTavily" class="lead-form-item lead-form-item--full">
          <div class="tavily-heading">
            <span class="lead-form-label">
              本批 Tavily 账户
              <span v-if="needsTavily" class="lead-req">*</span>
            </span>
            <Button
              type="default"
              size="small"
              :loading="refreshingAccounts"
              @click="refreshAccounts"
            >
              刷新账户与额度记录
            </Button>
          </div>
          <div
            v-if="tavilyAccounts.length"
            class="tavily-options"
            role="radiogroup"
            aria-label="本批 Tavily 账户"
          >
            <label
              v-for="account in tavilyAccounts"
              :key="account.account_id"
              class="tavily-option"
              :class="{ selected: form.tavily_account_id === account.account_id }"
            >
              <input
                v-model="form.tavily_account_id"
                type="radio"
                name="tavily-account"
                :value="account.account_id"
                :disabled="account.remaining === 0 || refreshingAccounts || submitting"
              />
              <span>
                <strong>{{ account.alias }}</strong>
                <small>
                  {{
                    account.remaining === 0
                      ? "额度耗尽"
                      : account.remaining == null
                        ? "额度未知"
                        : "可用"
                  }}
                  · 剩余 {{ account.remaining ?? "未知" }} / {{ account.plan_limit ?? "未知" }}
                </small>
                <small v-if="account.checked_at">
                  上次校验 {{ new Date(account.checked_at).toLocaleString("zh-CN") }}
                </small>
              </span>
            </label>
          </div>
          <div class="lead-readonly-hint">
            {{ tavilyHint }}
          </div>
        </div>

        <!-- 行 6：匹配模式 / 同步可见性 -->
        <div class="lead-form-item">
          <label class="lead-form-label">匹配模式 (match_mode)</label>
          <AnimalSelect
            v-model="matchModeModel"
            :options="matchModeOptions"
            placeholder="请选择匹配模式"
          />
        </div>

        <div class="lead-form-item">
          <label class="lead-form-label">任务数据可见性</label>
          <AnimalSelect
            v-model="visibilityModel"
            :options="visibilityOptions"
            placeholder="请选择可见范围"
          />
        </div>
      </div>

      <!-- 高级参数折叠 -->
      <div class="lead-advanced-wrap">
        <button
          type="button"
          class="lead-advanced-toggle"
          @click="showAdvanced = !showAdvanced"
        >
          <span>{{ showAdvanced ? "收起高级参数" : "展开高级参数（V3.7 / 低额度 / 扫描限制）" }}</span>
          <SystemIco :name="showAdvanced ? 'collapse' : 'expand'" :size="13" />
        </button>

        <div v-if="showAdvanced" class="lead-advanced-body">
          <div class="lead-switch-row">
            <label class="lead-switch-item">
              <Switch v-model="form.downstream" />
              <span>仅下游用料企业 (downstream)</span>
            </label>
            <label class="lead-switch-item">
              <Switch v-model="form.chain" />
              <span>开启产业链拓展 (chain)</span>
            </label>
            <label class="lead-switch-item">
              <Switch v-model="form.v37_explore" />
              <span>V3.7 深度探索 (v37_explore)</span>
            </label>
            <label class="lead-switch-item">
              <Switch v-model="form.original_only" />
              <span>仅原始工厂 (original_only)</span>
            </label>
            <label class="lead-switch-item">
              <Switch v-model="form.low_credit" />
              <span>低额度省流模式 (low_credit)</span>
            </label>
          </div>

          <div class="lead-form-layout lead-form-layout--compact">
            <div class="lead-form-item">
              <label class="lead-form-label">推广业务 / 报价说明 (offer)</label>
              <Input v-model="form.offer" placeholder="可选：用于生成更贴合的话术建议" allow-clear />
            </div>
            <div class="lead-form-item">
              <label class="lead-form-label">历史复查间隔天数 (interval)</label>
              <Input v-model="intervalModel" type="number" placeholder="默认 30 天" />
            </div>
            <div class="lead-form-item">
              <label class="lead-form-label">候选扫描上限 (scan_limit)</label>
              <Input v-model="scanLimitModel" type="number" placeholder="可选，留空由引擎决定" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. 执行前确认摘要 & 幂等提交 -->
    <section class="lead-confirm-card">
      <div class="lead-confirm-card__head">
        <div class="list-title">执行前费用与边界确认</div>
        <span class="lead-muted">
          同草稿参数提交复用同一任务号，防止双击或超时重试重复扣费；改动任意参数自动换号。
        </span>
      </div>

      <div class="lead-confirm-grid">
        <div class="lead-confirm-metric">
          <span class="lead-confirm-metric__k">当前费用归属（谁出钱）</span>
          <div class="lead-confirm-metric__v">
            <AnimalTag :type="getOwnerTagType(activeOwner)" dot>
              {{ getOwnerLabel(activeOwner) }}
            </AnimalTag>
          </div>
        </div>

        <div class="lead-confirm-metric">
          <span class="lead-confirm-metric__k">固定推理模型（只读）</span>
          <div class="lead-confirm-metric__v cell-mono">
            {{ form.decision_mode === "deepseek" ? fixedAiModel : "本次未启用 AI 分阶段决策（纯程序）" }}
          </div>
        </div>

        <div class="lead-confirm-metric">
          <span class="lead-confirm-metric__k">本次预算上限 / 目标</span>
          <div class="lead-confirm-metric__v cell-num">
            最多 {{ form.max_searches }} 次搜索 · 目标 {{ form.target }} 家有效新增
          </div>
        </div>

        <div class="lead-confirm-metric">
          <span class="lead-confirm-metric__k">今日剩余搜索配额</span>
          <div class="lead-confirm-metric__v cell-mono">
            {{
              billing?.today_usage?.remaining
                ? `${formatNumber(billing.today_usage.remaining.search_requests)} 次`
                : "以服务端实时配额为准"
            }}
          </div>
        </div>

        <div class="lead-confirm-metric">
          <span class="lead-confirm-metric__k">幂等任务编号 (task_id)</span>
          <div class="lead-confirm-metric__v cell-mono">{{ draftTaskId }}</div>
        </div>

        <div class="lead-confirm-metric">
          <span class="lead-confirm-metric__k">关联解析记录</span>
          <div class="lead-confirm-metric__v cell-mono">{{ linkedParseId || "无（手工表单）" }}</div>
        </div>
      </div>

      <div class="lead-confirm-actions">
        <span v-if="formValidationError" class="lead-submit-err">{{ formValidationError }}</span>
        <Button
          v-hasPerm="'radar:task'"
          type="primary"
          :loading="submitting"
          :disabled="Boolean(formValidationError) || incompatibilities.length > 0 || submitting"
          @click="handleSubmitTask"
        >
          {{ submitting ? "提交中..." : "确认参数并启动获客任务" }}
        </Button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { Button, Input, Switch } from "animal-island-vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import AnimalMultiSelect from "@/components/AnimalMultiSelect/index.vue";
import AnimalTextarea from "@/components/AnimalTextarea/index.vue";
import AnimalTag from "@/components/AnimalTag/index.vue";
import RadarAdminAPI from "@/api/radar/admin";
import { message } from "@/utils/feedback";
import { formatNumber } from "@/utils/format";
import {
  COMMON_CHINA_REGIONS,
  evaluateTaskIncompatibilities,
  FIXED_AI_MODEL_DEFAULT,
  generateDraftTaskId,
  getOwnerLabel,
  getOwnerTagType,
  GOAL_MODE_LABELS,
  MATCH_MODE_LABELS,
  REGION_PRESETS,
  SEARCH_PROVIDER_LABELS,
  TASK_MODE_LABELS,
} from "@/utils/radarAdmin";
import type {
  LeadRadarDecisionFormMode,
  LeadRadarGoalMode,
  LeadRadarMatchMode,
  LeadRadarSearchProvider,
  LeadRadarTaskItem,
  LeadRadarTaskMode,
  LeadRadarVisibility,
  RadarAdminCapabilities,
  RadarBillingSettings,
  RadarParseResponse,
  RadarTaskCreatePayload,
} from "@/types/api/radar-admin";

defineOptions({ name: "lead-acquisition-create" });

const EXAMPLE_NL_QUERY = "帮我找 30 家江浙沪使用聚乙烯的下游工厂，排除历史客户，最多搜索 100 次";

const router = useRouter();

const initLoading = ref(false);
const parsing = ref(false);
const submitting = ref(false);
const showAdvanced = ref(false);

const capabilities = ref<RadarAdminCapabilities | null>(null);
const billing = ref<RadarBillingSettings | null>(null);

const nlQuery = ref("");
const parseResult = ref<RadarParseResponse | null>(null);
const linkedParseId = ref<string | null>(null);
const submittedTask = ref<LeadRadarTaskItem | null>(null);
const customRegionInput = ref("");

// 稳定草稿 task_id：同参数双击或超时重试保持不变；用户修改参数后自动重新生成
const draftTaskId = ref<string>(generateDraftTaskId());
let suppressDraftIdReset = false;

interface LaunchFormState {
  mode: LeadRadarTaskMode;
  material: string;
  product: string;
  category27: string;
  item: string;
  query: string;
  url: string;
  region: string[];
  role: string;
  goal_mode: LeadRadarGoalMode;
  match_mode: LeadRadarMatchMode;
  target: number;
  search_provider: LeadRadarSearchProvider;
  tavily_account_id: string;
  max_searches: number;
  decision_mode: LeadRadarDecisionFormMode;
  visibility: LeadRadarVisibility;
  downstream: boolean;
  chain: boolean;
  v37_explore: boolean;
  original_only: boolean;
  low_credit: boolean;
  offer: string;
  interval: number;
  scan_limit: number | null;
}

function createInitialForm(defaultMaxSearches = 100): LaunchFormState {
  return {
    mode: "autonomous",
    material: "",
    product: "",
    category27: "",
    item: "",
    query: "",
    url: "",
    region: [],
    role: "",
    goal_mode: "broad_market",
    match_mode: "tiered",
    target: 20,
    search_provider: "auto",
    tavily_account_id: "",
    max_searches: defaultMaxSearches,
    decision_mode: "none",
    visibility: "private",
    downstream: false,
    chain: false,
    v37_explore: false,
    original_only: false,
    low_credit: false,
    offer: "",
    interval: 30,
    scan_limit: null,
  };
}

const form = reactive<LaunchFormState>(createInitialForm(100));

const fixedAiModel = computed<string>(
  () =>
    capabilities.value?.ai_decision?.model ||
    capabilities.value?.fixed_ai_model ||
    billing.value?.fixed_ai_model ||
    FIXED_AI_MODEL_DEFAULT
);

const activeOwner = computed(() => billing.value?.active_owner ?? "personal");
const defaultMaxSearches = computed(() => billing.value?.default_max_searches ?? 100);
const minTarget = computed(() => capabilities.value?.limits?.min_target ?? 1);
const maxTarget = computed(() => capabilities.value?.limits?.max_target ?? 200);
const minMaxSearches = computed(() => capabilities.value?.limits?.min_max_searches ?? 1);
const maxMaxSearches = computed(() => capabilities.value?.limits?.max_max_searches ?? 1000);
const maxRegionItems = computed(() => capabilities.value?.limits?.max_region_items ?? 20);

const activeReadiness = computed(() => {
  const owner = activeOwner.value;
  return billing.value?.readiness?.[owner] ?? null;
});

const siliconflowReady = computed<boolean>(() => Boolean(activeReadiness.value?.siliconflow_ready));
const searchReady = computed<boolean>(() => Boolean(activeReadiness.value?.search_ready));

const modeOptions = computed(() => {
  const list = capabilities.value?.modes?.length
    ? capabilities.value.modes
    : (["autonomous", "material_reverse", "product", "category27", "item", "query", "url", "all27"] as LeadRadarTaskMode[]);
  return list.map((m) => ({ key: m, label: TASK_MODE_LABELS[m] || m }));
});

const refreshingAccounts = ref(false);
const mayUseTavily = computed(() => ["tavily", "auto", "smart"].includes(form.search_provider));
const tavilyAccounts = computed(() => capabilities.value?.tavily_accounts ?? []);
const needsTavily = computed(
  () => mayUseTavily.value && (form.search_provider === "tavily" || tavilyAccounts.value.length > 0)
);
const tavilyHint = computed(() => {
  if (!capabilities.value?.tavily_accounts) return "未获取到账户信息，请刷新重试";
  if (tavilyAccounts.value.length)
    return "请手选本批账户。首次搜索前复核额度，耗尽即暂停，续跑沿用原账户。";
  return needsTavily.value
    ? "当前费用归属下没有可用的 Tavily 账户"
    : "当前费用归属下没有 Tavily 账户，本批不使用 Tavily。";
});

async function refreshAccounts(): Promise<void> {
  refreshingAccounts.value = true;
  try {
    capabilities.value = await RadarAdminAPI.getCapabilities();
  } catch {
    capabilities.value = null;
  } finally {
    refreshingAccounts.value = false;
  }
}

watch(
  () => form.search_provider,
  () => {
    form.tavily_account_id = "";
  }
);
watch(tavilyAccounts, (accounts) => {
  if (!accounts.some((a) => a.account_id === form.tavily_account_id && a.remaining !== 0)) {
    form.tavily_account_id = "";
  }
});

const searchProviderOptions = computed(() => {
  const list = capabilities.value?.search_providers?.length
    ? capabilities.value.search_providers
    : (["auto", "smart", "tavily", "deepseek", "serper", "free"] as LeadRadarSearchProvider[]);
  return list.map((p) => ({ key: p, label: SEARCH_PROVIDER_LABELS[p] || p }));
});

const roleOptions = computed(() => {
  const list = capabilities.value?.roles?.length ? capabilities.value.roles : ["生产", "贸易", "下游"];
  return [{ key: "", label: "不限企业角色" }, ...list.map((r) => ({ key: r, label: r }))];
});

const goalModeOptions = computed(() => {
  const list = capabilities.value?.goal_modes?.length
    ? capabilities.value.goal_modes
    : (["broad_market", "self_purchase", "recent_demand", "processing_factory"] as LeadRadarGoalMode[]);
  return list.map((g) => ({ key: g, label: GOAL_MODE_LABELS[g] || g }));
});

const matchModeOptions = computed(() => {
  const list = capabilities.value?.match_modes?.length
    ? capabilities.value.match_modes
    : (["tiered", "strict"] as LeadRadarMatchMode[]);
  return list.map((m) => ({ key: m, label: MATCH_MODE_LABELS[m] || m }));
});

const decisionModeOptions = [
  { key: "none", label: "纯程序规则模式（不消耗大模型 Token）" },
  { key: "deepseek", label: "DeepSeek 分阶段决策（使用固定只读模型）" },
];

const visibilityOptions = [
  { key: "private", label: "仅后台私密可见（默认，不混入公开雷达页）" },
  { key: "public", label: "同步后公开展示（进入公开获客雷达页）" },
];

const regionOptions = computed(() => {
  const merged = Array.from(new Set([...COMMON_CHINA_REGIONS, ...form.region]));
  return merged.map((r) => ({ key: r, label: r }));
});

const modeTargetFieldMeta = computed(() => {
  switch (form.mode) {
    case "material_reverse":
      return { label: "目标上游原料 (material)", required: true };
    case "product":
      return { label: "目标产品词 (product)", required: true };
    case "category27":
      return { label: "27 大类目名称 (category27)", required: true };
    case "item":
      return { label: "定向品种词 (item)", required: true };
    case "query":
      return { label: "自定义查询语句 (query)", required: true };
    case "url":
      return { label: "MIC 分类链接 (url)", required: true };
    default:
      return { label: "定向范围说明", required: false };
  }
});

/* ---- 动森控件双向代理 ---- */
const modeModel = computed<string>({
  get: () => form.mode,
  set: (v) => {
    form.mode = (v || "autonomous") as LeadRadarTaskMode;
  },
});

const roleModel = computed<string>({
  get: () => form.role,
  set: (v) => {
    form.role = v || "";
  },
});

const goalModeModel = computed<string>({
  get: () => form.goal_mode,
  set: (v) => {
    form.goal_mode = (v || "broad_market") as LeadRadarGoalMode;
  },
});

const matchModeModel = computed<string>({
  get: () => form.match_mode,
  set: (v) => {
    form.match_mode = (v || "tiered") as LeadRadarMatchMode;
  },
});

const searchProviderModel = computed<string>({
  get: () => form.search_provider,
  set: (v) => {
    form.search_provider = (v || "auto") as LeadRadarSearchProvider;
  },
});

const decisionModeModel = computed<string>({
  get: () => (form.decision_mode === "program" ? "none" : form.decision_mode),
  set: (v) => {
    form.decision_mode = (v === "deepseek" ? "deepseek" : "none") as LeadRadarDecisionFormMode;
  },
});

const visibilityModel = computed<string>({
  get: () => form.visibility,
  set: (v) => {
    form.visibility = (v === "public" ? "public" : "private") as LeadRadarVisibility;
  },
});

const targetModel = computed<string>({
  get: () => String(form.target ?? ""),
  set: (v) => {
    const num = Number(v);
    form.target = Number.isFinite(num) ? Math.trunc(num) : 0;
  },
});

const maxSearchesModel = computed<string>({
  get: () => String(form.max_searches ?? ""),
  set: (v) => {
    const num = Number(v);
    form.max_searches = Number.isFinite(num) ? Math.trunc(num) : 0;
  },
});

const intervalModel = computed<string>({
  get: () => String(form.interval ?? ""),
  set: (v) => {
    const num = Number(v);
    form.interval = Number.isFinite(num) ? Math.max(0, Math.trunc(num)) : 30;
  },
});

const scanLimitModel = computed<string>({
  get: () => (form.scan_limit == null ? "" : String(form.scan_limit)),
  set: (v) => {
    const trimmed = v.trim();
    if (!trimmed) {
      form.scan_limit = null;
      return;
    }
    const num = Number(trimmed);
    form.scan_limit = Number.isFinite(num) && num > 0 ? Math.trunc(num) : null;
  },
});

const incompatibilities = computed<string[]>(() =>
  evaluateTaskIncompatibilities(
    {
      mode: form.mode,
      search_provider: form.search_provider,
      decision_mode: form.decision_mode,
      goal_mode: form.goal_mode,
      match_mode: form.match_mode,
      low_credit: form.low_credit,
    },
    capabilities.value
  )
);

const readinessWarnings = computed<string[]>(() => {
  const list: string[] = [];
  if (!billing.value?.readiness) return list;
  const ownerName = getOwnerLabel(activeOwner.value);
  if (form.search_provider !== "free" && !searchReady.value) {
    list.push(`${ownerName}下暂无已激活的付费搜索账户，提交付费检索任务将被服务端拦截`);
  }
  if (form.decision_mode === "deepseek" && !siliconflowReady.value) {
    list.push(
      `${ownerName}下暂无已激活的 SiliconFlow 账户，无法执行 DeepSeek 分阶段决策（可改选纯程序模式或先在 API 密钥管理登记密钥）`
    );
  }
  return list;
});

const formValidationError = computed<string>(() => {
  if (mayUseTavily.value) {
    if (initLoading.value || refreshingAccounts.value) return "正在读取 Tavily 账户";
    if (!capabilities.value?.tavily_accounts || (needsTavily.value && !tavilyAccounts.value.length))
      return tavilyHint.value;
    if (
      needsTavily.value &&
      !tavilyAccounts.value.some(
        (a) => a.account_id === form.tavily_account_id && a.remaining !== 0
      )
    ) {
      return "请选择本批使用的 Tavily 账户";
    }
  }
  if (form.mode === "material_reverse" && !form.material.trim()) return "请填写目标上游原料 (material)";
  if (form.mode === "product" && !form.product.trim()) return "请填写目标产品词 (product)";
  if (form.mode === "category27" && !form.category27.trim()) return "请填写 27 大类目名称";
  if (form.mode === "item" && !form.item.trim()) return "请填写定向品种词 (item)";
  if (form.mode === "query" && !form.query.trim()) return "请填写自定义查询语句 (query)";
  if (form.mode === "url") {
    const u = form.url.trim();
    if (!u) return "请填写中国制造网分类链接 (url)";
    if (!/^https?:\/\//i.test(u)) return "分类链接必须以 http:// 或 https:// 开头";
  }
  if (form.target < minTarget.value || form.target > maxTarget.value) {
    return `目标有效新增企业数需在 ${minTarget.value} ~ ${maxTarget.value} 之间`;
  }
  if (form.max_searches < minMaxSearches.value || form.max_searches > maxMaxSearches.value) {
    return `单任务最大搜索次数需在 ${minMaxSearches.value} ~ ${maxMaxSearches.value} 之间`;
  }
  if (form.region.length > maxRegionItems.value) {
    return `地区最多选择 ${maxRegionItems.value} 项`;
  }
  return "";
});

function fillExampleQuery(): void {
  nlQuery.value = EXAMPLE_NL_QUERY;
}

function applyRegionPreset(regions: string[]): void {
  const merged = Array.from(new Set([...form.region, ...regions])).slice(0, maxRegionItems.value);
  form.region = merged;
}

function handleAddCustomRegion(): void {
  const cleaned = customRegionInput.value.trim();
  if (!cleaned) return;
  if (form.region.length >= maxRegionItems.value) {
    message.warning(`最多可配置 ${maxRegionItems.value} 个地区`);
    return;
  }
  if (!form.region.includes(cleaned)) {
    form.region = [...form.region, cleaned];
  }
  customRegionInput.value = "";
}

function applyParsedDraft(parsed: RadarParseResponse): void {
  const draft = parsed.draft || {};
  suppressDraftIdReset = true;
  try {
    const fresh = createInitialForm(defaultMaxSearches.value);
    Object.assign(form, fresh);

    if (draft.mode && typeof draft.mode === "string") {
      form.mode = draft.mode as LeadRadarTaskMode;
    }
    if (typeof draft.material === "string") form.material = draft.material;
    if (typeof draft.product === "string") form.product = draft.product;
    if (typeof draft.category27 === "string") form.category27 = draft.category27;
    if (typeof draft.item === "string") form.item = draft.item;
    if (typeof draft.query === "string") form.query = draft.query;
    if (typeof draft.url === "string") form.url = draft.url;

    if (Array.isArray(draft.region)) {
      form.region = draft.region.map((r) => String(r).trim()).filter(Boolean).slice(0, maxRegionItems.value);
    } else if (typeof draft.region === "string" && draft.region.trim()) {
      form.region = draft.region
        .split(/[|、,，\s]+/)
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, maxRegionItems.value);
    }

    if (typeof draft.role === "string") form.role = draft.role;
    if (typeof draft.goal_mode === "string" && draft.goal_mode) {
      form.goal_mode = draft.goal_mode as LeadRadarGoalMode;
    }
    if (typeof draft.match_mode === "string" && draft.match_mode) {
      form.match_mode = draft.match_mode as LeadRadarMatchMode;
    }
    if (typeof draft.target === "number" && Number.isFinite(draft.target)) {
      form.target = Math.trunc(draft.target);
    }
    if (typeof draft.search_provider === "string" && draft.search_provider) {
      form.search_provider = draft.search_provider as LeadRadarSearchProvider;
    }
    if (typeof draft.max_searches === "number" && Number.isFinite(draft.max_searches)) {
      form.max_searches = Math.trunc(draft.max_searches);
    }
    if (typeof draft.decision_mode === "string" && draft.decision_mode) {
      form.decision_mode =
        draft.decision_mode === "deepseek" ? "deepseek" : ("none" as LeadRadarDecisionFormMode);
    }
    if (typeof draft.downstream === "boolean") form.downstream = draft.downstream;
    if (typeof draft.chain === "boolean") form.chain = draft.chain;
    if (typeof draft.v37_explore === "boolean") form.v37_explore = draft.v37_explore;
    if (typeof draft.original_only === "boolean") form.original_only = draft.original_only;
    if (typeof draft.low_credit === "boolean") form.low_credit = draft.low_credit;
    if (typeof draft.offer === "string") form.offer = draft.offer;
    if (typeof draft.interval === "number" && Number.isFinite(draft.interval)) {
      form.interval = Math.trunc(draft.interval);
    }
    if (typeof draft.scan_limit === "number" && Number.isFinite(draft.scan_limit)) {
      form.scan_limit = Math.trunc(draft.scan_limit);
    }

    linkedParseId.value = parsed.parse_id || null;
    draftTaskId.value = generateDraftTaskId();
  } finally {
    nextTick(() => {
      suppressDraftIdReset = false;
    });
  }
}

async function handleParseRequirement(): Promise<void> {
  const query = nlQuery.value.trim();
  if (!query) {
    message.warning("请先输入自然语言获客需求");
    return;
  }
  parsing.value = true;
  try {
    const res = await RadarAdminAPI.parseRequirement(query);
    parseResult.value = res;
    applyParsedDraft(res);
    message.success("自然语言需求已解析并填入草稿，请核对后手动提交");
  } catch {
    // 拦截器已提示错误
  } finally {
    parsing.value = false;
  }
}

function handleResetDraft(): void {
  suppressDraftIdReset = true;
  try {
    Object.assign(form, createInitialForm(defaultMaxSearches.value));
    parseResult.value = null;
    linkedParseId.value = null;
    submittedTask.value = null;
    draftTaskId.value = generateDraftTaskId();
  } finally {
    nextTick(() => {
      suppressDraftIdReset = false;
    });
  }
}

function handleStartNextDraft(): void {
  form.tavily_account_id = "";
  if (mayUseTavily.value) void refreshAccounts();
  submittedTask.value = null;
  draftTaskId.value = generateDraftTaskId();
}

function buildCreatePayload(): RadarTaskCreatePayload {
  // 严格只提交当前模式对应的主字段，避免互斥参数冲突；严禁携带 exclude_list 或越权 account_owner
  const payload: RadarTaskCreatePayload = {
    task_id: draftTaskId.value,
    source: "mic-radar",
    mode: form.mode,
    region: [...form.region],
    target: form.target,
    search_provider: form.search_provider,
    max_searches: form.max_searches,
    decision_mode: form.decision_mode === "deepseek" ? "deepseek" : "none",
    goal_mode: form.goal_mode,
    match_mode: form.match_mode,
    visibility: form.visibility,
  };

  if (needsTavily.value) payload.tavily_account_id = form.tavily_account_id;
  if (form.mode === "material_reverse") payload.material = form.material.trim();
  if (form.mode === "product") payload.product = form.product.trim();
  if (form.mode === "category27") payload.category27 = form.category27.trim();
  if (form.mode === "item") payload.item = form.item.trim();
  if (form.mode === "query") payload.query = form.query.trim();
  if (form.mode === "url") payload.url = form.url.trim();

  if (form.role) payload.role = form.role;
  if (linkedParseId.value) payload.parse_id = linkedParseId.value;
  if (form.offer.trim()) payload.offer = form.offer.trim();
  if (form.downstream) payload.downstream = true;
  if (form.chain) payload.chain = true;
  if (form.v37_explore) payload.v37_explore = true;
  if (form.original_only) payload.original_only = true;
  if (form.low_credit) payload.low_credit = true;
  if (form.interval !== 30) payload.interval = form.interval;
  if (form.scan_limit != null && form.scan_limit > 0) payload.scan_limit = form.scan_limit;

  return payload;
}

async function handleSubmitTask(): Promise<void> {
  if (formValidationError.value) {
    message.warning(formValidationError.value);
    return;
  }
  if (incompatibilities.value.length > 0) {
    message.warning("存在不兼容的参数组合，请先调整后再提交");
    return;
  }

  submitting.value = true;
  try {
    const res = await RadarAdminAPI.createTask(buildCreatePayload());
    submittedTask.value = res;
    form.tavily_account_id = "";
    if (res.idempotentReplay) {
      message.info(`命中幂等重放，任务 ${res.taskId} 已在队列中`);
    } else {
      message.success(`任务 ${res.taskId} 已提交至 113 执行服务`);
    }
    // 刷新今日剩余配额
    RadarAdminAPI.getBillingSettings(true)
      .then((b) => {
        billing.value = b;
      })
      .catch(() => {});
  } catch {
    // 失败或超时时保持 draftTaskId 不变，用户重试可安全命中幂等不重复建单
  } finally {
    submitting.value = false;
  }
}

async function loadInitialMeta(): Promise<void> {
  initLoading.value = true;
  try {
    const [capRes, billRes] = await Promise.allSettled([
      RadarAdminAPI.getCapabilities(true),
      RadarAdminAPI.getBillingSettings(true),
    ]);
    if (capRes.status === "fulfilled") {
      capabilities.value = capRes.value;
    }
    if (billRes.status === "fulfilled") {
      billing.value = billRes.value;
      if (billRes.value.default_max_searches > 0 && !parseResult.value) {
        suppressDraftIdReset = true;
        form.max_searches = billRes.value.default_max_searches;
        nextTick(() => {
          suppressDraftIdReset = false;
        });
      }
    }
  } finally {
    initLoading.value = false;
  }
}

// 表单任一业务参数变更时自动换新草稿任务号，避免误触 409 参数冲突（放在声明之后，符合 l10）
watch(
  () => JSON.stringify(form),
  () => {
    if (suppressDraftIdReset) return;
    draftTaskId.value = generateDraftTaskId();
  }
);

onMounted(() => {
  loadInitialMeta();
});
</script>

<style scoped lang="scss">
.lead-create-head {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px 20px;
}

.lead-create-head__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 6px;
}

.lead-submit-banner {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  padding: 14px 18px;
  background: var(--ai-primary-bg);
  border: 2px solid var(--ai-primary);
  border-radius: 20px;
}

.lead-submit-banner__text {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  color: var(--ai-text);
}

.lead-submit-banner__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lead-section-card {
  position: relative;
  z-index: 2;
  margin-top: 16px;
  padding: 20px 22px;
  background: rgba(255, 255, 255, 0.88);
  border: 2px solid var(--ai-border);
  border-radius: 24px;
  box-shadow: 0 3px 0 0 color-mix(in srgb, var(--ai-leaf-d) 8%, transparent);
}

.lead-nl-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lead-nl-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
}

.lead-nl-bar__tips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.lead-muted {
  font-size: 12px;
  font-weight: 600;
  color: var(--ai-text-2);
}

.lead-parse-feedback {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
  border-top: 1.5px dashed var(--ai-border);
}

.lead-parse-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}

.lead-parse-tokens {
  font-size: 12px;
  color: var(--ai-text-2);
}

.lead-alert-box {
  margin-bottom: 12px;
  padding: 12px 16px;
  border-radius: 16px;
  border: 1.5px solid var(--ai-border);
}

.lead-alert-box--danger {
  background: color-mix(in srgb, var(--ai-red) 10%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-red) 45%, transparent);
  color: var(--ai-text);
}

.lead-alert-box--warn {
  background: color-mix(in srgb, var(--ai-warning) 18%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-warning) 60%, transparent);
  color: var(--ai-text);
}

.lead-alert-box--info {
  background: color-mix(in srgb, var(--ai-info) 10%, #ffffff);
  border-color: color-mix(in srgb, var(--ai-info) 40%, transparent);
  color: var(--ai-text);
}

.lead-alert-box__title {
  font-size: 13px;
  font-weight: 800;
  margin-bottom: 4px;
}

.lead-alert-list {
  padding-left: 18px;
  margin: 0;
  list-style: disc;

  li {
    list-style: disc;
    font-size: 12.5px;
    line-height: 1.6;
  }
}

.lead-draft-badge {
  padding: 4px 12px;
  background: var(--ai-bg-card);
  border: 1.5px dashed var(--ai-border);
  border-radius: 999px;
}

.lead-form-layout {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.lead-form-layout--compact {
  margin-top: 14px;
}

.lead-form-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tavily-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tavily-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 258px), 1fr));
  gap: 10px;
}

.tavily-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  color: var(--ai-text);
  cursor: pointer;
  background: white;
  border: 2px solid var(--ai-border);
  border-radius: 16px;
  overflow-wrap: anywhere;

  input {
    accent-color: var(--ai-leaf-d);
  }

  small {
    display: block;
    margin-top: 4px;
  }

  &:has(:disabled) {
    cursor: not-allowed;
    opacity: 0.65;
  }

  &.selected {
    background: #f3faea;
    border-color: var(--ai-leaf);
  }
}

.lead-form-item--full {
  grid-column: 1 / -1;
}

.lead-form-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
}

.lead-req {
  color: var(--ai-red);
}

.lead-readonly-hint {
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: 8px 14px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ai-text-2);
  background: var(--ai-bg-card);
  border: 1.5px dashed var(--ai-border);
  border-radius: 14px;
}

.lead-label-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lead-preset-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lead-preset-pill {
  padding: 3px 10px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-leaf-d);
  background: var(--ai-leaf-l);
  border: 1.5px solid color-mix(in srgb, var(--ai-leaf-d) 35%, transparent);
  border-radius: 999px;
  cursor: pointer;

  &:hover {
    border-color: var(--ai-leaf-d);
  }
}

.lead-preset-pill--clear {
  color: var(--ai-text-2);
  background: var(--ai-bg-card);
  border-color: var(--ai-border);
}

.lead-region-controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  gap: 12px;
  align-items: start;
}

.lead-custom-region {
  display: flex;
  align-items: center;
  gap: 8px;
}

.lead-advanced-wrap {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1.5px dashed var(--ai-border);
}

.lead-advanced-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ai-text-2);
  background: var(--ai-bg-card);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
  cursor: pointer;

  &:hover {
    color: var(--ai-text);
    border-color: var(--ai-primary);
  }
}

.lead-advanced-body {
  margin-top: 14px;
  padding: 16px;
  background: var(--ai-bg-card);
  border: 1.5px dashed var(--ai-border);
  border-radius: 18px;
}

.lead-switch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 24px;
}

.lead-switch-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ai-text);
  cursor: pointer;
}

.lead-confirm-card {
  position: relative;
  z-index: 2;
  margin-top: 16px;
  padding: 20px 22px;
  background: var(--ai-paper);
  border: 2px dashed color-mix(in srgb, var(--ai-primary) 55%, transparent);
  border-radius: 24px;
}

.lead-confirm-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 14px;
}

.lead-confirm-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.lead-confirm-metric {
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.9);
  border: 1.5px solid var(--ai-border);
  border-radius: 16px;
}

.lead-confirm-metric__k {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.lead-confirm-metric__v {
  margin-top: 6px;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  word-break: break-all;
}

.lead-confirm-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 14px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1.5px dashed var(--ai-border);
}

.lead-submit-err {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ai-red);
}

@media (max-width: 960px) {
  .lead-form-layout,
  .lead-region-controls,
  .lead-confirm-grid {
    grid-template-columns: 1fr;
  }
}
</style>
