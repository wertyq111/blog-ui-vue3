<!-- 公开开发文档正文阅读卡片 -->
<template>
  <article class="docs-article">
    <!-- 初次加载骨架 -->
    <div v-if="loading && !doc" class="docs-article__card docs-article__skeleton">
      <div class="docs-article__sk-crumb"></div>
      <div class="docs-article__sk-title"></div>
      <div class="docs-article__sk-meta"></div>
      <div class="docs-article__sk-body">
        <div v-for="idx in 7" :key="idx" class="docs-article__sk-line"></div>
      </div>
    </div>

    <!-- 404 / 未公开态 -->
    <div v-else-if="notFound" class="docs-article__card docs-article__state">
      <div class="docs-article__state-badge" aria-hidden="true">404</div>
      <h1 class="docs-article__state-title">该文档不存在或未公开</h1>
      <p class="docs-article__state-desc">
        这篇开发文档可能已设为私密、所属分类已停用，或链接地址有误。你可以从左侧目录继续浏览其他公开文档。
      </p>
      <div class="docs-article__state-actions">
        <button
          v-if="firstDocId"
          type="button"
          class="docs-article__btn docs-article__btn--primary"
          @click="emit('select-doc', firstDocId)"
        >
          查看第一篇公开文档
        </button>
        <router-link class="docs-article__btn" to="/">返回首页</router-link>
      </div>
    </div>

    <!-- 全站暂无公开文档引导态 -->
    <div v-else-if="siteEmpty" class="docs-article__card docs-article__state">
      <div class="docs-article__state-badge" aria-hidden="true">DOCS</div>
      <h1 class="docs-article__state-title">小岛文档馆还在整理中</h1>
      <p class="docs-article__state-desc">
        当前还没有对外公开的开发文档。稍后再来逛逛，或者在后台工作文档中将精选内容设为公开。
      </p>
      <div class="docs-article__state-actions">
        <router-link
          v-if="loggedIn"
          class="docs-article__btn docs-article__btn--primary"
          to="/develop/work-doc"
        >
          前往工作文档设置公开
        </router-link>
        <router-link class="docs-article__btn" to="/">返回首页</router-link>
      </div>
    </div>

    <!-- 文档正文 -->
    <div v-else-if="doc" class="docs-article__card" :class="{ 'is-fetching': loading }">
      <header class="docs-article__header">
        <nav class="docs-article__breadcrumb" aria-label="文档路径">
          <span class="docs-article__crumb">开发文档</span>
          <template v-if="doc.categoryPath && doc.categoryPath.length">
            <template v-for="item in doc.categoryPath" :key="item.id">
              <span class="docs-article__crumb-sep" aria-hidden="true">/</span>
              <span class="docs-article__crumb">{{ item.name }}</span>
            </template>
          </template>
          <template v-else>
            <span class="docs-article__crumb-sep" aria-hidden="true">/</span>
            <span class="docs-article__crumb">未分类</span>
          </template>
        </nav>

        <div class="docs-article__title-row">
          <h1 class="docs-article__title">{{ doc.title }}</h1>
          <span v-if="doc.isPin === 1" class="docs-article__pin">置顶</span>
        </div>

        <div class="docs-article__meta">
          <span v-if="doc.templateType" class="docs-article__meta-pill">
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            <span>{{ formatTemplateType(doc.templateType) }}</span>
          </span>

          <span v-if="doc.source" class="docs-article__meta-pill">
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
            <span>{{ doc.source }}</span>
          </span>

          <span v-if="doc.updateTime" class="docs-article__meta-pill">
            <SystemIco name="clock" :size="13" />
            <span>更新于 {{ doc.updateTime }}</span>
          </span>
        </div>

        <div class="docs-article__subbar">
          <div v-if="doc.tags && doc.tags.length" class="docs-article__tags">
            <button
              v-for="tag in doc.tags"
              :key="tag"
              type="button"
              class="docs-article__tag-btn"
              :class="{ 'is-active': activeTag === tag }"
              :title="activeTag === tag ? '点击取消该标签筛选' : `按标签「${tag}」筛选`"
              @click="emit('select-tag', tag)"
            >
              <AnimalTag :type="activeTag === tag ? 'primary' : 'info'"># {{ tag }}</AnimalTag>
            </button>
          </div>

          <div class="docs-article__actions">
            <button
              type="button"
              class="docs-article__act-btn"
              title="复制分享链接"
              @click="handleCopyLink"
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
              >
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <span>复制链接</span>
            </button>

            <button
              type="button"
              class="docs-article__act-btn"
              title="下载带样式 HTML"
              :disabled="exporting"
              @click="handleDownloadHtml"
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
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>导出 HTML</span>
            </button>

            <button
              type="button"
              class="docs-article__act-btn"
              title="打印或另存为 PDF"
              :disabled="exporting"
              @click="handlePrint"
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
              >
                <polyline points="6 9 6 2 18 2 18 9" />
                <path
                  d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"
                />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              <span>打印 / PDF</span>
            </button>

            <button
              type="button"
              class="docs-article__act-btn"
              :class="{ 'is-active': fullscreen }"
              :title="fullscreen ? '退出全屏（按 Esc）' : '全屏阅读文档'"
              :aria-pressed="fullscreen"
              @click="emit('toggle-fullscreen')"
            >
              <svg
                v-if="fullscreen"
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
              </svg>
              <svg
                v-else
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
              </svg>
              <span>{{ fullscreen ? "退出全屏" : "全屏" }}</span>
            </button>
          </div>
        </div>
      </header>

      <div class="docs-article__body">
        <AnimalMarkdown
          :key="editorId"
          :model-value="doc.content"
          :theme="markdownTheme"
          :editor-id="editorId"
          preview-only
          height="auto"
          @catalog-change="emit('catalog-change', $event)"
        />
      </div>

      <footer v-if="prevDoc || nextDoc" class="docs-article__pager">
        <button
          v-if="prevDoc"
          type="button"
          class="docs-article__pager-card docs-article__pager-card--prev"
          @click="emit('select-doc', prevDoc.id)"
        >
          <span class="docs-article__pager-dir">← 上一篇</span>
          <span class="docs-article__pager-title">{{ prevDoc.title }}</span>
        </button>
        <div v-else class="docs-article__pager-spacer"></div>

        <button
          v-if="nextDoc"
          type="button"
          class="docs-article__pager-card docs-article__pager-card--next"
          @click="emit('select-doc', nextDoc.id)"
        >
          <span class="docs-article__pager-dir">下一篇 →</span>
          <span class="docs-article__pager-title">{{ nextDoc.title }}</span>
        </button>
      </footer>
    </div>

    <div v-else class="docs-article__card docs-article__state">
      <div class="docs-article__state-badge" aria-hidden="true">DOCS</div>
      <h1 class="docs-article__state-title">请选择一篇开发文档</h1>
      <p class="docs-article__state-desc">从左侧目录中选择任意一篇公开文档开始阅读。</p>
    </div>

    <iframe
      v-if="previewUrl"
      ref="previewFrameRef"
      :src="previewUrl"
      class="docs-article__print-frame"
      title="文档打印"
      @load="onExportFrameLoad"
    ></iframe>
  </article>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import type { HeadList } from "md-editor-v3";
