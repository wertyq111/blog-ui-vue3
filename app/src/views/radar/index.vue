<!-- 公开获客雷达作战中心页（全动森卡通道具卡化整页看板） -->
<template>
  <div class="radar-page" :class="{ 'radar-page--night': isNight }">
    <RadarNav
      :brand-name="brandName"
      :logged-in="isLoggedIn"
      :period-name="periodName"
      :period-icon="periodIcon"
      :clock="formattedTime"
      :is-night="isNight"
      :day-night-title="dayNightTitle"
      @toggle-day-night="toggleDayNight"
    />

    <main class="radar-shell">
      <!-- 顶部 Hero 木牌区：多源雷达切换 + 批次切换 + CSV 导出 + 刷新 -->
      <section class="radar-hero">
        <div class="radar-hero__top">
          <div class="radar-hero__brand-copy">
            <div class="radar-hero__emblem">
              <AnimalMenuIcon name="radar-dish" :size="34" />
            </div>
            <div class="radar-hero__copy">
              <span class="radar-hero__eyebrow">ISLAND LEAD RADAR · 获客作战室</span>
              <h1 class="radar-hero__title">{{ activeSourceTitle }}</h1>
              <p class="radar-hero__desc">
                {{ activeSourceSubtitle }}
                <span v-if="latestSyncedAt" class="radar-hero__updated">
                  · 最近同步：{{ latestSyncedAt }}
                </span>
              </p>
            </div>
          </div>

          <div v-if="!sourceNotFound" class="radar-hero__actions">
            <button
              type="button"
              class="radar-action-btn radar-action-btn--primary"
              :disabled="detailLoading || !filteredCompanies.length"
              @click="handleExportCsv"
            >
              <AnimalMenuIcon name="radar-export" :size="18" />
              <span>导出当前筛选 CSV（{{ filteredCompanies.length }}）</span>
            </button>

            <button
              type="button"
              class="radar-action-btn"
              :disabled="detailLoading"
              @click="handleRefresh"
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
                :class="{ 'radar-spin': detailLoading }"
                aria-hidden="true"
              >
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
              <span>{{ detailLoading ? "同步中..." : "刷新数据" }}</span>
            </button>
          </div>
        </div>

        <!-- 一级雷达源胶囊 + 二级批次切换 -->
        <div class="radar-hero__controls">
          <div class="radar-hero__row">
            <span class="radar-hero__label">雷达源</span>
            <div class="radar-source-tabs" role="tablist" aria-label="一级获客雷达源切换">
              <template v-if="sourcesLoading && !sources.length">
                <div class="radar-source-tabs__skeleton"></div>
              </template>
              <template v-else>
                <button
                  v-for="src in sources"
                  :key="src.key"
                  type="button"
                  role="tab"
                  class="radar-source-tab"
                  :class="{
                    'radar-source-tab--active': src.key === activeSourceKey && !sourceNotFound,
                  }"
                  :aria-selected="src.key === activeSourceKey && !sourceNotFound"
                  @click="handleSelectSource(src.key)"
                >
                  <span class="radar-source-tab__dot" aria-hidden="true"></span>
                  <span>{{ src.title }}</span>
                  <span class="radar-source-tab__count">{{ src.total_companies }}</span>
                </button>
              </template>
            </div>
          </div>

          <div v-if="!sourceNotFound" class="radar-hero__row radar-hero__row--batch">
            <span class="radar-hero__label">获客批次</span>
            <div class="radar-batch-select-wrap">
              <AnimalSelect
                :model-value="selectedBatchKey"
                :options="batchOptions"
                placeholder="全部正式客户总池"
                @update:model-value="handleSelectBatch"
              />
            </div>
            <span class="radar-hero__batch-note">
              {{
                selectedBatchKey === "ALL"
                  ? "跨批次去重总池 · 全局检索防撞单"
                  : "已切至单批次交付明细 · 可同步查看该批待核实候选池"
              }}
            </span>
          </div>
        </div>
      </section>

      <!-- 未知雷达源 404 -->
      <section v-if="sourceNotFound" class="radar-not-found">
        <div class="radar-not-found__code">404</div>
        <h2 class="radar-not-found__title">获客雷达源不存在</h2>
        <p class="radar-not-found__desc">
          未找到标识为「{{ routeSourceKey }}」的获客雷达源，可能尚未接入或链接拼写有误。
        </p>
        <button type="button" class="radar-action-btn radar-action-btn--primary" @click="handleBackToDefaultSource">
          返回默认雷达（{{ defaultSourceTitle }}）
        </button>
      </section>

      <!-- 加载失败提示 -->
      <section v-else-if="detailError && !detailData" class="radar-error-panel">
        <h2 class="radar-error-panel__title">数据加载遇到一点小状况</h2>
        <p class="radar-error-panel__desc">{{ detailError }}</p>
        <button type="button" class="radar-action-btn radar-action-btn--primary" @click="handleRefresh">
          重新拉取雷达数据
        </button>
      </section>

      <template v-else>
        <!-- 6 张 KPI 木牌 + 单批摘要 + 大宗品种可点击贴纸 -->
        <RadarKpiDeck
          :kpis="displayKpis"
          :commodities="commodities"
          :selected-batch="selectedBatchInfo"
          :active-commodity="commodityFilter"
          :active-tier-filter="tierFilter"
          :active-member-filter="memberFilter"
          :loading="detailLoading && !detailData"
          @select-commodity="handleSelectCommodity"
          @quick-tier="handleQuickTier"
          @quick-member="handleQuickMember"
        />

        <!-- 6 维瞬时筛选工作台 -->
        <RadarFilterBar
          v-model:tier-filter="tierFilter"
          v-model:role-filter="roleFilter"
          v-model:member-filter="memberFilter"
          v-model:commodity-filter="commodityFilter"
          v-model:status-filter="statusFilter"
          v-model:keyword="keyword"
          :commodities="commodities"
          :total-count="companies.length"
          :matched-count="filteredCompanies.length"
          :showing-count="visibleCompanies.length"
          :logged-in="isLoggedIn"
          :local-override-count="localOverrideCount"
          @reset="handleResetFilters"
        />

        <!-- 折叠快速总览表 -->
        <RadarRosterDrawer
          v-model:expanded="rosterExpanded"
          :companies="filteredCompanies"
          :resolve-status="resolveEffectiveStatus"
          @jump="handleJumpToCard"
        />

        <!-- 线索道具卡列表区 -->
        <section class="radar-cards-stage" aria-label="客户线索作战卡列表">
          <template v-if="detailLoading && !detailData">
            <div v-for="idx in 3" :key="idx" class="radar-card-skeleton">
              <div class="radar-card-skeleton__bar radar-card-skeleton__bar--md"></div>
              <div class="radar-card-skeleton__bar radar-card-skeleton__bar--lg"></div>
              <div class="radar-card-skeleton__bar radar-card-skeleton__bar--full"></div>
            </div>
          </template>

          <div v-else-if="!filteredCompanies.length" class="radar-empty-panel">
            <div class="radar-empty-panel__icon">
              <AnimalMenuIcon name="radar-loupe-card" :size="44" />
            </div>
            <h3 class="radar-empty-panel__title">没有找到符合条件的线索道具卡</h3>
            <p class="radar-empty-panel__desc">
              试试清空关键词或重置部分筛选条件，探索更多待外呼客户。
            </p>
            <button type="button" class="radar-action-btn radar-action-btn--primary" @click="handleResetFilters">
              重置全部筛选
            </button>
          </div>

          <template v-else>
            <div class="radar-cards-list">
              <RadarLeadCard
                v-for="(company, idx) in visibleCompanies"
                :key="company.id"
                :company="company"
                :card-code="formatCardCode(company, idx)"
                :effective-status="resolveEffectiveStatus(company)"
                :logged-in="isLoggedIn"
                :is-local-override="isLocalStatusOverridden(company)"
                :status-saving="Boolean(savingStatusIds[company.id])"
                :highlighted="highlightedCardId === company.id"
                :highlight-tick="highlightedCardId === company.id ? highlightTick : 0"
                @change-status="handleChangeCallStatus"
              />
            </div>

            <!-- 50 张/页 渐进式加载更多控制条 -->
            <div v-if="remainingCount > 0" class="radar-pagination-bar">
              <span class="radar-pagination-bar__info">
                已展示 {{ visibleCompanies.length }} / {{ filteredCompanies.length }} 家（剩余
                {{ remainingCount }} 家）
              </span>
              <div class="radar-pagination-bar__btns">
                <button
                  type="button"
                  class="radar-action-btn radar-action-btn--primary"
                  @click="handleLoadMore"
                >
                  加载更多 +{{ Math.min(PAGE_SIZE, remainingCount) }}
                </button>
                <button type="button" class="radar-action-btn" @click="handleShowAll">
                  展开全部（{{ filteredCompanies.length }}）
                </button>
              </div>
            </div>
          </template>
        </section>

        <!-- 单批次视图下的待核实候选池折叠抽屉 -->
        <RadarPendingDrawer
          v-if="selectedBatchKey !== 'ALL' && pendingItems.length > 0"
          :batch-key="selectedBatchKey"
          :items="pendingItems"
        />
      </template>
    </main>

    <!-- 右下角动森悬浮快捷操作组（回总览 / 回顶部） -->
    <transition name="radar-float-fade">
      <div
        v-if="!sourceNotFound && showFloatDock"
        class="radar-float-dock"
        role="group"
        aria-label="页面快捷定位导航"
      >
        <button
          type="button"
          class="radar-float-btn radar-float-btn--roster"
          title="回到已核验企业快速总览表"
          aria-label="回到已核验企业快速总览表"
          @click="handleScrollToRoster"
        >
          <span class="radar-float-btn__icon">
            <AnimalMenuIcon name="radar-back-roster" :size="24" />
          </span>
          <span class="radar-float-btn__label">回总览</span>
        </button>

        <button
          type="button"
          class="radar-float-btn radar-float-btn--top"
          title="回到页面顶部"
          aria-label="回到页面顶部"
          @click="handleScrollToTop"
        >
          <span class="radar-float-btn__icon">
            <AnimalMenuIcon name="radar-back-top" :size="24" />
          </span>
          <span class="radar-float-btn__label">回顶部</span>
        </button>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useUserStore } from "@/store";
