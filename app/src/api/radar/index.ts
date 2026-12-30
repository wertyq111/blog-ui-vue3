import request from "@/utils/request";
import type {
  RadarCallStatus,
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

  /** 获取指定雷达源的数据集（支持按 batch 切换，匿名只读） */
  getSourceDetail(source: string, batch?: string) {
    return request<any, RadarSourceDetailData>({
      url: `${PUBLIC_BASE_URL}/${encodeURIComponent(source)}`,
      method: "get",
      params: batch && batch !== "ALL" ? { batch } : undefined,
      headers: { Authorization: "no-auth" },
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
