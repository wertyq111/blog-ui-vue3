/** 拉取远端 URL 原始内容请求参数 */
export interface FormatConvertFetchUrlParams {
  url: string;
}

/** 拉取远端 URL 原始内容响应结果 */
export interface FormatConvertFetchUrlResult {
  content: string;
  content_type: string;
  status_code: number;
  byte_length: number;
  final_url: string;
}
