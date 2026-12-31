<!-- 格式转换动态参数栏 -->
<template>
  <div class="fc-opt-bar">
    <!-- 通用选项：缩进 -->
    <div class="fc-opt-group">
      <span class="fc-opt-label">缩进</span>
      <AnimalSelect
        :model-value="modelValue.indent"
        class="fc-opt-select"
        :options="INDENT_OPTIONS"
        :disabled="disabled"
        @update:model-value="handleIndentChange"
      />
    </div>

    <!-- JSON 选项与快捷处理 -->
    <template v-if="showJson">
      <span class="fc-opt-sep" aria-hidden="true"></span>
      <div class="fc-opt-group">
        <span class="fc-opt-group-tag">JSON</span>
        <label class="fc-opt-toggle" title="递归按字典序升序排列对象 Key">
          <Switch
            :model-value="modelValue.jsonSortKeys"
            size="small"
            :disabled="disabled"
            @update:model-value="updateOption('jsonSortKeys', Boolean($event))"
          />
          <span>Key 排序</span>
        </label>
        <label class="fc-opt-toggle" title="关闭时保留中文原文；开启后将非 ASCII 字符转为 \uXXXX">
          <Switch
            :model-value="modelValue.jsonEscapeUnicode"
            size="small"
            :disabled="disabled"
            @update:model-value="updateOption('jsonEscapeUnicode', Boolean($event))"
          />
          <span>转义 Unicode</span>
        </label>
        <div class="fc-opt-actions">
          <Button
            type="default"
            size="small"
            :disabled="disabled"
            @click="emit('json-action', 'escape')"
          >
            转义
          </Button>
          <Button
            type="default"
            size="small"
            :disabled="disabled"
            @click="emit('json-action', 'unescape')"
          >
            去转义
          </Button>
          <Button
            type="default"
            size="small"
            :disabled="disabled"
            @click="emit('json-action', 'unicodeToChinese')"
          >
            Unicode → 中文
          </Button>
          <Button
            type="default"
            size="small"
            :disabled="disabled"
            @click="emit('json-action', 'chineseToUnicode')"
          >
            中文 → Unicode
          </Button>
        </div>
      </div>
    </template>

    <!-- XML 选项 -->
    <template v-if="showXml">
      <span class="fc-opt-sep" aria-hidden="true"></span>
      <div class="fc-opt-group">
        <span class="fc-opt-group-tag">XML</span>
        <div class="fc-opt-inline">
          <span class="fc-opt-label">根节点</span>
          <Input
            :model-value="modelValue.xmlRootName"
            class="fc-opt-root-input"
            size="small"
            placeholder="root"
            :disabled="disabled"
            @update:model-value="updateOption('xmlRootName', String($event ?? ''))"
          />
        </div>
        <label class="fc-opt-toggle" title="保留 XML 节点属性（前缀 @_，文本节点 #text）">
          <Switch
            :model-value="modelValue.xmlPreserveAttributes"
            size="small"
            :disabled="disabled"
            @update:model-value="updateOption('xmlPreserveAttributes', Boolean($event))"
          />
          <span>保留属性</span>
        </label>
        <label class="fc-opt-toggle" title="输出头部 <?xml version='1.0' encoding='UTF-8'?> 声明">
          <Switch
            :model-value="modelValue.xmlDeclaration"
            size="small"
            :disabled="disabled"
            @update:model-value="updateOption('xmlDeclaration', Boolean($event))"
          />
          <span>XML 声明</span>
        </label>
        <label class="fc-opt-toggle" title="关闭可保护银行账号/单号等纯数字字符串的前导零">
          <Switch
            :model-value="modelValue.xmlParsePrimitives"
            size="small"
            :disabled="disabled"
            @update:model-value="updateOption('xmlParsePrimitives', Boolean($event))"
          />
          <span>类型推断</span>
        </label>
      </div>
    </template>

    <!-- PHP Array 选项 -->
    <template v-if="showPhp">
      <span class="fc-opt-sep" aria-hidden="true"></span>
      <div class="fc-opt-group fc-opt-group--php">
        <span class="fc-opt-group-tag">PHP</span>
        <button
          type="button"
          class="fc-php53-btn"
          :class="{ 'is-active': modelValue.phpCompat53 }"
          :aria-pressed="modelValue.phpCompat53"
          :disabled="disabled"
          :title="
            modelValue.phpCompat53
              ? '已开启 PHP ≤ 5.3 兼容：输出严格使用 array(...) 且不含短数组 [...] 或 \\u{...}'
              : '点击开启 PHP ≤ 5.3 兼容模式：切换为 array(...) 语法（当前默认 PHP 5.4+ [...]）'
          "
          @click="updateOption('phpCompat53', !modelValue.phpCompat53)"
        >
          <span class="fc-php53-btn__dot" aria-hidden="true"></span>
          <span class="fc-php53-btn__title">兼容 PHP ≤ 5.3</span>
          <span class="fc-php53-btn__state">
            {{ modelValue.phpCompat53 ? "array(...)" : "默认 [...]" }}
          </span>
        </button>

        <div class="fc-opt-segment" role="group" aria-label="PHP 字符串引号风格">
          <button
            v-for="item in PHP_QUOTE_OPTIONS"
            :key="item.value"
            type="button"
            class="fc-opt-segment__btn"
            :class="{ 'is-active': modelValue.phpQuoteStyle === item.value }"
            :disabled="disabled"
            @click="updateOption('phpQuoteStyle', item.value)"
          >
            {{ item.label }}
          </button>
        </div>

        <label class="fc-opt-toggle" title="多行格式化时在末项保留尾随逗号（压缩模式自动关闭）">
          <Switch
            :model-value="modelValue.phpTrailingComma"
            size="small"
            :disabled="disabled"
            @update:model-value="updateOption('phpTrailingComma', Boolean($event))"
          />
          <span>尾随逗号</span>
        </label>

        <label class="fc-opt-toggle" title="在数组外层包裹 return ...; 方便直接作为 PHP 配置文件">
          <Switch
            :model-value="modelValue.phpWrapReturn"
            size="small"
            :disabled="disabled"
            @update:model-value="updateOption('phpWrapReturn', Boolean($event))"
          />
          <span>return 包装</span>
        </label>
      </div>
    </template>

    <!-- URL Query 选项 -->
    <template v-if="showQuery">
      <span class="fc-opt-sep" aria-hidden="true"></span>
      <div class="fc-opt-group">
        <span class="fc-opt-group-tag">Query</span>
        <label class="fc-opt-toggle" title="开启后对中文与特殊字符做 URL 百分号编码">
          <Switch
            :model-value="modelValue.queryEncode"
            size="small"
            :disabled="disabled"
            @update:model-value="updateOption('queryEncode', Boolean($event))"
          />
          <span>URL 编码</span>
        </label>
      </div>
    </template>

    <div class="fc-opt-spacer"></div>
    <button
      type="button"
      class="fc-opt-reset"
      :disabled="disabled"
      title="恢复所有转换参数为默认值"
      @click="emit('reset-options')"
    >
      恢复默认参数
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Button, Input, Switch } from "animal-island-vue";

