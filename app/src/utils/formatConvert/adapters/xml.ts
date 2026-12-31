import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";
import { FormatParseError, getIndentString, isPlainObject } from "../helpers";
import type { FormatOptions, ParseResult, SerializeResult } from "../types";

/** XML 1.0 规范禁止出现的非法控制字符与非字符码位 */
// eslint-disable-next-line no-control-regex
const XML_ILLEGAL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g;

/** 判断码位是否符合 XML 1.0 NameStartChar 规范 */
function isXmlNameStartChar(code: number): boolean {
  return (
    code === 0x3a || // :
    code === 0x5f || // _
    (code >= 0x41 && code <= 0x5a) || // A-Z
    (code >= 0x61 && code <= 0x7a) || // a-z
    (code >= 0xc0 && code <= 0xd6) ||
    (code >= 0xd8 && code <= 0xf6) ||
    (code >= 0xf8 && code <= 0x2ff) ||
    (code >= 0x370 && code <= 0x37d) ||
    (code >= 0x37f && code <= 0x1fff) ||
    (code >= 0x200c && code <= 0x200d) ||
    (code >= 0x2070 && code <= 0x218f) ||
    (code >= 0x2c00 && code <= 0x2fef) ||
    (code >= 0x3001 && code <= 0xd7ff) ||
    (code >= 0xf900 && code <= 0xfdcf) ||
    (code >= 0xfdf0 && code <= 0xfffd)
  );
}

/** 判断码位是否符合 XML 1.0 NameChar 规范 */
function isXmlNameChar(code: number): boolean {
  return (
    isXmlNameStartChar(code) ||
    code === 0x2d || // -
    code === 0x2e || // .
    (code >= 0x30 && code <= 0x39) || // 0-9
    code === 0xb7 ||
    (code >= 0x300 && code <= 0x36f) ||
    (code >= 0x203f && code <= 0x2040)
  );
}

/** 判断字符串是否为合法 XML 1.0 名称 */
function isValidXmlName(name: string): boolean {
  if (!name || !isXmlNameStartChar(name.charCodeAt(0))) {
    return false;
  }
  for (let i = 1; i < name.length; i++) {
    if (!isXmlNameChar(name.charCodeAt(i))) {
      return false;
    }
  }
  return true;
}

const XML_DECLARATION_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';

interface SanitizeStats {
  removedControlCount: number;
  controlCodes: Set<string>;
  renamedKeys: Array<{ from: string; to: string }>;
}

function createSanitizeStats(): SanitizeStats {
  return {
    removedControlCount: 0,
    controlCodes: new Set<string>(),
    renamedKeys: [],
  };
}

