import request from "@/utils/request";
import type { FormatConvertFetchUrlResult } from "@/types/api/format-convert";

const BASE_URL = "/format-convert";

const FormatConvertAPI = {
  /** 通过服务端原样拉取指定 URL 的原始响应文本 */
  fetchUrl(url: string) {
    return request<any, FormatConvertFetchUrlResult>({
      url: `${BASE_URL}/fetch-url`,
      method: "post",
      data: { url },
    });
  },
};

export default FormatConvertAPI;
