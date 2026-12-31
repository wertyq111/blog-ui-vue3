import type { RadarCallStatus, RadarCompanyItem, RadarMatchTier } from "@/types/api/radar";

export const OTHER_COMMODITY_KEY = "__OTHER__";

export interface RadarSelectOption {
  key: string;
  label: string;
}

export const RADAR_CALL_STATUS_OPTIONS: RadarSelectOption[] = [
  { key: "new", label: "待拨打" },
  { key: "connected", label: "已接通有效" },
  { key: "recheck", label: "主体待二次确认" },
  { key: "invalid", label: "空错号 / 勿扰" },
];

export const RADAR_TIER_FILTER_OPTIONS: RadarSelectOption[] = [
  { key: "", label: "全部核实等级" },
  { key: "A", label: "A级 · 精准核实" },
  { key: "B", label: "B级 · 主体待核" },
  { key: "C", label: "C级 · 同行拓展" },
  { key: "legacy", label: "历史收录" },
  { key: "attention", label: "仅看需核对 / 防撞单 / 暂缓" },
];

export const RADAR_ROLE_FILTER_OPTIONS: RadarSelectOption[] = [
  { key: "", label: "全部产业链角色" },
  { key: "downstream", label: "下游用料企业" },
  { key: "upstream", label: "上游生产 / 贸易" },
];

export const RADAR_MEMBER_FILTER_OPTIONS: RadarSelectOption[] = [
  { key: "", label: "全部会员身份" },
  { key: "vip", label: "钻石 / 金牌会员" },
  { key: "pending_vip", label: "原店铺·待核会员" },
  { key: "normal", label: "普通 / 未知会员" },
];

export const RADAR_STATUS_FILTER_OPTIONS: RadarSelectOption[] = [
  { key: "", label: "全部外呼状态" },
  ...RADAR_CALL_STATUS_OPTIONS,
];

const VALID_CALL_STATUSES = new Set<string>(["new", "connected", "recheck", "invalid"]);

export function getCallStatusLabel(status: RadarCallStatus): string {
  const found = RADAR_CALL_STATUS_OPTIONS.find((item) => item.key === status);
  return found ? found.label : "待拨打";
}

export function getTierShortLabel(tier: RadarMatchTier): string {
  if (tier === "A") return "A级";
  if (tier === "B") return "B级";
  if (tier === "C") return "C级";
  return "历史收录";
}

export function formatChineseDate(dateStr: string | null | undefined): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${y} 年 ${m} 月 ${d} 日`;
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  const yy = String(utc.getUTCFullYear()).padStart(4, "0");
  const mm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getLocalStatusStorageKey(source: string): string {
  return `blog-radar-status-v1:${source}`;
}

/** 读取未登录同事保存在本机浏览器中的外呼状态覆盖表（按 lead_key 与 companyId 双向兼容） */
export function readLocalStatusMap(source: string): Record<string, RadarCallStatus> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(getLocalStatusStorageKey(source));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return {};
    const clean: Record<string, RadarCallStatus> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && VALID_CALL_STATUSES.has(v)) {
        clean[k] = v as RadarCallStatus;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function writeLocalStatusMap(source: string, map: Record<string, RadarCallStatus>): void {
  if (typeof window === "undefined") return;
  try {
    const key = getLocalStatusStorageKey(source);
    if (!Object.keys(map).length) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // 隐私模式或配额不足时静默降级，避免影响主流程
  }
}

/** 复制纯文本到剪贴板（兼容无 HTTPS 环境下内网 IP 访问） */
export async function copyPlainText(text: string): Promise<boolean> {
  if (!text) return false;
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // HTTP 内网地址可能拒绝 Clipboard API，走 textarea 回退
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "readonly");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCardCode(company: RadarCompanyItem, index: number): string {
  const prefix = company.source === "ppi-radar" ? "PPI" : "MIC";
  return `${prefix}-${String(index + 1).padStart(3, "0")}`;
}

export function buildRadarCsv(
  companies: RadarCompanyItem[],
  resolveStatus: (company: RadarCompanyItem) => RadarCallStatus,
  includeOwnerColumns = false
): string {
  const headers = [
    "卡片编号",
    "首次正式入库日",
    "匹配等级",
    "企业名称",
    "中文名",
    "英文名",
    "原线索店铺",
    "会员身份",
    "暂缓外呼",
    "板块",
    "大宗品种",
    "产业链角色",
    "主推产品",
    "用料分级",
    "地区",
    "核实电话",
    "核实邮箱",
    "集团关联防撞单",
    "用料反推",
    "产品依据",
    "跟进建议",
    "电销破冰话术",
    "加微申请话术",
    "外呼状态",
    "线索编号",
  ];
  if (includeOwnerColumns) {
    headers.push("归属批次");
  }

  const rows = companies.map((item, idx) => {
    const phones = (item.phones || [])
      .map((p) => {
        const meta = [p.kind_label, p.usage].filter(Boolean).join("/");
        return meta ? `${p.number} (${meta})` : p.number;
      })
      .join(" ; ");
    const emails = (item.emails || [])
      .map((e) => (e.usage ? `${e.email} (${e.usage})` : e.email))
      .join(" ; ");
    const relations = (item.material_relations || [])
      .map(
        (r) =>
          `${r.evidence_grade}:${r.product_cn}->${r.material}${r.supply_mode ? `(${r.supply_mode})` : ""}`
      )
      .join(" ; ");
    const status = resolveStatus(item);

    const cells: unknown[] = [
      formatCardCode(item, idx),
      item.first_formal_date || "历史收录",
      item.tier_label || item.match_tier,
      item.company_name,
      item.cn_name || "",
      item.en_name || "",
      item.origin_shop_en || "",
      item.member_display || item.member_level,
      item.hold_for_contact ? "暂缓外呼" : "",
      item.sector || "",
      item.commodity,
      item.roles_label,
      item.recommend_product,
      item.chain_label || "",
      item.address || "",
      phones,
      emails,
      (item.group_siblings || []).join("、"),
      relations,
      item.matched_product || "",
      item.follow_advice || "",
      item.tel_pitch || "",
      item.wx_pitch || "",
      getCallStatusLabel(status),
      item.sub_id || item.lead_key,
    ];
    if (includeOwnerColumns) {
      cells.push((item.batch_keys ?? []).join(","));
    }

    return cells.map(escapeCsvCell);
  });

  return "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n");
}

export function downloadRadarCsv(
  filename: string,
  companies: RadarCompanyItem[],
  resolveStatus: (company: RadarCompanyItem) => RadarCallStatus,
  includeOwnerColumns = false
): void {
  const csvContent = buildRadarCsv(companies, resolveStatus, includeOwnerColumns);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
