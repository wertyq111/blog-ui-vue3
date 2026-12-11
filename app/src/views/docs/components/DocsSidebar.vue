<!-- 公开开发文档左侧目录与筛选栏 -->
<template>
  <div class="docs-sidebar" :class="{ 'docs-sidebar--drawer': inDrawer }">
    <!-- 顶部栏与收起按钮（仅桌面侧栏展示） -->
    <div v-if="!inDrawer" class="docs-sidebar__header">
      <span class="docs-sidebar__title">文档目录</span>
      <button
        type="button"
        class="docs-sidebar__collapse-btn"
        title="收起文档目录"
        aria-label="收起文档目录"
        @click="emit('collapse')"
      >
        <svg
          viewBox="0 0 24 24"
          width="13"
          height="13"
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
        <span>收起</span>
      </button>
    </div>

    <!-- 关键词搜索框 -->
    <div class="docs-sidebar__search">
      <span class="docs-sidebar__search-ico" aria-hidden="true">
        <SystemIco name="search" :size="14" />
      </span>
      <input
        :value="keyword"
        type="text"
        class="docs-sidebar__input"
        placeholder="搜索标题或正文..."
        aria-label="搜索开发文档"
        @input="handleKeywordInput"
        @keydown.enter.prevent="emit('search')"
      />
      <button
        v-if="keyword"
        type="button"
        class="docs-sidebar__clear"
        title="清空搜索"
        aria-label="清空搜索"
        @click="clearKeyword"
      >
        <SystemIco name="close" :size="13" />
      </button>
    </div>

    <!-- 可折叠标签胶囊筛选栏 -->
    <div v-if="tags.length" class="docs-sidebar__tags">
      <button
        type="button"
        class="docs-sidebar__tags-head"
        :aria-expanded="!tagsCollapsed"
        @click="tagsCollapsed = !tagsCollapsed"
      >
        <span class="docs-sidebar__tags-label">
          <span class="docs-sidebar__tags-caret" :class="{ 'is-open': !tagsCollapsed }">
            <SystemIco name="chevRight" :size="11" />
          </span>
          <span>标签筛选</span>
          <span class="docs-sidebar__tags-num">{{ tags.length }}</span>
        </span>
        <span v-if="tagsCollapsed && activeTag" class="docs-sidebar__tags-picked">
          #{{ activeTag }}
        </span>
      </button>

      <div v-if="!tagsCollapsed" class="docs-sidebar__tags-body">
        <button
          v-for="tag in tags"
          :key="tag.name"
          type="button"
          class="docs-sidebar__tag-pill"
          :class="{ 'is-active': activeTag === tag.name }"
          @click="emit('select-tag', tag.name)"
        >
          <span>{{ tag.name }}</span>
          <span class="docs-sidebar__tag-count">{{ tag.count }}</span>
        </button>
      </div>
    </div>

    <!-- 当前筛选提示条 -->
    <div v-if="hasActiveFilter" class="docs-sidebar__filter-status">
      <span>匹配 {{ total }} 篇文档</span>
      <button type="button" class="docs-sidebar__reset-link" @click="emit('reset-filters')">
        重置筛选
      </button>
    </div>

    <!-- 分类与文档树 -->
    <div ref="treeScrollRef" class="docs-sidebar__tree">
      <div v-if="loading && !hasItems" class="docs-sidebar__skeleton">
        <div v-for="idx in 6" :key="idx" class="docs-sidebar__skeleton-line"></div>
      </div>

      <div v-else-if="!loading && !hasItems && hasActiveFilter" class="docs-sidebar__empty">
        <div class="docs-sidebar__empty-title">没有找到匹配的文档</div>
        <div class="docs-sidebar__empty-sub">换个关键词，或清除当前标签筛选试试</div>
        <button type="button" class="docs-sidebar__empty-btn" @click="emit('reset-filters')">
          重置筛选
        </button>
      </div>

      <div v-else-if="!loading && !hasItems" class="docs-sidebar__empty">
        <div class="docs-sidebar__empty-title">暂无公开文档</div>
        <div class="docs-sidebar__empty-sub">文档馆正在整理中</div>
      </div>

      <template v-else>
        <DocsTreeNode
          v-for="category in categories"
          :key="category.id"
          :node="category"
          :expanded-ids="expandedIds"
          :active-doc-id="activeDocId"
          @toggle-category="emit('toggle-category', $event)"
          @select-doc="emit('select-doc', $event)"
        />

        <!-- 未分类分组：仅在存在未分类文档时渲染 -->
        <div v-if="uncategorizedDocs.length" class="docs-sidebar__uncategorized">
          <div class="docs-sidebar__uncategorized-head">
            <span>未分类文档</span>
            <span class="docs-sidebar__uncategorized-count">{{ uncategorizedDocs.length }}</span>
          </div>
          <button
            v-for="doc in uncategorizedDocs"
            :key="doc.id"
            type="button"
            class="docs-sidebar__flat-doc"
            :class="{ 'is-active': doc.id === activeDocId }"
            :data-doc-id="doc.id"
            :title="doc.title"
            @click="emit('select-doc', doc)"
          >
            <span class="docs-sidebar__flat-dot" aria-hidden="true"></span>
            <span class="docs-sidebar__flat-title">{{ doc.title }}</span>
            <span v-if="doc.isPin === 1" class="docs-sidebar__flat-pin" title="置顶文档">置顶</span>
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import type {
  PublicDocCategoryNode,
  PublicDocSummary,
  PublicDocTagStat,
} from "@/types/api/public-doc";
import DocsTreeNode from "./DocsTreeNode.vue";