import AnimalMarkdown from "@/components/AnimalMarkdown/index.vue";
import AnimalTag from "@/components/AnimalTag/index.vue";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import PublicDocAPI from "@/api/public-doc";
import type { PublicDocDetail, PublicDocSummary } from "@/types/api/public-doc";
import { useStyledHtmlPreview } from "@/composables/useStyledHtmlPreview";
import { downloadFile } from "@/utils/download";
import { message } from "@/utils/feedback";

defineOptions({ name: "DocsArticle" });

const props = withDefaults(
  defineProps<{
    doc: PublicDocDetail | null;
    loading: boolean;
    notFound: boolean;
    siteEmpty: boolean;
    loggedIn: boolean;
    firstDocId: number | null;
    prevDoc: PublicDocSummary | null;
    nextDoc: PublicDocSummary | null;
    activeTag: string;
    editorId: string;
    markdownTheme: "light" | "dark";
    fullscreen?: boolean;
  }>(),
  {
    fullscreen: false,
  }
);

const emit = defineEmits<{
  "select-doc": [docId: number];
  "select-tag": [tag: string];
  "catalog-change": [list: HeadList[]];
  "toggle-fullscreen": [];
}>();

const TEMPLATE_LABELS: Record<string, string> = {
  custom: "自定义",
  troubleshooting: "故障排查",
  design: "方案设计",
  knowledge: "知识点",
};

function formatTemplateType(value: string): string {
  return TEMPLATE_LABELS[value] || value;
}

const {
  previewUrl,
  previewFrameRef,
  render: renderExport,
  print: printFrame,
  revoke: revokeExport,
} = useStyledHtmlPreview();

const exporting = ref(false);
let pendingPrint = false;