import { usePublicPageScroll } from "@/composables";
import AnimalMenuIcon from "@/components/AnimalMenuIcon/index.vue";
import AnimalSelect from "@/components/AnimalSelect/index.vue";
import RadarAPI from "@/api/radar";
import { message } from "@/utils/feedback";
import type {
  RadarBatchItem,
  RadarCallStatus,
  RadarCommodityStat,
  RadarCompanyItem,
  RadarKpis,
  RadarPendingItem,
  RadarSourceDetailData,
  RadarSourceMeta,
} from "@/types/api/radar";
import { useRadarDayNight } from "./day-night";
import {
  downloadRadarCsv,
  formatCardCode,
  readLocalStatusMap,
  writeLocalStatusMap,
  type RadarSelectOption,
} from "./utils";
import RadarNav from "./components/RadarNav.vue";
import RadarKpiDeck from "./components/RadarKpiDeck.vue";
import RadarFilterBar from "./components/RadarFilterBar.vue";
import RadarRosterDrawer from "./components/RadarRosterDrawer.vue";
import RadarLeadCard from "./components/RadarLeadCard.vue";
import RadarPendingDrawer from "./components/RadarPendingDrawer.vue";

defineOptions({ name: "PublicRadarPage" });

usePublicPageScroll();

const PAGE_SIZE = 50;
const EMPTY_KPIS: RadarKpis = {
  total_companies: 0,
  tier_a_count: 0,
  tier_b_count: 0,
  tier_c_count: 0,
  legacy_count: 0,
  contactable_count: 0,
  hold_count: 0,
  attention_count: 0,
  total_phones: 0,
  total_emails: 0,
  vip_count: 0,
  pending_vip_count: 0,
  diamond_count: 0,
  gold_count: 0,
  pending_count: 0,
};

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();