defineOptions({ name: "DocsSidebar" });

const props = withDefaults(
  defineProps<{
    categories: PublicDocCategoryNode[];
    uncategorizedDocs: PublicDocSummary[];
    tags: PublicDocTagStat[];
    total: number;
    loading: boolean;
    keyword: string;
    activeTag: string;
    activeDocId: number | null;
    expandedIds: Set<number>;
    inDrawer?: boolean;
  }>(),
  {
    inDrawer: false,
  }
);

const emit = defineEmits<{
  "update:keyword": [value: string];
  search: [];
  "select-tag": [tag: string];
  "reset-filters": [];
  "toggle-category": [categoryId: number];
  "select-doc": [doc: PublicDocSummary];
  collapse: [];
}>();

const tagsCollapsed = ref(false);
const treeScrollRef = ref<HTMLElement | null>(null);

const hasActiveFilter = computed(() => Boolean(props.keyword.trim() || props.activeTag));
const hasItems = computed(() => props.categories.length > 0 || props.uncategorizedDocs.length > 0);

function handleKeywordInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  emit("update:keyword", target.value);
}

function clearKeyword(): void {
  emit("update:keyword", "");
  emit("search");
}

function scrollActiveIntoView(): void {
  const docId = props.activeDocId;
  if (!docId || !treeScrollRef.value || treeScrollRef.value.offsetParent === null) {
    return;
  }
  const el = treeScrollRef.value.querySelector<HTMLElement>(`[data-doc-id="${docId}"]`);
  el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

watch(
  [() => props.activeDocId, () => props.categories, () => props.uncategorizedDocs],
  async () => {
    await nextTick();
    scrollActiveIntoView();
  }
);
</script>

<style scoped lang="scss">
.docs-sidebar {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 104px);
  padding: 16px 14px;
  background: var(--docs-surface);
  border: 2px solid var(--ai-border);
  border-radius: 22px;
  box-shadow: 0 8px 24px rgba(110, 80, 40, 0.06);
  transition:
    background 0.3s ease,
    border-color 0.3s ease;
}

.docs-sidebar--drawer {
  height: 100%;
  max-height: none;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.docs-sidebar__header {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: 1.5px dashed var(--ai-border);
}

.docs-sidebar__title {
  font-size: 13px;
  font-weight: 900;
  color: var(--ai-text);
  letter-spacing: 0.04em;
}

.docs-sidebar__collapse-btn {
  display: inline-flex;
  gap: 3px;
  align-items: center;
  padding: 3px 9px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--ai-text-2);
  cursor: pointer;
  background: var(--docs-surface-soft);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
  transition:
    color 0.16s ease,
    border-color 0.16s ease,
    background 0.16s ease,
    transform 0.16s ease;

  &:hover {
    color: var(--ai-primary-active);
    background: var(--ai-btn-face);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(1px);
  }
}

.docs-sidebar__search {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
}

.docs-sidebar__search-ico {
  position: absolute;
  left: 12px;
  display: inline-flex;
  color: var(--ai-text-2);
  pointer-events: none;
}

.docs-sidebar__input {
  width: 100%;
  height: 38px;
  padding: 0 32px 0 34px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--ai-text);
  outline: none;
  background: var(--docs-surface-soft);
  border: 2px solid var(--ai-border);
  border-radius: 14px;
  transition:
    border-color 0.2s ease,
    background 0.2s ease;

  &::placeholder {
    color: var(--ai-text-3);
  }

  &:focus {
    background: var(--docs-surface);
    border-color: var(--ai-primary);
  }
}

.docs-sidebar__clear {
  position: absolute;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  color: var(--ai-text-2);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 50%;

  &:hover {
    color: var(--ai-text);
    background: var(--docs-hover-bg);
  }
}

.docs-sidebar__tags {
  flex-shrink: 0;
  padding-bottom: 10px;
  margin-top: 12px;
  border-bottom: 1.5px dashed var(--ai-border);
}

.docs-sidebar__tags-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 4px 2px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
  cursor: pointer;
  background: transparent;
  border: 0;

  &:hover {
    color: var(--ai-text);
  }
}

.docs-sidebar__tags-label {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}

.docs-sidebar__tags-caret {
  display: inline-flex;
  transition: transform 0.18s ease;

  &.is-open {
    transform: rotate(90deg);
  }
}

.docs-sidebar__tags-num {
  padding: 0 6px;
  font-size: 11px;
  background: var(--docs-surface-soft);
  border: 1px solid var(--ai-border);
  border-radius: 999px;
}

