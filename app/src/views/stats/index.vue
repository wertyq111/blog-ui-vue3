<!-- 公开数据统计中心页 -->
<template>
  <div class="stats-page" :class="{ 'stats-page--night': isNight }">
    <StatsNav
      :brand-name="brandName"
      :logged-in="isLoggedIn"
      :period-name="periodName"
      :period-icon="periodIcon"
      :clock="formattedTime"
      :is-night="isNight"
      :day-night-title="dayNightTitle"
      @toggle-day-night="toggleDayNight"
    />

    <main class="stats-shell">
      <!-- 顶部 Hero 与可扩展多板块切换区 -->
      <section class="stats-hero">
        <div class="stats-hero__top">
          <div class="stats-hero__copy">
            <span class="stats-hero__eyebrow">ISLAND DATA BOARD</span>
            <h1 class="stats-hero__title">数据统计中心</h1>
            <p class="stats-hero__desc">
              {{ activeBoardMeta?.subtitle || "公开展示各业务板块每日核心趋势指标与 API 接入占比" }}
            </p>
          </div>
          <button
            v-if="!boardNotFound"
            type="button"
            class="stats-refresh-btn"
            :disabled="statsLoading"
            @click="handleRefresh"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              :class="{ 'stats-spin': statsLoading }"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
            <span>{{ statsLoading ? "刷新中..." : "刷新数据" }}</span>
          </button>
        </div>

        <!-- 两级动态切换栏：一级板块 + 二级统计子项（基于 /api/public/stats/boards 驱动） -->
        <div class="stats-hierarchy">
          <div class="stats-hierarchy__row">
            <span class="stats-hierarchy__label">统计板块</span>
            <div class="stats-boards" role="tablist" aria-label="一级统计板块切换">
              <template v-if="boardsLoading && !boardGroups.length">
                <div class="stats-boards__skeleton"></div>
              </template>
              <template v-else>
                <button
                  v-for="group in boardGroups"
                  :key="group.key"
                  type="button"
                  role="tab"
                  class="stats-board-tab"
                  :class="{
                    'stats-board-tab--active': group.key === activeGroupKey && !boardNotFound,
                  }"
                  :aria-selected="group.key === activeGroupKey && !boardNotFound"
                  @click="handleSelectGroup(group.key)"
                >
                  <span class="stats-board-tab__dot" aria-hidden="true"></span>
                  <span class="stats-board-tab__name">{{ group.title }}</span>
                </button>
              </template>
            </div>
          </div>

          <div v-if="activeGroupBoards.length" class="stats-hierarchy__row">
            <span class="stats-hierarchy__label">统计子项</span>
            <div class="stats-sub-bar" role="tablist" aria-label="二级统计子项切换">
              <button
                v-for="item in activeGroupBoards"
                :key="item.key"
                type="button"
                role="tab"
                class="stats-sub-tab"
                :class="{ 'stats-sub-tab--active': item.key === activeBoardKey && !boardNotFound }"
                :aria-selected="item.key === activeBoardKey && !boardNotFound"
                @click="handleSelectBoard(item.key)"
              >
                {{ item.title }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 未知板块 404 状态 -->
      <section v-if="boardNotFound" class="stats-not-found">
        <div class="stats-not-found__code">404</div>
        <h2 class="stats-not-found__title">统计板块不存在</h2>
        <p class="stats-not-found__desc">
          未找到标识为「{{ routeBoardKey }}」的公开统计板块，可能已下线或路径拼写有误。
        </p>
        <button type="button" class="stats-not-found__btn" @click="handleBackToDefaultBoard">
          返回默认板块（{{ defaultBoardTitle }}）
        </button>
      </section>

      <template v-else>
        <!-- 控制栏：时间跨度与状态口径胶囊切换 -->
        <section class="stats-controls" aria-label="统计筛选控制栏">
          <div class="stats-control-group">
            <span class="stats-control-group__label">时间跨度</span>
            <div class="stats-pill-bar" role="group" aria-label="时间跨度选择">
              <button
                v-for="dayOption in availableDays"
                :key="dayOption"
                type="button"
                class="stats-pill-btn"
                :class="{ 'stats-pill-btn--active': selectedDays === dayOption }"
                :aria-pressed="selectedDays === dayOption"
                @click="handleSelectDays(dayOption)"
              >
                近 {{ dayOption }} 天
              </button>
            </div>
          </div>

          <div class="stats-control-group">
            <span class="stats-control-group__label">统计口径</span>
            <div class="stats-pill-bar" role="group" aria-label="状态口径选择">
              <button
                v-for="statusOption in availableStatuses"
                :key="statusOption.value"
                type="button"
                class="stats-pill-btn"
                :class="{ 'stats-pill-btn--active': selectedStatus === statusOption.value }"
                :aria-pressed="selectedStatus === statusOption.value"
                @click="handleSelectStatus(statusOption.value)"
              >
                {{ statusOption.label }}
              </button>
            </div>
          </div>
        </section>

        <!-- 4 张动森风 KPI 概览卡 -->
        <section class="stats-kpi-grid" aria-label="核心统计概览">
          <template v-if="statsLoading">
            <div v-for="idx in 4" :key="idx" class="stats-kpi-card stats-kpi-card--loading">
              <el-skeleton animated>
                <template #template>
                  <el-skeleton-item variant="text" style="width: 45%; height: 14px" />
                  <el-skeleton-item
                    variant="text"
                    style="width: 68%; height: 30px; margin-top: 14px"
                  />
                  <el-skeleton-item
                    variant="text"
                    style="width: 58%; height: 12px; margin-top: 12px"
                  />
                </template>
              </el-skeleton>
            </div>
          </template>
          <template v-else>
            <article class="stats-kpi-card stats-kpi-card--teal">
              <div class="stats-kpi-card__head">
                <span class="stats-kpi-card__label">区间中文总量</span>
                <span class="stats-kpi-card__badge stats-kpi-card__badge--teal">CN TOTAL</span>
              </div>
              <div class="stats-kpi-card__value">
                {{ summary ? summary.cn_total_sum.toLocaleString() : "--" }}
              </div>
              <div class="stats-kpi-card__sub">
                日均 {{ summary ? formatAvg(summary.daily_avg_cn_total) : "--" }} 篇 · 近
                {{ summary?.days ?? selectedDays }} 天
              </div>
            </article>

            <article class="stats-kpi-card stats-kpi-card--amber">
              <div class="stats-kpi-card__head">
                <span class="stats-kpi-card__label">区间中文 API 量</span>
                <span class="stats-kpi-card__badge stats-kpi-card__badge--amber">CN API</span>
              </div>
              <div class="stats-kpi-card__value">
                {{ summary ? summary.cn_api_sum.toLocaleString() : "--" }}
              </div>
              <div class="stats-kpi-card__sub">
                日均 {{ summary ? formatAvg(summary.daily_avg_cn_api) : "--" }} 篇 · 中文 API 占比
                {{ summary ? `${summary.cn_api_ratio.toFixed(2)}%` : "--" }}
              </div>
            </article>

            <article class="stats-kpi-card stats-kpi-card--sky">
              <div class="stats-kpi-card__head">
                <span class="stats-kpi-card__label">区间英文总量</span>
                <span class="stats-kpi-card__badge stats-kpi-card__badge--sky">EN TOTAL</span>
              </div>
              <div class="stats-kpi-card__value">
                {{ summary ? summary.en_total_sum.toLocaleString() : "--" }}
              </div>
              <div class="stats-kpi-card__sub">
                日均 {{ summary ? formatAvg(summary.daily_avg_en_total) : "--" }} 篇 · 近
                {{ summary?.days ?? selectedDays }} 天
              </div>
            </article>

            <article class="stats-kpi-card stats-kpi-card--leaf">
              <div class="stats-kpi-card__head">
                <span class="stats-kpi-card__label">最新单日资讯量</span>
                <span class="stats-kpi-card__badge stats-kpi-card__badge--leaf">中 / API / 英</span>
              </div>
              <div class="stats-kpi-card__value stats-kpi-card__value--split">
                <template v-if="summary">
                  <span class="stats-kpi-card__num-cn">
                    {{ summary.latest_day.cn_total_count.toLocaleString() }}
                  </span>
                  <span class="stats-kpi-card__slash">/</span>
                  <span class="stats-kpi-card__num-api">
                    {{ summary.latest_day.cn_api_count.toLocaleString() }}
                  </span>
                  <span class="stats-kpi-card__slash">/</span>
                  <span class="stats-kpi-card__num-en">
                    {{ summary.latest_day.en_total_count.toLocaleString() }}
                  </span>
                </template>
                <template v-else>--</template>
              </div>
              <div class="stats-kpi-card__sub">
                <template v-if="summary">
                  {{ summary.latest_day.date }} · 中文 API 占比
                  {{ summary.latest_day.cn_api_ratio.toFixed(2) }}%
                </template>
                <template v-else>等待加载最新日度数据</template>
              </div>
            </article>
          </template>
        </section>

        <!-- 三曲线趋势图 -->
        <StatsTrendChart
          :chart-title="chartTitle"
          :series="boardData?.series ?? []"
          :start-date="boardData?.start_date ?? ''"
          :end-date="boardData?.end_date ?? ''"
          :updated-at="boardData?.updated_at ?? ''"
          :loading="statsLoading"
          :error-message="statsError"
          :is-night="isNight"
          @retry="handleRefresh"
        />
      </template>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useUserStore } from "@/store";
