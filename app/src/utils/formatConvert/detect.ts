import { XMLValidator } from "fast-xml-parser";
import * as yaml from "js-yaml";
import { parsePhpArray } from "./adapters/phpArray";
import { parseQuery } from "./adapters/query";
import type { FormatId } from "./types";

/** 超过该长度走 O(1) 头尾采样快路径，避免大文本（如 777 KB 100ppi）触发全量同步解析 */
const LARGE_INPUT_THRESHOLD = 16 * 1024;
const HEAD_SAMPLE_SIZE = 4096;
const TAIL_SAMPLE_SIZE = 1024;

const PHP_START_RE =
  /^(?:<\?(?:php\b|\s)|(?:return\s+|\$[A-Za-z_\x80-\xff][A-Za-z0-9_\x80-\xff]*\s*=\s*)?(?:array\s*\(|\[))/i;
const PHP_EXPLICIT_RE =
  /^(?:<\?(?:php\b|\s)|return\s+|\$[A-Za-z_\x80-\xff][A-Za-z0-9_\x80-\xff]*\s*=|array\s*\()/i;
const PHP_SHORT_ARRAY_SYNTAX_RE =
  /^\[\s*(?:(?:\/\/[^\n]*\n|#[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*)(?:'|(?:(?:"(?:[^"\\]|\\.)*"|\d+)\s*=>)|\[\s*(?:'|(?:(?:"(?:[^"\\]|\\.)*"|\d+)\s*=>))|array\s*\()/i;
const JSON_OBJECT_START_RE = /^\{\s*(?:"|\})/;
const JSON_ARRAY_OF_OBJECTS_RE = /^\[\s*\{\s*(?:"|\})/;
const JSON_ARRAY_START_RE = /^\[\s*(?:\{|\[|"|-?\d|true\b|false\b|null\b|\])/;
const FULL_URL_WITH_QUERY_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/\S+\?\S+/;
const YAML_MAPPING_LINE_RE = /^[\w\u4e00-\u9fa5"'@.-]+\s*:(?:\s|$)/;
const YAML_SEQUENCE_LINE_RE = /^-\s+\S/;
const QUERY_LINE_RE = /^[?&]?[^:=\s][^=\r\n]*=.*/;

/** 剥离前导 C/PHP 风格注释，便于识别注释开头的 PHP 数组片段 */
function stripLeadingPhpComments(input: string): string {
  let rest = input.trimStart();
  while (rest) {
    if (rest.startsWith("//")) {
      const nl = rest.indexOf("\n");
      rest = nl === -1 ? "" : rest.slice(nl + 1).trimStart();
      continue;
    }
    if (rest.startsWith("/*")) {
      const end = rest.indexOf("*/", 2);
      if (end === -1) break;
      rest = rest.slice(end + 2).trimStart();
      continue;
    }
    break;
  }
  return rest;
}

function isWhitespaceCode(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13 || code === 0xfeff;
}

/** O(1) 定位去除首尾空白后的切片边界，避免对大文本调用整串 .trim() 拷贝 */
function findTrimBounds(input: string): { start: number; end: number } | null {
  const len = input.length;
  let start = 0;
  while (start < len && isWhitespaceCode(input.charCodeAt(start))) {
    start++;
  }
  if (start >= len) {
    return null;
  }
  let end = len - 1;
  while (end > start && isWhitespaceCode(input.charCodeAt(end))) {
    end--;
  }
  return { start, end };
}

function canParsePhp(input: string): boolean {
  try {
    parsePhpArray(input);
    return true;
  } catch {
    return false;
  }
}

function canParseQuery(input: string): boolean {
  try {
    parseQuery(input);
    return true;
  } catch {
    return false;
  }
}

/**
 * 大文本（> 16 KB）专用 O(1) 头尾采样识别：
 * 仅截取前 4 KB 与尾 1 KB，不扫描/拷贝全文、不触发全量 JSON/XML/YAML/PHP 解析。
 */
function detectLargeFormat(
  head: string,
  tail: string
): { format: FormatId; confidence: number } | null {
  // 1. 显式 PHP 标记或注释后的 array(/return/$var =
  if (/^<\?(?:php\b|\s)/i.test(head)) {
    return { format: "php", confidence: 0.96 };
  }
  const phpHead = stripLeadingPhpComments(head);
  if (PHP_EXPLICIT_RE.test(phpHead)) {
    return { format: "php", confidence: 0.95 };
  }

  // 2. XML：<?xml 或尖括号首尾包裹
  if (/^<\?xml\b/i.test(head)) {
    return { format: "xml", confidence: 0.98 };
  }
  if (
    head.startsWith("<") &&
    tail.endsWith(">") &&
    /^<(?:!--|[A-Za-z_][\w:.-]*(?:[\s/>]|$))/.test(head)
  ) {
    return { format: "xml", confidence: 0.95 };
  }

  // 3. JSON 与 PHP 5.4+ 短数组 [...] 区分
  if (head.startsWith("{") && tail.endsWith("}") && JSON_OBJECT_START_RE.test(head)) {
    return { format: "json", confidence: 0.96 };
  }
  if (phpHead.startsWith("[")) {
    const endsLikePhp = /\](?:\s*;)?(?:\s*\?>)?$/.test(tail);
    if (PHP_SHORT_ARRAY_SYNTAX_RE.test(phpHead)) {
      return { format: "php", confidence: 0.94 };
    }
    if (tail.endsWith("]")) {
      if (JSON_ARRAY_OF_OBJECTS_RE.test(phpHead) || JSON_ARRAY_START_RE.test(phpHead)) {
        return { format: "json", confidence: 0.96 };
      }
    }
    if (endsLikePhp && (phpHead.includes("=>") || /['"]\s*=>/.test(phpHead))) {
      return { format: "php", confidence: 0.92 };
    }
  }

  // 4. URL Query（单行 URL / ? / key=val&... 或多行 key=val）
  const headHasNewline = /[\r\n]/.test(head);
  if (!headHasNewline) {
    if (FULL_URL_WITH_QUERY_RE.test(head)) {
      return { format: "query", confidence: 0.95 };
    }
    if (head.startsWith("?") && head.includes("=")) {
      return { format: "query", confidence: 0.93 };
    }
    if (head.includes("=") && head.includes("&") && !YAML_MAPPING_LINE_RE.test(head)) {
      return { format: "query", confidence: 0.9 };
    }
  }

  // 提取前 4 KB 中的完整行（丢弃末行截断片段），区分多行 Query 与 YAML
  const rawLines = head.split(/\r?\n/);
  const completeLines = (rawLines.length > 1 ? rawLines.slice(0, -1) : rawLines)
    .map((line) => line.trim())
    .filter(Boolean);

  const looksLikeYaml =
    head.startsWith("---") ||
    completeLines.some(
      (line) =>
        !line.startsWith("#") &&
        (YAML_MAPPING_LINE_RE.test(line) || YAML_SEQUENCE_LINE_RE.test(line))
    );

  if (
    !looksLikeYaml &&
    completeLines.length > 0 &&
    completeLines.every((l) => QUERY_LINE_RE.test(l))
  ) {
    return { format: "query", confidence: 0.88 };
  }

  // 5. YAML
  if (looksLikeYaml) {
    return { format: "yaml", confidence: head.startsWith("---") ? 0.92 : 0.88 };
  }

  // 6. 轻微语法错误兜底启发式
  if (/^<[A-Za-z_][\w:.-]*(?:[\s/>]|$)/.test(head)) {
    return { format: "xml", confidence: 0.75 };
  }
  if (head.startsWith("{") || head.startsWith("[")) {
    return { format: "json", confidence: 0.72 };
  }

  return null;
}

/**
 * 自动识别输入文本的格式类型，返回最匹配的格式与置信度（0~1）。
 * 超过 16 KB 时走 O(1) 头尾采样快路径（前 4 KB + 尾 1 KB），避免大文本阻塞主线程；
 * 无法识别或空白输入时返回 null。
 */
export function detectFormat(input: string): { format: FormatId; confidence: number } | null {
  const bounds = findTrimBounds(input);
  if (!bounds) {
    return null;
  }

  const trimmedLen = bounds.end - bounds.start + 1;
  if (trimmedLen > LARGE_INPUT_THRESHOLD) {
    const head = input.slice(
      bounds.start,
      Math.min(bounds.end + 1, bounds.start + HEAD_SAMPLE_SIZE)
    );
    const tail = input.slice(
      Math.max(bounds.start, bounds.end + 1 - TAIL_SAMPLE_SIZE),
      bounds.end + 1
    );
    return detectLargeFormat(head, tail);
  }

  const trimmed =
    bounds.start === 0 && bounds.end === input.length - 1
      ? input
      : input.slice(bounds.start, bounds.end + 1);

  // 1. 显式 PHP 起始特征（先于 XML 判定，防止 <?php 被误判为 XML）
  if (/^<\?(?:php\b|\s)/i.test(trimmed)) {
    return { format: "php", confidence: canParsePhp(trimmed) ? 0.98 : 0.82 };
  }

  // 2. XML：<?xml、注释+标签，或尖括号包裹且通过 XMLValidator
  if (/^<\?xml\b/i.test(trimmed)) {
    const valid = XMLValidator.validate(trimmed, { allowBooleanAttributes: true }) === true;
    return { format: "xml", confidence: valid ? 0.99 : 0.8 };
  }
  if (trimmed.startsWith("<") && trimmed.endsWith(">")) {
    if (XMLValidator.validate(trimmed, { allowBooleanAttributes: true }) === true) {
      return { format: "xml", confidence: 0.98 };
    }
  }

  // 3. JSON：标准对象或数组
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      JSON.parse(trimmed);
      return { format: "json", confidence: 0.98 };
    } catch {
      // 解析失败时继续尝试 PHP 短数组或容错启发式
    }
  }

  // 4. PHP Array（支持 array(...)、var_export、return [...]、$arr = ...、注释开头及含 => 或单引号的 [...]）
  const phpCandidate = stripLeadingPhpComments(trimmed);
  if (PHP_START_RE.test(phpCandidate)) {
    if (canParsePhp(trimmed)) {
      return {
        format: "php",
        confidence: PHP_EXPLICIT_RE.test(phpCandidate) || trimmed.includes("=>") ? 0.96 : 0.92,
      };
    }
  }

  // 5. 完整 URL 查询串或 ? 开头的 Query
  if (!/[\r\n]/.test(trimmed)) {
    if (FULL_URL_WITH_QUERY_RE.test(trimmed) && canParseQuery(trimmed)) {
      return { format: "query", confidence: 0.96 };
    }
    if (trimmed.startsWith("?") && trimmed.includes("=") && canParseQuery(trimmed)) {
      return { format: "query", confidence: 0.94 };
    }
  }

  // 6. 单行或多行 URL Query（排除包含 YAML `key: value` 映射特征的文本）
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const looksLikeYamlMapping = lines.some(
    (line) =>
      !line.startsWith("#") && (YAML_MAPPING_LINE_RE.test(line) || YAML_SEQUENCE_LINE_RE.test(line))
  );

  if (!looksLikeYamlMapping) {
    if (lines.length === 1 && trimmed.includes("=") && canParseQuery(trimmed)) {
      return { format: "query", confidence: trimmed.includes("&") ? 0.92 : 0.84 };
    }
    if (
      lines.length > 1 &&
      lines.every((line) => QUERY_LINE_RE.test(line)) &&
      canParseQuery(trimmed)
    ) {
      return { format: "query", confidence: 0.88 };
    }
  }

  // 7. YAML：支持 --- 起始、键值对映射与列表序列
  if (trimmed.startsWith("---") || looksLikeYamlMapping) {
    try {
      const loaded = yaml.load(trimmed, { schema: yaml.CORE_SCHEMA });
      if (loaded !== null && typeof loaded === "object") {
        return {
          format: "yaml",
          confidence: trimmed.startsWith("---") || lines.length > 1 ? 0.9 : 0.82,
        };
      }
    } catch {
      // 解析失败进入下方容错启发式
    }
  }

  // 8. JSON 标量字面量（如带引号的 JSON 字符串、布尔、数字）
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    trimmed === "true" ||
    trimmed === "false" ||
    trimmed === "null"
  ) {
    try {
      JSON.parse(trimmed);
      return { format: "json", confidence: 0.65 };
    } catch {
      // 忽略
    }
  }

  // 9. 轻微语法错误时的兜底启发式（便于自动选定源格式并定位准确语法错误）
  if (PHP_EXPLICIT_RE.test(phpCandidate)) {
    return { format: "php", confidence: 0.78 };
  }
  if (/^<[A-Za-z_][\w:.-]*(?:[\s/>]|$)/.test(trimmed)) {
    return { format: "xml", confidence: 0.75 };
  }
  if (trimmed.startsWith("[") && (trimmed.includes("=>") || trimmed.includes("'"))) {
    return { format: "php", confidence: 0.74 };
  }
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return { format: "json", confidence: 0.72 };
  }
  if (FULL_URL_WITH_QUERY_RE.test(trimmed) || (trimmed.startsWith("?") && trimmed.includes("="))) {
    return { format: "query", confidence: 0.7 };
  }
  if (trimmed.startsWith("---") || looksLikeYamlMapping) {
    return { format: "yaml", confidence: 0.65 };
  }

  return null;
}
