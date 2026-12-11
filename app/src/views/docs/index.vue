<!-- 公开开发文档阅读页 -->
<template>
  <div
    class="docs-page"
    :class="{
      'docs-page--night': isNight,
      'docs-page--fullscreen': isDocFullscreen,
    }"
  >
    <DocsNav
      v-show="!isDocFullscreen"
      :brand-name="brandName"
      :logged-in="isLoggedIn"
      :period-name="periodName"
      :period-icon="periodIcon"
      :clock="formattedTime"
      :is-night="isNight"
      :day-night-title="dayNightTitle"
      :show-toc-trigger="Boolean(currentDoc)"
      @toggle-day-night="toggleDayNight"
      @open-sidebar="sidebarDrawerOpen = true"
      @open-toc="tocDrawerOpen = true"
    />

    <div
      class="docs-shell"
      :class="{
        'docs-shell--sidebar-collapsed': sidebarCollapsed,
        'docs-shell--toc-collapsed': tocCollapsed && Boolean(currentDoc),
        'docs-shell--wide-main': Boolean(currentDoc) && (sidebarCollapsed || tocCollapsed),
      }"
    >
      <aside class="docs-shell__sidebar" aria-label="开发文档目录">
        <DocsSidebar
          v-show="!sidebarCollapsed"
          :categories="treeData?.categories ?? []"
          :uncategorized-docs="treeData?.uncategorizedDocs ?? []"
          :tags="treeData?.tags ?? []"
          :total="treeData?.total ?? 0"
          :loading="treeLoading"
          :keyword="keyword"
          :active-tag="activeTag"
          :active-doc-id="activeDocId"
          :expanded-ids="expandedIds"
          @update:keyword="handleKeywordChange"
          @search="handleImmediateSearch"
          @select-tag="handleSelectTag"
          @reset-filters="handleResetFilters"
          @toggle-category="handleToggleCategory"
          @select-doc="handleSelectDoc"
          @collapse="sidebarCollapsed = true"
        />

        <button
          v-if="sidebarCollapsed"
          type="button"
          class="docs-shell__expand-rail"
          title="展开文档目录"
          aria-label="展开文档目录"
          :aria-expanded="false"
          @click="sidebarCollapsed = false"
        >
          <svg
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="13 17 18 12 13 7" />
            <polyline points="6 17 11 12 6 7" />
          </svg>
          <span class="docs-shell__expand-label">
            <span>目</span>
            <span>录</span>
          </span>
        </button>
      </aside>

      <main class="docs-shell__main">
        <DocsArticle
          :doc="currentDoc"
          :loading="docLoading || (!treeLoaded && routeDocId === null)"
          :not-found="docNotFound"
          :site-empty="siteEmpty"
          :logged-in="isLoggedIn"
          :first-doc-id="firstDocId"
          :prev-doc="neighbors.prev"
          :next-doc="neighbors.next"
          :active-tag="activeTag"
          :editor-id="editorId"
          :markdown-theme="markdownTheme"
          :fullscreen="isDocFullscreen"
          @select-doc="navigateToDoc"
          @select-tag="handleSelectTagFromArticle"
          @catalog-change="handleCatalogChange"
          @toggle-fullscreen="toggleDocFullscreen"
        />
      </main>

      <aside v-if="currentDoc" class="docs-shell__toc" aria-label="本页大纲">
        <DocsToc
          v-show="!tocCollapsed"
          :editor-id="editorId"
          :theme="markdownTheme"
          :has-headings="hasHeadings"
          @collapse="tocCollapsed = true"
        />

        <button
          v-if="tocCollapsed"
          type="button"
          class="docs-shell__expand-rail"
          title="展开本页大纲"
          aria-label="展开本页大纲"
          :aria-expanded="false"
          @click="tocCollapsed = false"
        >
          <svg
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="11 17 6 12 11 7" />
            <polyline points="18 17 13 12 18 7" />
          </svg>
          <span class="docs-shell__expand-label">
            <span>大</span>
            <span>纲</span>
          </span>
        </button>
      </aside>
    </div>

    <!-- 全屏阅读向下滚动后的悬浮退出按钮 -->
    <Transition name="docs-float-exit">
      <button
        v-if="isDocFullscreen && showFullscreenFloatExit"
        type="button"
        class="docs-fullscreen-exit"
        title="退出全屏（按 Esc）"
        aria-label="退出全屏"
        @click="exitDocFullscreen"
      >
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M8 3v3a2 2 0 0 1-2 2H3" />
          <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
          <path d="M3 16h3a2 2 0 0 1 2 2v3" />
          <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
        </svg>
        <span>退出全屏</span>
      </button>
    </Transition>

    <!-- 手机端左侧目录抽屉（无 backdrop-filter 避免合成器闪屏） -->
    <Transition name="docs-drawer">
      <div
        v-if="sidebarDrawerOpen"
        class="docs-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="文档目录"
      >
        <div class="docs-drawer__mask" @click="sidebarDrawerOpen = false"></div>
        <div class="docs-drawer__panel docs-drawer__panel--left">
          <div class="docs-drawer__head">
            <span class="docs-drawer__title">文档目录</span>
            <button
              type="button"
              class="docs-drawer__close"
              aria-label="关闭目录"
              @click="sidebarDrawerOpen = false"
            >
              <SystemIco name="close" :size="16" />
            </button>
          </div>
          <div class="docs-drawer__content">
            <DocsSidebar
              :categories="treeData?.categories ?? []"
              :uncategorized-docs="treeData?.uncategorizedDocs ?? []"
              :tags="treeData?.tags ?? []"
              :total="treeData?.total ?? 0"
              :loading="treeLoading"
              :keyword="keyword"
              :active-tag="activeTag"
              :active-doc-id="activeDocId"
              :expanded-ids="expandedIds"
              in-drawer
              @update:keyword="handleKeywordChange"
              @search="handleImmediateSearch"
              @select-tag="handleSelectTag"
              @reset-filters="handleResetFilters"
              @toggle-category="handleToggleCategory"
              @select-doc="handleSelectDoc"
            />
          </div>
        </div>
      </div>
    </Transition>

    <!-- 平板与手机端右侧大纲抽屉 -->
    <Transition name="docs-drawer">
      <div
        v-if="tocDrawerOpen && currentDoc"
        class="docs-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="本页大纲"
      >
        <div class="docs-drawer__mask" @click="tocDrawerOpen = false"></div>
        <div class="docs-drawer__panel docs-drawer__panel--right">
          <div class="docs-drawer__head">
            <span class="docs-drawer__title">本页大纲</span>
            <button
              type="button"
              class="docs-drawer__close"
              aria-label="关闭大纲"
              @click="tocDrawerOpen = false"
            >
              <SystemIco name="close" :size="16" />
            </button>
          </div>
          <div class="docs-drawer__content">
            <DocsToc
              :editor-id="editorId"
              :theme="markdownTheme"
              :has-headings="hasHeadings"
              in-drawer
              @select-heading="tocDrawerOpen = false"
            />
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import type { HeadList } from "md-editor-v3";
import { useUserStore } from "@/store";
import { usePublicPageScroll } from "@/composables";
import PublicDocAPI from "@/api/public-doc";
import type { PublicDocDetail, PublicDocSummary, PublicDocTreeData } from "@/types/api/public-doc";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import { useDocsDayNight } from "./day-night";
import {
  collectAllCategoryIds,
  findAncestorCategoryIds,
  findDocNeighbors,
  flattenPublicDocs,
} from "./tree-utils";
import DocsNav from "./components/DocsNav.vue";
import DocsSidebar from "./components/DocsSidebar.vue";
import DocsArticle from "./components/DocsArticle.vue";
import DocsToc from "./components/DocsToc.vue";

