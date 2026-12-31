import * as yaml from "js-yaml";
import { FormatParseError } from "../helpers";
import type { FormatOptions, ParseResult, SerializeResult } from "../types";

/** 从 js-yaml 异常中提取精确 1-based 行列号 */
function extractYamlError(err: unknown): FormatParseError {
  if (err instanceof yaml.YAMLException) {
    const line = typeof err.mark?.line === "number" ? err.mark.line + 1 : undefined;
    const column = typeof err.mark?.column === "number" ? err.mark.column + 1 : undefined;
    const detail = err.reason || err.message;
    return new FormatParseError(`YAML 语法错误：${detail}`, line, column);
  }
  const msg = err instanceof Error ? err.message : String(err);
  return new FormatParseError(`YAML 解析失败：${msg}`);
}

/** 解析 YAML 文本（使用 YAML 1.2 CORE_SCHEMA，避免 yes/no 或日期被意外强转） */
export function parseYaml(input: string): ParseResult {
  if (!input.trim()) {
    throw new FormatParseError("请输入 YAML 内容", 1, 1);
  }

  try {
    const value = yaml.load(input, { schema: yaml.CORE_SCHEMA });
    return { value, warnings: [] };
  } catch (err) {
    // 兼容多文档 YAML（含多个 --- 分隔符）
    if (
      err instanceof yaml.YAMLException &&
      /expected a single document/i.test(err.reason || err.message)
    ) {
      try {
        const docs = yaml.loadAll(input, { schema: yaml.CORE_SCHEMA });
        return {
          value: docs,
          warnings: [`检测到多文档 YAML（共 ${docs.length} 个文档），已合并为数组处理`],
        };
      } catch (multiErr) {
        throw extractYamlError(multiErr);
      }
    }
    throw extractYamlError(err);
  }
}

/** 序列化数据为 YAML 文本 */
export function stringifyYaml(
  value: unknown,
  options: FormatOptions,
  minify = false
): SerializeResult {
  const warnings: string[] = [];

  if (minify) {
    const output = yaml
      .dump(value, {
        schema: yaml.CORE_SCHEMA,
        flowLevel: 0,
        lineWidth: -1,
        noRefs: true,
        skipInvalid: true,
      })
      .trimEnd();
    warnings.push("YAML 原生不建议压缩为单行，已按紧凑流式（Flow Style）输出");
    return { output, warnings };
  }

  let indent = 2;
  if (options.indent === "4") {
    indent = 4;
  } else if (options.indent === "tab") {
    indent = 2;
    warnings.push("YAML 规范不支持 Tab 缩进，已自动使用 2 空格缩进");
  }

  const output = yaml
    .dump(value, {
      schema: yaml.CORE_SCHEMA,
      indent,
      lineWidth: -1,
      noRefs: true,
      skipInvalid: true,
    })
    .trimEnd();

  return { output, warnings };
}

/** 格式化 YAML */
export function formatYaml(input: string, options: FormatOptions): SerializeResult {
  const parsed = parseYaml(input);
  const serialized = stringifyYaml(parsed.value, options, false);
  return {
    output: serialized.output,
    warnings: [...parsed.warnings, ...serialized.warnings],
  };
}

/** 压缩 YAML（流式紧凑格式并附带提示） */
export function minifyYaml(input: string, options: FormatOptions): SerializeResult {
  const parsed = parseYaml(input);
  const serialized = stringifyYaml(parsed.value, options, true);
  return {
    output: serialized.output,
    warnings: [...parsed.warnings, ...serialized.warnings],
  };
}
