<!-- 公开获客雷达页（小岛「本期速览」日期改版：按日新增 / 全部企业 + 品种环形图 + 岛主管理边界隔离） -->
<template>
  <div
    class="radar-page"
    :class="{ 'radar-page--night': !embedded && isNight, 'radar-page--embedded': embedded }"
  >
    <RadarNav
      v-if="!embedded"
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
      <!-- 顶部精简标题行：标题 + 独立「按日新增 / 全部企业」入口 + 导出与刷新 -->
      <section class="radar-topbar">
        <div class="radar-topbar__left">
          <h1 class="radar-topbar__title">{{ activeSourceTitle }}</h1>

          <!-- 多雷达源时展示切换胶囊，单源时不额外堆叠 -->
          <div
            v-if="sources.length > 1"
            class="radar-source-tabs"
            role="tablist"
            aria-label="获客雷达源切换"
          >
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
              <span>{{ src.title }}</span>
              <span class="radar-source-tab__count">{{ src.total_companies }}</span>
            </button>
          </div>
        </div>

        <div v-if="!sourceNotFound" class="radar-topbar__right">
          <div class="radar-mode-switcher" role="group" aria-label="查看方式">
            <button
              type="button"
              class="radar-mode-switcher__btn"
              :aria-pressed="viewMode === 'day' && !isOwnerBatchMode"
              @click="handleSwitchMode('day')"
            >
              按日新增
            </button>
            <button
              type="button"
              class="radar-mode-switcher__btn"
              :aria-pressed="viewMode === 'all' && !isOwnerBatchMode"
              @click="handleSwitchMode('all')"
            >
              全部企业 · {{ totalAllCompanies.toLocaleString() }}
            </button>
          </div>

          <div class="radar-topbar__actions">
            <button
              type="button"
              class="radar-action-btn radar-action-btn--primary"
              :disabled="detailLoading || !filteredCompanies.length"
              @click="handleExportCsv"
            >
              <AnimalMenuIcon name="radar-export" :size="17" />
              <span>导出 CSV（{{ filteredCompanies.length }}）</span>
            </button>

            <button
              type="button"
              class="radar-action-btn"
              :disabled="detailLoading"
              aria-label="刷新雷达数据"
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
              <span>{{ detailLoading ? "同步中..." : "刷新" }}</span>
            </button>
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
        <button
          type="button"
          class="radar-action-btn radar-action-btn--primary"
          @click="handleBackToDefaultSource"
        >
          返回默认雷达（{{ defaultSourceTitle }}）
        </button>
      </section>

      <!-- 加载失败提示 -->
      <section v-else-if="detailError && !detailData" class="radar-error-panel">
        <h2 class="radar-error-panel__title">数据加载遇到一点小状况</h2>
        <p class="radar-error-panel__desc">{{ detailError }}</p>
        <button
          type="button"
          class="radar-action-btn radar-action-btn--primary"
          @click="handleRefresh"
        >
          重新拉取雷达数据
        </button>
      </section>

      <template v-else>
        <!-- 首屏精简双栏卡：左栏日期与核心统计，右栏可点击品种分布环形图 -->
        <RadarOverviewCover
          :mode="viewMode"
          :active-date="activeDate"
          :latest-formal-date="latestFormalDate"
          :kpis="displayKpis"
          :commodities="commodities"
          :active-commodity="commodityFilter"
          :active-tier-filter="tierFilter"
          :owner-batch-title="selectedOwnerBatchInfo?.title || null"
          :loading="detailLoading && !detailData"
          @change-date="handleChangeDate"
          @go-latest="handleGoLatestDate"
          @switch-all="handleSwitchMode('all')"
          @select-commodity="handleSelectCommodity"
          @quick-tier="handleQuickTier"
        />

        <!-- 岛主专属运营管理条（未登录访客不可见，不加载任何运营批次字段） -->
        <RadarOwnerBar
          v-if="isLoggedIn && batches.length > 0"
          :batches="batches"
          :selected-batch-key="selectedOwnerBatchKey"
          :active-batch="selectedOwnerBatchInfo"
          @select-batch="handleSelectOwnerBatch"
        />

        <!-- 当当前日期或视图有数据时展示筛选器、总览表、名录卡片与分页 -->
        <template v-if="companies.length > 0 || (detailLoading && !detailData)">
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
            :showing-count="pagedCompanies.length"
            :logged-in="isLoggedIn"
            :local-override-count="localOverrideCount"
            @reset="handleResetFilters"
          />

          <RadarRosterDrawer
            v-model:expanded="rosterExpanded"
            :companies="filteredCompanies"
            :resolve-status="resolveEffectiveStatus"
            @jump="handleJumpToCard"
          />

          <!-- 名录数量标题行 -->
          <div class="radar-list-heading">
            <h2 class="radar-list-heading__title" aria-live="polite">
              {{ listHeadingLabel }} · {{ filteredCompanies.length }} 家
            </h2>
            <span v-if="filteredCompanies.length > 0" class="radar-list-heading__range">
              第 {{ pageStartIndex + 1 }}–{{ pageStartIndex + pagedCompanies.length }} 家
            </span>
          </div>

          <!-- 线索卡片列表区 -->
          <section class="radar-cards-stage" aria-label="企业线索名录">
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
              <h3 class="radar-empty-panel__title">没有符合筛选条件的企业</h3>
              <p class="radar-empty-panel__desc">
                试试清空关键词或取消品种、核实等级筛选，查看该视图下的全部企业。
              </p>
              <button
                type="button"
                class="radar-action-btn radar-action-btn--primary"
                @click="handleResetFilters"
              >
                清除全部筛选
              </button>
            </div>

            <template v-else>
              <div class="radar-cards-list">
                <RadarLeadCard
                  v-for="(company, idx) in pagedCompanies"
                  :key="company.id"
                  :company="company"
                  :card-code="formatCardCode(company, pageStartIndex + idx)"
                  :effective-status="resolveEffectiveStatus(company)"
                  :logged-in="isLoggedIn"
                  :is-local-override="isLocalStatusOverridden(company)"
                  :status-saving="Boolean(savingStatusIds[company.id])"
                  :highlighted="highlightedCardId === company.id"
                  :highlight-tick="highlightedCardId === company.id ? highlightTick : 0"
                  @change-status="handleChangeCallStatus"
                />
              </div>

              <!-- 底部统计注记 + 分页器 -->
              <footer class="radar-list-footer">
                <span class="radar-list-footer__notice">{{ footerNoticeText }}</span>

                <div
                  v-if="totalPages > 1"
                  class="radar-pager"
                  role="navigation"
                  aria-label="企业名录分页"
                >
                  <button
                    type="button"
                    class="radar-pager__btn"
                    aria-label="上一页"
                    :disabled="safeCurrentPage <= 1"
                    @click="handleChangePage(safeCurrentPage - 1)"
                  >
                    ‹
                  </button>
                  <span class="radar-pager__indicator">
                    {{ safeCurrentPage }} / {{ totalPages }}
                  </span>
                  <button
                    type="button"
                    class="radar-pager__btn"
                    aria-label="下一页"
                    :disabled="safeCurrentPage >= totalPages"
                    @click="handleChangePage(safeCurrentPage + 1)"
                  >
                    ›
                  </button>
                </div>
              </footer>
            </template>
          </section>
        </template>

        <!-- 岛主专属待核实候选池抽屉（未登录访客严禁展示） -->
        <RadarPendingDrawer
          v-if="isLoggedIn && pendingItems.length > 0"
          v-model:expanded="pendingDrawerExpanded"
          :context-label="pendingContextLabel"
          :items="pendingItems"
        />
      </template>
    </main>

    <!-- 右下角动森悬浮快捷操作组（回总览 / 回顶部） -->
    <transition name="radar-float-fade">
      <div
        v-if="!embedded && !sourceNotFound && showFloatDock"
        class="radar-float-dock"
        role="group"
        aria-label="页面快捷定位导航"
      >
        <button
          v-if="companies.length > 0"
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
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useUserStore } from "@/store";
import { usePublicPageScroll } from "@/composables";
import AnimalMenuIcon from "@/components/AnimalMenuIcon/index.vue";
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
  RadarViewMode,
} from "@/types/api/radar";
import { useRadarDayNight } from "./day-night";
import {
  downloadRadarCsv,
  formatCardCode,
  formatChineseDate,
  OTHER_COMMODITY_KEY,
  readLocalStatusMap,
  writeLocalStatusMap,
} from "./utils";
import RadarNav from "./components/RadarNav.vue";
import RadarOverviewCover from "./components/RadarOverviewCover.vue";
import RadarOwnerBar from "./components/RadarOwnerBar.vue";
import RadarFilterBar from "./components/RadarFilterBar.vue";
import RadarRosterDrawer from "./components/RadarRosterDrawer.vue";
import RadarLeadCard from "./components/RadarLeadCard.vue";
import RadarPendingDrawer from "./components/RadarPendingDrawer.vue";

