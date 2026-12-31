<!-- 获客雷达首屏「本期速览」双栏卡：左栏日期切换与核心统计，右栏可点击品种分布环形图 -->
<template>
  <section class="radar-cover" aria-label="本期速览与品种分布">
    <div v-if="loading" class="radar-cover__skeleton">
      <div class="radar-cover__skeleton-col">
        <div class="radar-cover__sk-pill"></div>
        <div class="radar-cover__sk-num"></div>
        <div class="radar-cover__sk-row"></div>
      </div>
      <div class="radar-cover__skeleton-col radar-cover__skeleton-col--chart">
        <div class="radar-cover__sk-ring"></div>
        <div class="radar-cover__sk-legend">
          <div v-for="idx in 4" :key="idx" class="radar-cover__sk-line"></div>
        </div>
      </div>
    </div>

    <template v-else>
      <div class="radar-cover__copy">
        <!-- 按日新增日期控制条 -->
        <div v-if="mode === 'day' && !ownerBatchTitle" class="radar-datebar">
          <button
            type="button"
            class="radar-datebar__step"
            aria-label="前一天"
            title="前一天"
            :disabled="!canStepPrev"
            @click="handleStep(-1)"
          >
            ‹
          </button>

          <input
            type="date"
            class="radar-datebar__input"
            aria-label="选择新增日期"
            :value="activeDate || ''"
            :max="maxSelectableDate || undefined"
            @change="handleDateInput"
          />

          <button
            type="button"
            class="radar-datebar__step"
            aria-label="后一天"
            title="后一天"
            :disabled="!canStepNext"
            @click="handleStep(1)"
          >
            ›
          </button>

          <button
            v-if="showLatestBtn"
            type="button"
            class="radar-datebar__latest"
            @click="emit('go-latest')"
          >
            回到最新
          </button>
        </div>

        <!-- 岛主单批查看提示 / 全部企业模式提示 -->
        <div v-else-if="ownerBatchTitle" class="radar-cover__mode-badge">
          单批次运营视图 · {{ ownerBatchTitle }}
        </div>
        <div v-else class="radar-cover__mode-badge">
          全部企业 · 跨日期去重
        </div>

        <!-- 主数字标题 -->
        <div class="radar-cover__headline" aria-live="polite">
          <template v-if="kpis.total_companies > 0">
            <span>{{ headlinePrefix }}</span>
            <strong class="radar-cover__big-num">{{ kpis.total_companies.toLocaleString() }}</strong>
            <span>家企业</span>
          </template>
          <template v-else>
            <strong class="radar-cover__unavailable">
              {{ activeDate ? formatChineseDate(activeDate) : "暂无公开新增记录" }}
            </strong>
          </template>
        </div>

        <!-- 关键核实与联系渠道统计 -->
        <div v-if="kpis.total_companies > 0" class="radar-cover__facts">
          <button
            type="button"
            class="radar-fact-pill radar-fact-pill--clickable"
            :class="{ 'radar-fact-pill--active': activeTierFilter === 'A' }"
            :aria-pressed="activeTierFilter === 'A'"
            title="点击筛选 A 级精准核实企业，再次点击取消"
            @click="emit('quick-tier', activeTierFilter === 'A' ? '' : 'A')"
          >
            <b>{{ kpis.tier_a_count.toLocaleString() }}</b>
            <span>家精准核实</span>
          </button>

          <button
            v-if="kpis.tier_b_count > 0"
            type="button"
            class="radar-fact-pill radar-fact-pill--clickable"
            :class="{ 'radar-fact-pill--active': activeTierFilter === 'B' }"
            :aria-pressed="activeTierFilter === 'B'"
            title="点击筛选 B 级待核主体企业，再次点击取消"
            @click="emit('quick-tier', activeTierFilter === 'B' ? '' : 'B')"
          >
            <b>{{ kpis.tier_b_count.toLocaleString() }}</b>
            <span>家主体待核</span>
          </button>

          <span class="radar-fact-pill">
            <b>{{ kpis.total_phones.toLocaleString() }}</b>
            <span>个电话</span>
          </span>

          <span class="radar-fact-pill">
            <b>{{ kpis.total_emails.toLocaleString() }}</b>
            <span>个邮箱</span>
          </span>
        </div>

        <!-- 历史收录与多日期便捷提示 -->
        <p v-if="mode === 'day' && kpis.total_companies > 0 && activeDate" class="radar-cover__hint">
          {{ formatChineseDate(activeDate) }} · 按北京时间首次正式入库日统计
        </p>
        <p v-else-if="mode === 'all' && kpis.total_companies > 0" class="radar-cover__hint">
          覆盖全部已去重收录企业（含历史收录），不限日期范围
        </p>
      </div>

      <!-- 右侧：可点击 SVG 品种分布环形图 + 图例 -->
      <div
        v-if="kpis.total_companies > 0 && donutSlices.length > 0"
        class="radar-cover__distribution"
        aria-label="品种分布"
      >
        <div class="radar-ring">
          <svg viewBox="0 0 160 160" role="img" :aria-label="`共 ${commodities.length} 个品种分布环形图`">
            <template v-for="slice in donutSlices" :key="slice.key">
              <circle
                v-if="slice.isFullCircle"
                cx="80"
                cy="80"
                r="65"
                fill="none"
                :stroke="slice.color"
                stroke-width="24"
                class="radar-ring__slice"
                :class="{
                  'radar-ring__slice--dim': Boolean(activeSliceKey) && activeSliceKey !== slice.key,
                  'radar-ring__slice--active': activeSliceKey === slice.key,
                }"
                role="button"
                tabindex="0"
                :aria-label="`${slice.label} ${slice.count} 家（${slice.percent}%）`"
                @click="handleToggleSlice(slice.key)"
                @keydown.enter.prevent="handleToggleSlice(slice.key)"
                @keydown.space.prevent="handleToggleSlice(slice.key)"
              />
              <path
                v-else
                :d="slice.path"
                :fill="slice.color"
                class="radar-ring__slice"
                :class="{
                  'radar-ring__slice--dim': Boolean(activeSliceKey) && activeSliceKey !== slice.key,
                  'radar-ring__slice--active': activeSliceKey === slice.key,
                }"
                role="button"
                tabindex="0"
                :aria-label="`${slice.label} ${slice.count} 家（${slice.percent}%）`"
                @click="handleToggleSlice(slice.key)"
                @keydown.enter.prevent="handleToggleSlice(slice.key)"
                @keydown.space.prevent="handleToggleSlice(slice.key)"
              />
            </template>
          </svg>

          <div class="radar-ring__inside">
            <template v-if="activeSliceInfo">
              <b class="radar-ring__inside-title">{{ activeSliceInfo.shortLabel }}</b>
              <span>{{ activeSliceInfo.count }} 家 · {{ activeSliceInfo.percent }}%</span>
            </template>
            <template v-else>
              <b class="radar-ring__inside-title">品种分布</b>
              <span>{{ commodities.length }} 个品种</span>
            </template>
          </div>
        </div>

        <div class="radar-ring__key" role="group" aria-label="按品种筛选">
          <button
            v-for="slice in donutSlices"
            :key="slice.key"
            type="button"
            class="radar-ring__key-btn"
            :aria-pressed="activeSliceKey === slice.key"
            :style="{ '--radar-slice-dot': slice.color }"
            @click="handleToggleSlice(slice.key)"
          >
            <i class="radar-ring__dot" aria-hidden="true"></i>
            <span class="radar-ring__key-name" :title="slice.label">{{ slice.label }}</span>
            <b class="radar-ring__key-count">{{ slice.count }} 家</b>
            <span class="radar-ring__key-pct">{{ slice.percent }}%</span>
          </button>
        </div>
      </div>

      <!-- 无数据日期空态 -->
      <div v-else class="radar-cover__empty">
        <p class="radar-cover__empty-title">该日暂无公开新增记录</p>
        <p class="radar-cover__empty-desc">
          按日新增仅统计当日北京时间首次正式入库的新企业；历史收录请切换到「全部企业」查看。
        </p>
        <div class="radar-cover__empty-actions">
          <button
            v-if="latestFormalDate && activeDate !== latestFormalDate"
            type="button"
            class="radar-cover__empty-btn radar-cover__empty-btn--primary"
            @click="emit('go-latest')"
          >
            查看最近新增日（{{ latestFormalDate }}）
          </button>
          <button
            type="button"
            class="radar-cover__empty-btn"
            @click="emit('switch-all')"
          >
            查看全部企业
          </button>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { RadarCommodityStat, RadarKpis, RadarViewMode } from "@/types/api/radar";
