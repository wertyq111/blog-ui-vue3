export type FormatId = "json" | "xml" | "yaml" | "query" | "php";

export type IndentOption = "2" | "4" | "tab";

export type PhpQuoteStyle = "single" | "double";

export interface FormatOptions {
  indent: IndentOption;
  jsonSortKeys: boolean;
  /** false=保留/还原中文(默认)，true=非ASCII转\uXXXX */
  jsonEscapeUnicode: boolean;
  /** 默认 "root" */
  xmlRootName: string;
  /** 默认 "item" */
  xmlItemName: string;
  /** 默认 true（属性前缀 @_，文本 #text） */
  xmlPreserveAttributes: boolean;
  /** 默认 false */
  xmlDeclaration: boolean;
  /** 默认 false（保护银行账号/订单号前导零） */
  xmlParsePrimitives: boolean;
  /** 默认 false（PHP 5.4+ [...]）；true=兼容 PHP <= 5.3 array(...) */
  phpCompat53: boolean;
  /** 默认 "single" */
  phpQuoteStyle: PhpQuoteStyle;
  /** 默认 true（多行时，压缩关闭） */
  phpTrailingComma: boolean;
  /** 默认 false（true 时输出 return ...;） */
  phpWrapReturn: boolean;
  /** 默认 false（保留可读中文；true 时做 URL 编码） */
  queryEncode: boolean;
}

export interface FormatErrorInfo {
  message: string;
  line?: number;
  column?: number;
}

export interface FormatRunResult {
  ok: boolean;
  output: string;
  warnings: string[];
  error?: FormatErrorInfo;
}

export interface FormatMeta {
  id: FormatId;
  label: string;
  shortLabel: string;
  extensions: string[];
  downloadExt: string;
  mimeType: string;
  supportsMinify: boolean;
  sample: string;
}

export interface ParseResult {
  value: unknown;
  warnings: string[];
}

export interface SerializeResult {
  output: string;
  warnings: string[];
}

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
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
};

export const FORMAT_META_LIST: FormatMeta[] = [
  {
    id: "json",
    label: "JSON",
    shortLabel: "JSON",
    extensions: [".json"],
    downloadExt: "json",
    mimeType: "application/json;charset=utf-8",
    supportsMinify: true,
    sample: `{
  "service": "格式转换工具",
  "orderNo": "00128945",
  "enabled": true,
  "items": [
    {
      "id": 101,
      "name": "原油情报",
      "tags": ["能源", "大宗商品"]
    },
    {
      "id": 102,
      "name": "化工快讯",
      "tags": ["化工", "现货"]
    }
  ]
}`,
  },
  {
    id: "xml",
    label: "XML",
    shortLabel: "XML",
    extensions: [".xml"],
    downloadExt: "xml",
    mimeType: "application/xml;charset=utf-8",
    supportsMinify: true,
    sample: `<response status="ok">
  <orderNo>00128945</orderNo>
  <title>大宗商品情报</title>
  <items>
    <item id="101">能源快讯</item>
    <item id="102">化工快讯</item>
  </items>
</response>`,
  },
  {
    id: "yaml",
    label: "YAML",
    shortLabel: "YAML",
    extensions: [".yaml", ".yml"],
    downloadExt: "yaml",
    mimeType: "text/yaml;charset=utf-8",
    supportsMinify: false,
    sample: `service: 格式转换工具
orderNo: "00128945"
enabled: true
items:
  - id: 101
    name: 原油情报
    tags:
      - 能源
      - 大宗商品
  - id: 102
    name: 化工快讯
    tags:
      - 化工
      - 现货`,
  },
  {
    id: "query",
    label: "URL Query",
    shortLabel: "Query",
    extensions: [".txt", ".query"],
    downloadExt: "txt",
    mimeType: "text/plain;charset=utf-8",
    supportsMinify: true,
    sample: `service=格式转换工具&orderNo=00128945&filters[cate]=sp&filters[tags][0]=能源&filters[tags][1]=化工`,
  },
  {
    id: "php",
    label: "PHP Array",
    shortLabel: "PHP",
    extensions: [".php"],
    downloadExt: "php",
    mimeType: "text/x-php;charset=utf-8",
    supportsMinify: true,
    sample: `array(
  'service' => '格式转换工具',
  'orderNo' => '00128945',
  'enabled' => true,
  'items' => array(
    array(
      'id' => 101,
      'name' => '原油情报',
    ),
    array(
      'id' => 102,
      'name' => '化工快讯',
    ),
  ),
)`,
  },
];

const FORMAT_META_MAP: Record<FormatId, FormatMeta> = FORMAT_META_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<FormatId, FormatMeta>
);

/** 根据格式 ID 获取格式元信息 */
export function getFormatMeta(id: FormatId): FormatMeta {
  return FORMAT_META_MAP[id];
}
