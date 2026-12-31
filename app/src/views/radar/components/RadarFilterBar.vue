<!-- 获客雷达 6 维动森筛选工作台（全部采用受控动森 AnimalSelect，零原生 <select>） -->
<template>
  <section class="radar-filter-card" aria-label="多维线索筛选工作台">
    <div class="radar-filter-grid">
      <div class="radar-filter-field">
        <label class="radar-filter-field__label">匹配等级</label>
        <div class="radar-select-wrap">
          <AnimalSelect
            :model-value="tierFilter"
            :options="RADAR_TIER_FILTER_OPTIONS"
            placeholder="全部匹配等级"
            @update:model-value="emit('update:tierFilter', $event)"
          />
        </div>
      </div>

      <div class="radar-filter-field">
        <label class="radar-filter-field__label">产业链角色</label>
        <div class="radar-select-wrap">
          <AnimalSelect
            :model-value="roleFilter"
            :options="RADAR_ROLE_FILTER_OPTIONS"
            placeholder="全部产业链角色"
            @update:model-value="emit('update:roleFilter', $event)"
          />
        </div>
      </div>

      <div class="radar-filter-field">
        <label class="radar-filter-field__label">会员身份</label>
        <div class="radar-select-wrap">
          <AnimalSelect
            :model-value="memberFilter"
            :options="RADAR_MEMBER_FILTER_OPTIONS"
            placeholder="全部会员身份"
            @update:model-value="emit('update:memberFilter', $event)"
          />
        </div>
      </div>

      <div class="radar-filter-field">
        <label class="radar-filter-field__label">大宗品种</label>
        <div class="radar-select-wrap">
          <AnimalSelect
            :model-value="commodityFilter"
            :options="commodityOptions"
            placeholder="全部大宗品种"
            filterable
            @update:model-value="emit('update:commodityFilter', $event)"
          />
        </div>
      </div>

      <div class="radar-filter-field">
        <label class="radar-filter-field__label">外呼跟进状态</label>
        <div class="radar-select-wrap">
          <AnimalSelect
            :model-value="statusFilter"
            :options="RADAR_STATUS_FILTER_OPTIONS"
            placeholder="全部外呼状态"
            @update:model-value="emit('update:statusFilter', $event)"
          />
        </div>
      </div>

      <div class="radar-filter-field radar-filter-field--search">
        <label class="radar-filter-field__label" for="radar-keyword-input">关键词瞬时检索</label>
        <div class="radar-search-box">
          <span class="radar-search-box__icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.6-3.6" />
            </svg>
          </span>
          <input
            id="radar-keyword-input"
            :value="keyword"
            class="radar-search-box__input"
            type="text"
            placeholder="搜索企业中英文名、电话、邮箱、品种、地址或编号…"
            @input="emit('update:keyword', ($event.target as HTMLInputElement).value)"
          />
          <button
            v-if="keyword"
            type="button"
            class="radar-search-box__clear"
            aria-label="清空关键词"
            @click="emit('update:keyword', '')"
          >
            ×
          </button>
        </div>
      </div>
    </div>

    <div class="radar-filter-footer">
      <div class="radar-filter-summary">
        <span class="radar-filter-summary__badge">
          命中 <strong>{{ matchedCount }}</strong> / {{ totalCount }} 家
        </span>
        <span class="radar-filter-summary__showing">
          当前已展示 {{ showingCount }} 张作战卡
        </span>
        <span v-if="!loggedIn && localOverrideCount > 0" class="radar-filter-summary__local-note">
          📌 本机已标记 {{ localOverrideCount }} 条状态（仅存当前浏览器）
        </span>
        <span v-else-if="loggedIn" class="radar-filter-summary__sync-note">
          ☁️ 岛主已登录 · 状态变更实时同步服务端
        </span>
      </div>

      <div class="radar-filter-actions">
        <button
          v-if="hasActiveFilters"
          type="button"
          class="radar-reset-btn"
          @click="emit('reset')"
        >
          重置全部筛选
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import type { RadarCommodityStat } from "@/types/api/radar";
import {
  OTHER_COMMODITY_KEY,
  RADAR_MEMBER_FILTER_OPTIONS,
  RADAR_ROLE_FILTER_OPTIONS,
  RADAR_STATUS_FILTER_OPTIONS,
  RADAR_TIER_FILTER_OPTIONS,
  type RadarSelectOption,
} from "../utils";

defineOptions({ name: "RadarFilterBar" });

const props = defineProps<{
  tierFilter: string;
  roleFilter: string;
  memberFilter: string;
  commodityFilter: string;
  statusFilter: string;
  keyword: string;
  commodities: RadarCommodityStat[];
  totalCount: number;
  matchedCount: number;
  showingCount: number;
  loggedIn: boolean;
  localOverrideCount: number;
}>();

const emit = defineEmits<{
  "update:tierFilter": [value: string];
  "update:roleFilter": [value: string];
  "update:memberFilter": [value: string];
  "update:commodityFilter": [value: string];
  "update:statusFilter": [value: string];
  "update:keyword": [value: string];
  reset: [];
}>();

