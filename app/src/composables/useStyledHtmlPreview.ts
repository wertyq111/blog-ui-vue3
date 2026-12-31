import { getCurrentScope, onScopeDispose, ref } from "vue";
import { sanitizeFileName } from "@/utils/download";

/**
 * 带样式 HTML 预览/打印编排：拉取 HTML blob → 用 object URL 在 iframe 内预览/打印。
 * 与具体业务（报表/文档）解耦，调用方传入「取 HTML blob」的函数。
 */
export function useStyledHtmlPreview() {
  const previewUrl = ref("");
  const previewLoading = ref(false);
  const previewFrameRef = ref<HTMLIFrameElement | null>(null);
  let cleanupPrintTitle: (() => void) | null = null;

  function restorePrintTitle(): void {
    const cleanup = cleanupPrintTitle;
    cleanupPrintTitle = null;
    cleanup?.();
  }

  function revoke(): void {
    restorePrintTitle();
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value);
      previewUrl.value = "";
    }
  }

  async function render(fetchHtml: () => Promise<Blob>): Promise<void> {
    previewLoading.value = true;
    revoke();
    try {
      previewUrl.value = URL.createObjectURL(await fetchHtml());
    } finally {
      previewLoading.value = false;
    }
  }

  /**
   * 触发 iframe 自身文档打印（blob 与主页面同源）。未就绪返回 false。
   * 传入 title 时临时同步 iframe 与顶层 document.title，让「另存为 PDF」采用目标文件名，
   * 并在打印结束后恢复原标题。
   */
  function print(title?: string): boolean {
    const win = previewFrameRef.value?.contentWindow;
    if (!win) return false;

    restorePrintTitle();

    const safeTitle = title ? sanitizeFileName(title, "") : "";
    if (safeTitle) {
      const prevTopTitle = document.title;
      try {
        if (win.document) {
          win.document.title = safeTitle;
        }
      } catch {
        // 忽略极端情况下无法写入 iframe 文档标题的异常
      }
      document.title = safeTitle;

      const restore = () => {
        if (cleanupPrintTitle === restore) {
          cleanupPrintTitle = null;
        }
        win.removeEventListener("afterprint", restore);
        window.removeEventListener("afterprint", restore);
        // 仅在未被外部（如番茄钟倒计时）改写时恢复，避免覆盖最新标题
        if (document.title === safeTitle) {
          document.title = prevTopTitle;
        }
      };

      cleanupPrintTitle = restore;
      win.addEventListener("afterprint", restore, { once: true });
      window.addEventListener("afterprint", restore, { once: true });
    }

    try {
      win.focus();
      win.print();
    } catch (error) {
      restorePrintTitle();
      throw error;
    }
    return true;
  }

  if (getCurrentScope()) {
    onScopeDispose(revoke);
  }

  return { previewUrl, previewLoading, previewFrameRef, render, print, revoke };
}
