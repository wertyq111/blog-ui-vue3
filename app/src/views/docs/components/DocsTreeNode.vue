<!-- 公开开发文档递归分类树节点 -->
<template>
  <div class="docs-tree-node">
    <button
      type="button"
      class="docs-tree-node__cat"
      :style="{ paddingLeft: 10 + depth * 14 + 'px' }"
      :title="node.description || node.name"
      :aria-expanded="isExpanded"
      @click="emit('toggle-category', node.id)"
    >
      <span class="docs-tree-node__caret" :class="{ 'is-open': isExpanded }">
        <SystemIco name="chevRight" :size="12" />
      </span>

      <span class="docs-tree-node__icon" aria-hidden="true">
        <AnimalItemIcon v-if="hasItemIcon" :item="node.icon" :size="16" />
        <svg
          v-else
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      </span>

      <span class="docs-tree-node__cat-name">{{ node.name }}</span>
      <span class="docs-tree-node__count">{{ docCount }}</span>
    </button>

    <div v-if="isExpanded" class="docs-tree-node__children">
      <button
        v-for="doc in node.docs"
        :key="doc.id"
        type="button"
        class="docs-tree-node__doc"
        :class="{ 'is-active': doc.id === activeDocId }"
        :style="{ paddingLeft: 28 + depth * 14 + 'px' }"
        :data-doc-id="doc.id"
        :title="doc.title"
        @click="emit('select-doc', doc)"
      >
        <span class="docs-tree-node__doc-dot" aria-hidden="true"></span>
        <span class="docs-tree-node__doc-title">{{ doc.title }}</span>
        <span v-if="doc.isPin === 1" class="docs-tree-node__pin" title="置顶文档">置顶</span>
      </button>

      <DocsTreeNode
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :depth="depth + 1"
        :expanded-ids="expandedIds"
        :active-doc-id="activeDocId"
        @toggle-category="emit('toggle-category', $event)"
        @select-doc="emit('select-doc', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AnimalItemIcon from "@/components/AnimalItemIcon/index.vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import { parseItemId } from "@/utils/animalItemIcon";
import type { PublicDocCategoryNode, PublicDocSummary } from "@/types/api/public-doc";
import { countCategoryDocs } from "../tree-utils";

defineOptions({ name: "DocsTreeNode" });

const props = withDefaults(
  defineProps<{
    node: PublicDocCategoryNode;
    depth?: number;
    expandedIds: Set<number>;
    activeDocId: number | null;
  }>(),
  {
    depth: 0,
  }
);

const emit = defineEmits<{
  "toggle-category": [categoryId: number];
  "select-doc": [doc: PublicDocSummary];
}>();

const isExpanded = computed(() => props.expandedIds.has(props.node.id));
const hasItemIcon = computed(() => parseItemId(props.node.icon) !== null);
const docCount = computed(() => countCategoryDocs(props.node));
</script>

<style scoped lang="scss">
.docs-tree-node__cat {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 7px 10px 7px 10px;
  gap: 7px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  color: var(--ai-text);
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: 12px;
  cursor: pointer;
  transition:
    background 0.16s ease,
    color 0.16s ease;

  &:hover {
    background: var(--docs-hover-bg);
  }
}

.docs-tree-node__caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--ai-text-2);
  flex-shrink: 0;
  transition: transform 0.18s ease;

  &.is-open {
    transform: rotate(90deg);
  }
}

.docs-tree-node__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ai-primary-active);
  flex-shrink: 0;
}

.docs-tree-node__cat-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.docs-tree-node__count {
  padding: 1px 7px;
  font-size: 11px;
  font-weight: 800;
  color: var(--ai-text-2);
  background: var(--docs-surface-soft);
  border: 1px solid var(--ai-border);
  border-radius: 999px;
  flex-shrink: 0;
}

.docs-tree-node__children {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 2px;
}

.docs-tree-node__doc {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 7px 10px 7px 28px;
  gap: 8px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--ai-text-2);
  text-align: left;
  background: transparent;
  border: 1.5px solid transparent;
  border-radius: 12px;
  cursor: pointer;
  transition:
    background 0.16s ease,
    color 0.16s ease,
    border-color 0.16s ease;

  &:hover {
    background: var(--docs-hover-bg);
    color: var(--ai-text);
  }

  &.is-active {
    font-weight: 800;
    color: var(--ai-primary-active);
    background: var(--docs-active-bg);
    border-color: color-mix(in srgb, var(--ai-primary) 42%, transparent);

    .docs-tree-node__doc-dot {
      background: var(--ai-primary-active);
      transform: scale(1.2);
    }
  }
}

.docs-tree-node__doc-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ai-text-3);
  flex-shrink: 0;
  transition:
    background 0.16s ease,
    transform 0.16s ease;
}

.docs-tree-node__doc-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.docs-tree-node__pin {
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 800;
  line-height: 1.5;
  color: #b7791f;
  background: rgba(247, 205, 103, 0.28);
  border: 1px solid rgba(227, 160, 8, 0.45);
  border-radius: 999px;
  flex-shrink: 0;
}

.docs-page--night .docs-tree-node__doc.is-active {
  color: #fffdec;
  border-color: rgba(165, 180, 252, 0.45);

  .docs-tree-node__doc-dot {
    background: var(--ai-primary);
  }
}

.docs-page--night .docs-tree-node__pin {
  color: #ffd85e;
  background: rgba(255, 216, 94, 0.16);
  border-color: rgba(255, 216, 94, 0.35);
}
</style>
