import { FormatParseError, getIndentString, isPlainObject } from "../helpers";
import type { FormatOptions, ParseResult, PhpQuoteStyle, SerializeResult } from "../types";

type PhpTokenType =
  | "OPEN_TAG"
  | "CLOSE_TAG"
  | "ARRAY"
  | "RETURN"
  | "TRUE"
  | "FALSE"
  | "NULL"
  | "STRING"
  | "NUMBER"
  | "VARIABLE"
  | "IDENT"
  | "DOUBLE_ARROW"
  | "EQUALS"
  | "LPAREN"
  | "RPAREN"
  | "LBRACKET"
  | "RBRACKET"
  | "COMMA"
  | "DOT"
  | "SEMICOLON"
  | "PLUS"
  | "MINUS"
  | "EOF";

interface PhpToken {
  type: PhpTokenType;
  raw: string;
  value?: string | number;
  line: number;
  column: number;
}

const MAX_NESTING_DEPTH = 256;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x1F\x7F]/;
const CANONICAL_INT_KEY_RE = /^(0|-?[1-9][0-9]*)$/;
const SAFE_PHP_INT_KEY_RE = /^(0|-?[1-9][0-9]{0,14})$/;

function isIdentStart(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) || // a-z
    code === 95 || // _
    code >= 0x80
  );
}

function isIdentPart(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return isIdentStart(ch) || (code >= 48 && code <= 57);
}

function isDigit(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 48 && code <= 57;
}

function isHexDigit(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 70) || (code >= 97 && code <= 102);
}

function isOctalDigit(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 48 && code <= 55;
}

function isBinaryDigit(ch: string): boolean {
  return ch === "0" || ch === "1";
}

/** 词法分析器：安全扫描 PHP 静态数组源码并精确追踪 1-based 行列号（零 eval） */
class PhpLexer {
  private readonly input: string;
  private readonly len: number;
  private pos = 0;
  private line = 1;
  private column = 1;

  constructor(input: string) {
    this.input = input;
    this.len = input.length;
  }

  private peek(offset = 0): string {
    return this.pos + offset < this.len ? this.input[this.pos + offset] : "";
  }

  private advance(): string {
    const ch = this.input[this.pos++];
    if (ch === "\n") {
      this.line++;
      this.column = 1;
    } else if (ch === "\r") {
      if (this.pos < this.len && this.input[this.pos] === "\n") {
        this.pos++;
      }
      this.line++;
      this.column = 1;
    } else {
      this.column++;
    }
    return ch;
  }

