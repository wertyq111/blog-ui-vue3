<!-- 格式转换 -->
<template>
  <div
    class="page-card fc-page animate__animated animate__fadeIn"
    :class="{ 'fc-page--dragging': dragging }"
    @dragenter.prevent="handleDragEnter"
    @dragover.prevent
    @dragleave.prevent="handleDragLeave"
    @drop.prevent="handleDrop"
    @keydown.meta.enter.prevent="handlePrimaryAction"
    @keydown.ctrl.enter.prevent="handlePrimaryAction"
  >
    <div class="page-head">
      <div class="page-eyebrow">DEVELOP WORKSPACE</div>
      <h1 class="page-title">格式转换</h1>
      <p class="page-desc">
        支持 JSON、XML、YAML、URL Query、PHP Array
        的格式化、校验、压缩与互转，并支持通过服务端原样拉取接口响应。
      </p>
    </div>

    <!-- 统一控制栏：格式切换 + 主操作 + URL 拉取 + 动态参数 -->
    <div class="filter-bar fc-control-bar">
      <!-- 第一行：源格式 / 交换 / 目标格式 + 主动作 -->
      <div class="fc-bar-row fc-bar-row--formats">
        <div class="fc-format-flow">
          <div class="fc-seg-group">
            <span class="fc-seg-label">源格式</span>
            <div class="fc-pills" role="radiogroup" aria-label="源格式">
              <button
                v-for="meta in FORMAT_META_LIST"
                :key="`src-${meta.id}`"
                type="button"
                class="fc-pill"
                :class="{ 'is-active': sourceFormat === meta.id }"
                :aria-checked="sourceFormat === meta.id"
                role="radio"
                @click="handleSelectSource(meta.id)"
              >
                {{ meta.shortLabel }}
              </button>
            </div>
          </div>

          <div class="fc-flow-mid">
            <button
              type="button"
              class="fc-swap-btn"
              title="交换源格式与目标格式"
              @click="handleSwapFormats"
            >
              ⇄ 交换
            </button>
            <button
              type="button"
              class="fc-detect-btn"
              title="根据输入区内容自动识别格式"
              @click="handleDetectFormat"
            >
              自动识别
            </button>
          </div>

          <div class="fc-seg-group">
            <span class="fc-seg-label">目标格式</span>
            <div class="fc-pills" role="radiogroup" aria-label="目标格式">
              <button
                v-for="meta in FORMAT_META_LIST"
                :key="`dst-${meta.id}`"
                type="button"
                class="fc-pill"
                :class="{ 'is-active': targetFormat === meta.id }"
                :aria-checked="targetFormat === meta.id"
                role="radio"
                @click="handleSelectTarget(meta.id)"
              >
                {{ meta.shortLabel }}
              </button>
            </div>
          </div>

          <AnimalTag :type="isSameFormat ? 'primary' : 'success'" dot>
            {{
              isSameFormat ? "格式化 / 校验" : `${sourceMeta.shortLabel} → ${targetMeta.shortLabel}`
            }}
          </AnimalTag>
        </div>

        <div class="fc-main-actions">
          <Button type="primary" size="small" @click="handlePrimaryAction">
            {{ isSameFormat ? "格式化" : "立即转换" }}
          </Button>
          <Button
            type="default"
            size="small"
            :disabled="!targetMeta.supportsMinify"
            :title="
              targetMeta.supportsMinify
                ? '输出单行压缩格式'
                : `${targetMeta.label} 暂不支持单行压缩`
            "
            @click="handleMinifyAction"
          >
            压缩
          </Button>
          <Button
            type="default"
            size="small"
            :title="
              layoutMode === 'dual' ? '切换为单栏聚焦模式（就地格式化）' : '切换为双栏对照模式'
            "
            @click="toggleLayoutMode"
          >
            <SystemIco :name="layoutMode === 'dual' ? 'expand' : 'collapse'" :size="13" />
            {{ layoutMode === "dual" ? "单栏聚焦" : "双栏对照" }}
          </Button>
          <label
            class="fc-realtime-toggle"
            :title="
              layoutMode === 'dual'
                ? '输入停止后自动实时格式化或转换（超过 100 KB 自动暂停）'
                : '单栏模式下仅实时校验语法，不自动改写正文'
            "
          >
            <Switch v-model="realtime" size="small" />
            <span>实时转换</span>
          </label>
          <button
            type="button"
            class="fc-url-toggle-btn"
            :class="{ 'is-open': urlBarExpanded }"
            @click="urlBarExpanded = !urlBarExpanded"
          >
            <SystemIco name="search" :size="12" />
            从 URL 拉取
            <span class="fc-url-toggle-btn__caret">{{ urlBarExpanded ? "▴" : "▾" }}</span>
          </button>
        </div>
      </div>

      <!-- 第二行：方案 A「从 URL 拉取」输入行 + 上游响应元信息 -->
      <div v-if="urlBarExpanded" class="fc-url-panel">
        <div class="fc-url-row">
          <span class="fc-url-label">接口 URL</span>
          <Input
            v-model="fetchUrlInput"
            class="fc-url-input"
            size="small"
            placeholder="粘贴 http(s)://... 接口地址，回车由服务端原样拉取原始响应（不做 HTML 渲染）"
            allow-clear
            :disabled="fetchingUrl"
            @keyup.enter="handleFetchUrl"
          />
          <Button
            type="primary"
            size="small"
            :loading="fetchingUrl"
            :disabled="fetchingUrl"
            @click="handleFetchUrl"
          >
            <SystemIco name="refresh" :size="13" />
            {{ fetchingUrl ? "拉取中..." : "拉取" }}
          </Button>
        </div>

        <div v-if="fetchMeta" class="fc-url-meta">
          <AnimalTag :type="fetchStatusTagType" dot>HTTP {{ fetchMeta.statusCode }}</AnimalTag>
          <span class="fc-url-meta__item">
            Content-Type：
            <strong>{{ fetchMeta.contentType || "未声明" }}</strong>
          </span>
          <span class="fc-url-meta__item">
            体积：
            <strong>{{ formatByteSize(fetchMeta.byteLength) }}</strong>
          </span>
          <span v-if="fetchMeta.detectedFormat" class="fc-url-meta__item">
            已识别：
            <strong>{{ getFormatMeta(fetchMeta.detectedFormat).label }}</strong>
          </span>
          <span
            v-if="fetchMeta.finalUrl && fetchMeta.finalUrl !== fetchMeta.requestedUrl"
            class="fc-url-meta__url"
            :title="fetchMeta.finalUrl"
          >
            最终地址：{{ fetchMeta.finalUrl }}
          </span>
          <button
            type="button"
            class="fc-url-meta__close"
            title="收起响应信息"
            @click="fetchMeta = null"
          >
            <SystemIco name="close" :size="13" />
          </button>
        </div>

        <div v-if="fetchMeta?.isHtmlBypass" class="fc-url-bypass-tip">
          <AnimalTag type="success">原样透传</AnimalTag>
          <span>
            上游响应头声明为
            <code>{{ fetchMeta.contentType }}</code>
            ，但内容实际为
            <strong>{{ fetchMeta.detectedFormat?.toUpperCase() }}</strong>
            ，已通过服务端绕过浏览器 HTML 渲染原样获取完整数据。
          </span>
        </div>
      </div>

      <!-- 第三行：按当前格式动态露出的参数栏 -->
      <FormatOptionsBar
        v-model="formatOptions"
        :source-format="sourceFormat"
        :target-format="targetFormat"
        :disabled="fetchingUrl"
        @json-action="handleJsonAction"
        @reset-options="handleResetOptions"
      />
    </div>

    <!-- 工作区：大文本提示 / warnings / 语法错误定位条 + 双栏/单栏编辑器 -->
    <div class="list-card fc-workspace">
      <!-- 大文本 / 超长行防卡顿提示 -->
      <div v-if="showPerfBanner" class="fc-banner fc-banner--large">
        <AnimalTag type="warning" dot>
          {{ isLargeInput ? "大文本手动模式" : "大文本性能优化" }}
        </AnimalTag>
        <span class="fc-banner__text">
          <template v-if="isLargeInput">
            当前输入约 {{ formatByteSize(inputStats.bytes) }}（超过 100
            KB），已自动暂停实时防抖，请点击「{{
              isSameFormat ? "格式化" : "立即转换"
            }}」或「压缩」手动执行。
          </template>
          <template v-if="inputStats.isHugeSingleLine">
            超长单行原始报文已临时切换纯文本渲染，格式化为多行后自动恢复语法高亮与折叠。
          </template>
          <template v-if="inputWrapAutoOff || outputWrapAutoOff">
            大文本已默认关闭自动换行以保持流畅，如需折行可手动点击编辑器右上角「换行」按钮。
          </template>
        </span>
      </div>

      <!-- 警告提示条（如 JSON→XML 自动清理非法控制字符） -->
      <div v-if="warnings.length > 0" class="fc-banner fc-banner--warning">
        <AnimalTag type="warning" dot>处理提示</AnimalTag>
        <div class="fc-banner__list">
          <span v-for="(item, idx) in warnings" :key="idx" class="fc-banner__text">
            {{ item }}
          </span>
        </div>
      </div>

      <!-- 语法错误定位条（点击跳到出错行并高亮） -->
      <button
        v-if="errorInfo"
        type="button"
        class="fc-banner fc-banner--error"
        @click="handleJumpToError"
      >
        <AnimalTag type="danger" dot>语法错误</AnimalTag>
        <span v-if="errorInfo.line" class="fc-error-pos">
          第 {{ errorInfo.line }} 行
          <template v-if="errorInfo.column">，第 {{ errorInfo.column }} 列</template>
        </span>
        <span class="fc-banner__text">{{ errorInfo.message }}</span>
        <span v-if="errorInfo.line" class="fc-error-jump">点击定位出错行 ↗</span>
      </button>

      <!-- 双栏 / 单栏编辑器网格 -->
      <div class="fc-panes" :class="layoutMode === 'dual' ? 'fc-panes--dual' : 'fc-panes--single'">
        <!-- 输入栏（单栏模式下为唯一主编辑区） -->
        <section class="fc-pane">
          <header class="fc-pane__head">
            <div class="fc-pane__title-wrap">
              <AnimalTag type="primary">{{ sourceMeta.label }}</AnimalTag>
              <AnimalTag v-if="layoutMode === 'single'" :type="statusBadge.type" dot>
                {{ statusBadge.label }}
              </AnimalTag>
              <span class="fc-pane__stats">
                {{ inputStats.lines }} 行 · {{ inputStats.chars }} 字符 ·
                {{ formatByteSize(inputStats.bytes) }}
              </span>
            </div>

            <div class="fc-pane__tools">
              <button type="button" class="fc-mini-btn" @click="handleLoadSample">示例</button>
              <button type="button" class="fc-mini-btn" @click="openFilePicker">导入文件</button>
              <input
                ref="fileInputRef"
                class="fc-file-input"
                type="file"
                accept=".json,.xml,.yaml,.yml,.php,.txt,.query"
                @change="handleFileChange"
              />
              <button
                type="button"
                class="fc-mini-btn"
                :disabled="!canFoldInput"
                :title="
                  sourceFormat === 'query'
                    ? 'URL Query 格式暂不支持代码折叠'
                    : inputStats.isHugeSingleLine
                      ? '超长单行暂不支持代码折叠，请先点击「格式化」展开为多行'
                      : '一键折叠代码块（优先保留顶层容器，再点可收起顶层）'
                "
                @click="handleFoldPane('input')"
              >
                折叠
              </button>
              <button
                type="button"
                class="fc-mini-btn"
                :disabled="!canFoldInput"
                :title="
                  sourceFormat === 'query'
                    ? 'URL Query 格式暂不支持代码折叠'
                    : inputStats.isHugeSingleLine
                      ? '超长单行暂不支持代码折叠'
                      : '一键展开全部折叠块'
                "
                @click="handleUnfoldPane('input')"
              >
                展开
              </button>
              <button
                type="button"
                class="fc-mini-btn"
                :class="{ 'is-active': inputWrap }"
                title="切换输入区自动换行"
                @click="handleToggleWrap('input')"
              >
                换行
              </button>
              <template v-if="layoutMode === 'single'">
                <button
                  type="button"
                  class="fc-mini-btn"
                  :disabled="!inputText"
                  @click="handleCopyText(inputText)"
                >
                  复制
                </button>
                <button
                  type="button"
                  class="fc-mini-btn"
                  :disabled="!inputText"
                  @click="handleDownloadText(inputText, sourceFormat)"
                >
                  下载
                </button>
              </template>
              <button
                type="button"
                class="fc-mini-btn fc-mini-btn--danger"
                :disabled="!inputText && !outputText"
                @click="handleClearAll"
              >
                清空
              </button>
            </div>
          </header>

          <div class="fc-pane__body">
            <FormatCodePane
              ref="inputPaneRef"
              v-model="inputText"
              :format="sourceFormat"
              :error-line="errorInfo?.line ?? null"
              :line-wrapping="inputWrap"
              :indent-unit="editorIndentUnit"
              :indent-with-tabs="formatOptions.indent === 'tab'"
              :placeholder="inputPlaceholder"
            />
          </div>
        </section>

        <!-- 输出栏（双栏模式可见） -->
        <section v-if="layoutMode === 'dual'" class="fc-pane">
          <header class="fc-pane__head">
            <div class="fc-pane__title-wrap">
              <AnimalTag type="success">{{ targetMeta.label }}</AnimalTag>
              <AnimalTag :type="statusBadge.type" dot>{{ statusBadge.label }}</AnimalTag>
              <span v-if="outputText" class="fc-pane__stats">
                {{ outputStats.lines }} 行 · {{ outputStats.chars }} 字符 ·
                {{ formatByteSize(outputStats.bytes) }}
              </span>
            </div>

            <div class="fc-pane__tools">
              <button
                type="button"
                class="fc-mini-btn"
                :disabled="!outputText"
                title="将右侧结果回填到左侧输入区，并将源格式切换为目标格式"
                @click="handleApplyOutputToInput"
              >
                应用到左侧
              </button>
              <button
                type="button"
                class="fc-mini-btn"
                :disabled="!canFoldOutput"
                :title="
                  targetFormat === 'query'
                    ? 'URL Query 格式暂不支持代码折叠'
                    : outputStats.isHugeSingleLine
                      ? '超长单行暂不支持代码折叠'
                      : '一键折叠代码块（优先保留顶层容器，再点可收起顶层）'
                "
                @click="handleFoldPane('output')"
              >
                折叠
              </button>
              <button
                type="button"
                class="fc-mini-btn"
                :disabled="!canFoldOutput"
                :title="
                  targetFormat === 'query'
                    ? 'URL Query 格式暂不支持代码折叠'
                    : outputStats.isHugeSingleLine
                      ? '超长单行暂不支持代码折叠'
                      : '一键展开全部折叠块'
                "
                @click="handleUnfoldPane('output')"
              >
                展开
              </button>
              <button
                type="button"
                class="fc-mini-btn"
                :class="{ 'is-active': outputWrap }"
                title="切换输出区自动换行"
                @click="handleToggleWrap('output')"
              >
                换行
              </button>
              <button
                type="button"
                class="fc-mini-btn fc-mini-btn--primary"
                :disabled="!outputText"
                @click="handleCopyText(outputText)"
              >
                复制
              </button>
              <button
                type="button"
                class="fc-mini-btn"
                :disabled="!outputText"
                @click="handleDownloadText(outputText, targetFormat)"
              >
                下载
              </button>
            </div>
          </header>

          <div class="fc-pane__body">
            <FormatCodePane
              ref="outputPaneRef"
              :model-value="outputText"
              :format="targetFormat"
              :read-only="true"
              :line-wrapping="outputWrap"
              :indent-unit="editorIndentUnit"
              :indent-with-tabs="formatOptions.indent === 'tab'"
              placeholder="格式化或转换后的结果将在这里展示…"
            />
          </div>
        </section>
      </div>

      <!-- 拖拽文件导入提示遮罩（不使用 backdrop-filter） -->
      <div v-if="dragging" class="fc-drop-overlay">
        <div class="fc-drop-overlay__card">
          <div class="fc-drop-overlay__title">松开即可导入文本文件</div>
          <div class="fc-drop-overlay__sub">支持 .json / .xml / .yaml / .yml / .php / .txt</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useClipboard, useDebounceFn } from "@vueuse/core";