const isLoggedIn = computed<boolean>(() => userStore.isLoggedIn());
const nickname = computed<string>(() => userStore.userInfo?.nickname || "岛主");
const brandName = computed<string>(() =>
  isLoggedIn.value ? `${nickname.value}的小岛` : "博客小岛"
);

const {
  formattedTime,
  isNight,
  periodName,
  periodIcon,
  dayNightTitle,
  toggleDayNight,
} = useRadarDayNight();

const initialDocumentTitle = document.title;

/* ---- 多源元数据与当前雷达数据集 ---- */
const sources = ref<RadarSourceMeta[]>([]);
const defaultSourceKey = ref<string>("mic-radar");
const sourcesLoaded = ref<boolean>(false);
const sourcesLoading = ref<boolean>(false);

const detailData = ref<RadarSourceDetailData | null>(null);
const detailLoading = ref<boolean>(false);
const detailError = ref<string>("");
const sourceNotFound = ref<boolean>(false);

const selectedBatchKey = ref<string>("ALL");

/* ---- 6 维瞬时筛选状态 ---- */
const tierFilter = ref<string>("");
const roleFilter = ref<string>("");
const memberFilter = ref<string>("");
const commodityFilter = ref<string>("");
const statusFilter = ref<string>("");
const keyword = ref<string>("");

/* ---- 分页、跳转高亮、悬浮导航与外呼状态协同 ---- */
const visibleCount = ref<number>(PAGE_SIZE);
const rosterExpanded = ref<boolean>(false);
const showFloatDock = ref<boolean>(false);
const highlightedCardId = ref<number | null>(null);
const highlightTick = ref<number>(0);
const localStatusMap = ref<Record<string, RadarCallStatus>>({});
const savingStatusIds = ref<Record<number, boolean>>({});
let highlightTimer: ReturnType<typeof setTimeout> | null = null;
let highlightRafId: number | null = null;
let detailRequestSeq = 0;

const routeSourceKey = computed<string>(() => {
  const param = route.params.source;
  return typeof param === "string" ? param.trim() : "";
});

const activeSourceKey = computed<string>(() => routeSourceKey.value || defaultSourceKey.value);

const activeSourceMeta = computed<RadarSourceMeta | null>(
  () => sources.value.find((item) => item.key === activeSourceKey.value) ?? null
);

const defaultSourceTitle = computed<string>(
  () =>
    sources.value.find((item) => item.key === defaultSourceKey.value)?.title || "中国制造网雷达"
);

const activeSourceTitle = computed<string>(
  () => detailData.value?.meta.title || activeSourceMeta.value?.title || "获客雷达中心"
);

