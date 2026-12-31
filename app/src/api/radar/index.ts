import request from "@/utils/request";
import type {
  RadarCallStatus,
  RadarDetailQuery,
  RadarSourceDetailData,
  RadarSourcesData,
  RadarUpdateStatusResponse,
} from "@/types/api/radar";

const PUBLIC_BASE_URL = "/public/radar";
const AUTH_BASE_URL = "/radar";

const RadarAPI = {
  /** 获取已启用的公开获客雷达源列表（匿名只读） */
  getSources() {
    return request<any, RadarSourcesData>({
      url: `${PUBLIC_BASE_URL}/sources`,
      method: "get",
      headers: { Authorization: "no-auth" },
      __silent: true,
    } as any);
  },

  /** 获取面向公众的脱敏雷达数据集（支持按日新增与全部企业，匿名只读） */
  getSourceDetail(source: string, query: Pick<RadarDetailQuery, "mode" | "date">) {
    const params: Record<string, string> = {
      mode: query.mode,
    };
    if (query.mode === "day" && query.date) {
      params.date = query.date;
    }

    return request<any, RadarSourceDetailData>({
      url: `${PUBLIC_BASE_URL}/${encodeURIComponent(source)}`,
      method: "get",
      params,
      headers: { Authorization: "no-auth" },
      __silent: true,
    } as any);
  },

  /** 获取岛主鉴权视角的完整雷达数据集（含批次明细、预算调度与待核实候选池） */
  getOwnerSourceDetail(source: string, query: RadarDetailQuery) {
    const params: Record<string, string> = {
      mode: query.mode,
    };
    if (query.mode === "day" && query.date) {
      params.date = query.date;
    }
    if (query.batch && query.batch !== "ALL") {
      params.batch = query.batch;
    }

    return request<any, RadarSourceDetailData>({
      url: `${AUTH_BASE_URL}/${encodeURIComponent(source)}`,
      method: "get",
      params,
      __silent: true,
    } as any);
  },

  /** 登录岛主更新单家企业的权威外呼跟进状态 */
  updateCompanyStatus(companyId: number, callStatus: RadarCallStatus) {
    return request<any, RadarUpdateStatusResponse>({
      url: `${AUTH_BASE_URL}/companies/${companyId}`,
      method: "put",
      data: { call_status: callStatus },
      __silent: true,
    } as any);
  },
};

export default RadarAPI;