import { Button, Input, Switch } from "animal-island-vue";

import FormatConvertAPI from "@/api/develop/format-convert";
import SystemIco from "@/components/AdminPage/SystemIco.vue";
import AnimalTag, { type AnimalTagType } from "@/components/AnimalTag/index.vue";
import { buildDatedFileName, downloadBlob } from "@/utils/download";
import { message } from "@/utils/feedback";
import {
  DEFAULT_FORMAT_OPTIONS,
  FORMAT_META_LIST,
  chineseToUnicode,
  detectFormat,
  escapeJsonString,
  getFormatMeta,
  runConvert,
  runFormat,
  runMinify,
  unescapeJsonString,
  unicodeToChinese,
  type FormatErrorInfo,
  type FormatId,
  type FormatOptions,
  type FormatRunResult,
} from "@/utils/formatConvert";
import FormatCodePane from "./components/FormatCodePane.vue";
import FormatOptionsBar, { type JsonQuickAction } from "./components/FormatOptionsBar.vue";

// eslint-disable-next-line vue/component-definition-name-casing
defineOptions({ name: "develop-format-convert" });

type LayoutMode = "dual" | "single";
type RunStatus = "idle" | "valid" | "converted" | "minified" | "error" | "large-manual";

interface StoredPreferences {
  sourceFormat: FormatId;
  targetFormat: FormatId;
  layoutMode: LayoutMode;
  realtime: boolean;
  urlBarExpanded: boolean;
  options: FormatOptions;
}

