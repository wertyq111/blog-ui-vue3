<!-- 格式转换 CodeMirror 5 动森暖纸编辑器面板 -->
<template>
  <div
    class="fc-cm-shell"
    :class="{
      'fc-cm-shell--readonly': readOnly,
      'fc-cm-shell--error': errorLine !== null && errorLine > 0,
    }"
  >
    <div ref="hostRef" class="fc-cm-host"></div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onActivated, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { CodeMirror } from "codemirror-editor-vue3";
import "codemirror/lib/codemirror.css";
import "codemirror/addon/fold/foldgutter.css";
import "codemirror/addon/fold/foldcode";
import "codemirror/addon/fold/foldgutter";
import "codemirror/addon/fold/brace-fold";
import "codemirror/addon/fold/xml-fold";
import "codemirror/addon/fold/indent-fold";
import "codemirror/addon/edit/matchbrackets";
import "codemirror/addon/selection/active-line";
import "codemirror/addon/display/placeholder";
import "codemirror/addon/display/autorefresh";
// PHP 模式依赖 xml / javascript / css / htmlmixed / clike，按依赖顺序导入
import "codemirror/mode/xml/xml";
import "codemirror/mode/javascript/javascript";
import "codemirror/mode/css/css";
import "codemirror/mode/htmlmixed/htmlmixed";
import "codemirror/mode/clike/clike";
import "codemirror/mode/php/php";
import "codemirror/mode/yaml/yaml";

import type { FormatId } from "@/utils/formatConvert";

defineOptions({ name: "FormatCodePane" });

