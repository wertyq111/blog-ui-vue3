import {
  chineseToUnicode,
  extractJsonErrorLocation,
  FormatParseError,
  getIndentString,
  sortObjectKeysDeep,
} from "../helpers";
import type { FormatOptions, ParseResult, SerializeResult } from "../types";

/** 解析 JSON 文本，语法错误时返回精确的 1-based 行列号 */
export function parseJson(input: string): ParseResult {
  if (!input.trim()) {
    throw new FormatParseError("请输入 JSON 内容", 1, 1);
  }
  try {
    const value = JSON.parse(input);
    return { value, warnings: [] };
  } catch (err) {
    const loc = extractJsonErrorLocation(input, err);
    throw new FormatParseError(`JSON 语法错误：${loc.message}`, loc.line, loc.column);
  }
}

/** 序列化数据为 JSON 文本 */
export function stringifyJson(
  value: unknown,
  options: FormatOptions,
  minify = false
): SerializeResult {
  const normalized = options.jsonSortKeys ? sortObjectKeysDeep(value) : value;
  const space = minify ? undefined : getIndentString(options.indent);
  const raw = JSON.stringify(normalized, null, space);
  let output = raw === undefined ? "null" : raw;
  if (options.jsonEscapeUnicode) {
    output = chineseToUnicode(output);
  }
  return { output, warnings: [] };
}

/** 格式化 JSON */
export function formatJson(input: string, options: FormatOptions): SerializeResult {
  const parsed = parseJson(input);
  const serialized = stringifyJson(parsed.value, options, false);
  return {
    output: serialized.output,
    warnings: [...parsed.warnings, ...serialized.warnings],
  };
}

/** 压缩 JSON 为单行 */
export function minifyJson(input: string, options: FormatOptions): SerializeResult {
  const parsed = parseJson(input);
  const serialized = stringifyJson(parsed.value, options, true);
  return {
    output: serialized.output,
    warnings: [...parsed.warnings, ...serialized.warnings],
  };
}