defineOptions({ name: "PublicDocs" });

usePublicPageScroll();

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();

const {
  formattedTime,
  isNight,
  periodName,
  periodIcon,
  dayNightTitle,
  markdownTheme,
  toggleDayNight,
} = useDocsDayNight();

const isLoggedIn = computed(() => userStore.isLoggedIn());
const brandName = computed(() =>
  isLoggedIn.value ? `${userStore.userInfo?.nickname || "岛主"}的小岛` : "博客小岛"
);

const treeData = ref<PublicDocTreeData | null>(null);
const unfilteredFlatDocs = ref<PublicDocSummary[]>([]);
const treeLoading = ref(false);
const treeLoaded = ref(false);

const keyword = ref("");
const activeTag = ref("");
const expandedIds = reactive(new Set<number>());

const currentDoc = ref<PublicDocDetail | null>(null);
const docLoading = ref(false);
const docNotFound = ref(false);
const tocHeadings = ref<HeadList[]>([]);

const sidebarDrawerOpen = ref(false);
const tocDrawerOpen = ref(false);
const sidebarCollapsed = ref(false);
const tocCollapsed = ref(false);
const isDocFullscreen = ref(false);
const showFullscreenFloatExit = ref(false);

let treeRequestSeq = 0;
let detailRequestSeq = 0;
let searchTimer: ReturnType<typeof setTimeout> | null = null;
const initialDocumentTitle = document.title;