const props = withDefaults(
  defineProps<{
    modelValue: string;
    format: FormatId;
    readOnly?: boolean;
    placeholder?: string;
    errorLine?: number | null;
    lineWrapping?: boolean;
    indentUnit?: number;
    indentWithTabs?: boolean;
  }>(),
  {
    readOnly: false,
    placeholder: "",
    errorLine: null,
    lineWrapping: true,
    indentUnit: 2,
    indentWithTabs: false,
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const LARGE_TEXT_CHARS = 100 * 1024;
const HUGE_SINGLE_LINE_CHARS = 50 * 1024;
const SINGLE_LINE_PROBE_CHARS = 50 * 1024;
const LONG_LINE_FAST_SKIP_CHARS = 512;

type PerfTier = "normal" | "large-multiline" | "huge-single-line";

function detectPerfTier(text: string): PerfTier {
  const len = text.length;
  if (len <= HUGE_SINGLE_LINE_CHARS) return "normal";

  // 采样前 50 KB 统计换行数与最长单行，O(1) 识别 777 KB 压缩单行等极端输入
  const probeLen = Math.min(len, SINGLE_LINE_PROBE_CHARS);
  let newlineCount = 0;
  let lineStart = 0;
  let maxProbeLine = 0;
  for (let i = 0; i < probeLen; i++) {
    if (text.charCodeAt(i) === 10) {
      const seg = i - lineStart;
      if (seg > maxProbeLine) maxProbeLine = seg;
      lineStart = i + 1;
      newlineCount++;
      if (newlineCount >= 3 && maxProbeLine < HUGE_SINGLE_LINE_CHARS) {
        break;
      }
    }
  }
  const tailSeg = probeLen - lineStart;
  if (tailSeg > maxProbeLine) maxProbeLine = tailSeg;

  if (newlineCount < 3 || maxProbeLine >= HUGE_SINGLE_LINE_CHARS) {
    return "huge-single-line";
  }
  return len > LARGE_TEXT_CHARS ? "large-multiline" : "normal";
}

let queryModeRegistered = false;

function ensureQueryMode(): void {
  if (queryModeRegistered || typeof CodeMirror?.defineMode !== "function") return;
  queryModeRegistered = true;
  CodeMirror.defineMode("fc-query", () => ({
    startState: () => ({ expectValue: false }),
    token(stream: any, state: { expectValue: boolean }) {
      if (stream.sol()) {
        state.expectValue = false;
      }
      const ch = stream.peek();
      if (ch === "?" || ch === "&") {
        stream.next();
        state.expectValue = false;
        return "operator";
      }
      if (ch === "=") {
        stream.next();
        state.expectValue = true;
        return "operator";
      }
      if (ch === "#") {
        stream.skipToEnd();
        return "comment";
      }
      if (!state.expectValue) {
        stream.eatWhile(/[^=&?#]/);
        return "property";
      }
      if (stream.match(/^%[0-9a-fA-F]{2}/)) {
        return "atom";
      }
      stream.eatWhile(/[^&?#%]/);
      if (stream.current().length === 0) {
        stream.next();
      }
      return "string";
    },
  }));
}

function resolveMode(format: FormatId): string | Record<string, unknown> {
  switch (format) {
    case "json":
      return { name: "javascript", json: true };
    case "xml":
      return "application/xml";
    case "yaml":
      return "text/x-yaml";
    case "php":
      return { name: "php", startOpen: true };
    case "query":
      ensureQueryMode();
      return "fc-query";
  }
}

function resolveRawFoldRangeFinder(format: FormatId): ((cm: any, pos: any) => any) | null {
  const fold = (CodeMirror as any)?.fold;
  if (!fold) return null;
  switch (format) {
    case "json":
      return fold.brace ?? null;
    case "php":
      return fold["brace-paren"] ?? fold.brace ?? null;
    case "xml":
      return fold.xml ?? null;
    case "yaml":
      return fold.indent ?? null;
    case "query":
      return null;
  }
}

/**
 * 包装 CodeMirror rangeFinder，在 foldGutter 滚屏热路径与一键折叠前执行 O(1) 预筛，
 * 避免对数千字纯字符串行（如 100ppi 的 "content": "...[生意社]..."）触发全行扫描与词法分词。
 */
function createFastFoldRangeFinder(format: FormatId): ((cm: any, pos: any) => any) | null {
  const rawFinder = resolveRawFoldRangeFinder(format);
  if (!rawFinder) return null;

  return (cm: any, pos: any) => {
    const line: number = typeof pos === "number" ? pos : pos.line;
    const lastLine: number = cm.lastLine();
    const tabSize: number = cm.getOption("tabSize") || 2;
    if (!mightBeFoldableLine(cm, line, format, lastLine, tabSize)) {
      return undefined;
    }
    return rawFinder(cm, pos);
  };
}

function buildFoldGutterOption(
  format: FormatId,
  tier: PerfTier
): boolean | Record<string, unknown> {
  if (tier === "huge-single-line") return false;
  const rangeFinder = createFastFoldRangeFinder(format);
  if (!rangeFinder) return false;
  return { rangeFinder };
}

function buildFoldOptions(format: FormatId, tier: PerfTier): Record<string, unknown> {
  if (tier === "huge-single-line") {
    return { rangeFinder: undefined, widget: "···" };
  }
  const rangeFinder = createFastFoldRangeFinder(format);
  return {
    rangeFinder: rangeFinder ?? undefined,
    widget: "···",
  };
}

function countLineIndent(text: string, tabSize: number): number {
  let col = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === " ") {
      col += 1;
    } else if (ch === "\t") {
      col += tabSize - (col % tabSize);
    } else {
      return col;
    }
  }
  return -1;
}

function mightBeFoldableLine(
  cm: any,
  line: number,
  format: FormatId,
  lastLine: number,
  tabSize: number
): boolean {
  const text: string = cm.getLine(line) ?? "";
  if (!text) return false;

  switch (format) {
    case "json": {
      const trimmedEnd = text.trimEnd();
      if (!trimmedEnd) return false;
      const lastCh = trimmedEnd[trimmedEnd.length - 1];
      if (lastCh === "{" || lastCh === "[") return true;
      // 超过 512 字符的长行（如数千字 "content": "..." 字段）若末尾不是 {/[，O(1) 直接跳过
      if (trimmedEnd.length > LONG_LINE_FAST_SKIP_CHARS) return false;
      return trimmedEnd.includes("{") || trimmedEnd.includes("[");
    }
    case "php": {
      const trimmedEnd = text.trimEnd();
      if (!trimmedEnd) return false;
      const lastCh = trimmedEnd[trimmedEnd.length - 1];
      if (lastCh === "{" || lastCh === "[" || lastCh === "(") return true;
      if (trimmedEnd.length > LONG_LINE_FAST_SKIP_CHARS) return false;
      return trimmedEnd.includes("{") || trimmedEnd.includes("[") || trimmedEnd.includes("(");
    }
    case "xml": {
      const trimmed = text.trim();
      if (!trimmed) return false;
      if (trimmed.length > LONG_LINE_FAST_SKIP_CHARS) {
        if (trimmed[0] !== "<") return false;
        if (trimmed.startsWith("</") || trimmed.startsWith("<?") || trimmed.startsWith("<!--")) {
          return false;
        }
        // O(1) 检测超长单行闭合元素（如 <content>数千字...</content>），避免扫描整行
        const headMatch = /^<([^\s/>]+)(?:\s[^<>]*)?>/.exec(trimmed.slice(0, 256));
        if (headMatch && trimmed.endsWith(`</${headMatch[1]}>`)) return false;
        if (trimmed.endsWith("/>") && !trimmed.slice(1, 256).includes("<")) return false;
        return true;
      }
      if (!trimmed.includes("<")) return false;
      if (/^<\/[^<]*$/.test(trimmed)) return false;
      if (/^<\?[^<]*\?>$/.test(trimmed)) return false;
      if (/^<!--.*-->$/.test(trimmed)) return false;
      if (/^<[^<]*\/>$/.test(trimmed)) return false;
      if (/^<([^\s/>]+)(?:\s[^<>]*)?>[^<]*<\/\1>$/.test(trimmed)) return false;
      return true;
    }
    case "yaml": {
      const trimmed = text.trimStart();
      if (!trimmed || trimmed.startsWith("#")) return false;
      const myIndent = countLineIndent(text, tabSize);
      if (myIndent < 0) return false;
      for (let next = line + 1; next <= lastLine; next++) {
        const nextText: string = cm.getLine(next) ?? "";
        const nextTrimmed = nextText.trimStart();
        if (!nextTrimmed || nextTrimmed.startsWith("#")) continue;
        return countLineIndent(nextText, tabSize) > myIndent;
      }
      return false;
    }
    case "query":
      return false;
  }
}

function isTrailingIgnoredLine(text: string, format: FormatId): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (format === "php") {
    return (
      trimmed === "?>" ||
      trimmed === ";" ||
      trimmed.startsWith("//") ||
      trimmed.startsWith("#") ||
      (trimmed.startsWith("/*") && trimmed.endsWith("*/"))
    );
  }
  if (format === "yaml") {
    return trimmed.startsWith("#");
  }
  if (format === "xml") {
    return trimmed.startsWith("<!--") && trimmed.endsWith("-->");
  }
  return false;
}

function findFoldMarkOnLine(cm: any, line: number): any | null {
  const marks = cm.findMarks(CodeMirror.Pos(line, 0), CodeMirror.Pos(line + 1, 0));
  for (let i = 0; i < marks.length; i++) {
    if (marks[i].__isFold) {
      const fromPos = marks[i].find(-1);
      if (fromPos && fromPos.line === line) return marks[i];
    }
  }
  return null;
}

const hostRef = ref<HTMLElement | null>(null);
let cmInstance: any = null;
let highlightedLineHandle: any = null;
let resizeObserver: ResizeObserver | null = null;
let resizeRafId: number | null = null;
let lastObservedWidth = 0;
let lastObservedHeight = 0;
let lastSyncedValue = props.modelValue;
let activeTier: PerfTier = detectPerfTier(props.modelValue);

function applyPerfOptionsForTier(
  tier: PerfTier,
  format: FormatId,
  wrap: boolean,
  ro: boolean
): void {
  if (!cmInstance) return;
  const isHugeSingle = tier === "huge-single-line";
  const isLarge = tier !== "normal";
  const nextMode = isHugeSingle ? null : resolveMode(format);
  const nextWrap = isHugeSingle ? false : wrap;
  const nextMaxHighlight = isHugeSingle ? 1000 : isLarge ? 2000 : 10000;
  const nextViewportMargin = isHugeSingle ? 10 : isLarge ? 12 : 20;
  const nextMatchBrackets = !isLarge;
  const nextStyleActiveLine = !ro && !isLarge;

  cmInstance.setOption("mode", nextMode);
  cmInstance.setOption("lineWrapping", nextWrap);
  cmInstance.setOption("maxHighlightLength", nextMaxHighlight);
  cmInstance.setOption("viewportMargin", nextViewportMargin);
  cmInstance.setOption("matchBrackets", nextMatchBrackets);
  cmInstance.setOption("styleActiveLine", nextStyleActiveLine);
  cmInstance.setOption("foldOptions", buildFoldOptions(format, tier));
  cmInstance.setOption("foldGutter", buildFoldGutterOption(format, tier));
  activeTier = tier;
}

function clearErrorHighlight(): void {
  if (!cmInstance || !highlightedLineHandle) return;
  cmInstance.removeLineClass(highlightedLineHandle, "background", "fc-cm-error-line");
  highlightedLineHandle = null;
}

function applyErrorHighlight(line: number | null): void {
  if (!cmInstance) return;
  clearErrorHighlight();
  if (!line || line < 1) return;
  const totalLines = cmInstance.lineCount();
  if (totalLines <= 0) return;
  const zeroBased = Math.min(Math.max(0, line - 1), totalLines - 1);
  highlightedLineHandle = cmInstance.addLineClass(zeroBased, "background", "fc-cm-error-line");
}

function jumpToLine(line: number, column = 1): void {
  if (!cmInstance) return;
  const totalLines = cmInstance.lineCount();
  if (totalLines <= 0) return;
  const zeroBasedLine = Math.min(Math.max(0, line - 1), totalLines - 1);
  const targetCh = Math.max(0, column - 1);
  applyErrorHighlight(line);
  cmInstance.setCursor({ line: zeroBasedLine, ch: targetCh });
  cmInstance.scrollIntoView({ line: zeroBasedLine, ch: targetCh }, 120);
  cmInstance.focus();
}

function refresh(): void {
  cmInstance?.refresh();
}

function focus(): void {
  cmInstance?.focus();
}

function foldAll(): number {
  if (!cmInstance || props.format === "query" || activeTier === "huge-single-line") return 0;
  const rangeFinder = createFastFoldRangeFinder(props.format);
  if (!rangeFinder) return 0;

  const firstLine: number = cmInstance.firstLine();
  const lastLine: number = cmInstance.lastLine();
  if (lastLine <= firstLine) return 0;

  const tabSize: number = cmInstance.getOption("tabSize") || 2;
  let foldedCount = 0;

  cmInstance.operation(() => {
    let firstFoldLine = -1;
    let firstFoldRange: any = null;

    for (let line = firstLine; line <= lastLine; line++) {
      if (!mightBeFoldableLine(cmInstance, line, props.format, lastLine, tabSize)) continue;
      const existing = findFoldMarkOnLine(cmInstance, line);
      if (existing) {
        const span = existing.find();
        if (span?.from && span?.to && span.to.line > span.from.line) {
          firstFoldLine = line;
          firstFoldRange = span;
          break;
        }
      }
      const range = rangeFinder(cmInstance, CodeMirror.Pos(line, 0));
      if (range && range.to.line > range.from.line) {
        firstFoldLine = line;
        firstFoldRange = range;
        break;
      }
    }

    if (firstFoldLine < 0 || !firstFoldRange) return;

    // 判断首个可折叠块是否为包裹整篇文档的唯一顶层容器
    let hasContentAfterTop = false;
    for (let line = firstFoldRange.to.line + 1; line <= lastLine; line++) {
      if (!isTrailingIgnoredLine(cmInstance.getLine(line) ?? "", props.format)) {
        hasContentAfterTop = true;
        break;
      }
    }
    const isSoleTopContainer = !hasContentAfterTop;

    const foldLine = (line: number, cachedRange?: any): number => {
      const existing = findFoldMarkOnLine(cmInstance, line);
      if (existing) {
        const span = existing.find();
        return span?.to?.line ?? line;
      }
      const range = cachedRange ?? rangeFinder(cmInstance, CodeMirror.Pos(line, 0));
      if (!range || range.to.line <= range.from.line) return line;
      cmInstance.foldCode(
        CodeMirror.Pos(line, 0),
        { rangeFinder: () => range, scanUp: false },
        "fold"
      );
      foldedCount++;
      return range.to.line;
    };

    if (isSoleTopContainer) {
      // 顶层容器已折叠时不再重复叠放标记
      if (findFoldMarkOnLine(cmInstance, firstFoldLine)) return;

      const innerEnd = firstFoldRange.to.line - 1;
      for (let line = firstFoldLine + 1; line <= innerEnd; line++) {
        if (!mightBeFoldableLine(cmInstance, line, props.format, lastLine, tabSize)) continue;
        line = foldLine(line);
      }

      // 若子级全部已折叠或不存在可折叠子级，则连同顶层容器一并收起
      if (foldedCount === 0) {
        foldLine(firstFoldLine, firstFoldRange);
      }
      return;
    }

    for (let line = firstFoldLine; line <= lastLine; line++) {
      if (line !== firstFoldLine) {
        if (!mightBeFoldableLine(cmInstance, line, props.format, lastLine, tabSize)) continue;
      }
      line = foldLine(line, line === firstFoldLine ? firstFoldRange : undefined);
    }
  });

  cmInstance.refresh();
  return foldedCount;
}

function unfoldAll(): number {
  if (!cmInstance) return 0;
  let clearedCount = 0;

  cmInstance.operation(() => {
    const marks = cmInstance.getAllMarks();
    for (let i = 0; i < marks.length; i++) {
      if (marks[i].__isFold) {
        marks[i].clear();
        clearedCount++;
      }
    }
  });

  cmInstance.refresh();
  return clearedCount;
}

defineExpose({
  jumpToLine,
  refresh,
  focus,
  foldAll,
  unfoldAll,
});

onMounted(() => {
  if (!hostRef.value) return;

  const initialTier = detectPerfTier(props.modelValue);
  activeTier = initialTier;
  lastSyncedValue = props.modelValue;
  const isHugeSingle = initialTier === "huge-single-line";
  const isLarge = initialTier !== "normal";

  cmInstance = CodeMirror(hostRef.value, {
    value: props.modelValue,
    mode: isHugeSingle ? null : resolveMode(props.format),
    readOnly: props.readOnly,
    placeholder: props.placeholder,
    lineNumbers: true,
    lineWrapping: isHugeSingle ? false : props.lineWrapping,
    foldGutter: buildFoldGutterOption(props.format, initialTier),
    foldOptions: buildFoldOptions(props.format, initialTier),
    gutters: ["CodeMirror-linenumbers", "CodeMirror-foldgutter"],
    matchBrackets: !isLarge,
    styleActiveLine: !props.readOnly && !isLarge,
    maxHighlightLength: isHugeSingle ? 1000 : isLarge ? 2000 : 10000,
    tabSize: props.indentUnit,
    indentUnit: props.indentUnit,
    indentWithTabs: props.indentWithTabs,
    viewportMargin: isHugeSingle ? 10 : isLarge ? 12 : 20,
    autoRefresh: true,
  });

  cmInstance.on("change", () => {
    if (!cmInstance) return;
    const nextValue: string = cmInstance.getValue();
    if (nextValue === lastSyncedValue) return;
    lastSyncedValue = nextValue;
    const nextTier = detectPerfTier(nextValue);
    if (nextTier !== activeTier) {
      cmInstance.operation(() => {
        applyPerfOptionsForTier(nextTier, props.format, props.lineWrapping, props.readOnly);
      });
    }
    emit("update:modelValue", nextValue);
  });

  applyErrorHighlight(props.errorLine);

  if (typeof ResizeObserver !== "undefined") {
    const rect = hostRef.value.getBoundingClientRect();
    lastObservedWidth = Math.round(rect.width);
    lastObservedHeight = Math.round(rect.height);

    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextWidth = Math.round(entry.contentRect.width);
      const nextHeight = Math.round(entry.contentRect.height);
      if (
        Math.abs(nextWidth - lastObservedWidth) < 1 &&
        Math.abs(nextHeight - lastObservedHeight) < 1
      ) {
        return;
      }
      lastObservedWidth = nextWidth;
      lastObservedHeight = nextHeight;

      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
      }
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = null;
        cmInstance?.refresh();
      });
    });
    resizeObserver.observe(hostRef.value);
  }
});