import { usePublicPageScroll } from "@/composables";
import PublicStatsAPI from "@/api/public-stats";
import type {
  PublicStatsBoardData,
  PublicStatsBoardMeta,
  PublicStatsDays,
  PublicStatsStatus,
  PublicStatsStatusOption,
} from "@/types/api/public-stats";
import { useStatsDayNight } from "./day-night";
import StatsNav from "./components/StatsNav.vue";
import StatsTrendChart from "./components/StatsTrendChart.vue";

defineOptions({ name: "PublicStats" });

usePublicPageScroll();

const FALLBACK_DAYS: PublicStatsDays[] = [7, 30, 90];
const FALLBACK_STATUSES: PublicStatsStatusOption[] = [
  { value: "all", label: "全部入库" },
  { value: "active", label: "仅已激活" },
];

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();

const { formattedTime, isNight, periodName, periodIcon, dayNightTitle, toggleDayNight } =
  useStatsDayNight();

const isLoggedIn = computed(() => userStore.isLoggedIn());
const brandName = computed(() =>
  isLoggedIn.value ? `${userStore.userInfo?.nickname || "岛主"}的小岛` : "博客小岛"
);

const boards = ref<PublicStatsBoardMeta[]>([]);
const defaultBoardKey = ref("chemnet-toutiao");
const boardsLoading = ref(false);
const boardsLoaded = ref(false);

