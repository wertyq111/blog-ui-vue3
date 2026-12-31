import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { XMLValidator } from "fast-xml-parser";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");

const server = await createServer({
  root: APP_ROOT,
  logLevel: "error",
  server: { middlewareMode: true },
  appType: "custom",
});

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}`);
    console.error(err instanceof Error ? err.stack || err.message : err);
  }
}

function hasLocalPhp() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const phpAvailable = hasLocalPhp();

try {
  const fc = await server.ssrLoadModule("/src/utils/formatConvert/index.ts");
  const {
    DEFAULT_FORMAT_OPTIONS,
    FORMAT_META_LIST,
    getFormatMeta,
    detectFormat,
    runFormat,
    runMinify,
    runConvert,
    escapeJsonString,
    unescapeJsonString,
    unicodeToChinese,
    chineseToUnicode,
  } = fc;

  console.log("=== 1. 公共契约与元信息校验 ===");

  await test("DEFAULT_FORMAT_OPTIONS 字段与默认值完整对齐", () => {
    assert.deepStrictEqual(DEFAULT_FORMAT_OPTIONS, {
      indent: "2",
      jsonSortKeys: false,
      jsonEscapeUnicode: false,
      xmlRootName: "root",
      xmlItemName: "item",
      xmlPreserveAttributes: true,
      xmlDeclaration: false,
      xmlParsePrimitives: false,
      phpCompat53: false,
      phpQuoteStyle: "single",
      phpTrailingComma: true,
      phpWrapReturn: false,
      queryEncode: false,
    });
  });

  await test("FORMAT_META_LIST 包含 5 种格式且所有示例可识别、格式化与压缩", () => {
    const ids = FORMAT_META_LIST.map((m) => m.id);
    assert.deepStrictEqual(ids, ["json", "xml", "yaml", "query", "php"]);
    assert.strictEqual(getFormatMeta("yaml").supportsMinify, false);
    for (const meta of FORMAT_META_LIST) {
      assert.strictEqual(getFormatMeta(meta.id).id, meta.id);
      const detected = detectFormat(meta.sample);
      assert.ok(detected, `sample of ${meta.id} should be detected`);
      assert.strictEqual(detected.format, meta.id, `sample of ${meta.id} detected wrong format`);
      const formatted = runFormat(meta.sample, meta.id);
      assert.strictEqual(formatted.ok, true, `format sample ${meta.id} failed`);
      const minified = runMinify(meta.sample, meta.id);
      assert.strictEqual(minified.ok, true, `minify sample ${meta.id} failed`);
    }
  });

  console.log("\n=== 2. JSON 适配器：格式化、压缩、排序、Unicode、转义与精准报错 ===");

  await test("JSON 格式化（2/4/tab 缩进）、Key 递归升序排序、Unicode 还原与转义", () => {
    const raw = '{"z":1,"a":{"d":"\\u4e2d\\u6587","b":2},"list":[{"y":1,"x":2}]}';
    const r2 = runFormat(raw, "json", { jsonSortKeys: true, indent: "2" });
    assert.strictEqual(r2.ok, true);
    assert.ok(r2.output.includes('"中文"'));
    const parsed = JSON.parse(r2.output);
    assert.deepStrictEqual(Object.keys(parsed), ["a", "list", "z"]);
    assert.deepStrictEqual(Object.keys(parsed.a), ["b", "d"]);
    assert.deepStrictEqual(Object.keys(parsed.list[0]), ["x", "y"]);

    const r4 = runFormat(raw, "json", { indent: "4" });
    assert.ok(r4.output.includes('    "z": 1'));
    const rTab = runFormat(raw, "json", { indent: "tab" });
    assert.ok(rTab.output.includes('\t"z": 1'));

    const rEsc = runFormat(raw, "json", { jsonEscapeUnicode: true });
    assert.strictEqual(rEsc.ok, true);
    assert.ok(rEsc.output.includes("\\u4e2d\\u6587"));
    assert.ok(!rEsc.output.includes("中文"));

    const rMini = runMinify(r2.output, "json");
    assert.strictEqual(rMini.ok, true);
    assert.ok(!rMini.output.includes("\n"));
  });

  await test("JSON 转义/去转义与 unicodeToChinese/chineseToUnicode", () => {
    const sample = '{"msg":"你好😀","quote":"a\\"b","path":"C:\\\\dir"}';
    const esc = escapeJsonString(sample);
    assert.strictEqual(esc.ok, true);
    const unesc = unescapeJsonString(esc.output);
    assert.strictEqual(unesc.ok, true);
    assert.strictEqual(unesc.output, sample);

    // 无外层引号的日志转义片段也能去转义
    const unquoted = unescapeJsonString('{\\"a\\":1,\\"b\\":\\"测试\\"}');
    assert.strictEqual(unquoted.ok, true);
    assert.strictEqual(unquoted.output, '{"a":1,"b":"测试"}');

    // 非法转义报错
    const badUnesc = unescapeJsonString('"abc\\qdef"');
    assert.strictEqual(badUnesc.ok, false);
    assert.ok(badUnesc.error?.line && badUnesc.error?.column);

    // Unicode 互转（含代理对、双反斜杠字面量、JSON 安全保护）
    const uni = chineseToUnicode("中国😀A");
    assert.strictEqual(uni, "\\u4e2d\\u56fd\\ud83d\\ude00A");
    assert.strictEqual(unicodeToChinese(uni), "中国😀A");
    assert.strictEqual(unicodeToChinese("\\\\u4e2d"), "\\\\u4e2d");
    assert.strictEqual(
      unicodeToChinese('{"q":"\\u0022","cn":"\\u4e2d"}'),
      '{"q":"\\u0022","cn":"中"}'
    );
  });

  await test("JSON 语法错误精确定位行列号（覆盖数组尾随逗号、缺逗号、未加引号键、单引号等）", () => {
    const cases = [
      { input: '{\n  "a": 1,\n  "b": [1, 2,]\n}', line: 3, minCol: 14 },
      { input: '{\n  "a": 1\n  "b": 2\n}', line: 3, minCol: 3 },
      { input: "{\n  a: 1\n}", line: 2, minCol: 3 },
      { input: "{\n  'a': 1\n}", line: 2, minCol: 3 },
      { input: '{\n  "a": "bad\\q"\n}', line: 2, minCol: 13 },
      { input: '{"a": 1', line: 1, minCol: 7 },
      { input: '{"a": 1} extra', line: 1, minCol: 10 },
    ];
    for (const c of cases) {
      const res = runFormat(c.input, "json");
      assert.strictEqual(res.ok, false, `Expected JSON error for: ${c.input}`);
      assert.strictEqual(
        res.error?.line,
        c.line,
        `Wrong line for ${c.input}: ${JSON.stringify(res.error)}`
      );
      assert.ok(
        (res.error?.column ?? 0) >= c.minCol,
        `Wrong col for ${c.input}: ${JSON.stringify(res.error)}`
      );
    }
  });

  console.log("\n=== 3. XML 适配器：格式化、压缩、前导零保护、控制字符清理与精准报错 ===");

  await test("XML 同格式美化/压缩保留顺序、属性、注释、CDATA 与声明", () => {
    const xml = '<!-- header --><root id="001"><a>1</a><b><![CDATA[<raw>]]></b><a>2</a></root>';
    const pretty = runFormat(xml, "xml", { indent: "2", xmlDeclaration: true });
    assert.strictEqual(pretty.ok, true);
    assert.ok(pretty.output.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'));
    assert.ok(pretty.output.includes("<!-- header -->"));
    assert.ok(pretty.output.includes("<![CDATA[<raw>]]>"));
    assert.strictEqual(XMLValidator.validate(pretty.output), true);
    // 确认 <a>1</a> 在 <b> 之前，<a>2</a> 在 <b> 之后（顺序未被打乱）
    assert.ok(pretty.output.indexOf("<a>1</a>") < pretty.output.indexOf("<b>"));
    assert.ok(pretty.output.indexOf("<b>") < pretty.output.indexOf("<a>2</a>"));

    const mini = runMinify(pretty.output, "xml");
    assert.strictEqual(mini.ok, true);
    assert.ok(!mini.output.includes("\n"));
    assert.strictEqual(XMLValidator.validate(mini.output), true);
  });

  await test("XML 保护前导零与属性保留开关、非法控制字符清理、非法标签名与嵌套数组", () => {
    const xmlLeadingZero = '<order id="001"><account>00088123</account><flag>true</flag></order>';
    const toJsonDefault = runConvert(xmlLeadingZero, "xml", "json");
    assert.strictEqual(toJsonDefault.ok, true);
    const parsedDefault = JSON.parse(toJsonDefault.output);
    assert.strictEqual(parsedDefault.order["@_id"], "001");
    assert.strictEqual(parsedDefault.order.account, "00088123");
    assert.strictEqual(parsedDefault.order.flag, "true");

    const toJsonPrim = runConvert(xmlLeadingZero, "xml", "json", {
      xmlParsePrimitives: true,
      xmlPreserveAttributes: false,
    });
    assert.strictEqual(toJsonPrim.ok, true);
    const parsedPrim = JSON.parse(toJsonPrim.output);
    assert.strictEqual(parsedPrim.order["@_id"], undefined);
    assert.strictEqual(parsedPrim.order.account, "00088123"); // 前导零依然受保护
    assert.strictEqual(parsedPrim.order.flag, true);

    // 非法控制字符 + 非法标签名 + 嵌套数组 + 单键数组对象
    const trickyJson = JSON.stringify({
      "123key": "hello\x1eworld\x07",
      "bad key": "ok",
      matrix: [
        [1, 2],
        [3, 4],
      ],
    });
    const toXml = runConvert(trickyJson, "json", "xml", {
      xmlRootName: "payload",
      xmlItemName: "row",
    });
    assert.strictEqual(toXml.ok, true);
    assert.strictEqual(XMLValidator.validate(toXml.output), true);
    assert.ok(!toXml.output.includes("\x1e") && !toXml.output.includes("\x07"));
    assert.ok(toXml.warnings.some((w) => w.includes("2 个 XML 1.0 非法控制字符")));
    assert.ok(toXml.warnings.some((w) => w.includes("123key")));
    assert.ok(toXml.output.startsWith("<payload>"));

    // 单键对象直出该键为根（含值为数组时也保持单根合法 XML）
    const singleKeyArr = runConvert('{"users":[{"name":"甲"},{"name":"乙"}]}', "json", "xml");
    assert.strictEqual(singleKeyArr.ok, true);
    assert.ok(singleKeyArr.output.startsWith("<users>"));
    assert.ok(singleKeyArr.output.includes("<item>"));
    assert.strictEqual(XMLValidator.validate(singleKeyArr.output), true);
  });

  await test("XML 语法错误精确定位行列号", () => {
    const broken = "<root>\n  <a>\n    <b>text</a>\n  </b>\n</root>";
    const res = runFormat(broken, "xml");
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.error?.line, 3);
    assert.ok((res.error?.column ?? 0) > 1);
  });

  console.log("\n=== 4. YAML 适配器：格式化、紧凑流式、YAML 1.2 类型与精准报错 ===");

  await test("YAML 格式化、Tab 降级提示、压缩流式与精准行列报错", () => {
    const src = "date: 2026-12-31\nanswer: yes\nitems:\n  - 甲\n  - 乙\n";
    const fmt = runFormat(src, "yaml", { indent: "tab" });
    assert.strictEqual(fmt.ok, true);
    assert.ok(fmt.warnings.some((w) => w.includes("Tab")));

    const toJson = runConvert(src, "yaml", "json");
    assert.strictEqual(toJson.ok, true);
    const data = JSON.parse(toJson.output);
    assert.strictEqual(data.date, "2026-12-31");
    assert.strictEqual(data.answer, "yes");

    const mini = runMinify(src, "yaml");
    assert.strictEqual(mini.ok, true);
    assert.ok(mini.warnings.length > 0);
    assert.ok(!mini.output.includes("\n"));

    const broken = "a: 1\nb: [1, 2\nc: 3";
    const errRes = runFormat(broken, "yaml");
    assert.strictEqual(errRes.ok, false);
    assert.strictEqual(errRes.error?.line, 3);
    assert.strictEqual(errRes.error?.column, 1);
  });

  console.log("\n=== 5. URL Query 适配器：URL 截取、嵌套/数组、编解码、多行与精准报错 ===");

  await test("URL Query 支持完整 URL / ? 前缀 / #hash / 多行格式化 / 压缩与特殊字符无损往返", () => {
    const fullUrl =
      "https://www.100ppi.com/extra/ppi2plas/list_news.php?f=list_cate&cate=sp&maxid=6673535#section";
    const toJson = runConvert(fullUrl, "query", "json");
    assert.strictEqual(toJson.ok, true);
    assert.deepStrictEqual(JSON.parse(toJson.output), {
      f: "list_cate",
      cate: "sp",
      maxid: "6673535",
    });

    const formatted = runFormat(
      "?user[name]=张三&tags[0]=vue&tags[1]=ts&expr=a%26b%3Dc#top",
      "query"
    );
    assert.strictEqual(formatted.ok, true);
    assert.strictEqual(formatted.output.split("\n").length, 4);
    assert.ok(formatted.output.includes("user[name]=张三"));

    // 格式化后的多行结果可直接压缩或再转 JSON
    const minified = runMinify(formatted.output, "query", { queryEncode: false });
    assert.strictEqual(minified.ok, true);
    assert.ok(!minified.output.includes("\n"));
    const backJson = runConvert(minified.output, "query", "json");
    assert.deepStrictEqual(JSON.parse(backJson.output), {
      user: { name: "张三" },
      tags: ["vue", "ts"],
      expr: "a&b=c",
    });

    const encoded = runMinify(formatted.output, "query", { queryEncode: true });
    assert.strictEqual(encoded.ok, true);
    assert.ok(encoded.output.includes("%E5%BC%A0%E4%B8%89"));
  });

  await test("URL Query 语法错误精确定位行列号", () => {
    // 1. 完整 URL 缺少 ?
    const noQuery = runFormat("https://example.com/api", "query");
    assert.strictEqual(noQuery.ok, false);
    assert.strictEqual(noQuery.error?.line, 1);

    // 2. 第 2 行非法百分号编码
    const badPct = runFormat("a=1\nb=ok%ZZ", "query");
    assert.strictEqual(badPct.ok, false);
    assert.strictEqual(badPct.error?.line, 2);
    assert.strictEqual(badPct.error?.column, 5);

    // 3. 未闭合方括号
    const badBracket = runFormat("a=1&user[name=张三", "query");
    assert.strictEqual(badBracket.ok, false);
    assert.strictEqual(badBracket.error?.line, 1);
    assert.strictEqual(badBracket.error?.column, 9);

    // 4. 空键名
    const emptyKey = runFormat("a=1&=val", "query");
    assert.strictEqual(emptyKey.ok, false);
    assert.strictEqual(emptyKey.error?.line, 1);
    assert.strictEqual(emptyKey.error?.column, 5);
  });

  console.log("\n=== 6. PHP Array 适配器：零 eval、PHP <= 5.3 兼容、全特性与安全拦截 ===");

  await test("PHP 适配器源码静态安全检查：绝对不含 eval / Function", () => {
    const src = fs.readFileSync(
      path.join(APP_ROOT, "src/utils/formatConvert/adapters/phpArray.ts"),
      "utf8"
    );
    assert.ok(!/\beval\s*\(/.test(src), "phpArray.ts must not contain eval()");
    assert.ok(!/\bnew\s+Function\b/.test(src), "phpArray.ts must not contain new Function");
  });

  await test("PHP <= 5.3 array(...)、var_export、混用语法、注释、进制、字符串拼接、混合键", () => {
    const phpInput = `<?php
      // 单行注释
      # Shell 风格注释
      /* 多行
         注释 */
      $cfg = ARRAY (
        'title' => '大宗' . "商品\\n情报",
        "esc" => "\\t\\r\\v\\f\\$price=100\\x1e\\101\\u{4e2d}\\u{1F600}",
        'single_esc' => 'it\\'s \\\\ok\\n',
        'hex' => 0x1A,
        'oct' => 0755,
        'oct81' => 0o755,
        'bin' => 0b1010_0101,
        'underscore' => 1_000_000,
        'neg' => -42.5,
        'sci' => 1.5e-2,
        'bools' => Array(TRUE, False, NULL,),
        'var_export_list' => array (
          0 => '甲',
          1 => '乙',
        ),
        'mixed_keys' => [
          'a' => 1,
          'first_auto',
          5 => 'at_five',
          'at_six',
        ],
        'empty' => array(),
      );
    ?>`;

    const toJson = runConvert(phpInput, "php", "json");
    assert.strictEqual(toJson.ok, true, toJson.error?.message);
    const data = JSON.parse(toJson.output);
    assert.strictEqual(data.title, "大宗商品\n情报");
    assert.strictEqual(data.esc, "\t\r\v\f$price=100\x1eA中😀");
    assert.strictEqual(data.single_esc, "it's \\ok\\n");
    assert.strictEqual(data.hex, 26);
    assert.strictEqual(data.oct, 493);
    assert.strictEqual(data.oct81, 493);
    assert.strictEqual(data.bin, 165);
    assert.strictEqual(data.underscore, 1000000);
    assert.strictEqual(data.neg, -42.5);
    assert.strictEqual(data.sci, 0.015);
    assert.deepStrictEqual(data.bools, [true, false, null]);
    assert.deepStrictEqual(data.var_export_list, ["甲", "乙"]);
    assert.deepStrictEqual(data.mixed_keys, {
      a: 1,
      0: "first_auto",
      5: "at_five",
      6: "at_six",
    });
    assert.deepStrictEqual(data.empty, []);
  });

  await test("PHP 5.3 兼容模式（phpCompat53: true）严格不含 '[' 和 '\\u{' 且可无损回转", () => {
    const payload = {
      name: "生意社情报",
      price: "$199.50",
      multiline: "第一行\n第二行\t$var\x1e结尾",
      emptyArr: [],
      emptyObj: {},
      nested: [
        { id: 1, ok: true },
        { id: 2, ok: false, note: null },
      ],
    };
    const jsonStr = JSON.stringify(payload);

    // 默认 PHP 5.4+ 输出 [...]
    const php54 = runConvert(jsonStr, "json", "php", { phpCompat53: false });
    assert.strictEqual(php54.ok, true);
    assert.ok(php54.output.startsWith("["));
    assert.ok(php54.output.includes("[]"));

    // PHP <= 5.3 输出 array(...)，严格不含 '[' 和 '\u{'
    const php53 = runConvert(jsonStr, "json", "php", {
      phpCompat53: true,
      phpQuoteStyle: "single",
      phpTrailingComma: true,
      phpWrapReturn: true,
    });
    assert.strictEqual(php53.ok, true);
    assert.ok(php53.output.startsWith("return array("));
    assert.ok(php53.output.endsWith(");"));
    assert.ok(!php53.output.includes("["), "phpCompat53 output must not contain '['");
    assert.ok(!php53.output.includes("\\u{"), "phpCompat53 output must not contain '\\u{'");
    assert.ok(php53.output.includes("array()"));
    assert.ok(php53.output.includes("'生意社情报'"));
    assert.ok(php53.output.includes('"第一行\\n第二行\\t\\$var\\x1e结尾"'));

    // 双引号模式 + 压缩模式
    const php53Mini = runMinify(php53.output, "php", {
      phpCompat53: true,
      phpQuoteStyle: "double",
      phpTrailingComma: true, // 压缩时必须关闭尾随逗号
      phpWrapReturn: false,
    });
    assert.strictEqual(php53Mini.ok, true);
    assert.ok(!php53Mini.output.includes("\n"));
    assert.ok(!php53Mini.output.includes("["));
    assert.ok(!php53Mini.output.includes("\\u{"));
    assert.ok(!php53Mini.output.includes(",)"));

    // 回转 JSON 深度一致（PHP 空数组 array() 统一表示空列表 []）
    const roundTrip = runConvert(php53.output, "php", "json");
    assert.strictEqual(roundTrip.ok, true);
    assert.deepStrictEqual(JSON.parse(roundTrip.output), {
      ...payload,
      emptyObj: [],
    });

    // 若本机安装了 PHP CLI，用真实 PHP 解释器验证语法与值一致
    if (phpAvailable) {
      const phpScript = `<?php\n$v = call_user_func(function () {\n${php53.output}\n});\necho json_encode($v, JSON_UNESCAPED_UNICODE);`;
      const phpEvalOut = execFileSync("php", [], {
        input: phpScript,
        encoding: "utf8",
      });
      // PHP 空数组 array() 在 json_encode 下统一为 []，其余字段严格一致
      const phpParsed = JSON.parse(phpEvalOut);
      assert.strictEqual(phpParsed.name, payload.name);
      assert.strictEqual(phpParsed.price, payload.price);
      assert.strictEqual(phpParsed.multiline, payload.multiline);
      assert.deepStrictEqual(phpParsed.nested, payload.nested);
    }
  });

  await test("PHP 动态表达式与语法错误拦截并给出精确 1-based 行列号", () => {
    const cases = [
      { code: "array(\n  'a' => $secret\n)", line: 2, col: 10, keyword: "动态变量" },
      { code: "array(\n  'a' => time()\n)", line: 2, col: 10, keyword: "函数调用" },
      { code: "array(\n  'a' => PHP_EOL\n)", line: 2, col: 10, keyword: "常量" },
      { code: 'array(\n  "a" => "hi $user"\n)', line: 2, col: 14, keyword: "变量插值" },
      { code: 'array(\n  "a" => "hi {$user}"\n)', line: 2, col: 14, keyword: "变量插值" },
      { code: "array(\n  'a' => 089\n)", line: 2, col: 10, keyword: "八进制" },
      { code: "array(\n  'a' => 1\n  'b' => 2\n)", line: 3, col: 3, keyword: "期望 ','" },
      { code: "array(\n  'a' => 'unterminated\n)", line: 2, col: 10, keyword: "未闭合" },
      { code: "array(\n  /* unclosed\n  'a' => 1\n)", line: 2, col: 3, keyword: "未闭合" },
    ];
    for (const c of cases) {
      const res = runFormat(c.code, "php");
      assert.strictEqual(res.ok, false, `Expected error for: ${c.code}`);
      assert.strictEqual(
        res.error?.line,
        c.line,
        `Wrong line for ${c.keyword}: ${JSON.stringify(res.error)}`
      );
      assert.strictEqual(
        res.error?.column,
        c.col,
        `Wrong col for ${c.keyword}: ${JSON.stringify(res.error)}`
      );
      assert.ok(
        res.error?.message.includes(c.keyword),
        `Error message "${res.error?.message}" should include "${c.keyword}"`
      );
    }
  });

  console.log("\n=== 7. 5×5 全量跨格式互转矩阵测试 ===");

  await test("5×5 = 25 组互转全部成功且数据语义完整保留", () => {
    const formats = ["json", "xml", "yaml", "query", "php"];
    const baseData = {
      order: {
        id: "009527",
        title: "大宗商品日报",
        tags: ["能源", "化工"],
      },
    };
    const seedByFormat = {
      json: JSON.stringify(baseData, null, 2),
      xml: runConvert(JSON.stringify(baseData), "json", "xml").output,
      yaml: runConvert(JSON.stringify(baseData), "json", "yaml").output,
      query: runConvert(JSON.stringify(baseData), "json", "query").output,
      php: runConvert(JSON.stringify(baseData), "json", "php", { phpCompat53: true }).output,
    };

    for (const from of formats) {
      for (const to of formats) {
        const res = runConvert(seedByFormat[from], from, to, { phpCompat53: to === "php" });
        assert.strictEqual(res.ok, true, `Convert ${from} -> ${to} failed: ${res.error?.message}`);
        assert.ok(res.output.trim().length > 0, `Convert ${from} -> ${to} produced empty output`);
        if (to === "xml") {
          assert.strictEqual(
            XMLValidator.validate(res.output),
            true,
            `Convert ${from} -> xml produced invalid XML`
          );
        }
        // 转回 JSON 核验核心语义数据保持完整
        const back = runConvert(res.output, to, "json");
        assert.strictEqual(back.ok, true, `Roundtrip ${from} -> ${to} -> json failed`);
        const parsed = JSON.parse(back.output);
        assert.strictEqual(parsed.order.id, "009527", `order.id lost in ${from} -> ${to}`);
        assert.strictEqual(
          parsed.order.title,
          "大宗商品日报",
          `order.title lost in ${from} -> ${to}`
        );
        assert.deepStrictEqual(
          parsed.order.tags,
          ["能源", "化工"],
          `order.tags lost in ${from} -> ${to}`
        );
      }
    }
  });

  console.log("\n=== 8. 自动识别 detectFormat 边界测试 ===");

  await test("detectFormat 准确区分 5 种格式（含易混淆边界）", () => {
    const samples = [
      ['{"a":1,"b":[2,3]}', "json"],
      ['[{"id":"1"}]', "json"],
      ['<?xml version="1.0" encoding="UTF-8"?><root><a>1</a></root>', "xml"],
      ['<response status="ok"><item>中文</item></response>', "xml"],
      ["<?php return array('a' => 1);", "php"],
      ["// 配置\narray('a' => 1, 'b' => 2)", "php"],
      ["array (\n  0 => 'foo',\n  1 => 'bar',\n)", "php"],
      ["['a' => 1, 'b' => '测试']", "php"],
      ["$arr = ['x' => true];", "php"],
      ["---\nname: 张三\ntags:\n  - vue\n", "yaml"],
      ["url: https://example.com?a=1&b=2\ntimeout: 30", "yaml"],
      ["https://www.100ppi.com/extra/ppi2plas/list_news.php?f=list_cate&cate=sp", "query"],
      ["?a=1&b[0]=甲&b[1]=乙", "query"],
      ["a=1&url=https://example.com/test", "query"],
      ["a=1\nuser[name]=张三\ntags[0]=vue", "query"],
    ];
    for (const [text, expected] of samples) {
      const detected = detectFormat(text);
      assert.ok(detected, `Should detect format for: ${text}`);
      assert.strictEqual(detected.format, expected, `Wrong format for: ${text}`);
      assert.ok(detected.confidence > 0.7, `Confidence too low for: ${text}`);
    }
    assert.strictEqual(detectFormat("   \n\t  "), null);
  });

  console.log("\n=== 9. 真实 100ppi 接口数据端到端实测 ===");

  await test("真实 100ppi 754KB+ JSON：格式化、JSON→XML（清理 0x1e 且通过 XMLValidator）、JSON→PHP 5.3→JSON 无损往返", async () => {
    const url =
      "https://www.100ppi.com/extra/ppi2plas/list_news.php?f=list_cate&cate=sp&maxid=6673535";
    const resp = await fetch(url, { signal: AbortSignal.timeout(15000) });
    assert.strictEqual(resp.ok, true, `Fetch 100ppi failed with status ${resp.status}`);
    const raw = await resp.text();
    assert.ok(raw.length > 500_000, `Unexpected 100ppi payload size: ${raw.length}`);

    const originalData = JSON.parse(raw);
    assert.ok(Array.isArray(originalData) && originalData.length > 100);

    // 1. 自动识别（O(1) 头尾采样快路径）覆盖大文本 5 格式，单次耗时 < 5ms
    const tDetect = performance.now();
    const detected = detectFormat(raw);
    const detectMs = performance.now() - tDetect;
    assert.strictEqual(detected?.format, "json");
    assert.ok(detectMs < 5, `Large JSON detectFormat too slow: ${detectMs.toFixed(2)}ms`);

    // 2. JSON 格式化（还原 Unicode 中文）
    const tFmt = performance.now();
    const formattedJson = runFormat(raw, "json");
    const fmtMs = Math.round(performance.now() - tFmt);
    assert.strictEqual(formattedJson.ok, true, formattedJson.error?.message);
    assert.ok(formattedJson.output.includes("能源"));
    assert.deepStrictEqual(JSON.parse(formattedJson.output), originalData);
    assert.strictEqual(detectFormat(formattedJson.output)?.format, "json");

    // 3. JSON -> XML（自动清理 0x1e 非法控制字符，输出 100% 通过 XMLValidator）
    const tXml = performance.now();
    const xmlRes = runConvert(raw, "json", "xml", { xmlDeclaration: true });
    const xmlMs = Math.round(performance.now() - tXml);
    assert.strictEqual(xmlRes.ok, true, xmlRes.error?.message);
    assert.ok(
      xmlRes.warnings.some((w) => w.includes("0x1e")),
      `Expected 0x1e warning, got: ${JSON.stringify(xmlRes.warnings)}`
    );
    assert.ok(!xmlRes.output.includes("\x1e"), "XML output must not contain 0x1e");
    assert.strictEqual(XMLValidator.validate(xmlRes.output), true);
    assert.strictEqual(detectFormat(xmlRes.output)?.format, "xml");

    const xmlBackJson = runConvert(xmlRes.output, "xml", "json");
    assert.strictEqual(xmlBackJson.ok, true);
    const xmlParsed = JSON.parse(xmlBackJson.output);
    assert.strictEqual(xmlParsed.root.item.length, originalData.length);

    // 4. JSON -> PHP 5.3（严格 array(...)、不含 \u{、不含短数组语法）与 PHP 5.4+ 短数组识别
    const tPhp = performance.now();
    const php53Res = runConvert(raw, "json", "php", {
      phpCompat53: true,
      phpWrapReturn: true,
    });
    const phpMs = Math.round(performance.now() - tPhp);
    assert.strictEqual(php53Res.ok, true, php53Res.error?.message);
    assert.ok(php53Res.output.startsWith("return array("));
    assert.ok(!php53Res.output.includes("\\u{"), "PHP 5.3 output must not contain \\u{");
    assert.ok(php53Res.output.includes("\\x1e"), "0x1e should be escaped as \\x1e in PHP");
    assert.strictEqual(detectFormat(php53Res.output)?.format, "php");

    const php54Res = runConvert(raw, "json", "php", { phpCompat53: false });
    assert.strictEqual(php54Res.ok, true);
    assert.strictEqual(detectFormat(php54Res.output)?.format, "php");

    // 验证大 YAML 与大 Query 也能通过头尾采样正确识别
    const largeYaml = runConvert(JSON.stringify(originalData.slice(0, 30)), "json", "yaml").output;
    assert.ok(largeYaml.length > 16 * 1024);
    assert.strictEqual(detectFormat(largeYaml)?.format, "yaml");
    const largeQuery = runConvert(
      JSON.stringify(originalData.slice(0, 20)),
      "json",
      "query"
    ).output;
    assert.ok(largeQuery.length > 16 * 1024);
    assert.strictEqual(detectFormat(largeQuery)?.format, "query");

    // 真实 PHP CLI 语法检查（如有）
    if (phpAvailable) {
      execFileSync("php", ["-l"], { input: `<?php\n${php53Res.output}\n`, stdio: "pipe" });
    }

    const tPhpBack = performance.now();
    const phpBackJson = runConvert(php53Res.output, "php", "json");
    const phpBackMs = Math.round(performance.now() - tPhpBack);
    assert.strictEqual(phpBackJson.ok, true, phpBackJson.error?.message);
    assert.deepStrictEqual(JSON.parse(phpBackJson.output), originalData);

    console.log(
      `        [100ppi stats] raw=${raw.length}B, items=${originalData.length}, ` +
        `detect=${detectMs.toFixed(2)}ms, jsonFmt=${fmtMs}ms, json2xml=${xmlMs}ms (warnings: ${xmlRes.warnings.length}), ` +
        `json2php53=${phpMs}ms, php53->json=${phpBackMs}ms, phpCliLint=${phpAvailable ? "PASS" : "SKIP"}`
    );
  });

  console.log(`\n=== 汇总：通过 ${passed} 项，失败 ${failed} 项 ===`);
  if (failed > 0) {
    process.exitCode = 1;
  }
} finally {
  await server.close();
}