defineOptions({ name: "PublicRadarPage" });

const props = withDefaults(
  defineProps<{
    embedded?: boolean;
  }>(),
  {
    embedded: false,
  }
);

if (!props.embedded) {
  usePublicPageScroll();
}

interface ViewFilterState {
  tierFilter: string;
  roleFilter: string;
  memberFilter: string;
  commodityFilter: string;
  statusFilter: string;
  keyword: string;
  page: number;
}

const PAGE_SIZE = 12;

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
};

function createEmptyFilterState(): ViewFilterState {
  return {
    tierFilter: "",
    roleFilter: "",
    memberFilter: "",
    commodityFilter: "",
    statusFilter: "",
    keyword: "",
    page: 1,
  };
}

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

const detailData = ref<RadarSourceDetailData | null>(null);
const detailLoading = ref<boolean>(false);
const detailError = ref<string>("");
const sourceNotFound = ref<boolean>(false);

/* ---- 视图模式、按日日期与岛主单批状态 ---- */
const viewMode = ref<RadarViewMode>("day");
const selectedDate = ref<string | null>(null);
const selectedOwnerBatchKey = ref<string>("ALL");

/* ---- 按日新增 / 全部企业 各自独立的筛选与分页状态 ---- */
const filterStates = reactive<Record<RadarViewMode, ViewFilterState>>({
  day: createEmptyFilterState(),
  all: createEmptyFilterState(),
});