import AnimalSelect from "@/components/AnimalSelect/index.vue";
import type { FormatId, FormatOptions, IndentOption, PhpQuoteStyle } from "@/utils/formatConvert";

defineOptions({ name: "FormatOptionsBar" });

export type JsonQuickAction = "escape" | "unescape" | "unicodeToChinese" | "chineseToUnicode";

const props = withDefaults(
  defineProps<{
    modelValue: FormatOptions;
    sourceFormat: FormatId;
    targetFormat: FormatId;
    disabled?: boolean;
  }>(),
  {
    disabled: false,
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: FormatOptions];
  "json-action": [action: JsonQuickAction];
  "reset-options": [];
}>();

const INDENT_OPTIONS: Array<{ key: IndentOption; label: string }> = [
  { key: "2", label: "2 空格" },
  { key: "4", label: "4 空格" },
  { key: "tab", label: "Tab 缩进" },
];

const PHP_QUOTE_OPTIONS: Array<{ value: PhpQuoteStyle; label: string }> = [
  { value: "single", label: "单引号 '...'" },
  { value: "double", label: '双引号 "..."' },
];

const showJson = computed(() => props.sourceFormat === "json" || props.targetFormat === "json");
const showXml = computed(() => props.sourceFormat === "xml" || props.targetFormat === "xml");
const showPhp = computed(() => props.sourceFormat === "php" || props.targetFormat === "php");
const showQuery = computed(() => props.sourceFormat === "query" || props.targetFormat === "query");