const activeSourceSubtitle = computed<string>(
  () =>
    detailData.value?.meta.subtitle ||
    activeSourceMeta.value?.subtitle ||
    "跨批次去重正式客户池 · 核实电话邮箱与线索作战看板"
);

const latestSyncedAt = computed<string | null>(
  () => detailData.value?.meta.latest_synced_at || activeSourceMeta.value?.latest_synced_at || null
);

const batches = computed<RadarBatchItem[]>(() => detailData.value?.batches ?? []);
const companies = computed<RadarCompanyItem[]>(() => detailData.value?.companies ?? []);
const commodities = computed<RadarCommodityStat[]>(() => detailData.value?.commodities ?? []);
const pendingItems = computed<RadarPendingItem[]>(() => detailData.value?.pending ?? []);
const displayKpis = computed<RadarKpis>(() => detailData.value?.kpis ?? EMPTY_KPIS);

const selectedBatchInfo = computed<RadarBatchItem | null>(() => {
  if (selectedBatchKey.value === "ALL") return null;
  return (
    detailData.value?.meta.active_batch ||
    batches.value.find((b) => b.batch_key === selectedBatchKey.value) ||
    null
  );
});

const batchOptions = computed<RadarSelectOption[]>(() => [
  { key: "ALL", label: "全部正式客户总池（跨批去重）" },
  ...batches.value.map((batch) => {
    const count = batch.company_count ?? batch.delivered_count;
    return {
      key: batch.batch_key,
      label: `${batch.title}（${count}家）`,
    };
  }),
]);

function getCompanyStorageKey(company: RadarCompanyItem): string {
  return company.lead_key || String(company.id);
}

function resolveEffectiveStatus(company: RadarCompanyItem): RadarCallStatus {
  const serverStatus: RadarCallStatus = company.call_status || "new";
  if (isLoggedIn.value) {
    return serverStatus;
  }
  const key = getCompanyStorageKey(company);
  return localStatusMap.value[key] ?? serverStatus;
}

function isLocalStatusOverridden(company: RadarCompanyItem): boolean {
  if (isLoggedIn.value) return false;
  const key = getCompanyStorageKey(company);
  const localVal = localStatusMap.value[key];
  return Boolean(localVal && localVal !== (company.call_status || "new"));
}

const localOverrideCount = computed<number>(() => {
  if (isLoggedIn.value) return 0;
  return companies.value.reduce((acc, item) => acc + (isLocalStatusOverridden(item) ? 1 : 0), 0);
});

/* ---- 瞬时 6 维过滤（融合服务端与匿名本机外呼状态） ---- */
const filteredCompanies = computed<RadarCompanyItem[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  const tier = tierFilter.value;
  const role = roleFilter.value;
  const member = memberFilter.value;
  const commodity = commodityFilter.value;
  const status = statusFilter.value;

  return companies.value.filter((item) => {
    if (tier) {
      if (tier === "attention") {
        if (!item.has_attention && !item.hold_for_contact && !item.group_siblings?.length) {
          return false;
        }
      } else if (item.match_tier !== tier) {
        return false;
      }
    }

    if (role && item.role_type !== role) {
      return false;
    }

    if (member && item.member_filter_tag !== member) {
      return false;
    }

    if (commodity && item.commodity !== commodity) {
      return false;
    }

    if (status && resolveEffectiveStatus(item) !== status) {
      return false;
    }

    if (kw) {
      const haystack = (
        item.search_text ||
        [
          item.company_name,
          item.cn_name,
          item.en_name,
          item.origin_shop_en,
          item.commodity,
          item.sector,
          item.matched_product,
          item.address,
          item.sub_id,
          item.lead_key,
          ...(item.phones || []).map((p) => p.number),
          ...(item.emails || []).map((e) => e.email),
        ]
          .filter(Boolean)
          .join(" ")
      ).toLowerCase();

      if (!haystack.includes(kw)) {
        return false;
      }
    }

    return true;
  });
});

const visibleCompanies = computed<RadarCompanyItem[]>(() =>
  filteredCompanies.value.slice(0, visibleCount.value)
);

const remainingCount = computed<number>(() =>
  Math.max(0, filteredCompanies.value.length - visibleCompanies.value.length)
);

function syncLocalStatusForActiveSource(): void {
  localStatusMap.value = readLocalStatusMap(activeSourceKey.value);
}

function updateDocumentTitle(): void {
  if (sourceNotFound.value) {
    document.title = "获客雷达源不存在 - 博客小岛";
    return;
  }
  document.title = `${activeSourceTitle.value} - 博客小岛`;
}