const selectedDays = ref<PublicStatsDays>(30);
const selectedStatus = ref<PublicStatsStatus>("all");

const boardData = ref<PublicStatsBoardData | null>(null);
const statsLoading = ref(false);
const statsError = ref("");
const boardNotFound = ref(false);

let statsRequestSeq = 0;
const initialDocumentTitle = document.title;

interface StatsBoardGroup {
  key: string;
  title: string;
  boards: PublicStatsBoardMeta[];
}

const routeBoardKey = computed<string>(() => {
  const raw = route.params.board;
  return typeof raw === "string" ? raw.trim() : "";
});

const activeBoardKey = computed<string>(() => {
  return routeBoardKey.value || defaultBoardKey.value;
});

const activeBoardMeta = computed<PublicStatsBoardMeta | null>(() => {
  return boards.value.find((item) => item.key === activeBoardKey.value) ?? null;
});

const boardGroups = computed<StatsBoardGroup[]>(() => {
  const map = new Map<string, StatsBoardGroup>();
  for (const item of boards.value) {
    const groupKey = item.group_key || item.key;
    const groupTitle = item.group_title || item.title;
    const existing = map.get(groupKey);
    if (existing) {
      existing.boards.push(item);
    } else {
      map.set(groupKey, {
        key: groupKey,
        title: groupTitle,
        boards: [item],
      });
    }
  }
  return Array.from(map.values());
});