import { formatChineseDate, OTHER_COMMODITY_KEY, shiftDateString } from "../utils";

defineOptions({ name: "RadarOverviewCover" });

const DONUT_PALETTE = [
  "#1bb7a4",
  "#f1b240",
  "#65a8da",
  "#ed876b",
  "#9c8ccc",
  "#b4b294",
];

interface DonutSlice {
  key: string;
  label: string;
  shortLabel: string;
  count: number;
  percent: number;
  color: string;
  path: string;
  isFullCircle: boolean;
}

const props = defineProps<{
  mode: RadarViewMode;
  activeDate: string | null;
  latestFormalDate: string | null;
  kpis: RadarKpis;
  commodities: RadarCommodityStat[];
  activeCommodity: string;
  activeTierFilter: string;
  ownerBatchTitle?: string | null;
  loading: boolean;
}>();

const emit = defineEmits<{
  "change-date": [date: string];
  "go-latest": [];
  "switch-all": [];
  "select-commodity": [commodity: string];
  "quick-tier": [tier: string];
}>();

const headlinePrefix = computed<string>(() => {
  if (props.ownerBatchTitle) return "本批收录";
  return props.mode === "day" ? "当日新增" : "累计收录";
});

const maxSelectableDate = computed<string>(() => props.latestFormalDate || "");