onActivated(() => {
  nextTick(() => {
    cmInstance?.refresh();
  });
});

onBeforeUnmount(() => {
  if (resizeRafId !== null) {
    cancelAnimationFrame(resizeRafId);
    resizeRafId = null;
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
  clearErrorHighlight();
  if (cmInstance) {
    const wrapper = cmInstance.getWrapperElement?.();
    wrapper?.remove();
    cmInstance = null;
  }
});

watch(
  () => props.modelValue,
  (val) => {
    // 直接引用比对，避免大文本下无谓调用 cm.getValue() 重新拼接 7,000+ 行字符串
    if (!cmInstance || val === lastSyncedValue) return;
    lastSyncedValue = val;
    const nextTier = detectPerfTier(val);
    cmInstance.operation(() => {
      // 务必在 setValue 之前降载到目标性能档与换行状态，防止大文本写入瞬间触发同步分词与软换行测量
      if (nextTier !== activeTier) {
        applyPerfOptionsForTier(nextTier, props.format, props.lineWrapping, props.readOnly);
      } else {
        const targetWrap = nextTier === "huge-single-line" ? false : props.lineWrapping;
        if (cmInstance.getOption("lineWrapping") !== targetWrap) {
          cmInstance.setOption("lineWrapping", targetWrap);
        }
      }
      cmInstance.setValue(val);
      applyErrorHighlight(props.errorLine);
    });
  }
);

watch(
  () => props.format,
  (fmt) => {
    if (!cmInstance) return;
    cmInstance.operation(() => {
      const marks = cmInstance.getAllMarks();
      for (let i = 0; i < marks.length; i++) {
        if (marks[i].__isFold) marks[i].clear();
      }
      applyPerfOptionsForTier(activeTier, fmt, props.lineWrapping, props.readOnly);
    });
  }
);

watch(
  () => props.readOnly,
  (ro) => {
    if (!cmInstance) return;
    cmInstance.setOption("readOnly", ro);
    cmInstance.setOption("styleActiveLine", !ro && activeTier === "normal");
  }
);

watch(
  () => props.placeholder,
  (ph) => {
    cmInstance?.setOption("placeholder", ph);
  }
);

watch(
  () => props.lineWrapping,
  (wrap) => {
    if (!cmInstance) return;
    const targetWrap = activeTier === "huge-single-line" ? false : wrap;
    if (cmInstance.getOption("lineWrapping") !== targetWrap) {
      cmInstance.setOption("lineWrapping", targetWrap);
    }
  }
);

watch(
  () => [props.indentUnit, props.indentWithTabs] as const,
  ([unit, tabs]) => {
    if (!cmInstance) return;
    cmInstance.setOption("tabSize", unit);
    cmInstance.setOption("indentUnit", unit);
    cmInstance.setOption("indentWithTabs", tabs);
  }
);

watch(
  () => props.errorLine,
  (line) => {
    applyErrorHighlight(line);
  }
);
</script>

<style scoped lang="scss">
.fc-cm-shell {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 460px;
  overflow: hidden;
  background: var(--ai-paper);
  border: 1.5px solid var(--ai-border);
  border-radius: 16px;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.fc-cm-shell:focus-within {
  border-color: var(--ai-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ai-primary) 16%, transparent);
}

.fc-cm-shell--readonly {
  background: var(--ai-bg-card);
}

.fc-cm-shell--error {
  border-color: var(--ai-red);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ai-red) 14%, transparent);
}