const commodityOptions = computed<RadarSelectOption[]>(() => {
  const options: RadarSelectOption[] = [
    { key: "", label: "全部大宗品种" },
    ...props.commodities.map((item) => {
      const displayName = item.label || item.commodity;
      return {
        key: item.commodity,
        label: item.sector
          ? `${item.sector} · ${displayName}（${item.count}）`
          : `${displayName}（${item.count}）`,
      };
    }),
  ];
  if (props.commodities.length > 6) {
    const otherCount = props.commodities.slice(5).reduce((sum, item) => sum + item.count, 0);
    options.push({
      key: OTHER_COMMODITY_KEY,
      label: `其他品种（${otherCount}）`,
    });
  }
  return options;
});

const hasActiveFilters = computed<boolean>(
  () =>
    Boolean(
      props.tierFilter ||
        props.roleFilter ||
        props.memberFilter ||
        props.commodityFilter ||
        props.statusFilter ||
        props.keyword.trim()
    )
);
</script>

<style scoped lang="scss">
.radar-filter-card {
  padding: 18px 20px 16px;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 26px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
}

.radar-filter-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.radar-filter-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.radar-filter-field--search {
  grid-column: 1 / -1;
}

.radar-filter-field__label {
  font-size: 12px;
  font-weight: 900;
  color: var(--ai-text-2);
  padding-left: 4px;
}

.radar-select-wrap {
  width: 100%;

  :deep(.asel__trigger) {
    min-height: 42px;
    border: 2.5px solid var(--ai-border);
    border-radius: 16px;
    background: var(--radar-input-bg);
    box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  }

  :deep(.asel__trigger:hover),
  :deep(.asel--open .asel__trigger) {
    border-color: var(--ai-primary);
  }
}

.radar-search-box {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 0 14px 0 16px;
  background: var(--radar-input-bg);
  border: 2.5px solid var(--ai-border);
  border-radius: 50px;
  box-shadow:
    inset 0 2px 5px rgba(121, 79, 39, 0.08),
    0 3px 0 0 var(--ai-btn-shadow);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;

  &:focus-within {
    border-color: #ffcc00;
    box-shadow:
      0 3px 0 0 #e0b800,
      0 0 0 3px rgba(255, 204, 0, 0.18);
  }
}

.radar-search-box__icon {
  display: inline-flex;
  align-items: center;
  color: var(--ai-text-2);
  margin-right: 8px;
  flex-shrink: 0;
}

.radar-search-box__input {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  color: var(--ai-text);
  background: transparent;
  border: none;
  outline: none;

  &::placeholder {
    font-weight: 500;
    color: var(--ai-text-3);
  }
}

.radar-search-box__clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-left: 6px;
  font-size: 16px;
  font-weight: 800;
  line-height: 1;
  color: var(--ai-text-2);
  cursor: pointer;
  background: rgba(121, 79, 39, 0.1);
  border: none;
  border-radius: 50%;
  transition:
    background 0.15s ease,
    color 0.15s ease;

  &:hover {
    color: var(--ai-red);
    background: rgba(252, 115, 109, 0.16);
  }
}

.radar-filter-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  padding-top: 14px;
  margin-top: 14px;
  border-top: 2px dashed var(--ai-border);
}

.radar-filter-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-filter-summary__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  color: var(--ai-text);
  background: var(--radar-surface-soft);
  border: 2px solid var(--ai-border);
  border-radius: 999px;

  strong {
    font-family: Nunito, sans-serif;
    font-size: 14px;
    font-weight: 900;
    color: var(--radar-accent-teal);
  }
}

.radar-filter-summary__local-note {
  padding: 3px 10px;
  color: #8b5a00;
  background: #fff3d6;
  border: 1.5px solid #e2b857;
  border-radius: 999px;
}

.radar-filter-summary__sync-note {
  padding: 3px 10px;
  color: #2f7d24;
  background: #e6f7dc;
  border: 1.5px solid #8bd06e;
  border-radius: 999px;
}

.radar-reset-btn {
  padding: 6px 14px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-outline);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease,
    border-color 0.16s ease;

  &:hover {
    border-color: var(--ai-primary);
    color: var(--ai-primary-active);
    transform: translateY(-1px);
    box-shadow: 0 4px 0 0 var(--ai-btn-shadow);
  }

  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 0 var(--ai-btn-shadow);
  }
}

// 夜间模式适配
.radar-page--night .radar-select-wrap {
  :deep(.asel__trigger) {
    background: #1c284b;
    border-color: #364572;
  }

  :deep(.asel__value) {
    color: #fffdec;
  }

  :deep(.asel__placeholder) {
    color: #8b99c4;
  }

  :deep(.asel__arrow) {
    color: #a9b3d8;
  }
}

.radar-page--night .radar-filter-summary__local-note {
  background: rgba(245, 195, 28, 0.16);
  border-color: rgba(245, 195, 28, 0.45);
  color: #fde68a;
}

.radar-page--night .radar-filter-summary__sync-note {
  background: rgba(111, 186, 44, 0.18);
  border-color: rgba(143, 227, 109, 0.42);
  color: #b7f59c;
}

@media (max-width: 1120px) {
  .radar-filter-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .radar-filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .radar-filter-grid {
    grid-template-columns: 1fr;
  }
}
</style>