function buildExportBaseName(): string {
  const withoutControl = Array.from(props.doc?.title || "", (ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127 ? " " : ch;
  }).join("");
  const cleaned = withoutControl
    .replace(/(?:[\s_]*[\\/:*?"<>|]+[\s_]*)+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^[.\s_]+|[.\s_]+$/g, "");
  const now = new Date();
  const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  return `${cleaned || "开发文档"}_${dateStamp}`;
}

async function fetchExportBlob(): Promise<Blob> {
  const id = props.doc?.id;
  if (!id) {
    throw new Error("文档不存在");
  }
  const response = await PublicDocAPI.exportHtml(id);
  return new Blob([response.data], { type: "text/html;charset=utf-8" });
}

function copyTextFallback(text: string): boolean {
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.position = "fixed";
  textArea.style.top = "0";
  textArea.style.left = "0";
  textArea.style.opacity = "0";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textArea);
  }
}

async function handleCopyLink(): Promise<void> {
  if (!props.doc?.id) {
    return;
  }
  const shareUrl = `${window.location.origin}${window.location.pathname}#/docs/${props.doc.id}`;

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      message.success("分享链接已复制");
      return;
    } catch {
      // 降级到传统选区复制
    }
  }

  if (copyTextFallback(shareUrl)) {
    message.success("分享链接已复制");
  } else {
    message.error("复制失败");
  }
}

async function handleDownloadHtml(): Promise<void> {
  if (!props.doc?.id) {
    return;
  }
  exporting.value = true;
  try {
    const response = await PublicDocAPI.exportHtml(props.doc.id);
    downloadFile(response, `${buildExportBaseName()}.html`);
  } catch {
    message.error("导出失败");
  } finally {
    exporting.value = false;
  }
}

async function handlePrint(): Promise<void> {
  if (!props.doc?.id) {
    return;
  }
  exporting.value = true;
  try {
    pendingPrint = true;
    await renderExport(fetchExportBlob);
  } catch {
    pendingPrint = false;
    message.error("打印准备失败");
  } finally {
    exporting.value = false;
  }
}

function onExportFrameLoad(): void {
  if (pendingPrint && previewUrl.value) {
    pendingPrint = false;
    printFrame();
  }
}

watch(
  () => props.doc?.id,
  () => {
    pendingPrint = false;
    revokeExport();
  }
);

onUnmounted(() => {
  pendingPrint = false;
  revokeExport();
});
</script>

<style scoped lang="scss">
.docs-article {
  width: 100%;
  min-width: 0;
}

.docs-article__card {
  padding: 28px 32px 32px;
  background: var(--ai-paper);
  border: 2px solid var(--ai-border);
  border-radius: 24px;
  box-shadow: 0 10px 28px rgba(110, 80, 40, 0.06);
  transition:
    background 0.3s ease,
    border-color 0.3s ease,
    opacity 0.2s ease;

  &.is-fetching {
    opacity: 0.65;
  }
}

.docs-article__header {
  padding-bottom: 20px;
  border-bottom: 2px dashed var(--ai-border);
}

.docs-article__breadcrumb {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
}

.docs-article__crumb-sep {
  color: var(--ai-text-3);
}

.docs-article__title-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin-top: 10px;
}

.docs-article__title {
  margin: 0;
  font-size: 28px;
  font-weight: 900;
  line-height: 1.35;
  color: var(--ai-text);
  overflow-wrap: break-word;
}

.docs-article__pin {
  flex-shrink: 0;
  padding: 2px 9px;
  margin-top: 6px;
  font-size: 11px;
  font-weight: 800;
  color: #b7791f;
  background: rgba(247, 205, 103, 0.28);
  border: 1.5px solid rgba(227, 160, 8, 0.45);
  border-radius: 999px;
}

.docs-article__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.docs-article__meta-pill {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 5px 12px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
  background: var(--docs-surface-soft);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;

  svg {
    flex-shrink: 0;
    color: var(--ai-primary-active);
  }
}

.docs-article__subbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
}

.docs-article__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.docs-article__tag-btn {
  padding: 0;
  cursor: pointer;
  background: transparent;
  border: 0;
  transition: transform 0.16s ease;

  &:hover {
    transform: translateY(-1px);
  }
}

.docs-article__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
}

.docs-article__act-btn {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 6px 13px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: 0 2px 0 0 var(--ai-btn-shadow);
  transition:
    border-color 0.18s ease,
    color 0.18s ease,
    transform 0.16s ease;

  &:hover:not(:disabled) {
    color: var(--ai-primary-active);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }

  &:active:not(:disabled) {
    transform: translateY(1px);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  &.is-active {
    color: var(--ai-primary-active);
    background: var(--docs-active-bg);
    border-color: var(--ai-primary);
  }
}

.docs-article__body {
  min-width: 0;
  margin-top: 22px;
  -webkit-user-select: text;
  user-select: text;

  :deep(.md-editor-preview-wrapper) {
    padding: 0;
  }

  :deep(.md-editor-preview) {
    font-size: 15px;
    line-height: 1.8;
    overflow-wrap: break-word;
  }

  :deep(.md-editor-preview pre) {
    max-width: 100%;
    overflow-x: auto;
  }

  :deep(.md-editor-preview table) {
    display: block;
    max-width: 100%;
    overflow-x: auto;
  }

  :deep(.md-editor-preview img) {
    max-width: 100%;
    height: auto;
    border-radius: 12px;
  }
}

.docs-article__pager {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  padding-top: 22px;
  margin-top: 32px;
  border-top: 2px dashed var(--ai-border);
}

.docs-article__pager-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 18px;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  background: var(--docs-surface-soft);
  border: 2px solid var(--ai-border);
  border-radius: 16px;
  transition:
    border-color 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    border-color: var(--ai-primary);
    box-shadow: 0 6px 14px rgba(110, 80, 40, 0.08);
    transform: translateY(-2px);
  }
}