.fc-cm-host {
  width: 100%;
  height: 100%;
  min-height: 460px;
}

.fc-cm-host :deep(.CodeMirror) {
  width: 100%;
  height: 100%;
  min-height: 460px;
  font-family:
    "JetBrains Mono", "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 13px;
  line-height: 1.65;
  color: var(--ai-text);
  background: transparent;
}

.fc-cm-host :deep(.CodeMirror-gutters) {
  background: var(--ai-bg-card);
  border-right: 1px solid var(--ai-border);
}

.fc-cm-host :deep(.CodeMirror-linenumber) {
  padding: 0 8px 0 6px;
  font-size: 12px;
  color: var(--ai-text-3);
}

.fc-cm-host :deep(.CodeMirror-foldgutter) {
  width: 14px;
}

.fc-cm-host :deep(.CodeMirror-foldgutter-open),
.fc-cm-host :deep(.CodeMirror-foldgutter-folded) {
  color: var(--ai-text-2);
  cursor: pointer;
}

.fc-cm-host :deep(.CodeMirror-foldmarker) {
  padding: 0 5px;
  margin: 0 2px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  color: var(--ai-leaf-d);
  text-shadow: none;
  background: var(--ai-leaf-l);
  border-radius: 6px;
}

.fc-cm-host :deep(.CodeMirror-cursor) {
  border-left: 2px solid var(--ai-primary-active);
}