  private skipWhitespaceAndComments(): void {
    while (this.pos < this.len) {
      const ch = this.peek();

      // 空白字符
      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
        this.advance();
        continue;
      }

      // 单行注释 //
      if (ch === "/" && this.peek(1) === "/") {
        this.advance();
        this.advance();
        while (this.pos < this.len && this.peek() !== "\n" && this.peek() !== "\r") {
          this.advance();
        }
        continue;
      }

      // 单行注释 #
      if (ch === "#") {
        this.advance();
        while (this.pos < this.len && this.peek() !== "\n" && this.peek() !== "\r") {
          this.advance();
        }
        continue;
      }

      // 多行注释 /* ... */
      if (ch === "/" && this.peek(1) === "*") {
        const startLine = this.line;
        const startCol = this.column;
        this.advance();
        this.advance();
        let closed = false;
        while (this.pos < this.len) {
          if (this.peek() === "*" && this.peek(1) === "/") {
            this.advance();
            this.advance();
            closed = true;
            break;
          }
          this.advance();
        }
        if (!closed) {
          throw new FormatParseError("PHP 多行注释 /* 未闭合", startLine, startCol);
        }
        continue;
      }

      break;
    }
  }

  private readSingleQuotedString(): PhpToken {
    const startLine = this.line;
    const startCol = this.column;
    const startPos = this.pos;
    this.advance(); // 消费开头 '

    let value = "";
    while (this.pos < this.len) {
      const ch = this.peek();
      if (ch === "'") {
        this.advance();
        return {
          type: "STRING",
          raw: this.input.slice(startPos, this.pos),
          value,
          line: startLine,
          column: startCol,
        };
      }
      if (ch === "\\") {
        this.advance();
        if (this.pos >= this.len) {
          throw new FormatParseError("PHP 单引号字符串未闭合", startLine, startCol);
        }
        const next = this.advance();
        if (next === "'" || next === "\\") {
          value += next;
        } else {
          // PHP 单引号中除 \' 和 \\ 外，其余反斜杠均按字面保留
          value += "\\" + next;
        }
        continue;
      }
      value += this.advance();
    }

    throw new FormatParseError("PHP 单引号字符串未闭合", startLine, startCol);
  }

  private readDoubleQuotedString(): PhpToken {
    const startLine = this.line;
    const startCol = this.column;
    const startPos = this.pos;
    this.advance(); // 消费开头 "

    let value = "";
    while (this.pos < this.len) {
      const ch = this.peek();
      if (ch === '"') {
        this.advance();
        return {
          type: "STRING",
          raw: this.input.slice(startPos, this.pos),
          value,
          line: startLine,
          column: startCol,
        };
      }

      // 拦截 PHP 双引号内的动态变量插值（$var / {$var}），允许字面量如 "$100"
      if (ch === "$" && isIdentStart(this.peek(1))) {
        throw new FormatParseError(
          "PHP 双引号字符串不支持动态变量插值，请改用静态字符串或转义 \\$",
          this.line,
          this.column
        );
      }
      if (ch === "{" && this.peek(1) === "$") {
        throw new FormatParseError(
          "PHP 双引号字符串不支持动态变量插值 {$...}，请改用静态字符串",
          this.line,
          this.column
        );
      }

      if (ch === "\\") {
        const escLine = this.line;
        const escCol = this.column;
        this.advance();
        if (this.pos >= this.len) {
          throw new FormatParseError("PHP 双引号字符串未闭合", startLine, startCol);
        }
        const next = this.advance();
        switch (next) {
          case "n":
            value += "\n";
            break;
          case "r":
            value += "\r";
            break;
          case "t":
            value += "\t";
            break;
          case "v":
            value += "\v";
            break;
          case "f":
            value += "\f";
            break;
          case "e":
            value += "\x1b";
            break;
          case "\\":
            value += "\\";
            break;
          case '"':
            value += '"';
            break;
          case "$":
            value += "$";
            break;
          case "x": {
            let hex = "";
            if (isHexDigit(this.peek())) {
              hex += this.advance();
              if (isHexDigit(this.peek())) {
                hex += this.advance();
              }
            }
            if (!hex) {
              // PHP 中 \x 后不跟十六进制数字时按字面 \x 处理
              value += "\\x";
            } else {
              value += String.fromCharCode(parseInt(hex, 16));
            }
            break;
          }
          case "u": {
            if (this.peek() === "{") {
              this.advance(); // 消费 {
              let hex = "";
              while (this.pos < this.len && this.peek() !== "}") {
                const hc = this.advance();
                if (!isHexDigit(hc)) {
                  throw new FormatParseError(
                    "PHP Unicode 转义序列 \\u{...} 包含非法十六进制字符",
                    escLine,
                    escCol
                  );
                }
                hex += hc;
              }
              if (this.peek() !== "}" || !hex) {
                throw new FormatParseError(
                  "PHP Unicode 转义序列 \\u{...} 语法不完整",
                  escLine,
                  escCol
                );
              }
              this.advance(); // 消费 }
              const cp = parseInt(hex, 16);
              if (cp > 0x10ffff) {
                throw new FormatParseError(
                  `PHP Unicode 码位 \\u{${hex}} 超出合法范围（最大 0x10FFFF）`,
                  escLine,
                  escCol
                );
              }
              value += String.fromCodePoint(cp);
            } else {
              value += "\\u";
            }
            break;
          }
          default: {
            // 八进制转义 \[0-7]{1,3}
            if (isOctalDigit(next)) {
              let oct = next;
              if (isOctalDigit(this.peek())) {
                oct += this.advance();
                if (isOctalDigit(this.peek())) {
                  oct += this.advance();
                }
              }
              value += String.fromCharCode(parseInt(oct, 8) & 0xff);
            } else {
              value += "\\" + next;
            }
            break;
          }
        }
        continue;
      }

      value += this.advance();
    }

    throw new FormatParseError("PHP 双引号字符串未闭合", startLine, startCol);
  }

  private readDigitsWithSeparator(
    predicate: (ch: string) => boolean,
    errLine: number,
    errCol: number,
    label: string
  ): string {
    let digits = "";
    let prevUnderscore = false;

    while (this.pos < this.len) {
      const ch = this.peek();
      if (predicate(ch)) {
        digits += this.advance();
        prevUnderscore = false;
      } else if (ch === "_") {
        if (!digits || prevUnderscore) {
          throw new FormatParseError(
            `PHP ${label}数字分隔符 '_' 使用不合法`,
            this.line,
            this.column
          );
        }
        this.advance();
        prevUnderscore = true;
      } else {
        break;
      }
    }

    if (prevUnderscore) {
      throw new FormatParseError(`PHP ${label}不能以下划线 '_' 结尾`, errLine, errCol);
    }

    return digits;
  }

  private readNumber(): PhpToken {
    const startLine = this.line;
    const startCol = this.column;
    const startPos = this.pos;

    // 十六进制 0x / 二进制 0b / PHP 8.1 显式八进制 0o
    if (this.peek() === "0") {
      const prefix = this.peek(1).toLowerCase();
      if (prefix === "x") {
        this.advance();
        this.advance();
        const hex = this.readDigitsWithSeparator(isHexDigit, startLine, startCol, "十六进制数字");
        if (!hex) {
          throw new FormatParseError("PHP 十六进制整数字面量不完整", startLine, startCol);
        }
        if (isIdentPart(this.peek())) {
          throw new FormatParseError(
            `PHP 十六进制整数字面量包含非法字符 '${this.peek()}'`,
            this.line,
            this.column
          );
        }
        return {
          type: "NUMBER",
          raw: this.input.slice(startPos, this.pos),
          value: parseInt(hex, 16),
          line: startLine,
          column: startCol,
        };
      }

      if (prefix === "b") {
        this.advance();
        this.advance();
        const bin = this.readDigitsWithSeparator(isBinaryDigit, startLine, startCol, "二进制数字");
        if (!bin) {
          throw new FormatParseError("PHP 二进制整数字面量不完整", startLine, startCol);
        }
        if (isIdentPart(this.peek())) {
          throw new FormatParseError(
            `PHP 二进制整数字面量包含非法字符 '${this.peek()}'`,
            this.line,
            this.column
          );
        }
        return {
          type: "NUMBER",
          raw: this.input.slice(startPos, this.pos),
          value: parseInt(bin, 2),
          line: startLine,
          column: startCol,
        };
      }

      if (prefix === "o") {
        this.advance();
        this.advance();
        const oct = this.readDigitsWithSeparator(isOctalDigit, startLine, startCol, "八进制数字");
        if (!oct) {
          throw new FormatParseError("PHP 八进制整数字面量不完整", startLine, startCol);
        }
        if (isIdentPart(this.peek())) {
          throw new FormatParseError(
            `PHP 八进制整数字面量包含非法字符 '${this.peek()}'`,
            this.line,
            this.column
          );
        }
        return {
          type: "NUMBER",
          raw: this.input.slice(startPos, this.pos),
          value: parseInt(oct, 8),
          line: startLine,
          column: startCol,
        };
      }
    }

    // 十进制整数、传统八进制（前导 0）、浮点数、科学计数法
    const intPart = this.readDigitsWithSeparator(isDigit, startLine, startCol, "数字");
    let isFloat = false;
    let fracPart = "";

    if (this.peek() === "." && (intPart.length > 0 || isDigit(this.peek(1)))) {
      // 若小数点后既不是数字也不是空白/运算符/分隔符，仍按浮点处理（PHP 支持 10. 或 .5）
      // 但需避免把字符串拼接 `1 . 'a'` 误吞：仅当紧跟小数点时消费
      isFloat = true;
      this.advance();
      if (isDigit(this.peek())) {
        fracPart = this.readDigitsWithSeparator(isDigit, startLine, startCol, "小数部分");
      } else if (this.peek() === "_") {
        throw new FormatParseError("PHP 小数点后不能紧跟下划线 '_'", this.line, this.column);
      }
    }

    let expPart = "";
    if (this.peek() === "e" || this.peek() === "E") {
      isFloat = true;
      this.advance();
      let sign = "";
      if (this.peek() === "+" || this.peek() === "-") {
        sign = this.advance();
      }
      const expDigits = this.readDigitsWithSeparator(
        isDigit,
        startLine,
        startCol,
        "科学计数法指数"
      );
      if (!expDigits) {
        throw new FormatParseError("PHP 科学计数法指数部分缺失", startLine, startCol);
      }
      expPart = `e${sign}${expDigits}`;
    }

    if (isIdentPart(this.peek())) {
      throw new FormatParseError(
        `PHP 数字字面量后存在非法字符 '${this.peek()}'`,
        this.line,
        this.column
      );
    }

    const raw = this.input.slice(startPos, this.pos);

    // 传统八进制：以 0 开头且长度 > 1 的整数（非浮点/科学计数法）
    if (!isFloat && intPart.length > 1 && intPart.startsWith("0")) {
      if (!/^[0-7]+$/.test(intPart)) {
        throw new FormatParseError(
          `PHP 八进制整数字面量 "${raw}" 包含非法数字（仅允许 0-7）`,
          startLine,
          startCol
        );
      }
      return {
        type: "NUMBER",
        raw,
        value: parseInt(intPart, 8),
        line: startLine,
        column: startCol,
      };
    }

    const numStr = `${intPart || "0"}${isFloat && fracPart ? `.${fracPart}` : ""}${expPart}`;
    const value = Number(numStr);
    if (!Number.isFinite(value)) {
      throw new FormatParseError(`PHP 数字字面量 "${raw}" 超出可表示范围`, startLine, startCol);
    }

    return {
      type: "NUMBER",
      raw,
      value,
      line: startLine,
      column: startCol,
    };
  }

  tokenize(): PhpToken[] {
    const tokens: PhpToken[] = [];

    while (true) {
      this.skipWhitespaceAndComments();
      if (this.pos >= this.len) {
        tokens.push({ type: "EOF", raw: "", line: this.line, column: this.column });
        return tokens;
      }

      const startLine = this.line;
      const startCol = this.column;
      const ch = this.peek();

      // PHP 起始标签 <?php 或 <?
      if (ch === "<" && this.peek(1) === "?") {
        const restLower = this.input.slice(this.pos, this.pos + 5).toLowerCase();
        if (restLower === "<?php" && !isIdentPart(this.peek(5))) {
          for (let i = 0; i < 5; i++) this.advance();
          tokens.push({ type: "OPEN_TAG", raw: "<?php", line: startLine, column: startCol });
          continue;
        }
        if (this.peek(2) === "=") {
          throw new FormatParseError("不支持解析 PHP 短输出标签 <?=", startLine, startCol);
        }
        this.advance();
        this.advance();
        tokens.push({ type: "OPEN_TAG", raw: "<?", line: startLine, column: startCol });
        continue;
      }

      // PHP 闭合标签 ?>
      if (ch === "?" && this.peek(1) === ">") {
        this.advance();
        this.advance();
        tokens.push({ type: "CLOSE_TAG", raw: "?>", line: startLine, column: startCol });
        continue;
      }

      // 键值箭头 => 或 赋值 =
      if (ch === "=") {
        this.advance();
        if (this.peek() === ">") {
          this.advance();
          tokens.push({ type: "DOUBLE_ARROW", raw: "=>", line: startLine, column: startCol });
        } else {
          tokens.push({ type: "EQUALS", raw: "=", line: startLine, column: startCol });
        }
        continue;
      }

      if (ch === "(") {
        this.advance();
        tokens.push({ type: "LPAREN", raw: "(", line: startLine, column: startCol });
        continue;
      }
      if (ch === ")") {
        this.advance();
        tokens.push({ type: "RPAREN", raw: ")", line: startLine, column: startCol });
        continue;
      }
      if (ch === "[") {
        this.advance();
        tokens.push({ type: "LBRACKET", raw: "[", line: startLine, column: startCol });
        continue;
      }
      if (ch === "]") {
        this.advance();
        tokens.push({ type: "RBRACKET", raw: "]", line: startLine, column: startCol });
        continue;
      }
      if (ch === ",") {
        this.advance();
        tokens.push({ type: "COMMA", raw: ",", line: startLine, column: startCol });
        continue;
      }
      if (ch === ";") {
        this.advance();
        tokens.push({ type: "SEMICOLON", raw: ";", line: startLine, column: startCol });
        continue;
      }
      if (ch === "+") {
        this.advance();
        tokens.push({ type: "PLUS", raw: "+", line: startLine, column: startCol });
        continue;
      }
      if (ch === "-") {
        this.advance();
        tokens.push({ type: "MINUS", raw: "-", line: startLine, column: startCol });
        continue;
      }

      // 字符串字面量
      if (ch === "'") {
        tokens.push(this.readSingleQuotedString());
        continue;
      }
      if (ch === '"') {
        tokens.push(this.readDoubleQuotedString());
        continue;
      }

      // 数字或点号
      if (isDigit(ch) || (ch === "." && isDigit(this.peek(1)))) {
        tokens.push(this.readNumber());
        continue;
      }
      if (ch === ".") {
        this.advance();
        tokens.push({ type: "DOT", raw: ".", line: startLine, column: startCol });
        continue;
      }

      // 变量 $name
      if (ch === "$") {
        const startPos = this.pos;
        this.advance();
        if (!isIdentStart(this.peek())) {
          throw new FormatParseError("无效的 PHP 变量名", startLine, startCol);
        }
        while (this.pos < this.len && isIdentPart(this.peek())) {
          this.advance();
        }
        tokens.push({
          type: "VARIABLE",
          raw: this.input.slice(startPos, this.pos),
          line: startLine,
          column: startCol,
        });
        continue;
      }

      // 关键字与标识符
      if (isIdentStart(ch)) {
        const startPos = this.pos;
        while (this.pos < this.len && isIdentPart(this.peek())) {
          this.advance();
        }
        const raw = this.input.slice(startPos, this.pos);
        const lower = raw.toLowerCase();
        if (lower === "array") {
          tokens.push({ type: "ARRAY", raw, line: startLine, column: startCol });
        } else if (lower === "return") {
          tokens.push({ type: "RETURN", raw, line: startLine, column: startCol });
        } else if (lower === "true") {
          tokens.push({ type: "TRUE", raw, line: startLine, column: startCol });
        } else if (lower === "false") {
          tokens.push({ type: "FALSE", raw, line: startLine, column: startCol });
        } else if (lower === "null") {
          tokens.push({ type: "NULL", raw, line: startLine, column: startCol });
        } else {
          tokens.push({ type: "IDENT", raw, line: startLine, column: startCol });
        }
        continue;
      }

      throw new FormatParseError(`PHP 语法错误：无法识别的字符 '${ch}'`, startLine, startCol);
    }
  }
}