const tierFilter = computed<string>({
  get: () => filterStates[viewMode.value].tierFilter,
  set: (val) => {
    filterStates[viewMode.value].tierFilter = val;
    filterStates[viewMode.value].page = 1;
  },
});

const roleFilter = computed<string>({
  get: () => filterStates[viewMode.value].roleFilter,
  set: (val) => {
    filterStates[viewMode.value].roleFilter = val;
    filterStates[viewMode.value].page = 1;
  },
});

const memberFilter = computed<string>({
  get: () => filterStates[viewMode.value].memberFilter,
  set: (val) => {
    filterStates[viewMode.value].memberFilter = val;
    filterStates[viewMode.value].page = 1;
  },
});

const commodityFilter = computed<string>({
  get: () => filterStates[viewMode.value].commodityFilter,
  set: (val) => {
    filterStates[viewMode.value].commodityFilter = val;
    filterStates[viewMode.value].page = 1;
  },
});

const statusFilter = computed<string>({
  get: () => filterStates[viewMode.value].statusFilter,
  set: (val) => {
    filterStates[viewMode.value].statusFilter = val;
    filterStates[viewMode.value].page = 1;
  },
});

const keyword = computed<string>({
  get: () => filterStates[viewMode.value].keyword,
  set: (val) => {
    filterStates[viewMode.value].keyword = val;
    filterStates[viewMode.value].page = 1;
  },
});

const currentPage = computed<number>({
  get: () => filterStates[viewMode.value].page,
  set: (val) => {
    filterStates[viewMode.value].page = val;
  },
});

/* ---- 跳转高亮、悬浮导航与外呼状态协同 ---- */
const rosterExpanded = ref<boolean>(false);
const pendingDrawerExpanded = ref<boolean>(false);
const embeddedSourceKey = ref<string>("");
const showFloatDock = ref<boolean>(false);
const highlightedCardId = ref<number | null>(null);
const highlightTick = ref<number>(0);
const localStatusMap = ref<Record<string, RadarCallStatus>>({});
const savingStatusIds = ref<Record<number, boolean>>({});
let highlightTimer: ReturnType<typeof setTimeout> | null = null;
let highlightRafId: number | null = null;
let detailRequestSeq = 0;