const activeGroupKey = computed<string>(() => {
  if (activeBoardMeta.value) {
    return activeBoardMeta.value.group_key || activeBoardMeta.value.key;
  }
  return boardGroups.value[0]?.key || "";
});

const activeGroupBoards = computed<PublicStatsBoardMeta[]>(() => {
  const group = boardGroups.value.find((item) => item.key === activeGroupKey.value);
  return group ? group.boards : [];
});

const defaultBoardTitle = computed<string>(() => {
  const found = boards.value.find((item) => item.key === defaultBoardKey.value);
  if (!found) {
    return "化工头条 · 每日资讯量统计";
  }
  return found.group_title ? `${found.group_title} · ${found.title}` : found.title;
});

const chartTitle = computed<string>(() => {
  const groupTitle = activeBoardMeta.value?.group_title || boardData.value?.group_title || "";
  const itemTitle = activeBoardMeta.value?.title || boardData.value?.title || "";
  if (groupTitle && itemTitle) {
    return `${groupTitle}${itemTitle}`;
  }
  return itemTitle || "化工头条每日资讯量统计";
});

const availableDays = computed<PublicStatsDays[]>(() => {
  const supported = activeBoardMeta.value?.supported_days;
  return supported && supported.length ? supported : FALLBACK_DAYS;
});

const availableStatuses = computed<PublicStatsStatusOption[]>(() => {
  const supported = activeBoardMeta.value?.supported_statuses;
  return supported && supported.length ? supported : FALLBACK_STATUSES;
});

const summary = computed(() => boardData.value?.summary ?? null);

function formatAvg(value: number): string {
  return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(1);
}

function updateDocumentTitle(): void {
  if (boardNotFound.value) {
    document.title = "统计板块不存在 · 数据统计";
    return;
  }
  const groupTitle = activeBoardMeta.value?.group_title || boardData.value?.group_title;
  const boardTitle = activeBoardMeta.value?.title || boardData.value?.title;
  if (groupTitle && boardTitle) {
    document.title = `${groupTitle} · ${boardTitle} · 数据统计`;
  } else if (boardTitle) {
    document.title = `${boardTitle} · 数据统计`;
  } else {
    document.title = "数据统计";
  }
}

async function fetchBoards(): Promise<void> {
  boardsLoading.value = true;
  try {
    const data = await PublicStatsAPI.getBoards();
    boards.value = Array.isArray(data?.boards) ? data.boards : [];
    if (data?.default_board) {
      defaultBoardKey.value = data.default_board;
    } else if (boards.value.length > 0) {
      defaultBoardKey.value = boards.value[0].key;
    }
  } catch {
    // 板块目录失败时仍允许按当前路由/默认板块尝试拉取统计数据，错误由主卡片展示
  } finally {
    boardsLoading.value = false;
    boardsLoaded.value = true;
  }
}

async function fetchBoardStats(): Promise<void> {
  const targetBoard = activeBoardKey.value;
  if (!targetBoard) {
    return;
  }

  if (boardsLoaded.value && boards.value.length > 0) {
    const exists = boards.value.some((item) => item.key === targetBoard);
    if (!exists) {
      statsRequestSeq += 1;
      boardNotFound.value = true;
      boardData.value = null;
      statsError.value = "";
      statsLoading.value = false;
      updateDocumentTitle();
      return;
    }
  }

  const currentSeq = ++statsRequestSeq;
  boardNotFound.value = false;
  statsError.value = "";
  statsLoading.value = true;

  try {
    const data = await PublicStatsAPI.getBoardStats(targetBoard, {
      days: selectedDays.value,
      status: selectedStatus.value,
    });
    if (currentSeq !== statsRequestSeq) {
      return;
    }
    boardData.value = data;
  } catch (error: any) {
    if (currentSeq !== statsRequestSeq) {
      return;
    }
    boardData.value = null;
    const msg = error?.message || "获取统计数据失败，请稍后重试";
    if (msg.includes("统计板块不存在")) {
      boardNotFound.value = true;
      statsError.value = "";
    } else {
      statsError.value = msg;
    }
  } finally {
    if (currentSeq === statsRequestSeq) {
      statsLoading.value = false;
      updateDocumentTitle();
    }
  }
}