interface PhpArrayEntry {
  key: string;
  isIntKey: boolean;
  value: unknown;
}

/** 递归下降语法分析器：仅解析安全静态 PHP 数组及字面量表达式 */
class PhpParser {
  private readonly tokens: PhpToken[];
  private idx = 0;

  constructor(tokens: PhpToken[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): PhpToken {
    const pos = this.idx + offset;
    return pos < this.tokens.length ? this.tokens[pos] : this.tokens[this.tokens.length - 1];
  }

  private advance(): PhpToken {
    const tok = this.peek();
    if (this.idx < this.tokens.length - 1) {
      this.idx++;
    }
    return tok;
  }

  parseDocument(): unknown {
    // 容错外层 <?php 或 <?
    if (this.peek().type === "OPEN_TAG") {
      this.advance();
    }

    if (this.peek().type === "EOF") {
      throw new FormatParseError("请输入 PHP 数组内容", this.peek().line, this.peek().column);
    }

    // 容错外层 return ...; 或 简单变量赋值 $arr = ...;
    if (this.peek().type === "RETURN") {
      this.advance();
    } else if (this.peek().type === "VARIABLE" && this.peek(1).type === "EQUALS") {
      this.advance(); // 消费 $var
      this.advance(); // 消费 =
    }

    const value = this.parseExpression(0);

    // 容错末尾分号与闭合标签 ?>
    if (this.peek().type === "SEMICOLON") {
      this.advance();
    }
    if (this.peek().type === "CLOSE_TAG") {
      this.advance();
    }

    if (this.peek().type !== "EOF") {
      const extra = this.peek();
      throw new FormatParseError(
        `PHP 语法错误：表达式结束后存在多余内容 '${extra.raw}'`,
        extra.line,
        extra.column
      );
    }

    return value;
  }

  /** 解析表达式（支持静态字符串 '.' 拼接） */
  private parseExpression(depth: number): unknown {
    let left = this.parsePrimary(depth);

    while (this.peek().type === "DOT") {
      const dotTok = this.advance();
      const right = this.parsePrimary(depth);
      if (typeof left !== "string" || typeof right !== "string") {
        throw new FormatParseError(
          "PHP 字符串拼接运算符 '.' 仅支持静态字符串字面量",
          dotTok.line,
          dotTok.column
        );
      }
      left += right;
    }

    return left;
  }

  private parsePrimary(depth: number): unknown {
    if (depth > MAX_NESTING_DEPTH) {
      const tok = this.peek();
      throw new FormatParseError(
        `PHP 数组嵌套层级超过上限（${MAX_NESTING_DEPTH} 层）`,
        tok.line,
        tok.column
      );
    }

    const tok = this.peek();

    switch (tok.type) {
      case "ARRAY": {
        const arrayTok = this.advance();
        if (this.peek().type !== "LPAREN") {
          const next = this.peek();
          throw new FormatParseError(
            `PHP 语法错误：关键字 '${arrayTok.raw}' 后期望 '('`,
            next.line,
            next.column
          );
        }
        this.advance(); // 消费 (
        return this.parseArrayBody("RPAREN", ")", arrayTok, depth + 1);
      }
      case "LBRACKET": {
        const bracketTok = this.advance();
        return this.parseArrayBody("RBRACKET", "]", bracketTok, depth + 1);
      }
      case "STRING":
        this.advance();
        return tok.value as string;
      case "NUMBER":
        this.advance();
        return tok.value as number;
      case "MINUS":
      case "PLUS": {
        const signTok = this.advance();
        const numTok = this.peek();
        if (numTok.type !== "NUMBER") {
          throw new FormatParseError(
            `PHP 语法错误：一元运算符 '${signTok.raw}' 后期望数字字面量`,
            numTok.line,
            numTok.column
          );
        }
        this.advance();
        const num = numTok.value as number;
        return signTok.type === "MINUS" ? (num === 0 ? 0 : -num) : num;
      }
      case "TRUE":
        this.advance();
        return true;
      case "FALSE":
        this.advance();
        return false;
      case "NULL":
        this.advance();
        return null;
      case "VARIABLE":
        throw new FormatParseError(
          `不支持解析 PHP 动态变量 '${tok.raw}'，仅支持静态数组字面量`,
          tok.line,
          tok.column
        );
      case "IDENT": {
        if (this.peek(1).type === "LPAREN") {
          throw new FormatParseError(
            `不支持解析 PHP 函数调用 '${tok.raw}()'，仅支持静态数组字面量`,
            tok.line,
            tok.column
          );
        }
        throw new FormatParseError(
          `不支持解析 PHP 常量或标识符 '${tok.raw}'，仅支持静态数组字面量`,
          tok.line,
          tok.column
        );
      }
      case "EOF":
        throw new FormatParseError(
          "PHP 语法错误：内容提前结束，期望值表达式",
          tok.line,
          tok.column
        );
      default:
        throw new FormatParseError(
          `PHP 语法错误：此处期望值，但遇到了 '${tok.raw}'`,
          tok.line,
          tok.column
        );
    }
  }

  private parseArrayBody(
    closeType: "RPAREN" | "RBRACKET",
    closeChar: string,
    openTok: PhpToken,
    depth: number
  ): unknown[] | Record<string, unknown> {
    if (this.peek().type === closeType) {
      this.advance();
      return [];
    }

    const entries = new Map<string, PhpArrayEntry>();
    let nextAutoKey = 0;

    while (this.peek().type !== closeType) {
      if (this.peek().type === "EOF") {
        throw new FormatParseError(
          `PHP 语法错误：数组缺少闭合符号 '${closeChar}'`,
          openTok.line,
          openTok.column
        );
      }

      const itemStart = this.peek();
      const firstExpr = this.parseExpression(depth);

      if (this.peek().type === "DOUBLE_ARROW") {
        this.advance(); // 消费 =>
        const normalizedKey = this.normalizePhpArrayKey(firstExpr, itemStart);
        if (normalizedKey.intVal !== null && normalizedKey.intVal >= nextAutoKey) {
          nextAutoKey = normalizedKey.intVal + 1;
        }
        const valExpr = this.parseExpression(depth);
        entries.set(normalizedKey.key, {
          key: normalizedKey.key,
          isIntKey: normalizedKey.intVal !== null,
          value: valExpr,
        });
      } else {
        const autoKey = nextAutoKey++;
        const keyStr = String(autoKey);
        entries.set(keyStr, {
          key: keyStr,
          isIntKey: true,
          value: firstExpr,
        });
      }

      const afterTok = this.peek();
      if (afterTok.type === "COMMA") {
        this.advance();
        // 允许尾随逗号
        if (this.peek().type === closeType) {
          break;
        }
      } else if (afterTok.type === closeType) {
        break;
      } else {
        throw new FormatParseError(
          `PHP 语法错误：数组元素后期望 ',' 或 '${closeChar}'，但遇到了 '${afterTok.raw || "文件末尾"}'`,
          afterTok.line,
          afterTok.column
        );
      }
    }

    if (this.peek().type !== closeType) {
      throw new FormatParseError(
        `PHP 语法错误：数组缺少闭合符号 '${closeChar}'`,
        openTok.line,
        openTok.column
      );
    }
    this.advance(); // 消费闭合符号

    // 连续 0..n-1 整数键且按顺序排列时归一化为 JS 数组，否则按 PHP 键值规则转为 JS 对象
    const list = Array.from(entries.values());
    const isSequentialList = list.every(
      (entry, index) => entry.isIntKey && entry.key === String(index)
    );

    if (isSequentialList) {
      return list.map((entry) => entry.value);
    }

    const obj: Record<string, unknown> = {};
    for (const entry of list) {
      obj[entry.key] = entry.value;
    }
    return obj;
  }

  /** 按 PHP 数组键转换规则归一化键名，并拒绝数组/对象键 */
  private normalizePhpArrayKey(
    rawKey: unknown,
    tok: PhpToken
  ): { key: string; intVal: number | null } {
    if (typeof rawKey === "number") {
      const intVal = Math.trunc(rawKey);
      return { key: String(intVal === 0 ? 0 : intVal), intVal: intVal === 0 ? 0 : intVal };
    }
    if (typeof rawKey === "boolean") {
      const intVal = rawKey ? 1 : 0;
      return { key: String(intVal), intVal };
    }
    if (rawKey === null) {
      return { key: "", intVal: null };
    }
    if (typeof rawKey === "string") {
      if (CANONICAL_INT_KEY_RE.test(rawKey)) {
        const parsed = Number(rawKey);
        if (Number.isSafeInteger(parsed)) {
          return { key: rawKey, intVal: parsed };
        }
      }
      return { key: rawKey, intVal: null };
    }
    throw new FormatParseError("PHP 数组键名不能为数组或对象", tok.line, tok.column);
  }
}

/**
 * 序列化 PHP 字符串字面量：
 * - 单引号模式默认使用单引号；若包含控制字符（0x00-0x1F / 0x7F），自动安全切换为双引号；
 * - 双引号模式严格仅使用 PHP 5.3 合法转义（\n/\r/\t/\v/\f/\"/\\/\$ 与 \xHH），绝不输出 \u{...}，中文保持 UTF-8 原文。
 */
function serializePhpString(str: string, quoteStyle: PhpQuoteStyle): string {
  const useDouble = quoteStyle === "double" || CONTROL_CHAR_RE.test(str);

  if (!useDouble) {
    const escaped = str.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    return `'${escaped}'`;
  }

  let out = '"';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    switch (ch) {
      case "\\":
        out += "\\\\";
        break;
      case '"':
        out += '\\"';
        break;
      case "$":
        out += "\\$";
        break;
      case "\n":
        out += "\\n";
        break;
      case "\r":
        out += "\\r";
        break;
      case "\t":
        out += "\\t";
        break;
      case "\v":
        out += "\\v";
        break;
      case "\f":
        out += "\\f";
        break;
      default:
        if (code < 0x20 || code === 0x7f) {
          out += "\\x" + code.toString(16).padStart(2, "0");
        } else {
          out += ch;
        }
        break;
    }
  }
  out += '"';
  return out;
}