function updateOption<K extends keyof FormatOptions>(key: K, value: FormatOptions[K]): void {
  emit("update:modelValue", {
    ...props.modelValue,
    [key]: value,
  });
}

function handleIndentChange(val: string): void {
  if (val === "2" || val === "4" || val === "tab") {
    updateOption("indent", val);
  }
}
</script>

<style scoped lang="scss">
.fc-opt-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: center;
  width: 100%;
  padding-top: 12px;
  border-top: 1.5px dashed color-mix(in srgb, var(--ai-leaf-d) 20%, transparent);
}

.fc-opt-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
}

.fc-opt-group-tag {
  padding: 2px 9px;
  font-size: 11px;
  font-weight: 800;
  color: var(--ai-leaf-d);
  letter-spacing: 0.4px;
  background: var(--ai-leaf-l);
  border-radius: 999px;
}

.fc-opt-sep {
  width: 1px;
  height: 20px;
  background: var(--ai-border);
}

.fc-opt-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
  white-space: nowrap;
}

.fc-opt-select {
  width: 116px;
}

.fc-opt-inline {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.fc-opt-root-input {
  width: 112px;
}

.fc-opt-toggle {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text);
  cursor: pointer;
  user-select: none;
}

.fc-opt-actions {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.fc-php53-btn {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  padding: 5px 12px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  color: var(--ai-text);
  cursor: pointer;
  background: var(--ai-paper);
  border: 2px solid var(--ai-border);
  border-radius: 999px;
  box-shadow: 0 3px 0 0 var(--ai-shadow-color);
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    transform 0.14s ease,
    box-shadow 0.14s ease;
}

.fc-php53-btn:hover:not(:disabled) {
  border-color: var(--ai-leaf);
  transform: translateY(-1px);
}

.fc-php53-btn:active:not(:disabled) {
  box-shadow: 0 1px 0 0 var(--ai-shadow-color);
  transform: translateY(1px);
}

.fc-php53-btn.is-active {
  color: var(--ai-leaf-d);
  background: var(--ai-leaf-l);
  border-color: var(--ai-leaf-d);
  box-shadow: 0 3px 0 0 var(--ai-leaf-d);
}

.fc-php53-btn.is-active:active:not(:disabled) {
  box-shadow: 0 1px 0 0 var(--ai-leaf-d);
}

.fc-php53-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.fc-php53-btn__dot {
  width: 8px;
  height: 8px;
  background: var(--ai-text-3);
  border-radius: 50%;
  transition: background 0.16s ease;
}

.fc-php53-btn.is-active .fc-php53-btn__dot {
  background: var(--ai-success);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ai-success) 24%, transparent);
}

.fc-php53-btn__state {
  padding: 1px 7px;
  font-family:
    "JetBrains Mono", "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 11px;
  font-weight: 700;
  color: var(--ai-text-2);
  background: color-mix(in srgb, var(--ai-bg-2) 78%, transparent);
  border-radius: 999px;
}

.fc-php53-btn.is-active .fc-php53-btn__state {
  color: var(--ai-paper);
  background: var(--ai-leaf-d);
}

.fc-opt-segment {
  display: inline-flex;
  padding: 2px;
  background: var(--ai-bg-2);
  border: 1.5px solid var(--ai-border);
  border-radius: 999px;
}

.fc-opt-segment__btn {
  padding: 3px 10px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 999px;
  transition:
    background 0.16s ease,
    color 0.16s ease;
}

.fc-opt-segment__btn.is-active {
  color: var(--ai-text);
  background: var(--ai-paper);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--ai-shadow-color) 35%, transparent);
}

.fc-opt-spacer {
  flex: 1;
}

.fc-opt-reset {
  padding: 4px 10px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  color: var(--ai-text-2);
  cursor: pointer;
  background: transparent;
  border: 1px dashed var(--ai-border);
  border-radius: 999px;
  transition:
    color 0.16s ease,
    border-color 0.16s ease,
    background 0.16s ease;
}

.fc-opt-reset:hover:not(:disabled) {
  color: var(--ai-text);
  background: var(--ai-paper);
  border-color: var(--ai-leaf);
}

.fc-opt-reset:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
</style>