async function fetchSources(): Promise<void> {
  sourcesLoading.value = true;
  try {
    const data = await RadarAPI.getSources();
    sources.value = data.sources || [];
    if (data.default_source) {
      defaultSourceKey.value = data.default_source;
    }
    sourcesLoaded.value = true;
  } catch {
    if (!sources.value.length) {
      sources.value = [
        {
          key: "mic-radar",
          title: "中国制造网雷达",
          subtitle: "跨批次去重正式客户池 · 核实电话邮箱与线索作战看板",
          total_companies: 0,
        },
      ];
    }
    sourcesLoaded.value = true;
  } finally {
    sourcesLoading.value = false;
  }
}

async function fetchSourceDetail(): Promise<void> {
  const sourceKey = activeSourceKey.value;
  if (!sourceKey) return;

  if (
    routeSourceKey.value &&
    sources.value.length > 0 &&
    !sources.value.some((item) => item.key === routeSourceKey.value)
  ) {
    sourceNotFound.value = true;
    detailData.value = null;
    detailError.value = "";
    return;
  }

  const reqSeq = ++detailRequestSeq;
  detailLoading.value = true;
  detailError.value = "";
  sourceNotFound.value = false;

  try {
    const data = await RadarAPI.getSourceDetail(sourceKey, selectedBatchKey.value);
    if (reqSeq !== detailRequestSeq) return;
    detailData.value = data;
    visibleCount.value = PAGE_SIZE;
    syncLocalStatusForActiveSource();
  } catch (err: any) {
    if (reqSeq !== detailRequestSeq) return;
    const msg = String(err?.message || "");
    if (msg.includes("雷达源不存在") || msg.includes("404") || err?.response?.status === 404) {
      sourceNotFound.value = true;
      detailData.value = null;
      detailError.value = "";
    } else {
      detailError.value = msg || "拉取获客雷达数据失败，请稍后重试";
    }
  } finally {
    if (reqSeq === detailRequestSeq) {
      detailLoading.value = false;
    }
  }
}

function handleSelectSource(sourceKey: string): void {
  if (sourceKey === activeSourceKey.value && !sourceNotFound.value) return;
  selectedBatchKey.value = "ALL";
  handleResetFilters();
  router.push(sourceKey === defaultSourceKey.value ? "/radar" : `/radar/${sourceKey}`);
}

function handleBackToDefaultSource(): void {
  selectedBatchKey.value = "ALL";
  router.push("/radar");
}

function handleSelectBatch(batchKey: string): void {
  const next = batchKey || "ALL";
  if (next === selectedBatchKey.value) return;
  selectedBatchKey.value = next;
  visibleCount.value = PAGE_SIZE;
}

function handleSelectCommodity(commodity: string): void {
  commodityFilter.value = commodity;
}

function handleQuickTier(tier: string): void {
  tierFilter.value = tier;
}

function handleQuickMember(member: string): void {
  memberFilter.value = member;
}

function handleResetFilters(): void {
  tierFilter.value = "";
  roleFilter.value = "";
  memberFilter.value = "";
  commodityFilter.value = "";
  statusFilter.value = "";
  keyword.value = "";
  visibleCount.value = PAGE_SIZE;
}

function handleLoadMore(): void {
  visibleCount.value = Math.min(filteredCompanies.value.length, visibleCount.value + PAGE_SIZE);
}

function handleShowAll(): void {
  visibleCount.value = filteredCompanies.value.length;
}

function handleExportCsv(): void {
  if (!filteredCompanies.value.length) {
    message.warning("当前筛选条件下暂无可导出企业");
    return;
  }
  const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const batchPart = selectedBatchKey.value === "ALL" ? "all" : selectedBatchKey.value;
  const filename = `${activeSourceKey.value}-${batchPart}-${dateTag}.csv`;
  downloadRadarCsv(filename, filteredCompanies.value, resolveEffectiveStatus);
  message.success(`已导出 ${filteredCompanies.value.length} 家企业线索 CSV`);
}