/** 序列化 PHP 数组键名（规范十进制整数键直接输出整数，前导零或普通字符串保持引号） */
function serializePhpKey(key: string, quoteStyle: PhpQuoteStyle): string {
  if (SAFE_PHP_INT_KEY_RE.test(key)) {
    return key;
  }
  return serializePhpString(key, quoteStyle);
}

/** 递归序列化 JS 值为 PHP 代码（支持 phpCompat53 严格 PHP <= 5.3 array(...) 输出） */
function serializePhpValue(
  value: unknown,
  options: FormatOptions,
  minify: boolean,
  indentUnit: string,
  depth: number
): string {
  if (value === null || value === undefined) {
    return "null";
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return "null";
    }
    return Object.is(value, -0) ? "0" : String(value);
  }
  if (typeof value === "string") {
    return serializePhpString(value, options.phpQuoteStyle);
  }

  const open = options.phpCompat53 ? "array(" : "[";
  const close = options.phpCompat53 ? ")" : "]";

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return `${open}${close}`;
    }
    if (minify) {
      const items = value.map((item) =>
        serializePhpValue(item, options, true, indentUnit, depth + 1)
      );
      return `${open}${items.join(",")}${close}`;
    }
    const childIndent = indentUnit.repeat(depth + 1);
    const parentIndent = indentUnit.repeat(depth);
    const trailing = options.phpTrailingComma ? "," : "";
    const lines = value.map((item, idx) => {
      const rendered = serializePhpValue(item, options, false, indentUnit, depth + 1);
      const comma = idx < value.length - 1 ? "," : trailing;
      return `${childIndent}${rendered}${comma}`;
    });
    return `${open}\n${lines.join("\n")}\n${parentIndent}${close}`;
  }

  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      return `${open}${close}`;
    }
    if (minify) {
      const items = entries.map(([k, v]) => {
        const keyStr = serializePhpKey(k, options.phpQuoteStyle);
        const valStr = serializePhpValue(v, options, true, indentUnit, depth + 1);
        return `${keyStr}=>${valStr}`;
      });
      return `${open}${items.join(",")}${close}`;
    }
    const childIndent = indentUnit.repeat(depth + 1);
    const parentIndent = indentUnit.repeat(depth);
    const trailing = options.phpTrailingComma ? "," : "";
    const lines = entries.map(([k, v], idx) => {
      const keyStr = serializePhpKey(k, options.phpQuoteStyle);
      const valStr = serializePhpValue(v, options, false, indentUnit, depth + 1);
      const comma = idx < entries.length - 1 ? "," : trailing;
      return `${childIndent}${keyStr} => ${valStr}${comma}`;
    });
    return `${open}\n${lines.join("\n")}\n${parentIndent}${close}`;
  }

  return serializePhpString(String(value), options.phpQuoteStyle);
}

