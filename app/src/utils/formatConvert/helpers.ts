import {
  DEFAULT_FORMAT_OPTIONS,
  type FormatErrorInfo,
  type FormatOptions,
  type FormatRunResult,
  type IndentOption,
} from "./types";

/** 携带精确 1-based 行列信息的解析异常 */
export class FormatParseError extends Error {
  readonly line?: number;
  readonly column?: number;

  constructor(message: string, line?: number, column?: number) {
    super(message);
    this.name = "FormatParseError";
    this.line = line;
    this.column = column;
  }

  toErrorInfo(): FormatErrorInfo {
    const info: FormatErrorInfo = { message: this.message };
    if (typeof this.line === "number" && this.line > 0) {
      info.line = this.line;
    }
    if (typeof this.column === "number" && this.column > 0) {
      info.column = this.column;
    }
    return info;
  }
}

/** 合并用户配置与默认配置 */
export function resolveOptions(options?: Partial<FormatOptions>): FormatOptions {
  const merged: FormatOptions = {
    ...DEFAULT_FORMAT_OPTIONS,
    ...options,
  };
  merged.xmlRootName = merged.xmlRootName.trim() || DEFAULT_FORMAT_OPTIONS.xmlRootName;
  merged.xmlItemName = merged.xmlItemName.trim() || DEFAULT_FORMAT_OPTIONS.xmlItemName;
  return merged;
}

/** 将缩进枚举转为实际缩进字符串 */
export function getIndentString(indent: IndentOption): string {
  if (indent === "4") return "    ";
  if (indent === "tab") return "\t";
  return "  ";
}

/** 判断是否为普通键值对象（排除 null 与数组） */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** 将 0-based 字符偏移量转换为 1-based 行号与列号 */
export function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  let line = 1;
  let column = 1;
  for (let i = 0; i < clamped; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 10) {
      line++;
      column = 1;
    } else if (ch === 13) {
      if (i + 1 < clamped && text.charCodeAt(i + 1) === 10) {
        i++;
      }
      line++;
      column = 1;
    } else {
      column++;
    }
  }
  return { line, column };
}

/** 递归对普通对象的键按升序排序 */
export function sortObjectKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortObjectKeysDeep(item));
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const sorted: Record<string, unknown> = {};
  const keys = Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const key of keys) {
    sorted[key] = sortObjectKeysDeep(value[key]);
  }
  return sorted;
}

/**
 * 将文本中的 `\uXXXX`（含 UTF-16 代理对）还原为可读字符（如中文）。
 * 跳过前面带奇数个反斜杠的字面量（如 `\\u4e2d`），
 * 并保留控制字符、双引号与反斜杠的 `\uXXXX` 形式以避免破坏 JSON 字符串语法。
 */
export function unicodeToChinese(input: string): string {
  if (!input.includes("\\u") && !input.includes("\\U")) {
    return input;
  }

  let out = "";
  let i = 0;
  const len = input.length;

  while (i < len) {
    if (input[i] === "\\") {
      // 统计连续反斜杠数量，成对的反斜杠表示字面量反斜杠
      let slashCount = 0;
      while (i + slashCount < len && input[i + slashCount] === "\\") {
        slashCount++;
      }
      // 偶数个反斜杠后面紧跟 uXXXX 不属于转义序列
      if (slashCount % 2 === 0) {
        out += input.slice(i, i + slashCount);
        i += slashCount;
        continue;
      }
      // 前面成对的反斜杠原样输出，最后一个反斜杠尝试匹配 \uXXXX
      if (slashCount > 1) {
        out += input.slice(i, i + slashCount - 1);
        i += slashCount - 1;
      }
      if (i + 5 < len && input[i + 1] === "u") {
        const hex = input.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          const code = parseInt(hex, 16);
          // 优先识别 UTF-16 代理对（如 emoji / CJK 扩展区）
          if (
            code >= 0xd800 &&
            code <= 0xdbff &&
            i + 11 < len &&
            input[i + 6] === "\\" &&
            input[i + 7] === "u"
          ) {
            const lowHex = input.slice(i + 8, i + 12);
            if (/^[0-9a-fA-F]{4}$/.test(lowHex)) {
              const lowCode = parseInt(lowHex, 16);
              if (lowCode >= 0xdc00 && lowCode <= 0xdfff) {
                out += String.fromCharCode(code, lowCode);
                i += 12;
                continue;
              }
            }
          }
          // 保护控制字符（< 0x20）、双引号（0x22）、反斜杠（0x5c）和孤立代理项，避免破坏 JSON 语法
          const isUnsafe =
            code < 0x20 || code === 0x22 || code === 0x5c || (code >= 0xd800 && code <= 0xdfff);
          if (!isUnsafe) {
            out += String.fromCharCode(code);
            i += 6;
            continue;
          }
        }
      }
      out += "\\";
      i += 1;
      continue;
    }

    out += input[i];
    i += 1;
  }

  return out;
}