async function handleJumpToCard(companyId: number, indexInFiltered: number): Promise<void> {
  if (indexInFiltered + 1 > visibleCount.value) {
    visibleCount.value = Math.min(
      filteredCompanies.value.length,
      Math.ceil((indexInFiltered + 1) / PAGE_SIZE) * PAGE_SIZE
    );
  }
  if (highlightTimer) {
    clearTimeout(highlightTimer);
    highlightTimer = null;
  }
  if (highlightRafId !== null) {
    cancelAnimationFrame(highlightRafId);
    highlightRafId = null;
  }
  // 先清空高亮态并在下一帧重置，确保重复点击同一家企业时完整重播定位动效
  highlightedCardId.value = null;
  await nextTick();
  const el = document.getElementById(`radar-lead-card-${companyId}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  highlightRafId = requestAnimationFrame(() => {
    highlightRafId = null;
    highlightTick.value += 1;
    highlightedCardId.value = companyId;
    highlightTimer = setTimeout(() => {
      highlightedCardId.value = null;
      highlightTimer = null;
    }, 2650);
  });
}

async function handleChangeCallStatus(
  company: RadarCompanyItem,
  nextStatus: RadarCallStatus
): Promise<void> {
  if (isLoggedIn.value) {
    const prevStatus = company.call_status;
    savingStatusIds.value = { ...savingStatusIds.value, [company.id]: true };
    company.call_status = nextStatus;
    try {
      const updated = await RadarAPI.updateCompanyStatus(company.id, nextStatus);
      company.call_status = updated.callStatus || nextStatus;
      company.status_updated_by = updated.statusUpdatedBy ?? company.status_updated_by;
      company.status_updated_at = updated.statusUpdatedAt ?? company.status_updated_at;
      message.success("外呼状态已同步至服务端");
    } catch (err: any) {
      company.call_status = prevStatus;
      message.error(err?.message || "状态同步失败，请重试");
    } finally {
      const nextSaving = { ...savingStatusIds.value };
      delete nextSaving[company.id];
      savingStatusIds.value = nextSaving;
    }
    return;
  }

  // 未登录同事：以服务端状态为初始默认值，修改仅写入当前浏览器 localStorage
  const key = getCompanyStorageKey(company);
  const nextMap = { ...localStatusMap.value };
  if (nextStatus === (company.call_status || "new")) {
    delete nextMap[key];
  } else {
    nextMap[key] = nextStatus;
  }
  localStatusMap.value = nextMap;
  writeLocalStatusMap(activeSourceKey.value, nextMap);
}

async function handleScrollToRoster(): Promise<void> {
  if (!rosterExpanded.value) {
    rosterExpanded.value = true;
    await nextTick();
  }
  const el = document.getElementById("radar-roster");
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function handleScrollToTop(): void {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleWindowScroll(): void {
  showFloatDock.value = window.scrollY > 240;
}

async function handleRefresh(): Promise<void> {
  await fetchSources();
  await fetchSourceDetail();
}

// 注意：所有 watch（尤其带 immediate: true）一律声明在依赖的函数与响应式变量之后（lessons #l10）
watch([tierFilter, roleFilter, memberFilter, commodityFilter, statusFilter, keyword], () => {
  visibleCount.value = PAGE_SIZE;
});

watch([activeSourceKey, selectedBatchKey], () => {
  if (sourcesLoaded.value) {
    fetchSourceDetail();
  }
});

watch([activeSourceTitle, sourceNotFound], updateDocumentTitle, { immediate: true });

onMounted(async () => {
  handleWindowScroll();
  window.addEventListener("scroll", handleWindowScroll, { passive: true });
  syncLocalStatusForActiveSource();
  await fetchSources();
  await fetchSourceDetail();
});

onUnmounted(() => {
  window.removeEventListener("scroll", handleWindowScroll);
  if (highlightTimer) clearTimeout(highlightTimer);
  if (highlightRafId !== null) cancelAnimationFrame(highlightRafId);
  document.title = initialDocumentTitle;
});
</script>

<style scoped lang="scss">
.radar-page {
  // 昼间直接继承 :root 上的 --ai-* token，严禁写 --x: var(--x) 自引用（lessons #l74）
  --ai-outline: var(--ai-text);
  --ai-btn-face: #fffef6;
  --ai-btn-shadow: #d4c9b4;
  --radar-surface: #fdfdf5;
  --radar-surface-soft: #f7f3e4;
  --radar-chip-bg: #fffef0;
  --radar-input-bg: #f7f3df;
  --radar-pocket-bg: #fffdf5;
  --radar-mail-pocket-bg: #f3f9fd;
  --radar-snippet-bg: #f4efe0;
  --radar-hover-bg: #f0e8d8;
  --radar-active-bg: #dff8f3;
  --radar-active-card-bg: #effcf9;
  --radar-switch-track: #fffef0;
  --radar-switch-knob: #ffd85e;
  --radar-accent-teal: #11a89b;

  width: 100%;
  min-height: 100vh;
  font-family: "M PLUS Rounded 1c", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", sans-serif;
  color: var(--ai-text);
  // 动森暖米波点壁纸背景（纯 CSS radial-gradient，零 backdrop-filter）
  background-color: #f8f8f0;
  background-image:
    radial-gradient(circle, rgba(196, 184, 158, 0.28) 2px, transparent 2px),
    radial-gradient(circle, rgba(25, 200, 185, 0.1) 1.5px, transparent 1.5px);
  background-size: 32px 32px, 32px 32px;
  background-position: 0 0, 16px 16px;
  transition:
    background-color 0.35s ease,
    color 0.35s ease;
}

.radar-page--night {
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
  --radar-surface: #182342;
  --radar-surface-soft: #1d2a4d;
  --radar-chip-bg: #202d54;
  --radar-input-bg: #1c284b;
  --radar-pocket-bg: #1b2748;
  --radar-mail-pocket-bg: #18284a;
  --radar-snippet-bg: #141e3a;
  --radar-hover-bg: rgba(165, 180, 252, 0.12);
  --radar-active-bg: rgba(165, 180, 252, 0.2);
  --radar-active-card-bg: #1d3257;
  --radar-switch-track: #151e3f;
  --radar-switch-knob: #24355f;
  --radar-accent-teal: #5ce1d6;

  color: var(--ai-text);
  background-color: #151e3f;
  background-image:
    radial-gradient(circle, rgba(165, 180, 252, 0.14) 1.5px, transparent 1.5px),
    radial-gradient(circle, rgba(92, 225, 214, 0.08) 1.5px, transparent 1.5px);
}

.radar-shell {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 1360px;
  padding: 26px 24px 68px;
  margin: 0 auto;
}

/* Hero 木牌主面板 */
.radar-hero {
  padding: 24px 26px 20px;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 28px;
  box-shadow: 0 6px 0 0 var(--ai-btn-shadow);
}

.radar-hero__top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.radar-hero__brand-copy {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
}

.radar-hero__emblem {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  background: linear-gradient(135deg, #dcf8f3 0%, #fff4c8 100%);
  border: 3px solid var(--ai-outline);
  border-radius: 20px;
  box-shadow: 0 4px 0 0 var(--ai-btn-shadow);
}

.radar-hero__copy {
  min-width: 0;
}

.radar-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  padding: 3px 11px;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: var(--radar-accent-teal);
  background: var(--radar-active-bg);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
}

.radar-hero__title {
  margin: 8px 0 0;
  font-size: 27px;
  font-weight: 900;
  line-height: 1.2;
  color: var(--ai-text);
}

.radar-hero__desc {
  margin: 6px 0 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ai-text-2);
  line-height: 1.5;
}

.radar-hero__updated {
  font-weight: 800;
}

.radar-hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.radar-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px 18px;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 800;
  line-height: 1;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2.5px solid var(--ai-outline);
  border-radius: 50px;
  box-shadow: 0 4px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease,
    border-color 0.18s ease,
    color 0.18s ease;

  &:hover:not(:disabled) {
    border-color: var(--ai-primary);
    color: var(--radar-accent-teal);
    transform: translateY(-1px);
    box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
  }

  &:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 0 var(--ai-btn-shadow);
  }

  &:disabled {
    opacity: 0.52;
    cursor: not-allowed;
  }
}

.radar-action-btn--primary {
  background: #f8f8f0;
  color: #794f27;
  box-shadow: 0 5px 0 0 #bdaea0;

  &:hover:not(:disabled) {
    box-shadow: 0 6px 0 0 #bdaea0;
  }

  &:active:not(:disabled) {
    box-shadow: 0 1px 0 0 #bdaea0;
  }
}

.radar-spin {
  animation: radar-rotate 0.9s linear infinite;
}

@keyframes radar-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.radar-hero__controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 16px;
  margin-top: 18px;
  border-top: 2px dashed var(--ai-border);
}

.radar-hero__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}

.radar-hero__label {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 900;
  color: var(--ai-text-2);
  min-width: 56px;
}

.radar-source-tabs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.radar-source-tabs__skeleton {
  width: 160px;
  height: 38px;
  border-radius: 999px;
  background: var(--radar-surface-soft);
}

.radar-source-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 900;
  color: var(--ai-text-2);
  cursor: pointer;
  background: var(--radar-surface-soft);
  border: 2.5px solid var(--ai-border);
  border-radius: 999px;
  transition:
    transform 0.16s ease,
    border-color 0.18s ease,
    background 0.18s ease,
    color 0.18s ease;

  &:hover {
    color: var(--ai-text);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }
}

.radar-source-tab--active {
  background: #19c8b9;
  border-color: var(--ai-outline);
  color: #fffef6;
  box-shadow: 0 3px 0 0 #118c81;

  &:hover {
    color: #fffef6;
  }

  .radar-source-tab__dot {
    background: #fffef6;
  }

  .radar-source-tab__count {
    background: #fffef6;
    color: #0d7a70;
  }
}

.radar-source-tab__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ai-primary);
}

.radar-source-tab__count {
  padding: 1px 8px;
  font-family: Nunito, sans-serif;
  font-size: 11.5px;
  font-weight: 900;
  background: rgba(121, 79, 39, 0.1);
  border-radius: 999px;
}

.radar-batch-select-wrap {
  width: 340px;
  max-width: 100%;

  :deep(.asel__trigger) {
    min-height: 40px;
    border: 2.5px solid var(--ai-border);
    border-radius: 16px;
    background: var(--radar-input-bg);
    box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  }
}

.radar-hero__batch-note {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text-2);
}

/* 404 / 错误 / 空状态面板 */
.radar-not-found,
.radar-error-panel,
.radar-empty-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 46px 24px;
  text-align: center;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 28px;
  box-shadow: 0 6px 0 0 var(--ai-btn-shadow);
}

.radar-not-found__code {
  font-family: Nunito, sans-serif;
  font-size: 54px;
  font-weight: 900;
  line-height: 1;
  color: var(--radar-accent-teal);
}

.radar-not-found__title,
.radar-error-panel__title,
.radar-empty-panel__title {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-not-found__desc,
.radar-error-panel__desc,
.radar-empty-panel__desc {
  margin: 0;
  max-width: 520px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ai-text-2);
}

/* 卡片区与骨架屏 */
.radar-cards-stage {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.radar-cards-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.radar-card-skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 24px;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 28px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
}

.radar-card-skeleton__bar {
  height: 18px;
  border-radius: 999px;
  background: var(--radar-surface-soft);
}

.radar-card-skeleton__bar--md {
  width: 38%;
}

.radar-card-skeleton__bar--lg {
  width: 62%;
  height: 24px;
}

.radar-card-skeleton__bar--full {
  width: 100%;
  height: 76px;
  border-radius: 18px;
}

/* 分页加载更多条 */
.radar-pagination-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 22px;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 24px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
}

.radar-pagination-bar__info {
  font-size: 13.5px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.radar-pagination-bar__btns {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

// 夜间模式覆盖
.radar-page--night .radar-hero__emblem {
  background: linear-gradient(135deg, #1b3a4b 0%, #3a3220 100%);
}

.radar-page--night .radar-action-btn--primary {
  background: #283868;
  color: #fffdec;
  box-shadow: 0 5px 0 0 #0a1024;

  &:hover:not(:disabled) {
    color: #8bf3e9;
    box-shadow: 0 6px 0 0 #0a1024;
  }

  &:active:not(:disabled) {
    box-shadow: 0 1px 0 0 #0a1024;
  }
}

.radar-page--night .radar-source-tab--active {
  background: #19c8b9;
  color: #0b2221;
  box-shadow: 0 3px 0 0 #0c6961;

  .radar-source-tab__dot {
    background: #0b2221;
  }

  .radar-source-tab__count {
    background: #fffef6;
    color: #0b2221;
  }
}

.radar-page--night .radar-batch-select-wrap {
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

@media (max-width: 767px) {
  .radar-shell {
    padding: 18px 12px 48px;
    gap: 14px;
  }

  .radar-hero {
    padding: 18px 16px 16px;
    border-radius: 22px;
  }

  .radar-hero__title {
    font-size: 22px;
  }

  .radar-batch-select-wrap {
    width: 100%;
  }
}

/* 右下角动森悬浮快捷操作组 */
.radar-float-dock {
  position: fixed;
  right: 24px;
  bottom: 28px;
  z-index: 40;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.radar-float-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 62px;
  padding: 9px 10px 8px;
  font-family: inherit;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 20px;
  box-shadow:
    0 5px 0 0 var(--ai-btn-shadow),
    0 10px 22px rgba(61, 52, 40, 0.16);
  transition:
    transform 0.18s cubic-bezier(0.25, 1, 0.5, 1),
    box-shadow 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    background 0.18s ease;

  &:hover {
    color: var(--radar-accent-teal);
    border-color: var(--ai-primary);
    transform: translateY(-2px);
    box-shadow:
      0 7px 0 0 var(--ai-btn-shadow),
      0 14px 26px rgba(61, 52, 40, 0.2);
  }

  &:active {
    transform: translateY(3px);
    box-shadow:
      0 1px 0 0 var(--ai-btn-shadow),
      0 4px 10px rgba(61, 52, 40, 0.14);
  }

  &:focus-visible {
    outline: 2px solid #ffcc00;
    outline-offset: 2px;
  }
}

.radar-float-btn--roster {
  background: #f5fbf2;
}

.radar-float-btn--top {
  background: #fffcf0;
}

.radar-float-btn__icon {
  display: grid;
  place-items: center;
  line-height: 1;
}

.radar-float-btn__label {
  font-size: 11px;
  font-weight: 900;
  line-height: 1;
  white-space: nowrap;
}

.radar-float-fade-enter-active,
.radar-float-fade-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.radar-float-fade-enter-from,
.radar-float-fade-leave-to {
  opacity: 0;
  transform: translateY(14px) scale(0.92);
}

// 悬浮操作组夜间高对比适配
.radar-page--night .radar-float-btn {
  color: #fffdec;
  background: #223058;
  border-color: #0f1731;
  box-shadow:
    0 5px 0 0 #0a1024,
    0 12px 26px rgba(4, 8, 22, 0.45);

  &:hover {
    color: #8bf3e9;
    border-color: #5ce1d6;
    background: #293a6b;
  }
}

.radar-page--night .radar-float-btn--roster {
  background: #1f3354;
}

.radar-page--night .radar-float-btn--top {
  background: #2b355c;
}

@media (max-width: 767px) {
  .radar-float-dock {
    right: 12px;
    bottom: 16px;
    gap: 8px;
  }

  .radar-float-btn {
    min-width: 54px;
    padding: 7px 8px 6px;
    border-radius: 17px;
  }

  .radar-float-btn__label {
    font-size: 10.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .radar-float-fade-enter-active,
  .radar-float-fade-leave-active,
  .radar-float-btn {
    transition: none;
  }
}
</style>