.docs-sidebar__tags-picked {
  max-width: 110px;
  padding: 1px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
  color: var(--ai-primary-active);
  white-space: nowrap;
  background: var(--docs-active-bg);
  border-radius: 999px;
}

.docs-sidebar__tags-body {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 112px;
  padding-right: 2px;
  margin-top: 8px;
  overflow-y: auto;
}

.docs-sidebar__tag-pill {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 3px 10px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
  cursor: pointer;
  background: var(--docs-surface-soft);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;

  &:hover {
    color: var(--ai-text);
    border-color: var(--ai-primary);
  }

  &.is-active {
    color: #fff;
    background: var(--ai-primary-active);
    border-color: var(--ai-primary-active);

    .docs-sidebar__tag-count {
      color: #fff;
      background: rgba(255, 255, 255, 0.22);
    }
  }
}

.docs-sidebar__tag-count {
  padding: 0 5px;
  font-size: 10px;
  font-weight: 800;
  color: var(--ai-text-2);
  background: rgba(0, 0, 0, 0.05);
  border-radius: 999px;
}

.docs-sidebar__filter-status {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  margin-top: 10px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
  background: var(--docs-surface-soft);
  border-radius: 10px;
}

.docs-sidebar__reset-link {
  padding: 0;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-primary-active);
  cursor: pointer;
  background: transparent;
  border: 0;

  &:hover {
    text-decoration: underline;
  }
}

.docs-sidebar__tree {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-height: 0;
  padding-right: 2px;
  margin-top: 12px;
  overflow-y: auto;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: var(--ai-border);
    border-radius: 999px;
  }
}

.docs-sidebar__skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 6px 4px;
}

.docs-sidebar__skeleton-line {
  height: 28px;
  background: var(--docs-surface-soft);
  border-radius: 10px;
  animation: docs-pulse 1.4s ease-in-out infinite;

  &:nth-child(2n) {
    width: 82%;
  }
  &:nth-child(3n) {
    width: 68%;
  }
}

@keyframes docs-pulse {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}

.docs-sidebar__empty {
  padding: 28px 12px;
  text-align: center;
}

.docs-sidebar__empty-title {
  font-size: 14px;
  font-weight: 800;
  color: var(--ai-text);
}

.docs-sidebar__empty-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--ai-text-2);
}

.docs-sidebar__empty-btn {
  padding: 7px 16px;
  margin-top: 14px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  transition:
    border-color 0.18s ease,
    color 0.18s ease;

  &:hover {
    color: var(--ai-primary-active);
    border-color: var(--ai-primary);
  }
}

.docs-sidebar__uncategorized {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: 10px;
  margin-top: 8px;
  border-top: 1.5px dashed var(--ai-border);
}

.docs-sidebar__uncategorized-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 10px 6px;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.docs-sidebar__uncategorized-count {
  padding: 0 7px;
  font-size: 11px;
  background: var(--docs-surface-soft);
  border: 1px solid var(--ai-border);
  border-radius: 999px;
}

.docs-sidebar__flat-doc {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 7px 10px 7px 14px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--ai-text-2);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 1.5px solid transparent;
  border-radius: 12px;
  transition:
    background 0.16s ease,
    color 0.16s ease,
    border-color 0.16s ease;

  &:hover {
    color: var(--ai-text);
    background: var(--docs-hover-bg);
  }

  &.is-active {
    font-weight: 800;
    color: var(--ai-primary-active);
    background: var(--docs-active-bg);
    border-color: color-mix(in srgb, var(--ai-primary) 42%, transparent);

    .docs-sidebar__flat-dot {
      background: var(--ai-primary-active);
      transform: scale(1.2);
    }
  }
}

.docs-sidebar__flat-dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  background: var(--ai-text-3);
  border-radius: 50%;
}

.docs-sidebar__flat-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.docs-sidebar__flat-pin {
  flex-shrink: 0;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 800;
  line-height: 1.5;
  color: #b7791f;
  background: rgba(247, 205, 103, 0.28);
  border: 1px solid rgba(227, 160, 8, 0.45);
  border-radius: 999px;
}

.docs-page--night .docs-sidebar {
  box-shadow: 0 10px 28px rgba(4, 8, 22, 0.35);
}

.docs-page--night .docs-sidebar__tag-pill.is-active {
  color: #101935;
  background: var(--ai-primary);
  border-color: var(--ai-primary);

  .docs-sidebar__tag-count {
    color: #101935;
    background: rgba(16, 25, 53, 0.16);
  }
}

.docs-page--night .docs-sidebar__flat-doc.is-active {
  color: #fffdec;
  border-color: rgba(165, 180, 252, 0.45);

  .docs-sidebar__flat-dot {
    background: var(--ai-primary);
  }
}

.docs-page--night .docs-sidebar__flat-pin {
  color: #ffd85e;
  background: rgba(255, 216, 94, 0.16);
  border-color: rgba(255, 216, 94, 0.35);
}
</style>