const canStepPrev = computed<boolean>(() => Boolean(props.activeDate && props.activeDate > "2000-01-01"));

const canStepNext = computed<boolean>(() => {
  if (!props.activeDate || !maxSelectableDate.value) return false;
  return props.activeDate < maxSelectableDate.value;
});

const showLatestBtn = computed<boolean>(
  () => Boolean(props.latestFormalDate && props.activeDate !== props.latestFormalDate)
);

const topCommodityKeys = computed<string[]>(() =>
  props.commodities.slice(0, 5).map((item) => item.commodity)
);

const donutSlices = computed<DonutSlice[]>(() => {
  const total = props.kpis.total_companies;
  if (total <= 0 || !props.commodities.length) return [];

  const grouped: Array<{ key: string; label: string; count: number }> =
    props.commodities.length > 6
      ? [
          ...props.commodities.slice(0, 5).map((item) => ({
            key: item.commodity,
            label: item.label || item.commodity,
            count: item.count,
          })),
          {
            key: OTHER_COMMODITY_KEY,
            label: "其他品种",
            count: props.commodities.slice(5).reduce((sum, item) => sum + item.count, 0),
          },
        ]
      : props.commodities.map((item) => ({
          key: item.commodity,
          label: item.label || item.commodity,
          count: item.count,
        }));

  const xy = (angle: number, radius: number): string =>
    `${(80 + radius * Math.sin(angle)).toFixed(2)},${(80 - radius * Math.cos(angle)).toFixed(2)}`;

  let currentAngle = 0;
  return grouped.map((item, idx) => {
    const pct = item.count / total;
    const angle = pct * 2 * Math.PI;
    const isFullCircle = grouped.length === 1 || pct >= 0.9999;
    let path = "";

    if (!isFullCircle) {
      const gap = Math.min(0.025, angle * 0.08);
      const start = currentAngle + gap / 2;
      const end = currentAngle + angle - gap / 2;
      const largeArc = end - start > Math.PI ? 1 : 0;
      path = `M${xy(start, 77)} A77,77 0 ${largeArc} 1 ${xy(end, 77)} L${xy(end, 53)} A53,53 0 ${largeArc} 0 ${xy(start, 53)} Z`;
    }
    currentAngle += angle;

    const shortLabel = item.label.length > 6 ? `${item.label.slice(0, 5)}…` : item.label;
    return {
      key: item.key,
      label: item.label,
      shortLabel,
      count: item.count,
      percent: Math.round(pct * 100),
      color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
      path,
      isFullCircle,
    };
  });
});