interface FetchMetaInfo {
  requestedUrl: string;
  finalUrl: string;
  statusCode: number;
  contentType: string;
  byteLength: number;
  detectedFormat: FormatId | null;
  isHtmlBypass: boolean;
}

interface TextStats {
  lines: number;
  chars: number;
  bytes: number;
  hasUltraLongLine: boolean;
  isHugeSingleLine: boolean;
}

const PREFS_STORAGE_KEY = "develop_format_convert_prefs_v1";
const LARGE_TEXT_THRESHOLD = 100 * 1024;
const HUGE_SINGLE_LINE_THRESHOLD = 50 * 1024;
const ULTRA_LONG_LINE_THRESHOLD = 4000;
const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
const VALID_FORMAT_IDS = new Set<FormatId>(["json", "xml", "yaml", "query", "php"]);

function isValidFormatId(val: unknown): val is FormatId {
  return typeof val === "string" && VALID_FORMAT_IDS.has(val as FormatId);
}

function loadPreferences(): StoredPreferences {
  const defaults: StoredPreferences = {
    sourceFormat: "json",
    targetFormat: "json",
    layoutMode: "dual",
    realtime: true,
    urlBarExpanded: true,
    options: { ...DEFAULT_FORMAT_OPTIONS },
  };
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    const rawOpt = (parsed.options ?? {}) as Partial<FormatOptions>;
    return {
      sourceFormat: isValidFormatId(parsed.sourceFormat)
        ? parsed.sourceFormat
        : defaults.sourceFormat,
      targetFormat: isValidFormatId(parsed.targetFormat)
        ? parsed.targetFormat
        : defaults.targetFormat,
      layoutMode: parsed.layoutMode === "single" ? "single" : "dual",
      realtime: typeof parsed.realtime === "boolean" ? parsed.realtime : defaults.realtime,
      urlBarExpanded:
        typeof parsed.urlBarExpanded === "boolean"
          ? parsed.urlBarExpanded
          : defaults.urlBarExpanded,
      options: {
        indent:
          rawOpt.indent === "2" || rawOpt.indent === "4" || rawOpt.indent === "tab"
            ? rawOpt.indent
            : DEFAULT_FORMAT_OPTIONS.indent,
        jsonSortKeys:
          typeof rawOpt.jsonSortKeys === "boolean"
            ? rawOpt.jsonSortKeys
            : DEFAULT_FORMAT_OPTIONS.jsonSortKeys,
        jsonEscapeUnicode:
          typeof rawOpt.jsonEscapeUnicode === "boolean"
            ? rawOpt.jsonEscapeUnicode
            : DEFAULT_FORMAT_OPTIONS.jsonEscapeUnicode,
        xmlRootName:
          typeof rawOpt.xmlRootName === "string"
            ? rawOpt.xmlRootName
            : DEFAULT_FORMAT_OPTIONS.xmlRootName,
        xmlItemName:
          typeof rawOpt.xmlItemName === "string"
            ? rawOpt.xmlItemName
            : DEFAULT_FORMAT_OPTIONS.xmlItemName,
        xmlPreserveAttributes:
          typeof rawOpt.xmlPreserveAttributes === "boolean"
            ? rawOpt.xmlPreserveAttributes
            : DEFAULT_FORMAT_OPTIONS.xmlPreserveAttributes,
        xmlDeclaration:
          typeof rawOpt.xmlDeclaration === "boolean"
            ? rawOpt.xmlDeclaration
            : DEFAULT_FORMAT_OPTIONS.xmlDeclaration,
        xmlParsePrimitives:
          typeof rawOpt.xmlParsePrimitives === "boolean"
            ? rawOpt.xmlParsePrimitives
            : DEFAULT_FORMAT_OPTIONS.xmlParsePrimitives,
        phpCompat53:
          typeof rawOpt.phpCompat53 === "boolean"
            ? rawOpt.phpCompat53
            : DEFAULT_FORMAT_OPTIONS.phpCompat53,
        phpQuoteStyle:
          rawOpt.phpQuoteStyle === "single" || rawOpt.phpQuoteStyle === "double"
            ? rawOpt.phpQuoteStyle
            : DEFAULT_FORMAT_OPTIONS.phpQuoteStyle,
        phpTrailingComma:
          typeof rawOpt.phpTrailingComma === "boolean"
            ? rawOpt.phpTrailingComma
            : DEFAULT_FORMAT_OPTIONS.phpTrailingComma,
        phpWrapReturn:
          typeof rawOpt.phpWrapReturn === "boolean"
            ? rawOpt.phpWrapReturn
            : DEFAULT_FORMAT_OPTIONS.phpWrapReturn,
        queryEncode:
          typeof rawOpt.queryEncode === "boolean"
            ? rawOpt.queryEncode
            : DEFAULT_FORMAT_OPTIONS.queryEncode,
      },
    };
  } catch {
    return defaults;
  }
}