.fc-cm-host :deep(.CodeMirror-selected) {
  background: color-mix(in srgb, var(--ai-primary) 22%, transparent);
}

.fc-cm-host :deep(.CodeMirror-focused .CodeMirror-selected) {
  background: color-mix(in srgb, var(--ai-primary) 26%, transparent);
}

.fc-cm-host :deep(.CodeMirror-activeline-background) {
  background: color-mix(in srgb, var(--ai-leaf-l) 26%, transparent);
}

.fc-cm-host :deep(.CodeMirror-matchingbracket) {
  font-weight: 800;
  color: var(--ai-text);
  background: color-mix(in srgb, var(--ai-warning) 42%, transparent);
  border-radius: 3px;
}

.fc-cm-host :deep(.CodeMirror-nonmatchingbracket) {
  color: var(--ai-red);
  background: color-mix(in srgb, var(--ai-red) 16%, transparent);
  border-radius: 3px;
}

.fc-cm-host :deep(.CodeMirror-placeholder) {
  color: var(--ai-text-3);
}

.fc-cm-host :deep(.fc-cm-error-line) {
  background: color-mix(in srgb, var(--ai-red) 18%, transparent);
}

/* 动森暖纸语法高亮配色（全部基于 --ai-* token） */
.fc-cm-host :deep(.cm-property) {
  font-weight: 700;
  color: var(--ai-text);
}