function handleSelectGroup(groupKey: string): void {
  if (groupKey === activeGroupKey.value && !boardNotFound.value) {
    return;
  }
  const group = boardGroups.value.find((item) => item.key === groupKey);
  const firstBoard = group?.boards[0];
  if (firstBoard) {
    handleSelectBoard(firstBoard.key);
  }
}

function handleSelectBoard(boardKey: string): void {
  if (boardKey === activeBoardKey.value && !boardNotFound.value) {
    return;
  }
  const targetMeta = boards.value.find((item) => item.key === boardKey);
  if (targetMeta) {
    selectedDays.value = targetMeta.default_days;
    selectedStatus.value = targetMeta.default_status;
  }
  router.push(`/stats/${boardKey}`);
}

function handleBackToDefaultBoard(): void {
  const fallback = defaultBoardKey.value || "chemnet-toutiao";
  router.push(`/stats/${fallback}`);
}

function handleSelectDays(days: PublicStatsDays): void {
  if (selectedDays.value === days) {
    return;
  }
  selectedDays.value = days;
}

function handleSelectStatus(status: PublicStatsStatus): void {
  if (selectedStatus.value === status) {
    return;
  }
  selectedStatus.value = status;
}

async function handleRefresh(): Promise<void> {
  if (!boards.value.length) {
    await fetchBoards();
  }
  await fetchBoardStats();
}

// 注意：带 immediate: true 的 watch 必须声明在其调用的所有函数之后（lessons l10）
watch([activeBoardKey, selectedDays, selectedStatus], () => {
  if (boardsLoaded.value) {
    fetchBoardStats();
  }
});

watch([activeBoardMeta, boardData, boardNotFound], updateDocumentTitle, { immediate: true });

onMounted(async () => {
  await fetchBoards();
  await fetchBoardStats();
});

onUnmounted(() => {
  document.title = initialDocumentTitle;
});
</script>

<style scoped lang="scss">
.stats-page {
  // 昼间直接继承 :root 上的 --ai-* token，严禁写 --x: var(--x) 自引用（lessons l74）
  --ai-outline: var(--ai-text);
  --ai-btn-face: #fffef6;
  --ai-btn-shadow: #d4c9b4;
  --stats-surface: #fdfdf5;
  --stats-surface-soft: #f7f3e4;
  --stats-chip-bg: #fffef0;
  --stats-hover-bg: #f0e8d8;
  --stats-active-bg: #dff8f3;
  --stats-switch-track: #fffef0;
  --stats-switch-knob: #ffd85e;
  --stats-accent-teal: #11a89b;
  --stats-accent-amber: #d97634;
  --stats-accent-leaf: #5da62a;
  --stats-accent-sky: #4a8af4;

  width: 100%;
  min-height: 100vh;
  font-family: "M PLUS Rounded 1c", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", sans-serif;
  color: var(--ai-text);
  background: linear-gradient(180deg, #f8f5ea 0%, #f3efe0 100%);
  transition:
    background 0.35s ease,
    color 0.35s ease;
}

.stats-page--night {
  --ai-text: #fffdec;
  --ai-text-2: #a9b3d8;
  --ai-text-3: #7684b0;
  --ai-primary: #a5b4fc;
  --ai-primary-active: #8b9cf5;
  --ai-border: #2c3859;
  --ai-outline: #0f1731;
  --ai-paper: #182342;
  --ai-bg-card: #1b284b;
  --ai-bg-2: #223058;
  --ai-primary-bg: rgba(165, 180, 252, 0.16);
  --ai-btn-face: #223058;
  --ai-btn-shadow: #0a1024;
  --ai-shadow-color: #0b1123;
  --stats-surface: #182342;
  --stats-surface-soft: #1c284a;
  --stats-chip-bg: #1c274c;
  --stats-hover-bg: rgba(165, 180, 252, 0.12);
  --stats-active-bg: rgba(165, 180, 252, 0.2);
  --stats-switch-track: #151e3f;
  --stats-switch-knob: #24355f;
  --stats-accent-teal: #5ce1d6;
  --stats-accent-amber: #fbbf67;
  --stats-accent-leaf: #8fe36d;
  --stats-accent-sky: #93c5fd;

  color: var(--ai-text);
  background: linear-gradient(180deg, #151e3f 0%, #1c294b 55%, #172138 100%);
}

.stats-shell {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 1320px;
  padding: 28px 24px 60px;
  margin: 0 auto;
}

.stats-hero {
  padding: 24px 26px 20px;
  background: var(--stats-surface);
  border: 2px solid var(--ai-border);
  border-radius: 26px;
  box-shadow:
    0 4px 0 0 var(--ai-btn-shadow),
    0 12px 28px rgba(110, 80, 40, 0.06);
}

.stats-hero__top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.stats-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: var(--stats-accent-teal);
  background: var(--stats-active-bg);
  border-radius: 999px;
}

.stats-hero__title {
  margin: 10px 0 0;
  font-size: 28px;
  font-weight: 900;
  line-height: 1.2;
  color: var(--ai-text);
}

.stats-hero__desc {
  margin: 8px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--ai-text-2);
}