/** 清理单个字符串中的 XML 1.0 非法控制字符并统计数量与码位 */
function stripIllegalXmlChars(str: string, stats: SanitizeStats): string {
  return str.replace(XML_ILLEGAL_CHAR_RE, (ch) => {
    stats.removedControlCount++;
    const code = ch.charCodeAt(0);
    const hex =
      code <= 0xff
        ? `0x${code.toString(16).padStart(2, "0")}`
        : `U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
    stats.controlCodes.add(hex);
    return "";
  });
}

/** 规范化 XML 标签名或属性名，保证符合 XML 1.0 Name 规则 */
function sanitizeXmlName(name: string, fallback: string, stats: SanitizeStats): string {
  const cleaned = stripIllegalXmlChars(name, stats).trim();
  if (!cleaned) {
    stats.renamedKeys.push({ from: name, to: fallback });
    return fallback;
  }
  if (isValidXmlName(cleaned)) {
    return cleaned;
  }
  let safe = "";
  for (let i = 0; i < cleaned.length; i++) {
    const code = cleaned.charCodeAt(i);
    safe += isXmlNameChar(code) ? cleaned[i] : "_";
  }
  if (!safe || !isXmlNameStartChar(safe.charCodeAt(0))) {
    safe = `_${safe}`;
  }
  if (!isValidXmlName(safe)) {
    safe = fallback;
  }
  if (safe !== name) {
    stats.renamedKeys.push({ from: name, to: safe });
  }
  return safe;
}

/** 为对象内清洗后可能冲突的键名分配唯一名称 */
function ensureUniqueKey(target: Record<string, unknown>, baseKey: string): string {
  if (!(baseKey in target)) {
    return baseKey;
  }
  let idx = 2;
  while (`${baseKey}_${idx}` in target) {
    idx++;
  }
  return `${baseKey}_${idx}`;
}

/** 将递归统计到的清理信息转为清晰中文 warnings */
function buildSanitizeWarnings(stats: SanitizeStats): string[] {
  const warnings: string[] = [];
  if (stats.removedControlCount > 0) {
    const codes = Array.from(stats.controlCodes).sort().join("、");
    warnings.push(
      `已自动清理 ${stats.removedControlCount} 个 XML 1.0 非法控制字符（${codes}），以确保生成的 XML 合法`
    );
  }
  if (stats.renamedKeys.length > 0) {
    const preview = stats.renamedKeys
      .slice(0, 5)
      .map((item) => `"${item.from}" → "${item.to}"`)
      .join("、");
    const suffix = stats.renamedKeys.length > 5 ? ` 等共 ${stats.renamedKeys.length} 处` : "";
    warnings.push(`部分键名不符合 XML 标签命名规范，已自动转写：${preview}${suffix}`);
  }
  return warnings;
}

/** 校验 XML 语法，失败时抛出精确 1-based 行列错误 */
function validateXmlSyntax(input: string): void {
  const res = XMLValidator.validate(input, { allowBooleanAttributes: true });
  if (res !== true) {
    const line = typeof res.err.line === "number" && res.err.line > 0 ? res.err.line : 1;
    const column = typeof res.err.col === "number" && res.err.col > 0 ? res.err.col : 1;
    throw new FormatParseError(`XML 语法错误：${res.err.msg}`, line, column);
  }
}

/** 递归准备待序列化为 XML 的数据结构（清理非法控制字符、修复嵌套数组与非法标签名） */
function prepareValueForXml(
  value: unknown,
  itemName: string,
  preserveAttributes: boolean,
  stats: SanitizeStats
): unknown {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string") {
    return stripIllegalXmlChars(value, stats);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((el) => {
      if (Array.isArray(el)) {
        // fast-xml-parser 对数组套数组会生成非法的 <0> 标签，需用 itemName 包裹
        return el.length > 0
          ? { [itemName]: prepareValueForXml(el, itemName, preserveAttributes, stats) }
          : "";
      }
      return prepareValueForXml(el, itemName, preserveAttributes, stats);
    });
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [rawKey, rawVal] of Object.entries(value)) {
      if (preserveAttributes && rawKey === "#text") {
        out["#text"] = prepareValueForXml(rawVal, itemName, preserveAttributes, stats);
        continue;
      }
      if (preserveAttributes && rawKey.startsWith("@_")) {
        const attrRaw = rawKey.slice(2);
        const safeAttr = sanitizeXmlName(attrRaw, "attr", stats);
        const attrKey = `@_${safeAttr}`;
        out[attrKey] =
          rawVal === null || rawVal === undefined
            ? ""
            : stripIllegalXmlChars(String(rawVal), stats);
        continue;
      }

      const safeKey = ensureUniqueKey(out, sanitizeXmlName(rawKey, itemName, stats));
      if (Array.isArray(rawVal)) {
        if (rawVal.length === 0) {
          out[safeKey] = "";
        } else {
          out[safeKey] = prepareValueForXml(rawVal, itemName, preserveAttributes, stats);
        }
      } else {
        out[safeKey] = prepareValueForXml(rawVal, itemName, preserveAttributes, stats);
      }
    }
    return out;
  }
  return stripIllegalXmlChars(String(value), stats);
}

/** 包装顶层节点：单键纯对象直出该根，多键对象/数组/原始值用 xmlRootName 包裹 */
function wrapRootForXml(
  value: unknown,
  options: FormatOptions,
  stats: SanitizeStats
): Record<string, unknown> {
  const safeRoot = sanitizeXmlName(options.xmlRootName, "root", stats);
  const safeItem = sanitizeXmlName(options.xmlItemName, "item", stats);

  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (
      keys.length === 1 &&
      keys[0] !== "#text" &&
      !(options.xmlPreserveAttributes && keys[0].startsWith("@_"))
    ) {
      const onlyKey = keys[0];
      const safeOnlyKey = sanitizeXmlName(onlyKey, safeRoot, stats);
      const onlyVal = value[onlyKey];
      if (Array.isArray(onlyVal)) {
        // 单键的值是数组时，以该键作唯一根节点，数组元素用 itemName 包裹，避免产生多根节点非法 XML
        return {
          [safeOnlyKey]:
            onlyVal.length > 0
              ? {
                  [safeItem]: prepareValueForXml(
                    onlyVal,
                    safeItem,
                    options.xmlPreserveAttributes,
                    stats
                  ),
                }
              : "",
        };
      }
      return {
        [safeOnlyKey]: prepareValueForXml(onlyVal, safeItem, options.xmlPreserveAttributes, stats),
      };
    }

    return {
      [safeRoot]:
        keys.length > 0
          ? prepareValueForXml(value, safeItem, options.xmlPreserveAttributes, stats)
          : "",
    };
  }

  if (Array.isArray(value)) {
    return {
      [safeRoot]:
        value.length > 0
          ? {
              [safeItem]: prepareValueForXml(value, safeItem, options.xmlPreserveAttributes, stats),
            }
          : "",
    };
  }

  return {
    [safeRoot]: prepareValueForXml(value, safeItem, options.xmlPreserveAttributes, stats),
  };
}

/** 解析 XML 文本为 JS 对象 */
export function parseXml(input: string, options: FormatOptions): ParseResult {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new FormatParseError("请输入 XML 内容", 1, 1);
  }

  validateXmlSyntax(trimmed);

  const parser = new XMLParser({
    ignoreAttributes: !options.xmlPreserveAttributes,
    attributeNamePrefix: "@_",
    textNodeName: "#text",
    ignoreDeclaration: true,
    parseTagValue: options.xmlParsePrimitives,
    parseAttributeValue: options.xmlParsePrimitives,
    numberParseOptions: {
      hex: false,
      leadingZeros: false,
      eNotation: true,
    },
    trimValues: true,
    processEntities: true,
    allowBooleanAttributes: true,
  });

  const value = parser.parse(trimmed);
  return { value, warnings: [] };
}

/** 将 JS 数据序列化为规范、可通过 XMLValidator 校验的 XML 文本 */
export function stringifyXml(
  value: unknown,
  options: FormatOptions,
  minify = false
): SerializeResult {
  const stats = createSanitizeStats();
  const wrapped = wrapRootForXml(value, options, stats);
  const warnings = buildSanitizeWarnings(stats);

  const builder = new XMLBuilder({
    ignoreAttributes: !options.xmlPreserveAttributes,
    attributeNamePrefix: "@_",
    textNodeName: "#text",
    format: !minify,
    indentBy: getIndentString(options.indent),
    suppressEmptyNode: false,
    processEntities: true,
  });

  let output = String(builder.build(wrapped)).trim();

  if (options.xmlDeclaration && !output.startsWith("<?xml")) {
    output = `${XML_DECLARATION_HEADER}${minify ? "" : "\n"}${output}`;
  }

  // 二次兜底校验，确保产出的 XML 100% 合法
  validateXmlSyntax(output);

  return { output, warnings };
}

/** 同格式格式化 XML（使用 preserveOrder 保留元素顺序、属性、注释与 CDATA） */
export function formatXml(input: string, options: FormatOptions): SerializeResult {
  return reformatXml(input, options, false);
}

/** 同格式压缩 XML 为单行 */
export function minifyXml(input: string, options: FormatOptions): SerializeResult {
  return reformatXml(input, options, true);
}

function reformatXml(input: string, options: FormatOptions, minify: boolean): SerializeResult {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new FormatParseError("请输入 XML 内容", 1, 1);
  }

  validateXmlSyntax(trimmed);

  const stats = createSanitizeStats();
  const cleanedInput = stripIllegalXmlChars(trimmed, stats);
  const warnings = buildSanitizeWarnings(stats);

  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    textNodeName: "#text",
    parseTagValue: false,
    parseAttributeValue: false,
    commentPropName: "#comment",
    cdataPropName: "#cdata",
    trimValues: true,
    processEntities: false,
    allowBooleanAttributes: true,
  });

  const orderedNodes = parser.parse(cleanedInput);

  const builder = new XMLBuilder({
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    textNodeName: "#text",
    commentPropName: "#comment",
    cdataPropName: "#cdata",
    format: !minify,
    indentBy: getIndentString(options.indent),
    suppressEmptyNode: false,
    processEntities: false,
  });

  let output = String(builder.build(orderedNodes)).trim();

  if (options.xmlDeclaration && !output.startsWith("<?xml")) {
    output = `${XML_DECLARATION_HEADER}${minify ? "" : "\n"}${output}`;
  }

  validateXmlSyntax(output);

  return { output, warnings };
}
