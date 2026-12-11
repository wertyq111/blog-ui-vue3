import type { RouteRecordRaw } from "vue-router";
import NProgress from "@/plugins/nprogress";
import router from "@/router";
import { usePermissionStore, useUserStore } from "@/store";
import { addRecentMenu } from "@/composables/useRecentMenus";
import { setupSse } from "@/composables";

/**
 * 路由权限守卫
 *
 * 处理登录验证、动态路由生成、404检测等
 */
export function setupPermissionGuard() {
  const whiteList = ["/", "/login"];

  router.beforeEach(async (to) => {
    NProgress.start();

    try {
      // 公开页面（如 /docs、/docs/:id）直接放行，避免浏览器残留过期 token 触发 401 重定向登录页
      if (to.meta?.public) {
        return true;
      }

      const isLoggedIn = useUserStore().isLoggedIn();

      // 未登录处理
      if (!isLoggedIn) {
        if (whiteList.includes(to.path)) {
          return true;
        } else {
          NProgress.done();
          return `/login?redirect=${encodeURIComponent(to.fullPath)}`;
        }
      }

      // 已登录访问登录页，重定向到工作台
      if (to.path === "/login") {
        return { path: "/dashboard" };
      }

      const permissionStore = usePermissionStore();
      const userStore = useUserStore();

      // 动态路由生成
      if (!permissionStore.isRouteGenerated) {
        if (!userStore.userInfo?.roles?.length) {
          await userStore.getUserInfo();
          setupSse();
        }

        const dynamicRoutes = await permissionStore.generateRoutes();
        dynamicRoutes.forEach((route: RouteRecordRaw) => {
          router.addRoute(route);
        });

        // 按 path 重新解析，避免沿用兜底路由的 name(PathCatchAll)再次落到 404
        return { path: to.path, query: to.query, hash: to.hash, replace: true };
      }

      // 路由 404 检查
      if (to.name === "PathCatchAll") {
        return "/404";
      }

      // 动态标题
      const title = (to.params.title as string) || (to.query.title as string);
      if (title) {
        to.meta.title = title;
      }

      return true;
    } catch (error) {
      console.error("Route guard error:", error);
      await useUserStore().resetAllState();
      NProgress.done();
      return "/login";
    }
  });

  router.afterEach((to) => {
    NProgress.done();

    // 记录最近访问
    if (to.meta?.title && to.path) {
      const icon = typeof to.meta.icon === "string" ? to.meta.icon : undefined;
      addRecentMenu(to.path, to.meta.title as string, icon);
    }
  });
}