.stats-refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 16px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.16s ease,
    border-color 0.18s ease,
    color 0.18s ease;

  &:hover:not(:disabled) {
    color: var(--ai-primary-active);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }

  &:active:not(:disabled) {
    transform: translateY(1px);
  }

  &:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
}

.stats-spin {
  animation: stats-rotate 0.9s linear infinite;
}

@keyframes stats-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.stats-hierarchy {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 18px;
  margin-top: 18px;
  border-top: 2px dashed var(--ai-border);
}

.stats-hierarchy__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}

.stats-hierarchy__label {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.stats-boards {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.stats-boards__skeleton {
  width: 140px;
  height: 38px;
  background: var(--stats-surface-soft);
  border-radius: 999px;
}

.stats-board-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 18px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 800;
  color: var(--ai-text-2);
  cursor: pointer;
  background: var(--stats-surface-soft);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    transform 0.16s ease,
    box-shadow 0.16s ease;

  &:hover {
    color: var(--ai-text);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }
}

.stats-board-tab--active {
  color: var(--ai-text);
  background: var(--stats-active-bg);
  border-color: var(--ai-primary);
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);

  .stats-board-tab__dot {
    background: var(--ai-primary);
  }
}

.stats-board-tab__dot {
  width: 8px;
  height: 8px;
  background: var(--ai-text-3);
  border-radius: 50%;
}

.stats-sub-bar {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 4px;
  background: var(--stats-surface-soft);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
}

.stats-sub-tab {
  padding: 6px 16px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text-2);
  cursor: pointer;
  background: transparent;
  border: 1.5px solid transparent;
  border-radius: 999px;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    color: var(--ai-text);
  }
}

.stats-sub-tab--active {
  color: var(--ai-text);
  background: var(--stats-surface);
  border-color: var(--ai-primary);
  box-shadow: 0 2px 6px rgba(61, 52, 40, 0.08);
}

.stats-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px 24px;
  padding: 14px 20px;
  background: var(--stats-surface);
  border: 2px solid var(--ai-border);
  border-radius: 22px;
}

.stats-control-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.stats-control-group__label {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.stats-pill-bar {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px;
  background: var(--stats-surface-soft);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
}

.stats-pill-btn {
  padding: 6px 15px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text-2);
  cursor: pointer;
  background: transparent;
  border: 1.5px solid transparent;
  border-radius: 999px;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    color: var(--ai-text);
  }
}