const routeDocId = computed<number | null>(() => {
  const raw = route.params.id;
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
    return null;
  }
  return Number(raw);
});

const activeDocId = computed<number | null>(() => currentDoc.value?.id ?? routeDocId.value);
const flatDocs = computed(() => flattenPublicDocs(treeData.value));
const firstDocId = computed<number | null>(
  () => flatDocs.value[0]?.id ?? unfilteredFlatDocs.value[0]?.id ?? null
);
const hasActiveFilter = computed(() => Boolean(keyword.value.trim() || activeTag.value));
const siteEmpty = computed(
  () =>
    treeLoaded.value && !treeLoading.value && !hasActiveFilter.value && flatDocs.value.length === 0
);

const neighbors = computed(() => {
  const id = activeDocId.value;
  if (!id) {
    return { prev: null, next: null };
  }
  const list = flatDocs.value.some((doc) => doc.id === id)
    ? flatDocs.value
    : unfilteredFlatDocs.value;
  return findDocNeighbors(list, id);
});

// 每篇文档使用独立 editorId，避免切换文档时旧 MdPreview 卸载清空同一 event-bus 池
const editorId = computed(() =>
  currentDoc.value ? `public-doc-preview-${currentDoc.value.id}` : "public-doc-preview"
);
const hasHeadings = computed(() => tocHeadings.value.length > 0);

function expandAncestorsForDoc(docId: number | null): void {
  if (!docId || !treeData.value?.categories?.length) {
    return;
  }
  const ancestors = findAncestorCategoryIds(treeData.value.categories, docId);
  for (const id of ancestors) {
    expandedIds.add(id);
  }
}

async function fetchTree(options?: { expandAll?: boolean }): Promise<void> {
  const seq = ++treeRequestSeq;
  const kw = keyword.value.trim();
  const tag = activeTag.value;
  const filtering = Boolean(kw || tag);
  treeLoading.value = true;

  try {
    const data = await PublicDocAPI.getTree({
      keyword: kw || undefined,
      tag: tag || undefined,
    });
    if (seq !== treeRequestSeq) {
      return;
    }

    treeData.value = data;
    treeLoaded.value = true;
    const flattened = flattenPublicDocs(data);
    if (!filtering) {
      unfilteredFlatDocs.value = flattened;
    }

    if (options?.expandAll && filtering) {
      for (const id of collectAllCategoryIds(data.categories)) {
        expandedIds.add(id);
      }
    } else if (routeDocId.value) {
      expandAncestorsForDoc(routeDocId.value);
    } else if (expandedIds.size === 0 && flattened.length > 0) {
      expandAncestorsForDoc(flattened[0].id);
    }

    // 访问 /docs（无 ID）且未处于筛选态时，自动进入首篇公开文档
    if (routeDocId.value === null && !filtering && flattened.length > 0) {
      await router.replace(`/docs/${flattened[0].id}`);
    }
  } catch {
    if (seq === treeRequestSeq) {
      treeLoaded.value = true;
    }
  } finally {
    if (seq === treeRequestSeq) {
      treeLoading.value = false;
    }
  }
}