function savePreferences(prefs: StoredPreferences): void {
  if (typeof window === "undefined") return;
  try {
    // 仅持久化用户偏好与选项，绝不保存任何输入/输出报文内容
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

function computeTextStats(text: string): TextStats {
  const chars = text.length;
  if (chars === 0) {
    return { lines: 0, chars: 0, bytes: 0, hasUltraLongLine: false, isHugeSingleLine: false };
  }
  let lines = 1;
  let bytes = 0;
  let lineStart = 0;
  let maxLineLen = 0;
  let hasUltraLongLine = false;

  for (let i = 0; i < chars; i++) {
    const code = text.charCodeAt(i);
    if (code === 10) {
      const segLen = i - lineStart;
      if (segLen > maxLineLen) maxLineLen = segLen;
      if (segLen > ULTRA_LONG_LINE_THRESHOLD) hasUltraLongLine = true;
      lineStart = i + 1;
      lines++;
      bytes += 1;
    } else if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i++;
    } else {
      bytes += 3;
    }
  }

  const tailLen = chars - lineStart;
  if (tailLen > maxLineLen) maxLineLen = tailLen;
  if (tailLen > ULTRA_LONG_LINE_THRESHOLD) hasUltraLongLine = true;

  const isHugeSingleLine =
    chars > HUGE_SINGLE_LINE_THRESHOLD && (lines <= 3 || maxLineLen >= HUGE_SINGLE_LINE_THRESHOLD);

  return { lines, chars, bytes, hasUltraLongLine, isHugeSingleLine };
}

function shouldAutoDisableWrap(stats: TextStats): boolean {
  return stats.chars > LARGE_TEXT_THRESHOLD || stats.hasUltraLongLine;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function inferFormatFromFileName(name: string): FormatId | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".xml")) return "xml";
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) return "yaml";
  if (lower.endsWith(".php")) return "php";
  if (lower.endsWith(".query")) return "query";
  return null;
}

const initialPrefs = loadPreferences();

const sourceFormat = ref<FormatId>(initialPrefs.sourceFormat);
const targetFormat = ref<FormatId>(initialPrefs.targetFormat);
const layoutMode = ref<LayoutMode>(initialPrefs.layoutMode);
const realtime = ref<boolean>(initialPrefs.realtime);
const urlBarExpanded = ref<boolean>(initialPrefs.urlBarExpanded);
const formatOptions = ref<FormatOptions>({ ...initialPrefs.options });

const inputText = ref("");
const outputText = ref("");
const warnings = ref<string[]>([]);
const errorInfo = ref<FormatErrorInfo | null>(null);
const status = ref<RunStatus>("idle");

const inputWrap = ref(true);
const outputWrap = ref(true);
const inputWrapAutoOff = ref(false);
const outputWrapAutoOff = ref(false);
let inputWrapUserPinned = false;
let outputWrapUserPinned = false;
let prevInputNeedsAutoWrapOff = false;

const fetchUrlInput = ref("");
const fetchingUrl = ref(false);
const fetchMeta = ref<FetchMetaInfo | null>(null);

const dragging = ref(false);
let dragCounter = 0;
let skipNextInputWatch = false;

function applyAutoWrapPolicy(
  side: "input" | "output",
  stats: TextStats,
  resetUserPin = false
): void {
  const needsOff = shouldAutoDisableWrap(stats);
  if (side === "input") {
    if (resetUserPin) inputWrapUserPinned = false;
    prevInputNeedsAutoWrapOff = needsOff;
    if (stats.isHugeSingleLine) {
      inputWrap.value = false;
      inputWrapAutoOff.value = true;
      return;
    }
    if (needsOff) {
      if (!inputWrapUserPinned) {
        inputWrap.value = false;
        inputWrapAutoOff.value = true;
      }
    } else {
      if (inputWrapAutoOff.value && !inputWrapUserPinned) {
        inputWrap.value = true;
      }
      inputWrapAutoOff.value = false;
    }
    return;
  }

  if (resetUserPin) outputWrapUserPinned = false;
  if (stats.isHugeSingleLine) {
    outputWrap.value = false;
    outputWrapAutoOff.value = true;
    return;
  }
  if (needsOff) {
    if (!outputWrapUserPinned) {
      outputWrap.value = false;
      outputWrapAutoOff.value = true;
    }
  } else {
    if (outputWrapAutoOff.value && !outputWrapUserPinned) {
      outputWrap.value = true;
    }
    outputWrapAutoOff.value = false;
  }
}