.stats-pill-btn--active {
  color: var(--ai-text);
  background: var(--stats-surface);
  border-color: var(--ai-primary);
  box-shadow: 0 2px 6px rgba(61, 52, 40, 0.08);
}

.stats-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.stats-kpi-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 22px;
  background: var(--stats-surface);
  border: 2px solid var(--ai-border);
  border-radius: 24px;
  box-shadow:
    0 4px 0 0 var(--ai-btn-shadow),
    0 10px 24px rgba(110, 80, 40, 0.05);
  transition:
    transform 0.18s ease,
    border-color 0.18s ease;

  &:hover {
    transform: translateY(-2px);
    border-color: var(--ai-primary);
  }
}

.stats-kpi-card--loading {
  min-height: 130px;

  &:hover {
    transform: none;
    border-color: var(--ai-border);
  }
}

.stats-kpi-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.stats-kpi-card__label {
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.stats-kpi-card__badge {
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 900;
  border-radius: 999px;
}

.stats-kpi-card__badge--teal {
  color: var(--stats-accent-teal);
  background: rgba(25, 200, 185, 0.14);
}

.stats-kpi-card__badge--amber {
  color: var(--stats-accent-amber);
  background: rgba(240, 140, 75, 0.16);
}

.stats-kpi-card__badge--leaf {
  color: var(--stats-accent-leaf);
  background: rgba(117, 194, 59, 0.16);
}

.stats-kpi-card__badge--sky {
  color: var(--stats-accent-sky);
  background: rgba(91, 158, 238, 0.16);
}

.stats-kpi-card__value {
  font-size: 30px;
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--ai-text);
  font-variant-numeric: tabular-nums;
}

.stats-kpi-card__value--split {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 5px;
  font-size: 26px;
}

.stats-kpi-card__slash {
  font-size: 18px;
  font-weight: 700;
  color: var(--ai-text-3);
}

.stats-kpi-card__num-cn {
  color: var(--stats-accent-teal);
}

.stats-kpi-card__num-api {
  color: var(--stats-accent-amber);
}

.stats-kpi-card__num-en {
  color: var(--stats-accent-sky);
}

.stats-kpi-card__sub {
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.stats-not-found {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 56px 24px;
  text-align: center;
  background: var(--stats-surface);
  border: 2px solid var(--ai-border);
  border-radius: 26px;
  box-shadow: 0 4px 0 0 var(--ai-btn-shadow);
}

.stats-not-found__code {
  font-size: 46px;
  font-weight: 900;
  line-height: 1;
  color: var(--ai-primary);
}

.stats-not-found__title {
  margin: 14px 0 0;
  font-size: 20px;
  font-weight: 900;
  color: var(--ai-text);
}

.stats-not-found__desc {
  max-width: 460px;
  margin: 8px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--ai-text-2);
}

.stats-not-found__btn {
  margin-top: 20px;
  padding: 10px 22px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-outline);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);

  &:hover {
    color: var(--ai-primary-active);
    border-color: var(--ai-primary);
  }
}

.stats-page--night .stats-hero,
.stats-page--night .stats-kpi-card,
.stats-page--night .stats-not-found {
  box-shadow:
    0 4px 0 0 var(--ai-btn-shadow),
    0 14px 32px rgba(4, 8, 22, 0.36);
}

.stats-page--night .stats-pill-btn--active,
.stats-page--night .stats-sub-tab--active {
  background: #223058;
  color: #fffdec;
  box-shadow: 0 2px 8px rgba(4, 8, 22, 0.35);
}

@media (max-width: 1080px) {
  .stats-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .stats-shell {
    gap: 14px;
    padding: 16px 12px 44px;
  }

  .stats-hero {
    padding: 18px 16px 16px;
    border-radius: 22px;
  }

  .stats-hero__title {
    font-size: 22px;
  }

  .stats-controls {
    padding: 12px 14px;
    border-radius: 18px;
  }

  .stats-kpi-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .stats-kpi-card {
    padding: 16px 18px;
    border-radius: 20px;
  }

  .stats-kpi-card__value {
    font-size: 26px;
  }
}
</style>
