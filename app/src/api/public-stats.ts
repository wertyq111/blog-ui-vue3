import request from "@/utils/request";
import type {
  PublicStatsBoardData,
  PublicStatsBoardsData,
  PublicStatsQueryParams,
} from "@/types/api/public-stats";

const BASE_URL = "/public/stats";

const PublicStatsAPI = {
  /** 获取公开数据统计板块列表与元数据 */
  getBoards() {
    return request<any, PublicStatsBoardsData>({
      url: `${BASE_URL}/boards`,
      method: "get",
      headers: { Authorization: "no-auth" },
      __silent: true,
    } as any);
  },

  /** 获取指定公开统计板块的趋势与概览数据 */
  getBoardStats(board: string, params?: PublicStatsQueryParams) {
    return request<any, PublicStatsBoardData>({
      url: `${BASE_URL}/${encodeURIComponent(board)}`,
      method: "get",
      params: {
        days: params?.days,
        status: params?.status,
      },
      headers: { Authorization: "no-auth" },
      __silent: true,
    } as any);
  },
};

export default PublicStatsAPI;