/** 当前激活的环形分片键（当选中第 6 名以外的明细品种时，对应高亮「其他品种」分片） */
const activeSliceKey = computed<string>(() => {
  const current = props.activeCommodity;
  if (!current) return "";
  if (current === OTHER_COMMODITY_KEY) return OTHER_COMMODITY_KEY;
  if (props.commodities.length > 6 && !topCommodityKeys.value.includes(current)) {
    return OTHER_COMMODITY_KEY;
  }
  return current;
});

const activeSliceInfo = computed<DonutSlice | null>(() => {
  if (!activeSliceKey.value) return null;
  return donutSlices.value.find((slice) => slice.key === activeSliceKey.value) ?? null;
});

function handleToggleSlice(key: string): void {
  const next = activeSliceKey.value === key ? "" : key;
  emit("select-commodity", next);
}

function handleStep(delta: number): void {
  if (!props.activeDate) return;
  const next = shiftDateString(props.activeDate, delta);
  if (!next) return;
  if (maxSelectableDate.value && next > maxSelectableDate.value) return;
  emit("change-date", next);
}

function handleDateInput(event: Event): void {
  const input = event.target as HTMLInputElement;
  const value = input.value;
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    input.value = props.activeDate || "";
    return;
  }
  if (maxSelectableDate.value && value > maxSelectableDate.value) {
    input.value = props.activeDate || maxSelectableDate.value;
    return;
  }
  emit("change-date", value);
}
</script>

<style scoped lang="scss">
.radar-cover {
  display: grid;
  grid-template-columns: minmax(0, 44%) minmax(0, 56%);
  align-items: center;
  min-height: 224px;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 26px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
  overflow: hidden;
}

.radar-cover__skeleton {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: minmax(0, 44%) minmax(0, 56%);
  gap: 24px;
  padding: 24px 28px;
  align-items: center;
}

.radar-cover__skeleton-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.radar-cover__skeleton-col--chart {
  flex-direction: row;
  align-items: center;
  gap: 24px;
}

.radar-cover__sk-pill,
.radar-cover__sk-num,
.radar-cover__sk-row,
.radar-cover__sk-ring,
.radar-cover__sk-line {
  background: var(--radar-surface-soft);
  border-radius: 14px;
}

.radar-cover__sk-pill {
  width: 220px;
  height: 36px;
  border-radius: 999px;
}

.radar-cover__sk-num {
  width: 190px;
  height: 52px;
}

.radar-cover__sk-row {
  width: 85%;
  height: 26px;
}

.radar-cover__sk-ring {
  width: 148px;
  height: 148px;
  border-radius: 50%;
  flex-shrink: 0;
}

.radar-cover__sk-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.radar-cover__sk-line {
  height: 22px;
  width: 100%;
}

.radar-cover__copy {
  min-width: 0;
  padding: 22px 28px;
}

.radar-datebar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.radar-datebar__step,
.radar-datebar__input {
  min-height: 38px;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.16s ease,
    border-color 0.18s ease,
    background 0.18s ease;
}

