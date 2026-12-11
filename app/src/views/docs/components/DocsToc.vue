<!-- 公开开发文档右侧章节大纲（TOC） -->
<template>
  <div class="docs-toc" :class="{ 'docs-toc--drawer': inDrawer }">
    <div v-if="!inDrawer" class="docs-toc__header">
      <span class="docs-toc__title">本页大纲</span>
      <button
        type="button"
        class="docs-toc__collapse-btn"
        title="收起本页大纲"
        aria-label="收起本页大纲"
        @click="emit('collapse')"
      >
        <span>收起</span>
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
          <polyline points="13 17 18 12 13 7" />
          <polyline points="6 17 11 12 6 7" />
        </svg>
      </button>
    </div>

    <div v-show="hasHeadings" class="docs-toc__body">
      <MdCatalog
        :key="editorId"
        :editor-id="editorId"
        :scroll-element="scrollElement"
        :theme="theme"
        :offset-top="88"
        :scroll-element-offset-top="88"
        :on-click="handleCatalogClick"
      />
    </div>

    <div v-if="!hasHeadings" class="docs-toc__empty">本文档暂无章节标题</div>
  </div>
</template>

<script setup lang="ts">
import { MdCatalog } from "md-editor-v3";

defineOptions({ name: "DocsToc" });

withDefaults(
  defineProps<{
    editorId: string;
    theme: "light" | "dark";
    hasHeadings: boolean;
    inDrawer?: boolean;
  }>(),
  {
    inDrawer: false,
  }
);

const emit = defineEmits<{
  "select-heading": [];
  collapse: [];
}>();

const scrollElement = document.documentElement;

function handleCatalogClick(): void {
  emit("select-heading");
}
</script>

<style scoped lang="scss">
.docs-toc {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 104px);
  padding: 16px 14px;
  background: var(--docs-surface);
  border: 2px solid var(--ai-border);
  border-radius: 20px;
  box-shadow: 0 8px 24px rgba(110, 80, 40, 0.05);
  transition:
    background 0.3s ease,
    border-color 0.3s ease;
}

.docs-toc--drawer {
  height: 100%;
  max-height: none;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.docs-toc__header {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  margin-bottom: 10px;
  border-bottom: 1.5px dashed var(--ai-border);
}

.docs-toc__title {
  font-size: 13px;
  font-weight: 900;
  color: var(--ai-text);
  letter-spacing: 0.04em;
}

.docs-toc__collapse-btn {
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

.docs-toc__body {
  flex: 1;
  min-height: 0;
  padding-right: 4px;
  overflow-y: auto;

  &::-webkit-scrollbar {
    width: 5px;
  }
  &::-webkit-scrollbar-thumb {
    background: var(--ai-border);
    border-radius: 999px;
  }

  :deep(.md-editor-catalog) {
    --md-theme-color: var(--ai-primary-active);
    font-size: 13px;
    line-height: 1.5;
  }

  :deep(.md-editor-catalog-indicator) {
    background-color: var(--ai-primary-active);
    border-radius: 999px;
  }

  :deep(.md-editor-catalog-link) {
    padding-top: 4px;
    padding-bottom: 4px;
  }

  :deep(.md-editor-catalog-link > span) {
    color: var(--ai-text-2);
    transition: color 0.16s ease;
  }

  :deep(.md-editor-catalog-link > span:hover) {
    color: var(--ai-text);
  }

  :deep(.md-editor-catalog-active > span) {
    font-weight: 800;
    color: var(--ai-primary-active);
  }
}

.docs-toc__empty {
  padding: 18px 8px;
  font-size: 12px;
  color: var(--ai-text-3);
  text-align: center;
}

.docs-page--night .docs-toc {
  box-shadow: 0 10px 28px rgba(4, 8, 22, 0.35);
}

.docs-page--night .docs-toc__body {
  :deep(.md-editor-catalog) {
    --md-theme-color: var(--ai-primary);
  }

  :deep(.md-editor-catalog-indicator) {
    background-color: var(--ai-primary);
  }

  :deep(.md-editor-catalog-active > span) {
    color: var(--ai-primary);
  }
}
</style>
