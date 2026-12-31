/**
 * 获客雷达（Lead Radar）公开展示与外呼状态协同接口类型定义
 */

export type RadarMatchTier = "A" | "B" | "C" | "legacy";

export type RadarMemberFilterTag = "vip" | "pending_vip" | "normal";

export type RadarRoleType = "downstream" | "upstream";

export type RadarCallStatus = "new" | "connected" | "recheck" | "invalid";

export interface RadarSourceMeta {
  key: string;
  title: string;
  subtitle: string;
  badge?: string;
  total_companies: number;
  total_batches?: number;
  total_phones?: number;
  total_emails?: number;
  latest_synced_at?: string | null;
}

export interface RadarSourcesData {
  default_source: string;
  sources: RadarSourceMeta[];
}

export interface RadarKpis {
  total_companies: number;
  tier_a_count: number;
  tier_b_count: number;
  tier_c_count: number;
  legacy_count: number;
  contactable_count: number;
  hold_count: number;
  attention_count: number;
  total_phones: number;
  total_emails: number;
  vip_count: number;
  pending_vip_count: number;
  diamond_count: number;
  gold_count: number;
  pending_count: number;
}

export interface RadarCommodityStat {
  commodity: string;
  sector?: string | null;
  count: number;
}

export interface RadarBatchItem {
  id?: number;
  source?: string;
  batch_key: string;
  title: string;
  origin_source: string;
  mode: string;
  target_count: number;
  delivered_count: number;
  contactable_count: number;
  hold_count: number;
  shortfall_count: number;
  budget_used: number | null;
  budget_limit: number | null;
  reasons: string[];
  summary?: Record<string, unknown> | null;
  company_count?: number;
  pending_count?: number;
  batch_created_at: string | null;
  updated_at?: string | null;
}

export interface RadarMaterialRelation {
  evidence_grade?: string;
  product_cn?: string;
  material?: string;
  supply_mode?: string | null;
}

export interface RadarPhoneItem {
  number: string;
  is_mobile: boolean;
  kind_label?: string | null;
  usage?: string | null;
  proof_keys?: string[];
  url?: string | null;
  snippet?: string | null;
}

export interface RadarEmailItem {
  email: string;
  usage?: string | null;
  attribution?: string | null;
  url?: string | null;
  snippet?: string | null;
}

export interface RadarEvidenceLink {
  label: string;
  url: string;
}

export interface RadarCompanyItem {
  id: number;
  source: string;
  lead_key: string;
  primary_batch_key: string | null;
  batch_keys: string[];
  sub_id: string | null;
  company_name: string;
  cn_name: string | null;
  en_name: string | null;
  origin_shop_en: string | null;
  address: string | null;
  match_tier: RadarMatchTier;
  tier_label: string;
  member_level: string;
  member_display: string;
  member_filter_tag: RadarMemberFilterTag;
  sector: string | null;
  commodity: string;
  role_type: RadarRoleType;
  roles_label: string;
  recommend_product: string;
  chain_label: string;
  hold_for_contact: boolean;
  has_attention: boolean;
  review_method: string | null;
  matched_product: string | null;
  follow_advice: string | null;
  group_siblings: string[];
  material_relations: RadarMaterialRelation[];
  phones: RadarPhoneItem[];
  emails: RadarEmailItem[];
  tel_pitch: string;
  wx_pitch: string;
  evidence_links: RadarEvidenceLink[];
  search_text: string;
  sort_priority: number;
  call_status: RadarCallStatus;
  status_updated_by: number | null;
  status_updated_at: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RadarPendingItem {
  id: number;
  source: string;
  batch_key: string;
  sub_id: string;
  shop_en: string | null;
  shop_url: string | null;
  commodity: string | null;
  member_level: string | null;
  reason: string | null;
  checked_date: string | null;
  retry_date: string | null;
  checked_urls: string[];
}

export interface RadarSourceDetailMeta {
  source: string;
  title: string;
  subtitle: string;
  badge?: string;
  batch: string;
  active_batch: RadarBatchItem | null;
  total_batches: number;
  latest_synced_at: string | null;
  generated_at: string | null;
}

export interface RadarSourceDetailData {
  meta: RadarSourceDetailMeta;
  kpis: RadarKpis;
  commodities: RadarCommodityStat[];
  batches: RadarBatchItem[];
  companies: RadarCompanyItem[];
  pending: RadarPendingItem[];
}

export interface RadarUpdateStatusPayload {
  call_status: RadarCallStatus;
}

export interface RadarUpdateStatusResponse {
  id: number;
  source?: string;
  leadKey?: string;
  callStatus: RadarCallStatus;
  statusUpdatedBy: number | null;
  statusUpdatedAt: string | null;
}
