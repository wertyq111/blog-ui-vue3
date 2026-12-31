import request from "@/utils/request";
import { adaptPagination } from "@/utils/pagination";
import { extractContentDispositionFilename } from "@/utils/radarAdmin";
import type {
  LeadRadarAuditLogItem,
  LeadRadarReportKind,
  LeadRadarTaskItem,
  RadarAccountActionResponse,
  RadarAccountCreatePayload,
  RadarAccountListResponse,
  RadarAccountQueryParams,
  RadarAccountRotatePayload,
  RadarAccountUpdatePayload,
  RadarAccountVerifyPayload,
  RadarAdminCapabilities,
  RadarAdminOverview,
  RadarAuditLogQueryParams,
  RadarBillingPreflightResponse,
  RadarBillingSettings,
  RadarBillingUpdatePayload,
  RadarBillingUpdateResponse,
  RadarParseResponse,
  RadarTaskCreatePayload,
  RadarTaskEventsResponse,
  RadarTaskQueryParams,
  RadarTaskResumePayload,
  RadarTaskSyncResponse,
  RadarUsageQueryParams,
  RadarUsageReport,
} from "@/types/api/radar-admin";

const BASE_URL = "/radar-admin";

function stripEmpty<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== "") {
      out[k] = v;
    }
  }
  return out;
}

