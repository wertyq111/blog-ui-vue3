import qs from "qs";
import { FormatParseError, offsetToLineColumn } from "../helpers";
import type { FormatOptions, ParseResult, SerializeResult } from "../types";

interface QuerySegment {
  raw: string;
  offset: number;
}

/**
 * 在 queryEncode=false 时仅对会破坏 Query 语法结构的控制/分隔符编码，
 * 其余字符（含中文与嵌套键名方括号）保持可读原样，同时确保往返解析无损。
 */
function encodeReadablePart(str: unknown): string {
  return String(str).replace(/[%&=#+\r\n]/g, (ch) => {
    const code = ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0");
    return `%${code}`;
  });
}

/** 校验并解码单个百分号编码片段，失败时返回出错位置相对于该片段的偏移量 */
function validatePercentEncoding(part: string, baseOffset: number, originalInput: string): string {
  for (let i = 0; i < part.length; i++) {
    if (part[i] === "%") {
      if (i + 2 >= part.length || !/^[0-9a-fA-F]{2}$/.test(part.slice(i + 1, i + 3))) {
        const loc = offsetToLineColumn(originalInput, baseOffset + i);
        throw new FormatParseError(
          `URL Query 百分号编码不合法（位置处的 "${part.slice(i, i + 3)}" 不是有效的 %XX 十六进制编码）`,
          loc.line,
          loc.column
        );
      }
      i += 2;
    }
  }
  try {
    return decodeURIComponent(part.replace(/\+/g, " "));
  } catch {
    // 定位第一个非法的 UTF-8 百分号序列起点
    const badIndex = part.indexOf("%");
    const loc = offsetToLineColumn(originalInput, baseOffset + (badIndex >= 0 ? badIndex : 0));
    throw new FormatParseError("URL Query 包含无效的 UTF-8 百分号编码序列", loc.line, loc.column);
  }
}

/** 校验 Query 键名中的方括号是否成对闭合（如 user[name]） */
function validateKeyBrackets(
  decodedKey: string,
  rawKey: string,
  baseOffset: number,
  originalInput: string
): void {
  let depth = 0;
  let lastOpenIdx = -1;
  for (let i = 0; i < decodedKey.length; i++) {
    const ch = decodedKey[i];
    if (ch === "[") {
      depth++;
      if (depth === 1) {
        lastOpenIdx = i;
      }
    } else if (ch === "]") {
      depth--;
      if (depth < 0) {
        const rawPos = rawKey.indexOf("]");
        const loc = offsetToLineColumn(originalInput, baseOffset + (rawPos >= 0 ? rawPos : 0));
        throw new FormatParseError(
          `URL Query 参数键名 "${decodedKey}" 存在多余的闭合方括号 ']'`,
          loc.line,
          loc.column
        );
      }
    }
  }
  if (depth > 0) {
    const rawPos = rawKey.lastIndexOf("[");
    const fallbackPos = lastOpenIdx >= 0 ? Math.min(lastOpenIdx, rawKey.length) : 0;
    const loc = offsetToLineColumn(
      originalInput,
      baseOffset + (rawPos >= 0 ? rawPos : fallbackPos)
    );
    throw new FormatParseError(
      `URL Query 参数键名 "${decodedKey}" 的方括号 '[' 未闭合`,
      loc.line,
      loc.column
    );
  }
}

/**
 * 从原始输入提取所有 Query 片段及其在原文中的精确字符偏移：
 * - 支持完整 http(s)://...?a=1&b=2#hash URL
 * - 支持 ?a=1&b=2#hash
 * - 支持单行 a=1&b=2 与多行一行一个 key=value 的格式化形式
 */
function extractQuerySegments(input: string): { segments: QuerySegment[]; warnings: string[] } {
  const warnings: string[] = [];
  const trimmed = input.trim();
  if (!trimmed) {
    throw new FormatParseError("请输入 URL Query 内容", 1, 1);
  }

  const leadingWs = input.indexOf(trimmed);
  const hasNewline = /[\r\n]/.test(trimmed);

  // 单行完整 URL 或 ? 开头的查询串
  if (!hasNewline) {
    const isFullUrl = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
    const qIdx = trimmed.indexOf("?");
    let sliceStart = leadingWs;
    let queryBody = trimmed;

    if (isFullUrl) {
      if (qIdx === -1) {
        const loc = offsetToLineColumn(input, leadingWs + trimmed.length);
        throw new FormatParseError("URL 中未包含 '?' 查询参数部分", loc.line, loc.column);
      }
      sliceStart = leadingWs + qIdx + 1;
      queryBody = trimmed.slice(qIdx + 1);
    } else if (trimmed.startsWith("?")) {
      sliceStart = leadingWs + 1;
      queryBody = trimmed.slice(1);
    } else if (qIdx > 0) {
      // 相对路径形式如 /api/list?a=1&b=2（问号前不含 =、&、空白）
      const beforeQ = trimmed.slice(0, qIdx);
      if (!/[=&\s]/.test(beforeQ) && (beforeQ.includes("/") || beforeQ.includes("."))) {
        sliceStart = leadingWs + qIdx + 1;
        queryBody = trimmed.slice(qIdx + 1);
      }
    }

    // 去除 #hash 锚点
    const hashIdx = queryBody.indexOf("#");
    if (hashIdx !== -1) {
      queryBody = queryBody.slice(0, hashIdx);
    }

    if (!queryBody.trim()) {
      const loc = offsetToLineColumn(input, sliceStart);
      throw new FormatParseError("查询参数内容为空", loc.line, loc.column);
    }

    const segments = splitByAmpersand(queryBody, sliceStart);
    return { segments, warnings };
  }

  // 多行输入（支持格式化后一行一个 key=value，也容错每行首尾带 ? 或 &）
  const segments: QuerySegment[] = [];
  let cursor = 0;
  let isFirstNonEmptyLine = true;

  while (cursor <= input.length) {
    let lineEnd = input.indexOf("\n", cursor);
    if (lineEnd === -1) {
      lineEnd = input.length;
    }
    const rawLine = input.slice(cursor, lineEnd).replace(/\r$/, "");
    const lineTrimmed = rawLine.trim();

    if (lineTrimmed) {
      let lineOffset = cursor + rawLine.indexOf(lineTrimmed);
      let lineBody = lineTrimmed;

      if (isFirstNonEmptyLine && lineBody.startsWith("?")) {
        lineBody = lineBody.slice(1);
        lineOffset += 1;
      } else if (lineBody.startsWith("&")) {
        lineBody = lineBody.slice(1);
        lineOffset += 1;
      }
      if (lineBody.endsWith("&")) {
        lineBody = lineBody.slice(0, -1);
      }

      isFirstNonEmptyLine = false;
      if (lineBody) {
        segments.push(...splitByAmpersand(lineBody, lineOffset));
      }
    }

    if (lineEnd === input.length) break;
    cursor = lineEnd + 1;
  }

  if (segments.length === 0) {
    throw new FormatParseError("查询参数内容为空", 1, 1);
  }

  return { segments, warnings };
}