.fc-cm-host :deep(.cm-string),
.fc-cm-host :deep(.cm-string-2) {
  color: var(--ai-leaf-d);
}

.fc-cm-host :deep(.cm-number) {
  color: var(--ai-info);
}

.fc-cm-host :deep(.cm-atom) {
  font-weight: 700;
  color: var(--ai-primary-active);
}

.fc-cm-host :deep(.cm-keyword),
.fc-cm-host :deep(.cm-tag),
.fc-cm-host :deep(.cm-meta) {
  font-weight: 700;
  color: var(--ai-red);
}

.fc-cm-host :deep(.cm-attribute),
.fc-cm-host :deep(.cm-variable),
.fc-cm-host :deep(.cm-variable-2) {
  color: color-mix(in srgb, var(--ai-info) 78%, var(--ai-text));
}

.fc-cm-host :deep(.cm-def),
.fc-cm-host :deep(.cm-builtin) {
  font-weight: 700;
  color: color-mix(in srgb, var(--ai-primary-active) 85%, var(--ai-text));
}

.fc-cm-host :deep(.cm-operator),
.fc-cm-host :deep(.cm-punctuation),
.fc-cm-host :deep(.cm-bracket) {
  color: var(--ai-text-2);
}

.fc-cm-host :deep(.cm-comment) {
  font-style: italic;
  color: var(--ai-text-3);
}

.fc-cm-host :deep(.cm-error) {
  color: var(--ai-red);
  text-decoration: underline wavy var(--ai-red);
}
</style>