const RadarAdminAPI = {
  /** 获取智能获客概览指标与 113 服务健康状态 */
  getOverview(silent = false) {
    return request<any, RadarAdminOverview>({
      url: `${BASE_URL}/overview`,
      method: "get",
      __silent: silent,
    } as any);
  },

  /** 获取 113 支持的获客模式、渠道与约束能力声明 */
  getCapabilities(silent = false) {
    return request<any, RadarAdminCapabilities>({
      url: `${BASE_URL}/capabilities`,
      method: "get",
      __silent: silent,
    } as any);
  },

  /** 调用自然语言需求解析，返回可编辑草稿（不直接创建任务） */
  parseRequirement(query: string) {
    return request<any, RadarParseResponse>({
      url: `${BASE_URL}/parse`,
      method: "post",
      data: { query },
      timeout: 55000,
    });
  },

  /** 分页查询智能获客任务列表 */
  async getTaskPage(params: RadarTaskQueryParams, silent = false) {
    const { pageNum = 1, pageSize = 10, ...filters } = params;
    const res = await request<any, any>({
      url: `${BASE_URL}/tasks`,
      method: "get",
      params: {
        page: pageNum,
        per_page: pageSize,
        ...stripEmpty(filters as Record<string, unknown>),
      },
      __returnEnvelope: true,
      __silent: silent,
    } as any);
    return adaptPagination<LeadRadarTaskItem>(res);
  },

  /** 幂等创建智能获客任务 */
  createTask(data: RadarTaskCreatePayload) {
    return request<any, LeadRadarTaskItem>({
      url: `${BASE_URL}/tasks`,
      method: "post",
      data,
    });
  },

  /** 轮询单个任务最新状态（触发后端向 113 单调投影） */
  getTaskInfo(taskId: string, silent = false) {
    return request<any, LeadRadarTaskItem>({
      url: `${BASE_URL}/tasks/${encodeURIComponent(taskId)}`,
      method: "get",
      __silent: silent,
    } as any);
  },

  /** 增量拉取任务事件日志流 */
  getTaskEvents(taskId: string, after = 0, limit = 100, silent = false) {
    return request<any, RadarTaskEventsResponse>({
      url: `${BASE_URL}/tasks/${encodeURIComponent(taskId)}/events`,
      method: "get",
      params: { after, limit },
      __silent: silent,
    } as any);
  },

  /** 暂停运行中或排队中的任务 */
  pauseTask(taskId: string) {
    return request<any, LeadRadarTaskItem>({
      url: `${BASE_URL}/tasks/${encodeURIComponent(taskId)}/pause`,
      method: "post",
      data: {},
    });
  },

  /** 恢复已暂停的任务（支持同归属密钥重绑与显式纯程序继续） */
  resumeTask(taskId: string, data: RadarTaskResumePayload = {}) {
    return request<any, LeadRadarTaskItem>({
      url: `${BASE_URL}/tasks/${encodeURIComponent(taskId)}/resume`,
      method: "post",
      data,
    });
  },

  /** 取消未结束的任务 */
  cancelTask(taskId: string) {
    return request<any, LeadRadarTaskItem>({
      url: `${BASE_URL}/tasks/${encodeURIComponent(taskId)}/cancel`,
      method: "post",
      data: {},
    });
  },

  /** 触发已完成或部分完成任务补同步未确认分片 */
  syncTask(taskId: string) {
    return request<any, RadarTaskSyncResponse>({
      url: `${BASE_URL}/tasks/${encodeURIComponent(taskId)}/sync`,
      method: "post",
      data: {},
      timeout: 70000,
    });
  },

  /** 下载指定任务的授权报告（Excel / HTML 二进制流） */
  async downloadTaskReport(
    taskId: string,
    kind: LeadRadarReportKind = "default"
  ): Promise<{ filename: string }> {
    const response = await request<any, any>({
      url: `${BASE_URL}/tasks/${encodeURIComponent(taskId)}/report`,
      method: "get",
      params: { kind },
      responseType: "blob",
      timeout: 70000,
    });

    const contentType = String(response?.headers?.["content-type"] || "");
    const blob: Blob = response?.data instanceof Blob ? response.data : new Blob([response?.data]);

    // 后端业务异常在 HTTP 200 下可能返回 JSON 信封 { code, msg }
    if (contentType.includes("application/json")) {
      const text = await blob.text();
      let errMsg = "报告下载失败";
      try {
        const parsed = JSON.parse(text);
        errMsg = parsed?.msg || parsed?.message || errMsg;
      } catch {
        // 忽略 JSON 解析异常，保持默认提示
      }
      throw new Error(errMsg);
    }

    const defaultExt = kind === "html" ? "html" : "xlsx";
    const fallbackName = `leads-${taskId}.${defaultExt}`;
    const filename = extractContentDispositionFilename(
      response?.headers?.["content-disposition"],
      fallbackName
    );

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    return { filename };
  },

  /** 查询脱敏服务商账户列表（仅限 radar:keys） */
  getAccounts(params: RadarAccountQueryParams = {}, silent = false) {
    return request<any, RadarAccountListResponse>({
      url: `${BASE_URL}/accounts`,
      method: "get",
      params: stripEmpty(params as Record<string, unknown>),
      __silent: silent,
    } as any);
  },

  /** 登记新服务商账户凭证（仅限 radar:keys） */
  createAccount(data: RadarAccountCreatePayload) {
    return request<any, RadarAccountActionResponse>({
      url: `${BASE_URL}/accounts`,
      method: "post",
      data,
    });
  },

  /** 更新服务商账户元数据（别名/优先级/启停/吊销，禁止修改归属与服务商） */
  updateAccount(accountId: string, data: RadarAccountUpdatePayload) {
    return request<any, RadarAccountActionResponse>({
      url: `${BASE_URL}/accounts/${encodeURIComponent(accountId)}`,
      method: "put",
      data,
    });
  },

  /** 校验指定账户密钥有效性 */
  verifyAccount(accountId: string, data: RadarAccountVerifyPayload = {}) {
    return request<any, RadarAccountActionResponse>({
      url: `${BASE_URL}/accounts/${encodeURIComponent(accountId)}/verify`,
      method: "post",
      data,
    });
  },

  /** 原子轮换指定账户密钥 */
  rotateAccount(accountId: string, data: RadarAccountRotatePayload) {
    return request<any, RadarAccountActionResponse>({
      url: `${BASE_URL}/accounts/${encodeURIComponent(accountId)}/rotate`,
      method: "post",
      data,
    });
  },

  /** 获取当前费用归属、就绪度与每日限额设置 */
  getBillingSettings(silent = false) {
    return request<any, RadarBillingSettings>({
      url: `${BASE_URL}/settings/billing`,
      method: "get",
      __silent: silent,
    } as any);
  },

  /** 预检费用归属切换（只读 dry_run=true，不写 113） */
  preflightBillingSwitch(data: Omit<RadarBillingUpdatePayload, "dry_run">) {
    return request<any, RadarBillingPreflightResponse>({
      url: `${BASE_URL}/settings/billing`,
      method: "put",
      data: { ...data, dry_run: true },
    });
  },

  /** 正式更新费用归属或每日预算限额（仅限 radar:keys） */
  updateBillingSettings(data: RadarBillingUpdatePayload) {
    return request<any, RadarBillingUpdateResponse>({
      url: `${BASE_URL}/settings/billing`,
      method: "put",
      data: { ...data, dry_run: false },
    });
  },

  /** 查询并归集用量与成本账本 */
  getUsage(params: RadarUsageQueryParams = {}, silent = false) {
    return request<any, RadarUsageReport>({
      url: `${BASE_URL}/usage`,
      method: "get",
      params: stripEmpty({
        ...params,
        include_entries: true,
      } as Record<string, unknown>),
      __silent: silent,
    } as any);
  },

  /** 分页查询智能获客操作审计日志（仅限 radar:keys） */
  async getAuditLogPage(params: RadarAuditLogQueryParams, silent = false) {
    const { pageNum = 1, pageSize = 10, ...filters } = params;
    const res = await request<any, any>({
      url: `${BASE_URL}/audit-logs`,
      method: "get",
      params: {
        page: pageNum,
        per_page: pageSize,
        ...stripEmpty(filters as Record<string, unknown>),
      },
      __returnEnvelope: true,
      __silent: silent,
    } as any);
    return adaptPagination<LeadRadarAuditLogItem>(res);
  },
};

export default RadarAdminAPI;