function splitByAmpersand(text: string, baseOffset: number): QuerySegment[] {
  const segments: QuerySegment[] = [];
  let segStart = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === text.length || text[i] === "&") {
      const raw = text.slice(segStart, i);
      if (raw.length > 0) {
        segments.push({ raw, offset: baseOffset + segStart });
      }
      segStart = i + 1;
    }
  }
  return segments;
}

/** 解析 URL Query 为 JS 对象或数组 */
export function parseQuery(input: string): ParseResult {
  const { segments, warnings } = extractQuerySegments(input);
  if (segments.length === 0) {
    throw new FormatParseError("查询参数内容为空", 1, 1);
  }

  const normalizedParts: string[] = [];

  for (const seg of segments) {
    const eqIdx = seg.raw.indexOf("=");
    const rawKey = eqIdx >= 0 ? seg.raw.slice(0, eqIdx) : seg.raw;
    const rawVal = eqIdx >= 0 ? seg.raw.slice(eqIdx + 1) : "";

    if (!rawKey) {
      const loc = offsetToLineColumn(input, seg.offset);
      throw new FormatParseError("URL Query 参数缺少键名（出现空的 '='）", loc.line, loc.column);
    }

    if (eqIdx === -1) {
      // 允许标准布尔标志位键名（如 ?debug&a=1），拦截明显非 Query 的结构文本（JSON/XML/YAML/含空白）
      if (/^[{[<]|[\s:]/.test(rawKey)) {
        const loc = offsetToLineColumn(input, seg.offset);
        throw new FormatParseError(
          "URL Query 语法错误：期望 key=value 形式的查询参数",
          loc.line,
          loc.column
        );
      }
    }

    const decodedKey = validatePercentEncoding(rawKey, seg.offset, input);
    validateKeyBrackets(decodedKey, rawKey, seg.offset, input);
    if (eqIdx >= 0) {
      validatePercentEncoding(rawVal, seg.offset + eqIdx + 1, input);
    }

    normalizedParts.push(seg.raw);
  }

  const normalizedQuery = normalizedParts.join("&");
  const parsed = qs.parse(normalizedQuery, {
    depth: 20,
    arrayLimit: 10000,
    parameterLimit: 100000,
    allowSparse: false,
  });

  // 如果全部键为连续 0..n-1 整数索引，归一化为数组（兼容顶层数组转 Query 再回转）
  const keys = Object.keys(parsed);
  if (keys.length > 0 && keys.every((k, idx) => k === String(idx))) {
    const arr = keys.map((k) => parsed[k]);
    return { value: arr, warnings };
  }

  return { value: parsed, warnings };
}

/** 序列化 JS 数据为 URL Query 字符串（格式化时一行一个 key=value，压缩时为单行 & 拼接） */
export function stringifyQuery(
  value: unknown,
  options: FormatOptions,
  minify = false
): SerializeResult {
  const warnings: string[] = [];

  if (value === null || value === undefined) {
    warnings.push("空值无法表示为 URL Query 参数，已输出空字符串");
    return { output: "", warnings };
  }

  let target: unknown = value;
  if (typeof value !== "object") {
    target = { value };
    warnings.push("URL Query 仅支持键值对结构，已使用键名 value 包裹原始值");
  }

  const delimiter = minify ? "&" : "\n";
  const output = options.queryEncode
    ? qs.stringify(target, {
        delimiter,
        encode: true,
        format: "RFC3986",
        arrayFormat: "indices",
      })
    : qs.stringify(target, {
        delimiter,
        encode: true,
        arrayFormat: "indices",
        encoder: (str) => encodeReadablePart(str),
      });

  return { output, warnings };
}

/** 格式化 URL Query（一行一个 key=value） */
export function formatQuery(input: string, options: FormatOptions): SerializeResult {
  const parsed = parseQuery(input);
  const serialized = stringifyQuery(parsed.value, options, false);
  return {
    output: serialized.output,
    warnings: [...parsed.warnings, ...serialized.warnings],
  };
}

/** 压缩 URL Query（标准单行 & 拼接） */
export function minifyQuery(input: string, options: FormatOptions): SerializeResult {
  const parsed = parseQuery(input);
  const serialized = stringifyQuery(parsed.value, options, true);
  return {
    output: serialized.output,
    warnings: [...parsed.warnings, ...serialized.warnings],
  };
}