async function fetchDocDetail(id: number): Promise<void> {
  const seq = ++detailRequestSeq;
  docLoading.value = true;
  docNotFound.value = false;

  try {
    const detail = await PublicDocAPI.getInfo(id);
    if (seq !== detailRequestSeq) {
      return;
    }
    currentDoc.value = detail;
    tocHeadings.value = [];
    docNotFound.value = false;
    expandAncestorsForDoc(detail.id);
  } catch {
    if (seq !== detailRequestSeq) {
      return;
    }
    currentDoc.value = null;
    tocHeadings.value = [];
    docNotFound.value = true;
  } finally {
    if (seq === detailRequestSeq) {
      docLoading.value = false;
    }
  }
}

function handleKeywordChange(value: string): void {
  keyword.value = value;
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    searchTimer = null;
    fetchTree({ expandAll: hasActiveFilter.value });
  }, 300);
}

function handleImmediateSearch(): void {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
  fetchTree({ expandAll: hasActiveFilter.value });
}

function handleSelectTag(tag: string): void {
  activeTag.value = activeTag.value === tag ? "" : tag;
  handleImmediateSearch();
}

function syncFullscreenFloatExit(): void {
  showFullscreenFloatExit.value = isDocFullscreen.value && window.scrollY > 180;
}

function exitDocFullscreen(): void {
  isDocFullscreen.value = false;
  showFullscreenFloatExit.value = false;
}

function toggleDocFullscreen(): void {
  isDocFullscreen.value = !isDocFullscreen.value;
  syncFullscreenFloatExit();
}

function handleSelectTagFromArticle(tag: string): void {
  const activating = activeTag.value !== tag;
  if (activating && isDocFullscreen.value) {
    exitDocFullscreen();
  }
  handleSelectTag(tag);
  if (activating) {
    if (window.innerWidth < 768) {
      sidebarDrawerOpen.value = true;
    } else if (sidebarCollapsed.value) {
      sidebarCollapsed.value = false;
    }
  }
}

function handleResetFilters(): void {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
  keyword.value = "";
  activeTag.value = "";
  fetchTree();
}

function handleToggleCategory(categoryId: number): void {
  if (expandedIds.has(categoryId)) {
    expandedIds.delete(categoryId);
  } else {
    expandedIds.add(categoryId);
  }
}

function navigateToDoc(docId: number): void {
  sidebarDrawerOpen.value = false;
  tocDrawerOpen.value = false;
  if (routeDocId.value === docId && currentDoc.value?.id === docId) {
    return;
  }
  router.push(`/docs/${docId}`);
}

function handleSelectDoc(doc: PublicDocSummary): void {
  navigateToDoc(doc.id);
}

function handleCatalogChange(list: HeadList[]): void {
  tocHeadings.value = list;
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key !== "Escape") {
    return;
  }
  if (sidebarDrawerOpen.value || tocDrawerOpen.value) {
    sidebarDrawerOpen.value = false;
    tocDrawerOpen.value = false;
    return;
  }
  if (isDocFullscreen.value) {
    exitDocFullscreen();
  }
}

function updateDocumentTitle(): void {
  if (currentDoc.value?.title) {
    document.title = `${currentDoc.value.title} · 开发文档`;
  } else if (docNotFound.value) {
    document.title = "文档不存在 · 开发文档";
  } else {
    document.title = "开发文档";
  }
}