.radar-datebar__step {
  display: inline-grid;
  place-items: center;
  width: 38px;
  padding: 0;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: var(--ai-primary);
    background: var(--radar-active-bg);
    color: var(--radar-accent-teal);
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
}

.radar-datebar__input {
  width: 162px;
  max-width: 100%;
  padding: 4px 12px;
  color: #08796d;
  background: var(--radar-active-bg);
  border-color: transparent;
  cursor: pointer;
  font-variant-numeric: tabular-nums;

  &:hover,
  &:focus-visible {
    border-color: var(--ai-primary);
    outline: none;
  }
}

.radar-datebar__latest {
  min-height: 36px;
  padding: 4px 12px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  color: #08796d;
  background: transparent;
  border: 0;
  border-radius: 999px;
  cursor: pointer;
  transition:
    background 0.16s ease,
    transform 0.16s ease;

  &:hover {
    background: var(--radar-active-bg);
    transform: translateY(-1px);
  }
}

.radar-cover__mode-badge {
  display: inline-flex;
  align-items: center;
  padding: 5px 14px;
  font-size: 13px;
  font-weight: 800;
  color: #08796d;
  background: var(--radar-active-bg);
  border-radius: 999px;
}

.radar-cover__headline {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin: 14px 0 12px;
  font-size: 20px;
  font-weight: 800;
  line-height: 1.15;
  color: var(--ai-text);
}

.radar-cover__big-num {
  font-family: "Arial Rounded MT Bold", Nunito, "M PLUS Rounded 1c", sans-serif;
  font-size: 50px;
  font-weight: 900;
  letter-spacing: -1.5px;
  line-height: 1;
  color: #08796d;
  font-variant-numeric: tabular-nums;
}

.radar-cover__unavailable {
  font-size: 22px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-cover__facts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
}

.radar-fact-pill {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 3px 2px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  color: var(--ai-text-2);
  background: transparent;
  border: 1.5px solid transparent;
  border-radius: 999px;

  b {
    font-family: Nunito, sans-serif;
    font-size: 17px;
    font-weight: 900;
    color: var(--ai-text);
    font-variant-numeric: tabular-nums;
  }
}

.radar-fact-pill--clickable {
  padding: 4px 10px;
  cursor: pointer;
  background: var(--radar-surface-soft);
  border-color: var(--ai-border);
  transition:
    transform 0.16s ease,
    border-color 0.18s ease,
    background 0.18s ease;

  &:hover {
    border-color: var(--ai-primary);
    background: var(--radar-active-bg);
    transform: translateY(-1px);
  }
}

.radar-fact-pill--active {
  background: var(--radar-active-bg);
  border-color: #147d71;
  color: #08796d;

  b {
    color: #08796d;
  }
}

.radar-cover__hint {
  margin: 10px 0 0;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

/* 右侧环形图分布区 */
.radar-cover__distribution {
  display: grid;
  grid-template-columns: minmax(128px, 168px) minmax(0, 1fr);
  align-items: center;
  gap: 22px;
  padding: 18px 28px;
  border-left: 2px dashed var(--ai-border);
}

.radar-ring {
  position: relative;
  width: 100%;
  max-width: 168px;
  justify-self: center;

  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }
}

.radar-ring__slice {
  cursor: pointer;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
  transform-origin: 80px 80px;

  &:hover {
    opacity: 0.84;
  }

  &:focus-visible {
    outline: 2px solid #ffcc00;
    outline-offset: 2px;
  }
}

.radar-ring__slice--dim {
  opacity: 0.28;
}

.radar-ring__slice--active {
  opacity: 1;
}

