/**
 * 文件下载工具函数
 */

/**
 * 清理文件名中的系统非法字符与控制字符
 * @param name 原始名称
 * @param fallback 清理后为空时的默认名称
 */
export function sanitizeFileName(name: string, fallback = "文档"): string {
  let withoutControl = "";
  for (const ch of name) {
    const code = ch.charCodeAt(0);
    withoutControl += code < 32 || code === 127 ? " " : ch;
  }

  const cleaned = withoutControl
    .replace(/(?:[\s_]*[\\/:*?"<>|]+[\s_]*)+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^[.\s_]+|[.\s_]+$/g, "");

  return cleaned || fallback;
}

/**
 * 格式化本地导出日期为 YYYYMMDD
 */
export function formatExportDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

/**
 * 生成带导出日期的文件名（不含扩展名）：名称_YYYYMMDD
 */
export function buildDatedFileName(
  title?: string,
  fallback = "文档",
  date: Date = new Date()
): string {
  return `${sanitizeFileName(title || "", fallback)}_${formatExportDate(date)}`;
}

/**
 * 从响应头中提取文件名
 * @param contentDisposition Content-Disposition 响应头
 * @returns 解码后的文件名
 */
function extractFileName(contentDisposition: string): string {
  if (!contentDisposition) {
    return `download_${Date.now()}`;
  }

  // 尝试从 filename*=UTF-8'' 格式中提取
  const filenameRegex = /filename\*=UTF-8''(.+)/;
  const matches = filenameRegex.exec(contentDisposition);
  if (matches && matches[1]) {
    return decodeURIComponent(matches[1]);
  }

  // 尝试从 filename= 格式中提取
  const fallbackRegex = /filename=([^;]+)/;
  const fallbackMatches = fallbackRegex.exec(contentDisposition);
  if (fallbackMatches && fallbackMatches[1]) {
    return decodeURI(fallbackMatches[1].replace(/"/g, ""));
  }

  return `download_${Date.now()}`;
}

/**
 * 下载文件
 * @param response Axios 响应对象
 * @param customFileName 自定义文件名（可选）
 *
 * @example
 * ```ts
 * // 基础用法
 * const response = await UserAPI.export(queryParams);
 * downloadFile(response);
 *
 * // 自定义文件名
 * downloadFile(response, "用户列表.xlsx");
 * ```
 */
export function downloadFile(response: any, customFileName?: string): void {
  try {
    const fileData = response.data;
    const contentDisposition = response.headers["content-disposition"];
    const fileName = customFileName || extractFileName(contentDisposition);

    // 创建 Blob 对象
    const blob = new Blob([fileData]);

    // 创建下载链接
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = fileName;

    // 触发下载
    document.body.appendChild(link);
    link.click();

    // 清理
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    console.error("文件下载失败:", error);
    throw error;
  }
}

/**
 * 把前端生成的 Blob 保存为文件
 * @param blob 文件内容
 * @param fileName 保存的文件名
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const downloadUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = fileName;

  document.body.appendChild(link);
  link.click();

  document.body.removeChild(link);
  window.URL.revokeObjectURL(downloadUrl);
}