function handleToggleWrap(side: "input" | "output"): void {
  if (side === "input") {
    if (!inputWrap.value && inputStats.value.isHugeSingleLine) {
      message.warning("当前为超过 50 KB 的超长单行报文，建议先点击「格式化」后再开启自动换行");
      return;
    }
    inputWrap.value = !inputWrap.value;
    inputWrapUserPinned = true;
    if (inputWrap.value) {
      inputWrapAutoOff.value = false;
    }
    return;
  }

  if (!outputWrap.value && outputStats.value.isHugeSingleLine) {
    message.warning("当前输出为超过 50 KB 的超长单行报文，建议先格式化为多行后再开启自动换行");
    return;
  }
  outputWrap.value = !outputWrap.value;
  outputWrapUserPinned = true;
  if (outputWrap.value) {
    outputWrapAutoOff.value = false;
  }
}

function setInputProgrammatically(nextText: string): void {
  if (inputText.value === nextText) return;
  skipNextInputWatch = true;
  inputText.value = nextText;
}

const fileInputRef = ref<HTMLInputElement | null>(null);
const inputPaneRef = ref<InstanceType<typeof FormatCodePane> | null>(null);
const outputPaneRef = ref<InstanceType<typeof FormatCodePane> | null>(null);

const { copy, isSupported: clipboardSupported } = useClipboard({ legacy: true });

const isSameFormat = computed(() => sourceFormat.value === targetFormat.value);
const sourceMeta = computed(() => getFormatMeta(sourceFormat.value));
const targetMeta = computed(() => getFormatMeta(targetFormat.value));
const inputStats = computed(() => computeTextStats(inputText.value));
const outputStats = computed(() => computeTextStats(outputText.value));
const isLargeInput = computed(() => inputStats.value.chars > LARGE_TEXT_THRESHOLD);
const showPerfBanner = computed(
  () =>
    isLargeInput.value ||
    inputStats.value.isHugeSingleLine ||
    inputWrapAutoOff.value ||
    outputWrapAutoOff.value
);
const canFoldInput = computed(
  () =>
    Boolean(inputText.value.trim()) &&
    sourceFormat.value !== "query" &&
    !inputStats.value.isHugeSingleLine
);
const canFoldOutput = computed(
  () =>
    Boolean(outputText.value.trim()) &&
    targetFormat.value !== "query" &&
    !outputStats.value.isHugeSingleLine
);

const editorIndentUnit = computed(() => (formatOptions.value.indent === "4" ? 4 : 2));

const inputPlaceholder = computed(
  () => `在此粘贴或输入 ${sourceMeta.value.label} 内容，也支持直接拖拽文件到页面…`
);

const statusBadge = computed<{ type: AnimalTagType; label: string }>(() => {
  switch (status.value) {
    case "valid":
      return { type: "success", label: "校验通过" };
    case "converted":
      return { type: "success", label: "转换成功" };
    case "minified":
      return { type: "success", label: "压缩完成" };
    case "error":
      return { type: "danger", label: "语法错误" };
    case "large-manual":
      return { type: "warning", label: "大文本手动模式" };
    default:
      return { type: "info", label: "等待输入" };
  }
});

const fetchStatusTagType = computed<AnimalTagType>(() => {
  const code = fetchMeta.value?.statusCode ?? 0;
  if (code >= 200 && code < 300) return "success";
  if (code >= 300 && code < 400) return "warning";
  return "danger";
});

function buildNormalizedOptions(): FormatOptions {
  return {
    ...formatOptions.value,
    xmlRootName: formatOptions.value.xmlRootName.trim() || DEFAULT_FORMAT_OPTIONS.xmlRootName,
    xmlItemName: formatOptions.value.xmlItemName.trim() || DEFAULT_FORMAT_OPTIONS.xmlItemName,
  };
}

function resetRunFeedback(): void {
  outputText.value = "";
  warnings.value = [];
  errorInfo.value = null;
  status.value = "idle";
}

function applyRunResult(
  result: FormatRunResult,
  mode: "format" | "minify",
  options?: { inPlace?: boolean; silentToast?: boolean; targetAfterInPlace?: FormatId }
): void {
  warnings.value = result.warnings ?? [];
  if (!result.ok) {
    errorInfo.value = result.error ?? { message: "解析或转换失败" };
    status.value = "error";
    if (!options?.inPlace) {
      outputText.value = "";
    }
    if (!options?.silentToast) {
      message.error(errorInfo.value.message);
    }
    return;
  }

  errorInfo.value = null;
  const outStats = computeTextStats(result.output);
  if (options?.inPlace) {
    applyAutoWrapPolicy("input", outStats, false);
    setInputProgrammatically(result.output);
    if (options.targetAfterInPlace && options.targetAfterInPlace !== sourceFormat.value) {
      sourceFormat.value = options.targetAfterInPlace;
    }
  } else {
    applyAutoWrapPolicy("output", outStats, false);
    outputText.value = result.output;
  }

  if (mode === "minify") {
    status.value = "minified";
  } else {
    status.value = isSameFormat.value ? "valid" : "converted";
  }
}

function executeTransform(mode: "format" | "minify", silentToast = false): void {
  const raw = inputText.value;
  if (!raw.trim()) {
    resetRunFeedback();
    if (!silentToast) {
      message.warning("请先输入需要处理的内容");
    }
    return;
  }

  const opts = buildNormalizedOptions();
  const inPlace = layoutMode.value === "single";

  if (mode === "minify") {
    if (!targetMeta.value.supportsMinify) {
      if (!silentToast) {
        message.warning(`${targetMeta.value.label} 暂不支持单行压缩`);
      }
      return;
    }

    if (isSameFormat.value) {
      const res = runMinify(raw, sourceFormat.value, opts);
      applyRunResult(res, "minify", { inPlace, silentToast });
      return;
    }

    const converted = runConvert(raw, sourceFormat.value, targetFormat.value, opts);
    if (!converted.ok) {
      applyRunResult(converted, "minify", { inPlace, silentToast });
      return;
    }
    const minified = runMinify(converted.output, targetFormat.value, opts);
    applyRunResult(
      {
        ...minified,
        warnings: [...(converted.warnings ?? []), ...(minified.warnings ?? [])],
      },
      "minify",
      {
        inPlace,
        silentToast,
        targetAfterInPlace: targetFormat.value,
      }
    );
    return;
  }

  const res = isSameFormat.value
    ? runFormat(raw, sourceFormat.value, opts)
    : runConvert(raw, sourceFormat.value, targetFormat.value, opts);
  applyRunResult(res, "format", {
    inPlace,
    silentToast,
    targetAfterInPlace: targetFormat.value,
  });
}

function runSilentValidationForSinglePane(): void {
  const raw = inputText.value;
  if (!raw.trim()) {
    resetRunFeedback();
    return;
  }
  const res = runFormat(raw, sourceFormat.value, buildNormalizedOptions());
  warnings.value = res.warnings ?? [];
  if (res.ok) {
    errorInfo.value = null;
    status.value = "valid";
  } else {
    errorInfo.value = res.error ?? { message: "语法校验未通过" };
    status.value = "error";
  }
}

