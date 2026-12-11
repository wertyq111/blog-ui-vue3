import request from "@/utils/request";
import type {
  PublicDocDetail,
  PublicDocTreeData,
  PublicDocTreeParams,
} from "@/types/api/public-doc";

const BASE_URL = "/public/docs";

const PublicDocAPI = {
  /** 获取公开开发文档目录树与全量标签统计 */
  getTree(params?: PublicDocTreeParams) {
    return request<any, PublicDocTreeData>({
      url: `${BASE_URL}/tree`,
      method: "get",
      params: {
        keyword: params?.keyword || undefined,
        tag: params?.tag || undefined,
      },
      headers: { Authorization: "no-auth" },
    });
  },

  /** 获取公开开发文档详情（静默处理 404，由页面空态接管） */
  getInfo(id: number) {
    return request<any, PublicDocDetail>({
      url: `${BASE_URL}/${id}`,
      method: "get",
      headers: { Authorization: "no-auth" },
      __silent: true,
    } as any);
  },

  /** 导出公开开发文档为带样式 HTML（返回完整响应，data 为 Blob） */
  exportHtml(id: number) {
    return request({
      url: `${BASE_URL}/${id}/export`,
      method: "get",
      responseType: "blob",
      headers: { Authorization: "no-auth" },
      __silent: true,
    } as any);
  },
};

export default PublicDocAPI;