.radar-ring__inside {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 18px;
  text-align: center;
  pointer-events: none;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-ring__inside-title {
  font-size: 15px;
  font-weight: 900;
  color: var(--ai-text);
  line-height: 1.25;
}

.radar-ring__key {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.radar-ring__key-btn {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto 38px;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 4px 10px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  color: var(--ai-text);
  text-align: left;
  background: transparent;
  border: 1.5px solid transparent;
  border-radius: 12px;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    transform 0.16s ease;

  &:hover {
    background: var(--radar-hover-bg);
    transform: translateY(-1px);
  }

  &[aria-pressed="true"] {
    color: #08796d;
    background: var(--radar-active-bg);
    border-color: #19c8b9;
  }
}

.radar-ring__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--radar-slice-dot);
}

.radar-ring__key-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.radar-ring__key-count {
  font-weight: 900;
  white-space: nowrap;
}

.radar-ring__key-pct {
  font-size: 12px;
  font-weight: 600;
  color: var(--ai-text-2);
  text-align: right;
  white-space: nowrap;
}

/* 无数据日期空态 */
.radar-cover__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 26px 28px;
  text-align: center;
  border-left: 2px dashed var(--ai-border);
}

.radar-cover__empty-title {
  margin: 0;
  font-size: 16px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-cover__empty-desc {
  margin: 0;
  max-width: 380px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ai-text-2);
}

.radar-cover__empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 6px;
}

.radar-cover__empty-btn {
  min-height: 36px;
  padding: 7px 16px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-outline);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  cursor: pointer;
  transition:
    transform 0.16s ease,
    border-color 0.16s ease;

  &:hover {
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }
}

.radar-cover__empty-btn--primary {
  background: #147d71;
  color: #fffef6;
  border-color: #0d5a51;
  box-shadow: 0 3px 0 0 #0b4942;

  &:hover {
    border-color: #0d5a51;
    color: #fffef6;
  }
}

// 夜间模式适配（lessons #l72：直接写祖先状态类，禁止 :global）
.radar-page--night .radar-datebar__input,
.radar-page--night .radar-datebar__latest,
.radar-page--night .radar-cover__mode-badge,
.radar-page--night .radar-cover__big-num {
  color: #66e0c2;
}

.radar-page--night .radar-datebar__input {
  color-scheme: dark;
  background: rgba(92, 225, 214, 0.14);
}

.radar-page--night .radar-fact-pill--active,
.radar-page--night .radar-ring__key-btn[aria-pressed="true"] {
  color: #66e0c2;
  border-color: #5ce1d6;
  background: rgba(92, 225, 214, 0.18);

  b {
    color: #66e0c2;
  }
}

@media (max-width: 960px) {
  .radar-cover {
    grid-template-columns: 1fr;
  }

  .radar-cover__skeleton {
    grid-template-columns: 1fr;
  }

  .radar-cover__distribution,
  .radar-cover__empty {
    border-left: none;
    border-top: 2px dashed var(--ai-border);
  }
}

@media (max-width: 640px) {
  .radar-cover {
    border-radius: 22px;
  }

  .radar-cover__copy {
    padding: 18px 16px;
  }

  .radar-cover__headline {
    font-size: 17px;
    margin: 10px 0;
  }

  .radar-cover__big-num {
    font-size: 38px;
  }

  .radar-cover__distribution {
    grid-template-columns: minmax(106px, 38%) minmax(0, 1fr);
    gap: 12px;
    padding: 16px 14px;
  }

  .radar-ring__inside-title {
    font-size: 13px;
  }

  .radar-ring__inside {
    font-size: 11px;
  }

  .radar-ring__key-btn {
    grid-template-columns: 8px minmax(0, 1fr) auto 32px;
    gap: 5px;
    padding: 4px 6px;
    font-size: 12px;
  }

  .radar-datebar__input {
    width: 148px;
  }
}

@media (pointer: coarse) {
  .radar-datebar__step,
  .radar-datebar__input,
  .radar-datebar__latest,
  .radar-ring__key-btn,
  .radar-fact-pill--clickable {
    min-height: 44px;
  }
}
</style>