const debouncedAutoRun = useDebounceFn(() => {
  if (!realtime.value || isLargeInput.value) return;
  if (!inputText.value.trim()) {
    resetRunFeedback();
    return;
  }
  if (layoutMode.value === "single") {
    runSilentValidationForSinglePane();
  } else {
    executeTransform("format", true);
  }
}, 220);

function handlePrimaryAction(): void {
  executeTransform("format", false);
}

function handleMinifyAction(): void {
  executeTransform("minify", false);
}

function handleSelectSource(id: FormatId): void {
  if (sourceFormat.value === id) return;
  sourceFormat.value = id;
  if (inputText.value.trim() && !isLargeInput.value && realtime.value) {
    if (layoutMode.value === "single") {
      runSilentValidationForSinglePane();
    } else {
      executeTransform("format", true);
    }
  }
}

function handleSelectTarget(id: FormatId): void {
  if (targetFormat.value === id) return;
  targetFormat.value = id;
  if (
    layoutMode.value === "dual" &&
    inputText.value.trim() &&
    !isLargeInput.value &&
    realtime.value
  ) {
    executeTransform("format", true);
  }
}

function handleSwapFormats(): void {
  const prevSource = sourceFormat.value;
  sourceFormat.value = targetFormat.value;
  targetFormat.value = prevSource;
  if (
    layoutMode.value === "dual" &&
    inputText.value.trim() &&
    !isLargeInput.value &&
    realtime.value
  ) {
    executeTransform("format", true);
  }
}

function handleDetectFormat(): void {
  if (!inputText.value.trim()) {
    message.warning("输入区为空，无法自动识别");
    return;
  }
  const detected = detectFormat(inputText.value);
  if (!detected) {
    message.warning("未能识别出明确的格式，请手动选择源格式");
    return;
  }
  const wasSame = isSameFormat.value;
  sourceFormat.value = detected.format;
  if (wasSame) {
    targetFormat.value = detected.format;
  }
  const label = getFormatMeta(detected.format).label;
  message.success(`已自动识别为 ${label}`);
  if (layoutMode.value === "dual" && !isLargeInput.value && realtime.value) {
    executeTransform("format", true);
  }
}

function toggleLayoutMode(): void {
  layoutMode.value = layoutMode.value === "dual" ? "single" : "dual";
  nextTick(() => {
    inputPaneRef.value?.refresh();
    outputPaneRef.value?.refresh();
  });
}

function handleJsonAction(action: JsonQuickAction): void {
  if (!inputText.value.trim()) {
    message.warning("请先输入需要处理的 JSON 内容");
    return;
  }

  const inPlace = layoutMode.value === "single";

  if (action === "escape" || action === "unescape") {
    const res =
      action === "escape" ? escapeJsonString(inputText.value) : unescapeJsonString(inputText.value);
    applyRunResult(res, "format", { inPlace, silentToast: false });
    if (res.ok) {
      message.success(action === "escape" ? "已完成 JSON 字符串转义" : "已完成 JSON 去转义");
    }
    return;
  }

  const converted =
    action === "unicodeToChinese"
      ? unicodeToChinese(inputText.value)
      : chineseToUnicode(inputText.value);

  errorInfo.value = null;
  warnings.value = [];
  const convertedStats = computeTextStats(converted);
  if (inPlace) {
    applyAutoWrapPolicy("input", convertedStats, false);
    setInputProgrammatically(converted);
  } else {
    applyAutoWrapPolicy("output", convertedStats, false);
    outputText.value = converted;
  }
  status.value = "converted";
  message.success(
    action === "unicodeToChinese" ? "已将 Unicode 还原为中文" : "已将中文转为 Unicode"
  );
}

function handleResetOptions(): void {
  formatOptions.value = { ...DEFAULT_FORMAT_OPTIONS };
  message.success("已恢复默认转换参数");
}

async function handleFetchUrl(): Promise<void> {
  const url = fetchUrlInput.value.trim();
  if (!url) {
    message.warning("请先输入需要拉取的 http(s):// 地址");
    return;
  }
  if (!/^https?:\/\//i.test(url)) {
    message.warning("仅支持 http:// 或 https:// 协议地址");
    return;
  }

  fetchingUrl.value = true;
  try {
    const res = await FormatConvertAPI.fetchUrl(url);
    const content = res.content ?? "";
    const contentStats = computeTextStats(content);
    const detected = detectFormat(content);
    const wasSame = isSameFormat.value;

    // 写入大文本或超长行前先关闭软换行，避免 CM5 首帧触发 measureLine 卡顿
    applyAutoWrapPolicy("input", contentStats, true);
    outputWrapAutoOff.value = false;
    outputWrapUserPinned = false;

    setInputProgrammatically(content);
    if (detected) {
      sourceFormat.value = detected.format;
      if (wasSame) {
        targetFormat.value = detected.format;
      }
    }

    const isHtmlBypass =
      /text\/html/i.test(res.content_type || "") &&
      (detected?.format === "json" || detected?.format === "xml");

    fetchMeta.value = {
      requestedUrl: url,
      finalUrl: res.final_url || url,
      statusCode: res.status_code,
      contentType: res.content_type || "",
      byteLength: res.byte_length ?? contentStats.bytes,
      detectedFormat: detected?.format ?? null,
      isHtmlBypass,
    };

    if (isHtmlBypass) {
      message.success(
        `拉取成功（${formatByteSize(fetchMeta.value.byteLength)}），已绕过 HTML 渲染原样获取 ${detected?.format.toUpperCase()}`
      );
    } else {
      const suffix = detected ? `，已识别为 ${getFormatMeta(detected.format).label}` : "";
      message.success(`拉取成功（${formatByteSize(fetchMeta.value.byteLength)}）${suffix}`);
    }

    if (contentStats.chars > LARGE_TEXT_THRESHOLD) {
      outputText.value = "";
      errorInfo.value = null;
      warnings.value = [];
      status.value = "large-manual";
    } else if (realtime.value) {
      requestAnimationFrame(() => {
        if (layoutMode.value === "single") {
          runSilentValidationForSinglePane();
        } else {
          executeTransform("format", true);
        }
      });
    }
  } catch {
    // 拦截器已统一弹出后端错误信息，此处仅结束 loading
  } finally {
    fetchingUrl.value = false;
  }
}

function handleLoadSample(): void {
  const sample = sourceMeta.value.sample;
  applyAutoWrapPolicy("input", computeTextStats(sample), true);
  setInputProgrammatically(sample);
  fetchMeta.value = null;
  if (layoutMode.value === "dual") {
    executeTransform("format", true);
  } else {
    runSilentValidationForSinglePane();
  }
}

function openFilePicker(): void {
  fileInputRef.value?.click();
}