/** 将文本中的非 ASCII 字符（含中文与表情符号）转为 `\uXXXX` 序列 */
export function chineseToUnicode(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code > 0x7f) {
      out += "\\u" + code.toString(16).padStart(4, "0");
    } else {
      out += input[i];
    }
  }
  return out;
}

/** 将原始文本转义为合法的 JSON 字符串字面量（带双引号） */
export function escapeJsonString(input: string): FormatRunResult {
  return {
    ok: true,
    output: JSON.stringify(input),
    warnings: [],
  };
}

/**
 * 去除 JSON 字符串转义：
 * - 若输入带首尾双引号（标准 JSON 字符串），直接按 JSON 字符串解析；
 * - 若输入不带外层引号（如日志中拷贝的 `{\"a\":1}`），补齐外层引号后解析。
 */
export function unescapeJsonString(input: string): FormatRunResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      ok: false,
      output: "",
      warnings: [],
      error: { message: "请输入需要去转义的文本", line: 1, column: 1 },
    };
  }

  const isQuoted = trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"');
  if (isQuoted) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed !== "string") {
        return {
          ok: false,
          output: "",
          warnings: [],
          error: { message: "输入内容不是有效的 JSON 转义字符串", line: 1, column: 1 },
        };
      }
      return { ok: true, output: parsed, warnings: [] };
    } catch (err) {
      return toJsonErrorResult(trimmed, err, "JSON 去转义失败");
    }
  }

  // 无外层引号时，先直接包装尝试；若仅因真实换行符导致失败，则先把真实换行转成转义形式再解析
  const wrapped = `"${input}"`;
  try {
    const parsed = JSON.parse(wrapped);
    return { ok: true, output: String(parsed), warnings: [] };
  } catch (firstErr) {
    if (input.includes("\n") || input.includes("\r") || input.includes("\t")) {
      const normalized = input.replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/\t/g, "\\t");
      try {
        const parsed = JSON.parse(`"${normalized}"`);
        return { ok: true, output: String(parsed), warnings: [] };
      } catch (secondErr) {
        return toJsonErrorResult(input, secondErr, "JSON 去转义失败", -1);
      }
    }
    return toJsonErrorResult(input, firstErr, "JSON 去转义失败", -1);
  }
}

/** 从原生 JSON.parse 异常中提取精确 1-based 行列号 */
export function extractJsonErrorLocation(
  input: string,
  err: unknown,
  columnAdjust = 0
): { message: string; line?: number; column?: number } {
  const rawMessage = err instanceof Error ? err.message : String(err);

  // V8 新版 / Firefox / Safari：line L column C
  const lineColMatch = rawMessage.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    const line = Math.max(1, Number(lineColMatch[1]));
    const column = Math.max(1, Number(lineColMatch[2]) + (line === 1 ? columnAdjust : 0));
    return { message: translateJsonErrorMessage(rawMessage), line, column };
  }

  // V8 经典格式：at position N
  const posMatch = rawMessage.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Math.max(0, Number(posMatch[1]) + columnAdjust);
    const loc = offsetToLineColumn(input, pos);
    return {
      message: translateJsonErrorMessage(rawMessage),
      line: loc.line,
      column: loc.column,
    };
  }

  // 文件意外结束：定位到文本末尾
  if (/unexpected end of json/i.test(rawMessage)) {
    const loc = offsetToLineColumn(input, input.length);
    return {
      message: "JSON 内容不完整，存在未闭合的括号或引号",
      line: loc.line,
      column: loc.column,
    };
  }

  // 现代 V8（Chrome 115+ / Node 20+）对部分错误如 "Unexpected token ']' ... is not valid JSON"
  // 不会附带 position / line / column，此时走 RFC 8259 精确定位兜底
  const fallbackLoc = locateJsonSyntaxError(input);
  if (fallbackLoc) {
    const column = Math.max(1, fallbackLoc.column + (fallbackLoc.line === 1 ? columnAdjust : 0));
    return {
      message: translateJsonErrorMessage(rawMessage),
      line: fallbackLoc.line,
      column,
    };
  }

  return { message: translateJsonErrorMessage(rawMessage) };
}

