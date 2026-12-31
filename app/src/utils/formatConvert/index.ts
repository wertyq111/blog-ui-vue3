import { formatJson, minifyJson, parseJson, stringifyJson } from "./adapters/json";
import {
  formatPhpArray,
  minifyPhpArray,
  parsePhpArray,
  stringifyPhpArray,
} from "./adapters/phpArray";
import { formatQuery, minifyQuery, parseQuery, stringifyQuery } from "./adapters/query";
import { formatXml, minifyXml, parseXml, stringifyXml } from "./adapters/xml";
import { formatYaml, minifyYaml, parseYaml, stringifyYaml } from "./adapters/yaml";
import {
  chineseToUnicode,
  escapeJsonString,
  resolveOptions,
  toErrorResult,
  unescapeJsonString,
  unicodeToChinese,
} from "./helpers";
import {
  DEFAULT_FORMAT_OPTIONS,
  FORMAT_META_LIST,
  getFormatMeta,
  type FormatErrorInfo,
  type FormatId,
  type FormatMeta,
  type FormatOptions,
  type FormatRunResult,
  type IndentOption,
  type ParseResult,
  type PhpQuoteStyle,
  type SerializeResult,
} from "./types";
import { detectFormat } from "./detect";

export {
  DEFAULT_FORMAT_OPTIONS,
  FORMAT_META_LIST,
  getFormatMeta,
  detectFormat,
  escapeJsonString,
  unescapeJsonString,
  unicodeToChinese,
  chineseToUnicode,
};

export type {
  FormatId,
  IndentOption,
  PhpQuoteStyle,
  FormatOptions,
  FormatErrorInfo,
  FormatRunResult,
  FormatMeta,
};

function parseByFormat(input: string, format: FormatId, options: FormatOptions): ParseResult {
  switch (format) {
    case "json":
      return parseJson(input);
    case "xml":
      return parseXml(input, options);
    case "yaml":
      return parseYaml(input);
    case "query":
      return parseQuery(input);
    case "php":
      return parsePhpArray(input);
  }
}

function serializeByFormat(
  value: unknown,
  format: FormatId,
  options: FormatOptions,
  minify: boolean
): SerializeResult {
  switch (format) {
    case "json":
      return stringifyJson(value, options, minify);
    case "xml":
      return stringifyXml(value, options, minify);
    case "yaml":
      return stringifyYaml(value, options, minify);
    case "query":
      return stringifyQuery(value, options, minify);
    case "php":
      return stringifyPhpArray(value, options, minify);
  }
}

/** 对指定格式的内容执行校验与美化格式化 */
export function runFormat(
  input: string,
  format: FormatId,
  options?: Partial<FormatOptions>
): FormatRunResult {
  const opts = resolveOptions(options);
  try {
    let result: SerializeResult;
    switch (format) {
      case "json":
        result = formatJson(input, opts);
        break;
      case "xml":
        result = formatXml(input, opts);
        break;
      case "yaml":
        result = formatYaml(input, opts);
        break;
      case "query":
        result = formatQuery(input, opts);
        break;
      case "php":
        result = formatPhpArray(input, opts);
        break;
    }
    return {
      ok: true,
      output: result.output,
      warnings: result.warnings,
    };
  } catch (err) {
    return toErrorResult(err);
  }
}

/** 对指定格式的内容执行校验与压缩（YAML 会输出紧凑流式并附带提示） */
export function runMinify(
  input: string,
  format: FormatId,
  options?: Partial<FormatOptions>
): FormatRunResult {
  const opts = resolveOptions(options);
  try {
    let result: SerializeResult;
    switch (format) {
      case "json":
        result = minifyJson(input, opts);
        break;
      case "xml":
        result = minifyXml(input, opts);
        break;
      case "yaml":
        result = minifyYaml(input, opts);
        break;
      case "query":
        result = minifyQuery(input, opts);
        break;
      case "php":
        result = minifyPhpArray(input, opts);
        break;
    }
    return {
      ok: true,
      output: result.output,
      warnings: result.warnings,
    };
  } catch (err) {
    return toErrorResult(err);
  }
}

/** 在 5 种格式间任意互转；当源格式与目标格式相同时自动执行同格式美化 */
export function runConvert(
  input: string,
  from: FormatId,
  to: FormatId,
  options?: Partial<FormatOptions>
): FormatRunResult {
  if (from === to) {
    return runFormat(input, from, options);
  }
  const opts = resolveOptions(options);
  try {
    const parsed = parseByFormat(input, from, opts);
    const serialized = serializeByFormat(parsed.value, to, opts, false);
    return {
      ok: true,
      output: serialized.output,
      warnings: [...parsed.warnings, ...serialized.warnings],
    };
  } catch (err) {
    return toErrorResult(err);
  }
}
