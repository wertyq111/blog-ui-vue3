import type { App } from "vue";
import { createRouter, createWebHashHistory, type RouteRecordRaw } from "vue-router";

export const Layout = () => import("@/layouts/index.vue");

// 静态路由
export const constantRoutes: RouteRecordRaw[] = [
  // 公开首页（不需要 Layout 包裹）
  {
    path: "/",
    name: "Home",
    component: () => import("@/views/home/index.vue"),
    meta: { hidden: true },
  },

  {
    path: "/redirect",
    component: Layout,
    meta: { hidden: true },
    children: [
      {
        path: "/redirect/:path(.*)",
        component: () => import("@/views/redirect/index.vue"),
      },
    ],
  },

  {
    path: "/login",
    component: () => import("@/views/login/index.vue"),
    meta: { hidden: true },
  },

  // 公开开发文档阅读页（匿名可访问，不需要 Layout 包裹）
  {
    path: "/docs",
    name: "PublicDocs",
    component: () => import("@/views/docs/index.vue"),
    meta: { hidden: true, public: true },
  },
  {
    path: "/docs/:id(\\d+)",
    name: "PublicDocDetail",
    component: () => import("@/views/docs/index.vue"),
    meta: { hidden: true, public: true },
  },

  // 公开数据统计中心页（匿名可访问，不需要 Layout 包裹）
  {
    path: "/stats",
    name: "PublicStats",
    component: () => import("@/views/stats/index.vue"),
    meta: { hidden: true, public: true },
  },
  {
    path: "/stats/:board([a-z0-9-]+)",
    name: "PublicStatsBoard",
    component: () => import("@/views/stats/index.vue"),
    meta: { hidden: true, public: true },
  },

  // 公开获客雷达中心页（匿名可访问，不需要 Layout 包裹）
  {
    path: "/radar",
    name: "PublicRadar",
    component: () => import("@/views/radar/index.vue"),
    meta: { hidden: true, public: true },
  },
  {
    path: "/radar/:source([a-z0-9-]+)",
    name: "PublicRadarSource",
    component: () => import("@/views/radar/index.vue"),
    meta: { hidden: true, public: true },
  },

  {
    path: "/:pathMatch(.*)*",
    name: "PathCatchAll",
    component: () => import("@/views/error/404.vue"),
    meta: { hidden: true },
  },

  // 工作台及后台页面（需要认证，使用 Layout 包裹）
  {
    path: "/app",
    component: Layout,
    redirect: "/dashboard",
    meta: { hidden: true },
    children: [
      {
        path: "/dashboard",
        component: () => import("@/views/dashboard/index.vue"),
        // 用于 keep-alive 功能，需要与 SFC 中自动推导或显式声明的组件名称一致
        // 参考文档: https://cn.vuejs.org/guide/built-ins/keep-alive.html#include-exclude
        name: "Dashboard",
        meta: {
          title: "dashboard",
          icon: "homepage",
          activeMenu: "/dashboard/workplace",
          affix: true,
          keepAlive: true,
        },
      },
      {
        path: "/dashboard/workplace",
        redirect: "/dashboard",
        meta: { hidden: true },
      },
      {
        path: "/401",
        component: () => import("@/views/error/401.vue"),
        meta: { hidden: true },
      },
      {
        path: "/404",
        component: () => import("@/views/error/404.vue"),
        meta: { hidden: true },
      },
      {
        path: "/profile",
        name: "Profile",
        component: () => import("@/views/user/profile/index.vue"),
        meta: { title: "个人中心", icon: "user", hidden: true },
      },
    ],
  },
];

/**
 * 创建路由
 */
const router = createRouter({
  history: createWebHashHistory(),
  routes: constantRoutes,
  // 刷新时，滚动条位置还原
  scrollBehavior: () => ({ left: 0, top: 0 }),
});

// 全局注册 router
export function setupRouter(app: App<Element>) {
  app.use(router);
}

export default router;