async function importLocalFile(file: File): Promise<void> {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    message.warning("文件超过 10 MB，请精简后再导入");
    return;
  }
  try {
    const content = await file.text();
    const contentStats = computeTextStats(content);
    const byExt = inferFormatFromFileName(file.name);
    const detected = byExt ?? detectFormat(content)?.format ?? null;
    const wasSame = isSameFormat.value;

    applyAutoWrapPolicy("input", contentStats, true);
    outputWrapAutoOff.value = false;
    outputWrapUserPinned = false;

    setInputProgrammatically(content);
    fetchMeta.value = null;
    if (detected) {
      sourceFormat.value = detected;
      if (wasSame) {
        targetFormat.value = detected;
      }
    }

    const suffix = detected ? `（识别为 ${getFormatMeta(detected).label}）` : "";
    message.success(`已导入 ${file.name}${suffix}`);

    if (contentStats.chars > LARGE_TEXT_THRESHOLD) {
      outputText.value = "";
      errorInfo.value = null;
      warnings.value = [];
      status.value = "large-manual";
    } else if (realtime.value) {
      requestAnimationFrame(() => {
        if (layoutMode.value === "single") {
          runSilentValidationForSinglePane();
        } else {
          executeTransform("format", true);
        }
      });
    }
  } catch {
    message.error("读取文件失败，请确认文件为文本编码");
  }
}

function handleFileChange(event: Event): void {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (file) {
    void importLocalFile(file);
  }
}

function handleDragEnter(event: DragEvent): void {
  if (!event.dataTransfer?.types.includes("Files")) return;
  dragCounter++;
  dragging.value = true;
}

function handleDragLeave(): void {
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) {
    dragging.value = false;
  }
}

function handleDrop(event: DragEvent): void {
  dragCounter = 0;
  dragging.value = false;
  const file = event.dataTransfer?.files?.[0];
  if (file) {
    void importLocalFile(file);
  }
}

function handleApplyOutputToInput(): void {
  if (!outputText.value) return;
  applyAutoWrapPolicy("input", outputStats.value, true);
  setInputProgrammatically(outputText.value);
  sourceFormat.value = targetFormat.value;
  errorInfo.value = null;
  warnings.value = [];
  if (!isLargeInput.value && realtime.value) {
    executeTransform("format", true);
  } else {
    status.value = isLargeInput.value ? "large-manual" : "valid";
  }
  message.success(`已将右侧 ${targetMeta.value.label} 应用到左侧输入区`);
}

async function handleCopyText(text: string): Promise<void> {
  if (!text) return;
  if (!clipboardSupported.value) {
    message.error("当前环境不支持自动复制，请手动选择复制");
    return;
  }
  try {
    await copy(text);
    message.success("已复制到剪贴板");
  } catch {
    message.error("复制失败，请手动复制");
  }
}

function handleDownloadText(text: string, format: FormatId): void {
  if (!text) return;
  const meta = getFormatMeta(format);
  const mimeType = meta.mimeType.includes("charset=")
    ? meta.mimeType
    : `${meta.mimeType};charset=utf-8`;
  const blob = new Blob([text], { type: mimeType });
  const fileName = `${buildDatedFileName(`format-${meta.id}`, "format-convert")}.${meta.downloadExt}`;
  downloadBlob(blob, fileName);
  message.success(`已开始下载 ${fileName}`);
}

function handleClearAll(): void {
  inputText.value = "";
  fetchMeta.value = null;
  inputWrap.value = true;
  outputWrap.value = true;
  inputWrapAutoOff.value = false;
  outputWrapAutoOff.value = false;
  inputWrapUserPinned = false;
  outputWrapUserPinned = false;
  prevInputNeedsAutoWrapOff = false;
  resetRunFeedback();
}

function handleJumpToError(): void {
  if (!errorInfo.value?.line) return;
  inputPaneRef.value?.jumpToLine(errorInfo.value.line, errorInfo.value.column ?? 1);
}

function handleFoldPane(side: "input" | "output"): void {
  if (side === "input") {
    if (!canFoldInput.value) return;
    inputPaneRef.value?.foldAll();
    return;
  }
  if (!canFoldOutput.value) return;
  outputPaneRef.value?.foldAll();
}

function handleUnfoldPane(side: "input" | "output"): void {
  if (side === "input") {
    if (!canFoldInput.value) return;
    inputPaneRef.value?.unfoldAll();
    return;
  }
  if (!canFoldOutput.value) return;
  outputPaneRef.value?.unfoldAll();
}

// 监听输入文本变化：小文本按实时开关防抖执行，大文本/超长行首次进入时自动关闭软换行并切手动模式
watch(inputText, (val) => {
  if (skipNextInputWatch) {
    skipNextInputWatch = false;
    return;
  }
  if (!val.trim()) {
    prevInputNeedsAutoWrapOff = false;
    inputWrapAutoOff.value = false;
    resetRunFeedback();
    return;
  }
  const stats = inputStats.value;
  const nowNeedsWrapOff = shouldAutoDisableWrap(stats);
  if (stats.isHugeSingleLine || (!prevInputNeedsAutoWrapOff && nowNeedsWrapOff)) {
    applyAutoWrapPolicy("input", stats, false);
  } else if (!nowNeedsWrapOff) {
    prevInputNeedsAutoWrapOff = false;
    inputWrapAutoOff.value = false;
  }

  if (stats.chars > LARGE_TEXT_THRESHOLD) {
    status.value = "large-manual";
    return;
  }
  if (realtime.value) {
    debouncedAutoRun();
  }
});

// 监听参数选项变化：双栏 + 实时 + 非大文本时自动重算
watch(
  formatOptions,
  () => {
    if (
      layoutMode.value === "dual" &&
      realtime.value &&
      !isLargeInput.value &&
      inputText.value.trim()
    ) {
      debouncedAutoRun();
    }
  },
  { deep: true }
);

// 仅持久化用户偏好与选项，绝不持久化任何输入/输出内容
watch(
  [sourceFormat, targetFormat, layoutMode, realtime, urlBarExpanded, formatOptions],
  () => {
    savePreferences({
      sourceFormat: sourceFormat.value,
      targetFormat: targetFormat.value,
      layoutMode: layoutMode.value,
      realtime: realtime.value,
      urlBarExpanded: urlBarExpanded.value,
      options: { ...formatOptions.value },
    });
  },
  { deep: true }
);
</script>

<style scoped lang="scss">
.fc-page {
  min-height: 100%;
}

.fc-control-bar {
  flex-direction: column;
  gap: 12px;
  align-items: stretch;
}

.fc-bar-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
  align-items: center;
  justify-content: space-between;
}

.fc-format-flow {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: center;
}

.fc-seg-group {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.fc-seg-label {
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
  white-space: nowrap;
}

.fc-pills {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 3px;
  padding: 3px;
  background: var(--ai-bg-2);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
}

.fc-pill {
  padding: 4px 12px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text-2);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 999px;
  transition:
    background 0.16s ease,
    color 0.16s ease,
    box-shadow 0.16s ease;
}