const routeSourceKey = computed<string>(() => {
  if (props.embedded) {
    return embeddedSourceKey.value;
  }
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
  () => detailData.value?.meta.title || activeSourceMeta.value?.title || "中国制造网雷达"
);

const totalAllCompanies = computed<number>(
  () => detailData.value?.meta.total_all_companies ?? activeSourceMeta.value?.total_companies ?? 0
);

const latestFormalDate = computed<string | null>(
  () =>
    detailData.value?.meta.latest_formal_date ?? activeSourceMeta.value?.latest_formal_date ?? null
);

const activeDate = computed<string | null>(() => {
  if (viewMode.value !== "day") return null;
  return selectedDate.value ?? detailData.value?.meta.active_date ?? latestFormalDate.value;
});

const isOwnerBatchMode = computed<boolean>(
  () => isLoggedIn.value && selectedOwnerBatchKey.value !== "ALL"
);

const batches = computed<RadarBatchItem[]>(() =>
  isLoggedIn.value ? detailData.value?.batches ?? [] : []
);

const pendingItems = computed<RadarPendingItem[]>(() =>
  isLoggedIn.value ? detailData.value?.pending ?? [] : []
);

const companies = computed<RadarCompanyItem[]>(() => detailData.value?.companies ?? []);
const commodities = computed<RadarCommodityStat[]>(() => detailData.value?.commodities ?? []);
const displayKpis = computed<RadarKpis>(() => detailData.value?.kpis ?? EMPTY_KPIS);

const selectedOwnerBatchInfo = computed<RadarBatchItem | null>(() => {
  if (!isOwnerBatchMode.value) return null;
  return (
    detailData.value?.meta.active_batch ||
    batches.value.find((b) => b.batch_key === selectedOwnerBatchKey.value) ||
    null
  );
});

const pendingContextLabel = computed<string>(() => {
  if (selectedOwnerBatchInfo.value) {
    return `批次 ${selectedOwnerBatchInfo.value.batch_key}`;
  }
  if (viewMode.value === "day" && activeDate.value) {
    return `${formatChineseDate(activeDate.value)} 正式获客`;
  }
  return "当前视图";
});

const topCommodityKeys = computed<string[]>(() =>
  commodities.value.slice(0, 5).map((item) => item.commodity)
);

const listHeadingLabel = computed<string>(() => {
  const current = commodityFilter.value;
  if (!current) return "企业名录";
  if (current === OTHER_COMMODITY_KEY) return "其他品种";
  const matched = commodities.value.find((item) => item.commodity === current);
  return matched?.label || current;
});

const footerNoticeText = computed<string>(() => {
  if (selectedOwnerBatchInfo.value) {
    return `单批运营视图 · ${selectedOwnerBatchInfo.value.batch_key}`;
  }
  if (viewMode.value === "day" && activeDate.value) {
    return `${formatChineseDate(activeDate.value)} · 按北京时间首次正式入库日统计`;
  }
  return "全部企业 · 跨日期去重，不限日期";
});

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

/* ---- 瞬时多维过滤（兼容品种归并、其他品种分组与本机/服务端外呼状态） ---- */
const filteredCompanies = computed<RadarCompanyItem[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  const tier = tierFilter.value;
  const role = roleFilter.value;
  const member = memberFilter.value;
  const commodity = commodityFilter.value;
  const status = statusFilter.value;
  const topSet = new Set(topCommodityKeys.value);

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

    if (commodity) {
      const groupKey = item.commodity_group || item.commodity;
      if (commodity === OTHER_COMMODITY_KEY) {
        if (topSet.has(groupKey)) return false;
      } else if (groupKey !== commodity && item.commodity !== commodity) {
        return false;
      }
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
          item.commodity_group,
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

const totalPages = computed<number>(() =>
  Math.max(1, Math.ceil(filteredCompanies.value.length / PAGE_SIZE))
);

const safeCurrentPage = computed<number>(() =>
  Math.min(Math.max(1, currentPage.value), totalPages.value)
);

const pageStartIndex = computed<number>(() => (safeCurrentPage.value - 1) * PAGE_SIZE);

const pagedCompanies = computed<RadarCompanyItem[]>(() =>
  filteredCompanies.value.slice(pageStartIndex.value, pageStartIndex.value + PAGE_SIZE)
);

function syncLocalStatusForActiveSource(): void {
  localStatusMap.value = readLocalStatusMap(activeSourceKey.value);
}

function updateDocumentTitle(): void {
  if (props.embedded) return;
  if (sourceNotFound.value) {
    document.title = "获客雷达源不存在 - 博客小岛";
    return;
  }
  document.title = `${activeSourceTitle.value} - 博客小岛`;
}

function readRouteBatchQuery(): string | null {
  const raw = route.query.batch;
  const val = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = typeof val === "string" ? val.trim() : "";
  return trimmed && trimmed !== "ALL" ? trimmed : null;
}

function isPendingDrawerQueryActive(): boolean {
  const raw = route.query.drawer;
  const val = Array.isArray(raw) ? raw[0] : raw;
  return typeof val === "string" && val.trim().toLowerCase() === "pending";
}

function applyRouteQueryIntent(): { batchChanged: boolean; openPending: boolean } {
  let batchChanged = false;
  const queryBatch = readRouteBatchQuery();
  if (queryBatch && isLoggedIn.value && selectedOwnerBatchKey.value !== queryBatch) {
    selectedOwnerBatchKey.value = queryBatch;
    batchChanged = true;
  }
  const openPending = isPendingDrawerQueryActive();
  if (openPending) {
    pendingDrawerExpanded.value = true;
  }
  return { batchChanged, openPending };
}

async function scrollToPendingDrawerIfRequested(): Promise<void> {
  if (!isPendingDrawerQueryActive() || !isLoggedIn.value || !pendingItems.value.length) return;
  await openPendingDrawer();
}

async function openPendingDrawer(): Promise<void> {
  if (!isLoggedIn.value) return;
  pendingDrawerExpanded.value = true;
  await nextTick();
  const el = document.getElementById("radar-pending-drawer");
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

defineExpose({
  openPendingDrawer,
});

function reconcileActiveFilters(data: RadarSourceDetailData): void {
  const cfg = filterStates[viewMode.value];
  if (cfg.commodityFilter) {
    const hasExact = data.commodities.some((c) => c.commodity === cfg.commodityFilter);
    const validOther = cfg.commodityFilter === OTHER_COMMODITY_KEY && data.commodities.length > 6;
    if (!hasExact && !validOther) {
      cfg.commodityFilter = "";
    }
  }
  const maxPage = Math.max(1, Math.ceil(data.companies.length / PAGE_SIZE));
  if (cfg.page > maxPage) {
    cfg.page = 1;
  }
}

async function fetchSources(): Promise<void> {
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
          subtitle: "中国制造网付费会员 · 跨批去重正式客户作战池",
          total_companies: 0,
        },
      ];
    }
    sourcesLoaded.value = true;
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

  const queryMode = viewMode.value;
  const queryDate = queryMode === "day" ? selectedDate.value : null;
  const queryBatch = isOwnerBatchMode.value ? selectedOwnerBatchKey.value : null;

  try {
    let data: RadarSourceDetailData;
    if (isLoggedIn.value) {
      try {
        data = await RadarAPI.getOwnerSourceDetail(sourceKey, {
          mode: queryMode,
          date: queryDate,
          batch: queryBatch,
        });
      } catch (ownerErr: any) {
        // 登录态过期时回退至匿名公开脱敏接口，不阻断页面正常浏览
        const errCode = ownerErr?.response?.status ?? ownerErr?.code;
        if (errCode === 401) {
          selectedOwnerBatchKey.value = "ALL";
          data = await RadarAPI.getSourceDetail(sourceKey, {
            mode: queryMode,
            date: queryDate,
          });
        } else {
          throw ownerErr;
        }
      }
    } else {
      data = await RadarAPI.getSourceDetail(sourceKey, {
        mode: queryMode,
        date: queryDate,
      });
    }

    if (reqSeq !== detailRequestSeq) return;
    detailData.value = data;
    if (queryMode === "day" && selectedDate.value === null && data.meta.active_date) {
      selectedDate.value = data.meta.active_date;
    }
    reconcileActiveFilters(data);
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
  selectedDate.value = null;
  selectedOwnerBatchKey.value = "ALL";
  Object.assign(filterStates.day, createEmptyFilterState());
  Object.assign(filterStates.all, createEmptyFilterState());
  if (props.embedded) {
    embeddedSourceKey.value = sourceKey;
    return;
  }
  router.push(sourceKey === defaultSourceKey.value ? "/radar" : `/radar/${sourceKey}`);
}

function handleBackToDefaultSource(): void {
  selectedDate.value = null;
  selectedOwnerBatchKey.value = "ALL";
  if (props.embedded) {
    embeddedSourceKey.value = defaultSourceKey.value;
    return;
  }
  router.push("/radar");
}

function handleSwitchMode(nextMode: RadarViewMode): void {
  const needsResetBatch = selectedOwnerBatchKey.value !== "ALL";
  if (viewMode.value === nextMode && !needsResetBatch) return;
  selectedOwnerBatchKey.value = "ALL";
  viewMode.value = nextMode;
  fetchSourceDetail();
}

function handleChangeDate(nextDate: string): void {
  if (!nextDate || nextDate === selectedDate.value) return;
  selectedOwnerBatchKey.value = "ALL";
  viewMode.value = "day";
  selectedDate.value = nextDate;
  Object.assign(filterStates.day, createEmptyFilterState());
  fetchSourceDetail();
}

function handleGoLatestDate(): void {
  if (!latestFormalDate.value) return;
  handleChangeDate(latestFormalDate.value);
}

function handleSelectOwnerBatch(batchKey: string): void {
  const next = batchKey || "ALL";
  if (next === selectedOwnerBatchKey.value) return;
  selectedOwnerBatchKey.value = next;
  filterStates[viewMode.value].page = 1;
  fetchSourceDetail();
}

function handleSelectCommodity(commodity: string): void {
  commodityFilter.value = commodity;
}

function handleQuickTier(tier: string): void {
  tierFilter.value = tier;
}

function handleResetFilters(): void {
  Object.assign(filterStates[viewMode.value], createEmptyFilterState());
}

function handleChangePage(nextPage: number): void {
  const bounded = Math.min(Math.max(1, nextPage), totalPages.value);
  if (bounded === safeCurrentPage.value) return;
  currentPage.value = bounded;
  const heading = document.querySelector(".radar-list-heading");
  if (heading) {
    heading.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function handleExportCsv(): void {
  if (!filteredCompanies.value.length) {
    message.warning("当前筛选条件下暂无可导出企业");
    return;
  }
  const suffix = isOwnerBatchMode.value
    ? selectedOwnerBatchKey.value
    : viewMode.value === "day" && activeDate.value
      ? activeDate.value
      : "all";
  const filename = `${activeSourceKey.value}-${suffix}.csv`;
  downloadRadarCsv(filename, filteredCompanies.value, resolveEffectiveStatus, isLoggedIn.value);
  message.success(`已导出 ${filteredCompanies.value.length} 家企业线索 CSV`);
}

async function handleJumpToCard(companyId: number, indexInFiltered: number): Promise<void> {
  const targetPage = Math.floor(indexInFiltered / PAGE_SIZE) + 1;
  if (currentPage.value !== targetPage) {
    currentPage.value = targetPage;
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
watch(activeSourceKey, () => {
  if (sourcesLoaded.value) {
    fetchSourceDetail();
  }
});

watch(isLoggedIn, (logged) => {
  if (!logged) {
    selectedOwnerBatchKey.value = "ALL";
  } else {
    applyRouteQueryIntent();
  }
  if (sourcesLoaded.value) {
    fetchSourceDetail().then(() => scrollToPendingDrawerIfRequested());
  }
});

watch(
  () => [route.query.batch, route.query.drawer],
  () => {
    const { batchChanged, openPending } = applyRouteQueryIntent();
    if (!sourcesLoaded.value) return;
    if (batchChanged) {
      fetchSourceDetail().then(() => {
        if (openPending) scrollToPendingDrawerIfRequested();
      });
    } else if (openPending) {
      scrollToPendingDrawerIfRequested();
    }
  }
);

watch([activeSourceTitle, sourceNotFound], updateDocumentTitle, { immediate: true });

onMounted(async () => {
  if (!props.embedded) {
    handleWindowScroll();
    window.addEventListener("scroll", handleWindowScroll, { passive: true });
  }
  syncLocalStatusForActiveSource();
  applyRouteQueryIntent();
  await fetchSources();
  await fetchSourceDetail();
  await scrollToPendingDrawerIfRequested();
});

onUnmounted(() => {
  if (!props.embedded) {
    window.removeEventListener("scroll", handleWindowScroll);
    document.title = initialDocumentTitle;
  }
  if (highlightTimer) clearTimeout(highlightTimer);
  if (highlightRafId !== null) cancelAnimationFrame(highlightRafId);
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
  gap: 16px;
  max-width: 1360px;
  padding: 22px 24px 176px;
  margin: 0 auto;
}

/* 顶部精简标题与视图切换行 */
.radar-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
}

.radar-topbar__left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.radar-topbar__title {
  margin: 0;
  font-size: 26px;
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: 0.3px;
  color: var(--ai-text);
}

.radar-topbar__right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 12px;
}

.radar-mode-switcher {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background: var(--radar-surface);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
}

.radar-mode-switcher__btn {
  min-height: 36px;
  padding: 6px 18px;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 800;
  color: var(--ai-text);
  background: transparent;
  border: 0;
  border-radius: 999px;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    transform 0.16s ease;

  &:hover:not([aria-pressed="true"]) {
    background: var(--radar-active-bg);
    transform: translateY(-1px);
  }

  &[aria-pressed="true"] {
    background: #147d71;
    color: #fffef4;
    box-shadow: inset 0 -2px rgba(17, 94, 81, 0.35);
  }
}

.radar-topbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.radar-source-tabs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.radar-source-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text-2);
  cursor: pointer;
  background: var(--radar-surface);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
}

.radar-source-tab--active {
  background: #147d71;
  border-color: var(--ai-outline);
  color: #fffef6;
}

.radar-source-tab__count {
  padding: 1px 7px;
  font-size: 11px;
  font-weight: 900;
  background: rgba(255, 255, 255, 0.22);
  border-radius: 999px;
}

.radar-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 15px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  line-height: 1;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-outline);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease,
    border-color 0.18s ease,
    color 0.18s ease;

  &:hover:not(:disabled) {
    border-color: var(--ai-primary);
    color: var(--radar-accent-teal);
    transform: translateY(-1px);
    box-shadow: 0 4px 0 0 var(--ai-btn-shadow);
  }

  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 0 var(--ai-btn-shadow);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.radar-action-btn--primary {
  background: #f8f8f0;
  color: #794f27;
  box-shadow: 0 4px 0 0 #bdaea0;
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

/* 名录标题行 */
.radar-list-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 2px 4px 0;
}

.radar-list-heading__title {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  color: var(--ai-text);
}

.radar-list-heading__range {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ai-text-2);
  font-variant-numeric: tabular-nums;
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
  padding: 42px 24px;
  text-align: center;
  background: var(--radar-surface);
  border: 3px solid var(--ai-outline);
  border-radius: 26px;
  box-shadow: 0 5px 0 0 var(--ai-btn-shadow);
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
  border-radius: 26px;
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

/* 底部统计注记 + 分页器 */
.radar-list-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  background: var(--radar-surface);
  border: 2.5px solid var(--ai-outline);
  border-radius: 22px;
  box-shadow: 0 4px 0 0 var(--ai-btn-shadow);
}

.radar-list-footer__notice {
  font-size: 13px;
  font-weight: 700;
  color: var(--ai-text-2);
}

.radar-pager {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  font-variant-numeric: tabular-nums;
}

.radar-pager__btn {
  display: inline-grid;
  place-items: center;
  width: 38px;
  height: 36px;
  font-family: inherit;
  font-size: 20px;
  font-weight: 800;
  line-height: 1;
  color: var(--ai-text);
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-border);
  border-radius: 50%;
  box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background 0.18s ease,
    transform 0.16s ease;

  &:hover:not(:disabled) {
    border-color: var(--ai-primary);
    background: var(--radar-active-bg);
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
}

.radar-pager__indicator {
  min-width: 54px;
  text-align: center;
}

// 夜间模式覆盖
.radar-page--night .radar-action-btn--primary {
  background: #283868;
  color: #fffdec;
  box-shadow: 0 4px 0 0 #0a1024;

  &:hover:not(:disabled) {
    color: #8bf3e9;
  }
}

.radar-page--night .radar-mode-switcher__btn[aria-pressed="true"] {
  background: #19c8b9;
  color: #0b2221;
}

@media (max-width: 1540px) {
  .radar-list-footer {
    padding-right: 100px;
  }
}

@media (max-width: 767px) {
  .radar-shell {
    padding: 16px 12px 148px;
    gap: 14px;
  }

  .radar-topbar__title {
    font-size: 22px;
  }

  .radar-topbar__right {
    width: 100%;
    justify-content: space-between;
  }

  .radar-mode-switcher {
    flex: 1 0 100%;
  }

  .radar-mode-switcher__btn {
    flex: 1 1 auto;
    padding: 6px 10px;
  }

  .radar-topbar__actions {
    width: 100%;
    justify-content: flex-end;
  }

  .radar-list-footer {
    padding-right: 20px;
    justify-content: center;
    text-align: center;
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

.radar-page--embedded {
  min-height: auto;
  background: transparent;
  background-image: none;

  .radar-shell {
    max-width: none;
    padding: 0;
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