/** 轻量 RFC 8259 JSON 扫描器：在 JS 引擎未返回行列号时精确定位首个语法错误的 1-based 行列 */
function locateJsonSyntaxError(input: string): { line: number; column: number } | null {
  let pos = 0;
  const len = input.length;

  const skipWs = (): void => {
    while (pos < len) {
      const c = input.charCodeAt(pos);
      if (c === 32 || c === 9 || c === 10 || c === 13) {
        pos++;
      } else {
        break;
      }
    }
  };

  const fail = (offset = pos): never => {
    throw offset;
  };

  const parseString = (): void => {
    if (input[pos] !== '"') fail();
    pos++;
    while (pos < len) {
      const code = input.charCodeAt(pos);
      if (code === 34) {
        pos++;
        return;
      }
      if (code < 0x20) fail();
      if (code === 92) {
        pos++;
        if (pos >= len) fail();
        const esc = input[pos];
        if ('"\\/bfnrt'.includes(esc)) {
          pos++;
        } else if (esc === "u") {
          const hex = input.slice(pos + 1, pos + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail();
          pos += 5;
        } else {
          fail();
        }
        continue;
      }
      pos++;
    }
    fail();
  };

  const parseNumber = (): void => {
    const start = pos;
    if (input[pos] === "-") pos++;
    if (pos >= len) fail(start);
    if (input[pos] === "0") {
      pos++;
    } else if (input[pos] >= "1" && input[pos] <= "9") {
      while (pos < len && input[pos] >= "0" && input[pos] <= "9") pos++;
    } else {
      fail();
    }
    if (input[pos] === ".") {
      pos++;
      if (!(pos < len && input[pos] >= "0" && input[pos] <= "9")) fail();
      while (pos < len && input[pos] >= "0" && input[pos] <= "9") pos++;
    }
    if (input[pos] === "e" || input[pos] === "E") {
      pos++;
      if (input[pos] === "+" || input[pos] === "-") pos++;
      if (!(pos < len && input[pos] >= "0" && input[pos] <= "9")) fail();
      while (pos < len && input[pos] >= "0" && input[pos] <= "9") pos++;
    }
  };

  const parseValue = (): void => {
    skipWs();
    if (pos >= len) fail();
    const ch = input[pos];
    if (ch === "{") {
      pos++;
      skipWs();
      if (input[pos] === "}") {
        pos++;
        return;
      }
      while (true) {
        skipWs();
        if (input[pos] !== '"') fail();
        parseString();
        skipWs();
        if (input[pos] !== ":") fail();
        pos++;
        parseValue();
        skipWs();
        if (input[pos] === ",") {
          pos++;
          continue;
        }
        if (input[pos] === "}") {
          pos++;
          return;
        }
        fail();
      }
    }
    if (ch === "[") {
      pos++;
      skipWs();
      if (input[pos] === "]") {
        pos++;
        return;
      }
      while (true) {
        parseValue();
        skipWs();
        if (input[pos] === ",") {
          pos++;
          continue;
        }
        if (input[pos] === "]") {
          pos++;
          return;
        }
        fail();
      }
    }
    if (ch === '"') {
      parseString();
      return;
    }
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      parseNumber();
      return;
    }
    if (input.startsWith("true", pos)) {
      pos += 4;
      return;
    }
    if (input.startsWith("false", pos)) {
      pos += 5;
      return;
    }
    if (input.startsWith("null", pos)) {
      pos += 4;
      return;
    }
    fail();
  };

  try {
    parseValue();
    skipWs();
    if (pos < len) fail();
    return null;
  } catch (errOffset) {
    if (typeof errOffset === "number") {
      return offsetToLineColumn(input, errOffset);
    }
    return null;
  }
}

function toJsonErrorResult(
  input: string,
  err: unknown,
  prefix: string,
  columnAdjust = 0
): FormatRunResult {
  const loc = extractJsonErrorLocation(input, err, columnAdjust);
  return {
    ok: false,
    output: "",
    warnings: [],
    error: {
      message: `${prefix}：${loc.message}`,
      line: loc.line,
      column: loc.column,
    },
  };
}

function translateJsonErrorMessage(raw: string): string {
  const cleaned = raw.replace(/\s*\(line \d+ column \d+\)\s*$/i, "").trim();
  if (/expected property name or '}'/i.test(cleaned)) {
    return `期望双引号属性名或 '}'（可能存在多余尾随逗号或未加引号的键名）：${cleaned}`;
  }
  if (/expected ',' or '}'/i.test(cleaned)) {
    return `对象成员之间缺少逗号 ',' 或未闭合 '}'：${cleaned}`;
  }
  if (/expected ',' or ']'/i.test(cleaned)) {
    return `数组元素之间缺少逗号 ',' 或未闭合 ']'：${cleaned}`;
  }
  if (/unterminated string/i.test(cleaned)) {
    return `字符串未闭合：${cleaned}`;
  }
  if (/bad control character/i.test(cleaned)) {
    return `字符串中包含未转义的控制字符：${cleaned}`;
  }
  if (/bad escaped character/i.test(cleaned)) {
    return `字符串中包含非法的转义序列：${cleaned}`;
  }
  if (/unexpected non-whitespace character after json/i.test(cleaned)) {
    return `JSON 根节点后存在多余内容：${cleaned}`;
  }
  if (/unexpected token/i.test(cleaned)) {
    return `遇到意外的语法标记：${cleaned}`;
  }
  return cleaned;
}

/** 将任意捕获到的错误标准化为 FormatRunResult */
export function toErrorResult(err: unknown): FormatRunResult {
  if (err instanceof FormatParseError) {
    return {
      ok: false,
      output: "",
      warnings: [],
      error: err.toErrorInfo(),
    };
  }
  const message = err instanceof Error ? err.message : String(err);
  return {
    ok: false,
    output: "",
    warnings: [],
    error: { message },
  };
}