.fc-pill:hover {
  color: var(--ai-text);
}

.fc-pill.is-active {
  color: var(--ai-paper);
  background: var(--ai-primary);
  box-shadow: 0 2px 0 0 var(--ai-primary-active);
}

.fc-flow-mid {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.fc-swap-btn,
.fc-detect-btn,
.fc-url-toggle-btn {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 5px 11px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
  transition:
    border-color 0.16s ease,
    background 0.16s ease,
    color 0.16s ease;
}

.fc-swap-btn:hover,
.fc-detect-btn:hover,
.fc-url-toggle-btn:hover,
.fc-url-toggle-btn.is-open {
  color: var(--ai-leaf-d);
  background: var(--ai-primary-bg);
  border-color: var(--ai-primary);
}

.fc-url-toggle-btn__caret {
  font-size: 10px;
}

.fc-main-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 10px;
  align-items: center;
}

.fc-realtime-toggle {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 0 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text);
  cursor: pointer;
  user-select: none;
}

/* 方案 A：从 URL 拉取区域 */
.fc-url-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 14px;
  background: color-mix(in srgb, var(--ai-paper) 88%, transparent);
  border: 1.5px solid var(--ai-border);
  border-radius: 16px;
}

.fc-url-row {
  display: flex;
  gap: 10px;
  align-items: center;
}

.fc-url-label {
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text);
  white-space: nowrap;
}

.fc-url-input {
  flex: 1;
  min-width: 0;
}

.fc-url-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--ai-text-2);
}

.fc-url-meta__item strong {
  color: var(--ai-text);
}

.fc-url-meta__url {
  max-width: 380px;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--ai-text-2);
  white-space: nowrap;
}

.fc-url-meta__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  margin-left: auto;
  color: var(--ai-text-3);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 50%;
}

.fc-url-meta__close:hover {
  color: var(--ai-text);
}

.fc-url-bypass-tip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 7px 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ai-leaf-d);
  background: color-mix(in srgb, var(--ai-leaf-l) 55%, transparent);
  border: 1px dashed color-mix(in srgb, var(--ai-leaf-d) 36%, transparent);
  border-radius: 12px;
}

.fc-url-bypass-tip code {
  padding: 1px 5px;
  font-family:
    "JetBrains Mono", "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 11px;
  background: var(--ai-paper);
  border-radius: 6px;
}

/* 工作区与横幅 */
.fc-workspace {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 540px;
}

.fc-banner {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 10px;
  align-items: center;
  width: 100%;
  padding: 10px 14px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  text-align: left;
  border-radius: 14px;
}

.fc-banner--large {
  color: var(--ai-text);
  background: color-mix(in srgb, var(--ai-warning) 24%, transparent);
  border: 1.5px dashed color-mix(in srgb, var(--ai-warning) 85%, var(--ai-text));
}

.fc-banner--warning {
  color: var(--ai-text);
  background: color-mix(in srgb, var(--ai-warning) 18%, transparent);
  border: 1.5px solid color-mix(in srgb, var(--ai-warning) 70%, var(--ai-border));
}

.fc-banner--error {
  color: var(--ai-red);
  cursor: pointer;
  background: color-mix(in srgb, var(--ai-red) 10%, transparent);
  border: 1.5px solid color-mix(in srgb, var(--ai-red) 45%, transparent);
  transition:
    background 0.16s ease,
    border-color 0.16s ease;
}

.fc-banner--error:hover {
  background: color-mix(in srgb, var(--ai-red) 16%, transparent);
  border-color: var(--ai-red);
}

.fc-banner__list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.fc-banner__text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.fc-error-pos {
  padding: 2px 8px;
  font-family:
    "JetBrains Mono", "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 11px;
  font-weight: 800;
  color: var(--ai-paper);
  background: var(--ai-red);
  border-radius: 999px;
}

.fc-error-jump {
  margin-left: auto;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-red);
  white-space: nowrap;
}

/* 编辑器双栏 / 单栏布局 */
.fc-panes {
  display: grid;
  gap: 16px;
  min-height: 500px;
}

.fc-panes--dual {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.fc-panes--single {
  grid-template-columns: minmax(0, 1fr);
}

.fc-pane {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 500px;
}

.fc-pane__head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 10px;
  align-items: center;
  justify-content: space-between;
  padding: 2px 2px 0;
}

.fc-pane__title-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.fc-pane__stats {
  font-size: 12px;
  font-weight: 600;
  color: var(--ai-text-2);
  white-space: nowrap;
}

.fc-pane__tools {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.fc-file-input {
  display: none;
}

.fc-mini-btn {
  padding: 4px 10px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 10px;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.fc-mini-btn:hover:not(:disabled) {
  color: var(--ai-leaf-d);
  background: var(--ai-primary-bg);
  border-color: var(--ai-primary);
}

.fc-mini-btn.is-active {
  color: var(--ai-leaf-d);
  background: var(--ai-leaf-l);
  border-color: var(--ai-leaf);
}

.fc-mini-btn--primary:not(:disabled) {
  color: var(--ai-paper);
  background: var(--ai-primary);
  border-color: var(--ai-primary-active);
}

.fc-mini-btn--primary:hover:not(:disabled) {
  color: var(--ai-paper);
  background: var(--ai-primary-active);
  border-color: var(--ai-primary-active);
}

.fc-mini-btn--danger:hover:not(:disabled) {
  color: var(--ai-red);
  background: color-mix(in srgb, var(--ai-red) 12%, transparent);
  border-color: var(--ai-red);
}

.fc-mini-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.fc-pane__body {
  flex: 1;
  height: 540px;
  min-height: 460px;
}

/* 拖拽导入遮罩 */
.fc-drop-overlay {
  position: absolute;
  inset: 12px;
  z-index: 10;
  display: grid;
  place-items: center;
  pointer-events: none;
  background: color-mix(in srgb, var(--ai-primary-bg) 88%, transparent);
  border: 2.5px dashed var(--ai-primary);
  border-radius: 20px;
}

.fc-drop-overlay__card {
  padding: 20px 28px;
  text-align: center;
  background: var(--ai-paper);
  border: 2px solid var(--ai-primary);
  border-radius: 18px;
  box-shadow: 0 6px 18px color-mix(in srgb, var(--ai-shadow-color) 22%, transparent);
}

.fc-drop-overlay__title {
  font-size: 16px;
  font-weight: 800;
  color: var(--ai-text);
}

.fc-drop-overlay__sub {
  margin-top: 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ai-text-2);
}

@media (max-width: 1180px) {
  .fc-panes--dual {
    grid-template-columns: 1fr;
  }

  .fc-pane__body {
    height: 420px;
  }
}

@media (max-width: 768px) {
  .fc-url-row {
    flex-wrap: wrap;
  }

  .fc-url-input {
    flex-basis: 100%;
    width: 100%;
  }
}
</style>