// 注意：带 immediate: true 的 watch 必须声明在其调用的所有函数之后（lessons l10）
watch(
  routeDocId,
  (id) => {
    if (id !== null) {
      expandAncestorsForDoc(id);
      fetchDocDetail(id);
      return;
    }
    detailRequestSeq += 1;
    currentDoc.value = null;
    docNotFound.value = false;
    docLoading.value = false;
    tocHeadings.value = [];
    if (treeLoaded.value && firstDocId.value !== null) {
      router.replace(`/docs/${firstDocId.value}`);
    }
  },
  { immediate: true }
);

watch([currentDoc, docNotFound], updateDocumentTitle, { immediate: true });

watch([docNotFound, siteEmpty], ([notFound, empty]) => {
  if ((notFound || empty) && isDocFullscreen.value) {
    exitDocFullscreen();
  }
});

onMounted(() => {
  fetchTree();
  window.addEventListener("keydown", handleKeydown);
  window.addEventListener("scroll", syncFullscreenFloatExit, { passive: true });
});

onUnmounted(() => {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
  window.removeEventListener("keydown", handleKeydown);
  window.removeEventListener("scroll", syncFullscreenFloatExit);
  document.title = initialDocumentTitle;
});
</script>

<style scoped lang="scss">
.docs-page {
  // 昼间直接继承 :root 上的 --ai-* token，严禁写 --x: var(--x) 自引用（lessons l74）
  --ai-outline: var(--ai-text);
  --ai-btn-face: #fffef6;
  --ai-btn-shadow: #d4c9b4;
  --docs-surface: #fdfdf5;
  --docs-surface-soft: #f7f3e4;
  --docs-chip-bg: #fffef0;
  --docs-hover-bg: #f0e8d8;
  --docs-active-bg: #dff8f3;
  --docs-switch-track: #fffef0;
  --docs-switch-knob: #ffd85e;
  width: 100%;

  min-height: 100vh;
  font-family: "M PLUS Rounded 1c", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", sans-serif;
  color: var(--ai-text);
  background: linear-gradient(180deg, #f8f5ea 0%, #f3efe0 100%);
  transition:
    background 0.35s ease,
    color 0.35s ease;
}

.docs-page--night {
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
  --docs-surface: #182342;
  --docs-surface-soft: #1c284a;
  --docs-chip-bg: #1c274c;
  --docs-hover-bg: rgba(165, 180, 252, 0.12);
  --docs-active-bg: rgba(165, 180, 252, 0.2);
  --docs-switch-track: #151e3f;
  --docs-switch-knob: #24355f;
  color: var(--ai-text);

  background: linear-gradient(180deg, #151e3f 0%, #1c294b 55%, #172138 100%);
}

.docs-shell {
  --docs-left-col: 280px;
  --docs-right-col: 220px;

  display: grid;
  grid-template-columns: var(--docs-left-col) minmax(0, 1fr) var(--docs-right-col);
  gap: 24px;
  align-items: start;
  max-width: 1440px;
  padding: 24px 24px 56px;
  margin: 0 auto;
}

.docs-shell--sidebar-collapsed {
  --docs-left-col: 42px;
}

.docs-shell--toc-collapsed {
  --docs-right-col: 42px;
}

.docs-shell__sidebar,
.docs-shell__toc {
  position: sticky;
  top: 84px;
  min-width: 0;
}

.docs-shell__main {
  justify-self: center;
  width: 100%;
  min-width: 0;
  max-width: 860px;
}

.docs-shell--wide-main .docs-shell__main {
  max-width: 100%;
}

.docs-shell__expand-rail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  width: 42px;
  padding: 14px 0;
  font-family: inherit;
  color: var(--ai-text-2);
  cursor: pointer;
  background: var(--docs-surface);
  border: 2px solid var(--ai-border);
  border-radius: 18px;
  box-shadow:
    0 3px 0 0 var(--ai-btn-shadow),
    0 8px 20px rgba(110, 80, 40, 0.06);
  transition:
    color 0.18s ease,
    border-color 0.18s ease,
    background 0.18s ease,
    transform 0.16s ease,
    box-shadow 0.16s ease;

  svg {
    flex-shrink: 0;
    color: var(--ai-primary-active);
  }

  &:hover {
    color: var(--ai-primary-active);
    background: var(--ai-btn-face);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }

  &:active {
    box-shadow: 0 1px 0 0 var(--ai-btn-shadow);
    transform: translateY(1px);
  }
}

.docs-shell__expand-label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
  font-size: 12px;
  font-weight: 900;
  line-height: 1.25;
}