.docs-article__pager-card--next {
  align-items: flex-end;
  text-align: right;
}

.docs-article__pager-dir {
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-primary-active);
}

.docs-article__pager-title {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  font-weight: 800;
  color: var(--ai-text);
  white-space: nowrap;
}

.docs-article__state {
  padding: 56px 28px;
  text-align: center;
}

.docs-article__state-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 72px;
  height: 36px;
  padding: 0 16px;
  font-size: 14px;
  font-weight: 900;
  color: var(--ai-primary-active);
  letter-spacing: 0.12em;
  background: var(--docs-active-bg);
  border: 2px solid color-mix(in srgb, var(--ai-primary) 42%, transparent);
  border-radius: 999px;
}

.docs-article__state-title {
  margin: 18px 0 0;
  font-size: 22px;
  font-weight: 900;
  color: var(--ai-text);
}

.docs-article__state-desc {
  max-width: 440px;
  margin: 10px auto 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--ai-text-2);
}

.docs-article__state-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 24px;
}

.docs-article__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 10px 22px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 800;
  color: var(--ai-text);
  text-decoration: none;
  cursor: pointer;
  background: var(--ai-btn-face);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-btn-shadow);
  transition:
    border-color 0.18s ease,
    transform 0.16s ease;

  &:hover {
    color: var(--ai-primary-active);
    border-color: var(--ai-primary);
    transform: translateY(-1px);
  }
}

.docs-article__btn--primary {
  color: #fff;
  background: linear-gradient(180deg, #84cf4f 0%, var(--ai-success) 100%);
  border-color: var(--ai-outline);
  box-shadow: 0 3px 0 0 #5a9e1e;

  &:hover {
    color: #fff;
    border-color: var(--ai-primary);
  }
}

.docs-article__skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.docs-article__sk-crumb,
.docs-article__sk-title,
.docs-article__sk-meta,
.docs-article__sk-line {
  background: var(--docs-surface-soft);
  border-radius: 10px;
  animation: docs-article-pulse 1.4s ease-in-out infinite;
}

.docs-article__sk-crumb {
  width: 180px;
  height: 16px;
}

.docs-article__sk-title {
  width: 64%;
  height: 34px;
}

.docs-article__sk-meta {
  width: 45%;
  height: 24px;
}

.docs-article__sk-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;
}

.docs-article__sk-line {
  width: 100%;
  height: 18px;

  &:nth-child(3n) {
    width: 84%;
  }

  &:nth-child(4n) {
    width: 68%;
  }
}

@keyframes docs-article-pulse {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}

.docs-article__print-frame {
  position: absolute;
  visibility: hidden;
  width: 0;
  height: 0;
  pointer-events: none;
  border: 0;
}

.docs-page--night .docs-article__card {
  box-shadow: 0 12px 32px rgba(4, 8, 22, 0.42);
}

.docs-page--night .docs-article__pin {
  color: #ffd85e;
  background: rgba(255, 216, 94, 0.16);
  border-color: rgba(255, 216, 94, 0.35);
}

.docs-page--night .docs-article__tag-btn :deep(.ai-tag--info) {
  color: var(--ai-text-2);
  background: rgba(165, 180, 252, 0.1);
  border-color: var(--ai-border);
}

.docs-page--night .docs-article__tag-btn.is-active :deep(.ai-tag--primary) {
  color: #101935;
  background: var(--ai-primary);
  border-color: var(--ai-primary);
}

.docs-page--night .docs-article__pager-card:hover {
  box-shadow: 0 8px 20px rgba(4, 8, 22, 0.4);
}

.docs-page--night .docs-article__act-btn.is-active {
  color: #fffdec;
  background: var(--docs-active-bg);
  border-color: var(--ai-primary);
}

@media (max-width: 767px) {
  .docs-article__card {
    padding: 20px 16px 24px;
    border-radius: 18px;
  }

  .docs-article__title {
    font-size: 22px;
  }

  .docs-article__actions {
    margin-left: 0;
  }

  .docs-article__pager {
    grid-template-columns: minmax(0, 1fr);
  }

  .docs-article__pager-card--next {
    align-items: flex-start;
    text-align: left;
  }
}

.docs-page--fullscreen .docs-article__card {
  min-height: 100vh;
  padding: 28px clamp(16px, 4vw, 56px) 48px;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}
</style>