/** 解析 PHP 数组文本（兼容 PHP <= 5.3 array(...) 与 5.4+ [...]，零 eval） */
export function parsePhpArray(input: string): ParseResult {
  if (!input.trim()) {
    throw new FormatParseError("请输入 PHP 数组内容", 1, 1);
  }
  const lexer = new PhpLexer(input);
  const tokens = lexer.tokenize();
  const parser = new PhpParser(tokens);
  const value = parser.parseDocument();
  return { value, warnings: [] };
}

/** 序列化数据为 PHP 数组代码 */
export function stringifyPhpArray(
  value: unknown,
  options: FormatOptions,
  minify = false
): SerializeResult {
  const indentUnit = getIndentString(options.indent);
  const body = serializePhpValue(value, options, minify, indentUnit, 0);
  const output = options.phpWrapReturn ? `return ${body};` : body;
  return { output, warnings: [] };
}

/** 格式化 PHP 数组 */
export function formatPhpArray(input: string, options: FormatOptions): SerializeResult {
  const parsed = parsePhpArray(input);
  const serialized = stringifyPhpArray(parsed.value, options, false);
  return {
    output: serialized.output,
    warnings: [...parsed.warnings, ...serialized.warnings],
  };
}

/** 压缩 PHP 数组为单行 */
export function minifyPhpArray(input: string, options: FormatOptions): SerializeResult {
  const parsed = parsePhpArray(input);
  const serialized = stringifyPhpArray(parsed.value, options, true);
  return {
    output: serialized.output,
    warnings: [...parsed.warnings, ...serialized.warnings],
  };
}