.docs-page--night .docs-shell__expand-rail {
  box-shadow:
    0 3px 0 0 var(--ai-btn-shadow),
    0 10px 24px rgba(4, 8, 22, 0.35);

  svg {
    color: var(--ai-primary);
  }
}

.docs-fullscreen-exit {
  position: fixed;
  top: 18px;
  right: 24px;
  z-index: 70;
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 8px 15px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow:
    0 3px 0 0 var(--ai-btn-shadow),
    0 8px 20px rgba(110, 80, 40, 0.12);
  transition:
    color 0.18s ease,
    border-color 0.18s ease,
    transform 0.16s ease;

  &:hover {
    color: var(--ai-primary-active);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(1px);
  }
}

.docs-page--night .docs-fullscreen-exit {
  box-shadow:
    0 3px 0 0 var(--ai-btn-shadow),
    0 10px 24px rgba(4, 8, 22, 0.45);
}

.docs-float-exit-enter-active,
.docs-float-exit-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.docs-float-exit-enter-from,
.docs-float-exit-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

// 抽屉弹层（禁止加 backdrop-filter，遵循 lessons l67）
.docs-drawer {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
}

.docs-drawer__mask {
  position: absolute;
  inset: 0;
  background: rgba(20, 16, 12, 0.45);
}

.docs-page--night .docs-drawer__mask {
  background: rgba(6, 10, 24, 0.65);
}

.docs-drawer__panel {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: min(310px, 86vw);
  height: 100%;
  background: var(--docs-surface);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.24);
}

.docs-drawer__panel--left {
  margin-right: auto;
  border-right: 2px solid var(--ai-border);
}

.docs-drawer__panel--right {
  margin-left: auto;
  border-left: 2px solid var(--ai-border);
}

.docs-drawer__head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 2px solid var(--ai-border);
}

.docs-drawer__title {
  font-size: 15px;
  font-weight: 900;
  color: var(--ai-text);
}

.docs-drawer__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  color: var(--ai-text-2);
  cursor: pointer;
  background: var(--docs-surface-soft);
  border: 1.5px solid var(--ai-border);
  border-radius: 50%;

  &:hover {
    color: var(--ai-text);
    border-color: var(--ai-primary);
  }
}

.docs-drawer__content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.docs-drawer-enter-active,
.docs-drawer-leave-active {
  transition: opacity 0.22s ease;

  .docs-drawer__panel {
    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  }
}

.docs-drawer-enter-from,
.docs-drawer-leave-to {
  opacity: 0;

  .docs-drawer__panel--left {
    transform: translateX(-100%);
  }

  .docs-drawer__panel--right {
    transform: translateX(100%);
  }
}

@media (max-width: 1199px) {
  .docs-shell {
    --docs-left-col: 260px;

    grid-template-columns: var(--docs-left-col) minmax(0, 1fr);
    gap: 20px;
  }

  .docs-shell--sidebar-collapsed {
    --docs-left-col: 42px;
  }

  .docs-shell__toc {
    display: none;
  }
}

@media (max-width: 767px) {
  .docs-shell {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding: 14px 12px 40px;
  }

  .docs-shell__sidebar {
    display: none;
  }

  .docs-fullscreen-exit {
    top: 12px;
    right: 12px;
  }
}

.docs-page--fullscreen {
  .docs-shell {
    display: block;
    width: 100%;
    max-width: none;
    min-height: 100vh;
    padding: 0;
  }

  .docs-shell__sidebar,
  .docs-shell__toc {
    display: none;
  }

  .docs-shell__main {
    width: 100%;
    max-width: none;
  }
}
</style>
