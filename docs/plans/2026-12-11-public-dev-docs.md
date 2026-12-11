# 前台开发文档阅读页 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为个人博客新增匿名可访问、链接可直达的「开发文档」前台阅读页（`/#/docs` 与 `/#/docs/:id`），直接复用后台 `work_docs` / `work_doc_categories` 数据体系，按单篇文档维度提供公开控制，并在前台提供动森风三栏阅读器与完整阅读配套能力。

**Architecture:** 后端在 `work_docs` 表新增 `is_public` 字段（默认 `0` 私密），后台 `WorkDocController` 补充 `is_public` 筛选与快捷切换端点；前台独立新增无鉴权控制器 `Api\Web\PublicWorkDocController` 与单一真源服务 `PublicWorkDocService`，统一收口公开可见性、目录树裁剪、搜索/标签过滤与 404 防探测规则，并复用 `StyledHtmlExportService` 提供导出。前端 `blog-ui-vue3` 在白名单公开路由下构建动森暖奶油/星夜三栏阅读器（左栏分类文档树 + 搜索/标签、中栏正文与操作条、右栏 `MdCatalog` 大纲），同步改造首页顶栏入口与后台「工作文档」公开控制能力。

**Tech Stack:** Laravel 10 + PHP ^8.2 + Pest（后端，远端 Sail 运行）；Vue 3.5（`<script setup lang="ts">`）+ TypeScript + Vite 8 + Sass + `animal-island-vue` + `md-editor-v3`（前端）。

**Spec:** `docs/specs/2026-12-11-public-dev-docs-design.md`

**跨仓库提交路由：**
- Task 1–3 仅改 `blog-dev` → 仅提交到 `blog-dev` 仓库。
- Task 4–6 仅改 `blog-ui-vue3` → 仅提交到 `blog-ui-vue3` 仓库。
- 严禁跨仓库混合提交，严禁触碰当前工作区内无关未提交改动。

---

## Global Constraints

- **内容唯一真源与默认私密**：复用 `work_docs` + `work_doc_categories`，`work_docs.is_public` 默认 `0`（私密），存量文档零误泄露。
- **可见性单一真源**：公开目录树、详情、导出全部走 `PublicWorkDocService` 校验：`deleted_at = 0`、`status = 1`、`is_public = 1`，且若 `category_id > 0` 则分类及全部祖先分类存在且 `status = 1`（带防环保护）；不符合条件或不存在统一返回 HTTP `404`（`{ code: 404, msg: "文档不存在或未公开" }`）防止 ID 探测。
- **路由顺序硬约束**：后台 `POST work-doc/public/{workDoc}` 必须排在通配 `POST work-doc/{workDoc}` 之前；前台 `/docs` 与 `/docs/:id(\d+)` 必须排在 `PathCatchAll` 之前。
- **后端规范**：严格遵守 `blog-dev/docs/standards/backend-controller-style.md`（构造函数注入、标准 CRUD 命名、`$this->resource()`、完整 PHPDoc、Pest 格式测试）。
- **前端工程红线**：
  - 公开接口全部显式带 `headers: { Authorization: "no-auth" }`，`getInfo` 带 `__silent: true`。
  - 严禁 CSS 自引用 `--x: var(--x)`（`lessons.md` l74）；子组件命中父级夜间类直接写 `.docs-page--night .xxx`，严禁 `:global()`（l72）；`<script setup>` 中 `immediate: true` 的 `watch` 必须放在其依赖函数声明之后（l10）。
  - 提示与确认框一律走 `@/utils/feedback`，禁止引入 `ElMessage`。
  - 禁止运行全量 `pnpm run lint`（l69），改为对变更文件跑定向 `pnpm exec eslint <文件...>` + `pnpm run type-check` + `pnpm run build-only`。
- **远端同步红线**：同步前清理目标路径本地 `._*`，rsync 排除 `._*`、`.env*`、`node_modules`、`dist`、`vendor`、`.git`，不使用 `--delete`，不覆盖远端 `.env`，默认不执行 `docker compose up`。

## Review Focus

1. **防探测与可见性口径一致**：停用祖先分类、私密文档、停用文档、软删文档、不存在 ID 在 `tree`、`info`、`export` 三个接口下均不可见且后两者严格返回 404。
2. **字段白名单与载荷轻量**：`tree` 摘要排除 `content`，`info` 显式白名单返回 `categoryPath` 且不泄露 `createUser`/`updateUser`；`tags` 统计始终基于全量有效公开文档。
3. **搜索兼容性**：`keyword` 转义 `%`/`_`/`\` 后在 `title`/`content` 上做 `LIKE` 子串匹配，确保 SQLite（Pest）与 MySQL 行为一致并支持短中文词。
4. **未登录与过期 token 场景**：未登录直达 `/#/docs` 与 `/#/docs/:id`，以及浏览器残留过期 token 时均不得被守卫或 401 拦截跳转登录页。
5. **昼夜联动与三档响应式**：白天暖奶油 / 星夜深蓝与 `AnimalMarkdown` 主题联动无自引用失效；桌面（`≥1200px`）、平板（`768px~1199px`）、手机（`<768px`）均无横向溢出，抽屉交互顺畅。
6. **后台公开控制闭环**：列表筛选、行级 `Switch` 防连点与失败回滚、`isPublic === 1 && status === 1` 才显示「前台」直达链接、编辑弹窗默认私密与回显保存。

---

## File Structure

| 仓库 | 文件 | 职责 | 改动 |
|---|---|---|---|
| `blog-dev` | `database/migrations/2026_12_11_000000_add_is_public_to_work_docs_table.php` | `work_docs` 新增 `is_public` 列与索引 | 新建 |
| `blog-dev` | `app/Models/Admin/WorkDoc.php` | `$fillable` 与 `$requestFilters` 补充 `is_public` | 修改 |
| `blog-dev` | `app/Http/Requests/Api/Admin/WorkDocRequest.php` | `index`/`add`/`edit`/`updatePublic` 校验规则与属性名 | 修改 |
| `blog-dev` | `app/Http/Controllers/Api/Admin/WorkDocController.php` | 新增 `updatePublic` 切换公开状态动作 | 修改 |
| `blog-dev` | `app/Services/Api/Web/PublicWorkDocService.php` | 公开可见性、目录树、标签统计、详情与面包屑单一真源 | 新建 |
| `blog-dev` | `app/Http/Requests/Api/Web/PublicWorkDocRequest.php` | 公开目录树入参（`keyword`/`tag`）校验 | 新建 |
| `blog-dev` | `app/Http/Controllers/Api/Web/PublicWorkDocController.php` | `tree`/`info`/`export` 公开控制器（404 防探测） | 新建 |
| `blog-dev` | `routes/api.php` | 注册 `work-doc/public/{workDoc}` 与 `public/docs/*` 路由 | 修改 |
| `blog-dev` | `tests/Feature/Api/Admin/WorkDocControllerTest.php` | 补齐 `is_public` 建表列及默认/筛选/切换用例 | 修改 |
| `blog-dev` | `tests/Feature/Api/Web/PublicWorkDocControllerTest.php` | 公开文档树、搜索/标签、详情、导出、404 回归测试 | 新建 |
| `blog-ui-vue3` | `app/src/types/api/public-doc.ts` | 公开文档树、详情、标签与查询入参类型 | 新建 |
| `blog-ui-vue3` | `app/src/api/public-doc.ts` | 公开文档 API（`no-auth` + `getInfo` 静默错误） | 新建 |
| `blog-ui-vue3` | `app/src/components/AnimalMarkdown/index.vue` | 扩展可选 `theme` 与 `editorId` props（向后兼容） | 修改 |
| `blog-ui-vue3` | `app/src/router/index.ts` | 注册 `/docs` 与 `/docs/:id(\d+)` 公开路由 | 修改 |
| `blog-ui-vue3` | `app/src/router/guards/permission.ts` | 放行 `Boolean(to.meta?.public)` 公开路由 | 修改 |
| `blog-ui-vue3` | `app/src/views/home/components/HomeNav.vue` | 桌面「开发文档」导航项 + 移动端紧凑「文档」入口 | 修改 |
| `blog-ui-vue3` | `app/src/views/docs/index.vue` | 阅读器顶层状态、路由同步、防抖检索、竞态保护与响应式抽屉 | 新建 |
| `blog-ui-vue3` | `app/src/views/docs/day-night.ts` | 公开文档页本机时钟与昼夜状态管理 | 新建 |
| `blog-ui-vue3` | `app/src/views/docs/tree-utils.ts` | 目录树深度优先展平、上下篇定位与祖先分类查找 | 新建 |
| `blog-ui-vue3` | `app/src/views/docs/components/DocsNav.vue` | Sticky 顶栏（品牌、导航、时钟、昼夜、工作台、窄屏抽屉按钮） | 新建 |
| `blog-ui-vue3` | `app/src/views/docs/components/DocsSidebar.vue` | 左栏搜索、可折叠标签筛选、多级分类文档树与空态重置 | 新建 |
| `blog-ui-vue3` | `app/src/views/docs/components/DocsTreeNode.vue` | 递归分类节点与文档列表展示 | 新建 |
| `blog-ui-vue3` | `app/src/views/docs/components/DocsArticle.vue` | 中栏正文卡片、面包屑、操作条（复制/导出/打印）、上下篇与 404/空态 | 新建 |
| `blog-ui-vue3` | `app/src/views/docs/components/DocsToc.vue` | 右栏 `MdCatalog` 大纲（绑定 `editorId` 与顶栏偏移） | 新建 |
| `blog-ui-vue3` | `app/src/types/api/work-doc.ts` | `WorkDocQueryParams`/`WorkDocItem`/`WorkDocForm` 补充 `isPublic?: number` | 修改 |
| `blog-ui-vue3` | `app/src/api/develop/work-doc.ts` | `getPage` 透传 `is_public`，新增 `updatePublic` | 修改 |
| `blog-ui-vue3` | `app/src/views/develop/work-doc/index.vue` | 公开状态筛选、表格公开 `Switch` 防连点回滚、前台直达链接 | 修改 |
| `blog-ui-vue3` | `app/src/views/develop/work-doc/work-doc-edit.vue` | 编辑弹窗状态/置顶同行新增「公开」开关（默认私密） | 修改 |

---

## 通用工具

```bash
# 后端本地语法检查
cd /Volumes/AgentAPFS/Program/Personal/blog/blog-dev
php -l app/Models/Admin/WorkDoc.php app/Http/Requests/Api/Admin/WorkDocRequest.php \
  app/Http/Controllers/Api/Admin/WorkDocController.php \
  app/Services/Api/Web/PublicWorkDocService.php \
  app/Http/Requests/Api/Web/PublicWorkDocRequest.php \
  app/Http/Controllers/Api/Web/PublicWorkDocController.php routes/api.php

# 后端远端迁移与 Pest 验证（在远端 /data/personal/projects/blog 执行）
./vendor/bin/sail artisan migrate
./vendor/bin/sail pest tests/Feature/Api/Web/PublicWorkDocControllerTest.php tests/Feature/Api/Admin/WorkDocControllerTest.php

# 前端本地检查门禁
cd /Volumes/AgentAPFS/Program/Personal/blog/blog-ui-vue3/app
pnpm run type-check && pnpm run build-only
pnpm exec eslint <本次变更的前端文件...>
```

---

# 后端 `blog-dev`

### Task 1: 数据库迁移与后台公开控制接口扩展

**Files:**
- Create: `blog-dev/database/migrations/2026_12_11_000000_add_is_public_to_work_docs_table.php`
- Modify: `blog-dev/app/Models/Admin/WorkDoc.php`
- Modify: `blog-dev/app/Http/Requests/Api/Admin/WorkDocRequest.php`
- Modify: `blog-dev/app/Http/Controllers/Api/Admin/WorkDocController.php`
- Modify: `blog-dev/routes/api.php`

- [ ] **Step 1: 新建 `work_docs.is_public` 迁移**
  - 在 `is_pin` 列后新增 `unsignedTinyInteger('is_public')->default(0)->index('index_is_public')->after('is_pin')->comment('是否公开 1公开 0私密')`，并在 `down()` 中删除索引与列。
- [ ] **Step 2: 扩展 `WorkDoc` 模型与 `WorkDocRequest` 校验**
  - `WorkDoc::$fillable` 补充 `'is_public'`；`$requestFilters` 补充 `'is_public' => ['column' => 'is_public', 'filterType' => 'exact']`。
  - `WorkDocRequest`：`index` 补充 `is_public` 与 `filter.is_public`（`nullable|integer|in:0,1`）；`add`/`edit` 补充 `is_public`（`nullable|integer|in:0,1`）；新增 `updatePublic` 分支（`required|integer|in:0,1`）；`attributes()` 补充 `'is_public' => '是否公开'`。
- [ ] **Step 3: 扩展 `WorkDocController` 与后台路由**
  - 新增 `updatePublic(WorkDoc $workDoc, WorkDocRequest $request)`：写入 `(int) $request->input('is_public')`（`FormRequest::prepareForValidation()` 自动将 `isPublic` 补齐为 `is_public`），调用 `$workDoc->edit()` 并返回 `$this->resource($workDoc)`。
  - 在 `routes/api.php` 的 `work-doc` 路由组内注册 `Route::post('public/{workDoc}', 'updatePublic')->name('update-public')`，并严格置于 `Route::post('{workDoc}', 'edit')` 之前。

---

### Task 2: 独立公开文档服务与无鉴权 API

**Files:**
- Create: `blog-dev/app/Services/Api/Web/PublicWorkDocService.php`
- Create: `blog-dev/app/Http/Requests/Api/Web/PublicWorkDocRequest.php`
- Create: `blog-dev/app/Http/Controllers/Api/Web/PublicWorkDocController.php`
- Modify: `blog-dev/routes/api.php`

- [ ] **Step 1: 实现 `PublicWorkDocService`（可见性单一真源）**
  - 查询 `status = 1` 的分类（`sort ASC, id DESC`），通过向上回溯 `parent_id` 判定每个分类链路有效性并带防环保护。
  - 过滤有效公开文档：`deleted_at = 0`（全局作用域）、`status = 1`、`is_public = 1`、`category_id === 0` 或 `category_id` 在有效分类集合内。
  - `getTree(?string $keyword, ?string $tag)`：
    - 全量有效公开文档先统计 `tags`（`count DESC, name ASC`），不受当前筛选条件影响。
    - `keyword` 转义 `\` / `%` / `_` 后在 `title` 与 `content` 做 `LIKE` 子串匹配；`tag` 精确命中标签数组。
    - 文档排序 `is_pin DESC, priority DESC, updated_at DESC, id DESC`，摘要显式排除 `content`。
    - 递归裁剪无自身文档且无子分类文档的空分支；`category_id === 0` 归入 `uncategorizedDocs`。
  - `findPublicDoc(int $id)` 与详情序列化：校验可见性后输出显式白名单字段（含 `categoryPath` 从根到当前分类，排除 `createUser`/`updateUser`）。
- [ ] **Step 2: 实现 `PublicWorkDocRequest` 与 `PublicWorkDocController`**
  - `PublicWorkDocRequest`：`tree` 分支校验 `keyword`（`nullable|string|max:100`）与 `tag`（`nullable|string|max:50`）。
  - `PublicWorkDocController`：构造函数注入 `PublicWorkDocService` 与 `StyledHtmlExportService`，实现 `tree`、`info`、`export`；未命中或无权限统一返回 HTTP `404`（`{ code: 404, msg: "文档不存在或未公开" }`）。
- [ ] **Step 3: 注册无鉴权路由组**
  - 在 `routes/api.php` 无 `auth:api` 区域（与 `weather` 同级）注册 `prefix('public/docs')->name('public.docs.')`：`GET tree`、`GET {id}/export`（`whereNumber('id')`）、`GET {id}`（`whereNumber('id')`）。

---

### Task 3: 后端 Pest 自动化测试

**Files:**
- Modify: `blog-dev/tests/Feature/Api/Admin/WorkDocControllerTest.php`
- Create: `blog-dev/tests/Feature/Api/Web/PublicWorkDocControllerTest.php`

- [ ] **Step 1: 扩充后台 `WorkDocControllerTest.php`**
  - SQLite 内存建表补充 `is_public` 列（`unsignedTinyInteger('is_public')->default(0)`）。
  - 覆盖：新增未传 `is_public` 默认 `0`、显式传 `1` 持久化为 `1`；列表按 `is_public=0/1` 精确筛选；`POST /api/work-doc/public/{workDoc}` 在 `0`/`1` 间切换成功且非法值返回 `422`。
- [ ] **Step 2: 新建公开接口 `PublicWorkDocControllerTest.php`**
  - 覆盖规格第 5.1 节全部 6 组场景：
    1. 未登录可访问 `/api/public/docs/tree`，仅返回公开启用且分类链启用的文档，过滤私密/停用/软删及停用祖先分类下文档。
    2. 空分类与纯私密分类分支自动裁剪；未分类公开文档落入 `uncategorizedDocs`。
    3. 目录树摘要不含 `content`，排序严格满足 `is_pin DESC, priority DESC, updated_at DESC, id DESC`。
    4. `keyword` 覆盖标题与正文、短中文词及 `%`/`_` 转义；`tag` 精确筛选且全量 `tags` 计数不受筛选条件影响。
    5. `GET /api/public/docs/{id}` 正常返回正文与 `categoryPath`、不暴露 `createUser`/`updateUser`；私密/停用/停用父分类/不存在 ID 均返回 `404`。
    6. `GET /api/public/docs/{id}/export` 公开文档返回带样式 `text/html`，私密/停用/不存在返回 `404`。
- [ ] **Step 3: 本地 `php -l` 语法检查**
  - 对全部新增/修改 PHP 文件运行 `php -l` 确认零语法错误。

---

# 前端 `blog-ui-vue3`

### Task 4: 公开路由、权限放行、公开 API 与 `AnimalMarkdown` 轻量增强

**Files:**
- Create: `blog-ui-vue3/app/src/types/api/public-doc.ts`
- Create: `blog-ui-vue3/app/src/api/public-doc.ts`
- Modify: `blog-ui-vue3/app/src/components/AnimalMarkdown/index.vue`
- Modify: `blog-ui-vue3/app/src/router/index.ts`
- Modify: `blog-ui-vue3/app/src/router/guards/permission.ts`

- [ ] **Step 1: 定义公开文档类型与 API 模块**
  - `types/api/public-doc.ts`：定义 `PublicDocTreeParams`、`PublicDocSummary`、`PublicDocCategoryNode`、`PublicDocTagStat`、`PublicDocTreeResponse`、`PublicDocCategoryBreadcrumb`、`PublicDocDetail`。
  - `api/public-doc.ts`：导出 `PublicDocAPI`（`getTree`、`getInfo`、`exportHtml`），统一携带 `headers: { Authorization: "no-auth" }`，`getInfo` 携带 `__silent: true`。
- [ ] **Step 2: 增强 `AnimalMarkdown`**
  - 新增可选 props `theme?: "light" | "dark"`（未传沿用 `settingsStore.effectiveDarkMode`）与 `editorId?: string`（透传给 `MdPreview` 供 `MdCatalog` 绑定），保证所有后台现有页面行为 100% 兼容。
- [ ] **Step 3: 注册公开路由与放行守卫**
  - `router/index.ts` 在 `PathCatchAll` 之前新增 `/docs`（`PublicDocs`）与 `/docs/:id(\d+)`（`PublicDocDetail`），均指向 `views/docs/index.vue` 且标 `meta: { hidden: true, public: true }`。
  - `router/guards/permission.ts` 未登录放行条件调整为 `whiteList.includes(to.path) || Boolean(to.meta?.public)`。

---

### Task 5: 前台动森三栏开发文档阅读器与首页入口

**Files:**
- Modify: `blog-ui-vue3/app/src/views/home/components/HomeNav.vue`
- Create: `blog-ui-vue3/app/src/views/docs/day-night.ts`
- Create: `blog-ui-vue3/app/src/views/docs/tree-utils.ts`
- Create: `blog-ui-vue3/app/src/views/docs/index.vue`
- Create: `blog-ui-vue3/app/src/views/docs/components/DocsNav.vue`
- Create: `blog-ui-vue3/app/src/views/docs/components/DocsSidebar.vue`
- Create: `blog-ui-vue3/app/src/views/docs/components/DocsTreeNode.vue`
- Create: `blog-ui-vue3/app/src/views/docs/components/DocsArticle.vue`
- Create: `blog-ui-vue3/app/src/views/docs/components/DocsToc.vue`

- [ ] **Step 1: 首页导航入口 `HomeNav.vue`**
  - 桌面端 `.nav-links` 在「关于」旁新增 `<router-link class="nav-link" to="/docs">开发文档</router-link>`（保留 `.nav-link-finger` 动效）。
  - 移动端 `≤ 900px` 在顶栏右侧保留紧凑「文档」入口，确保窄屏首页直达阅读页。
- [ ] **Step 2: 昼夜主题模块与树工具纯函数**
  - `day-night.ts`：按本机小时判定昼/夜（19:00–05:00 为星夜）、输出 `HH:mm` 时钟、`toggleDayNight()` 与 `markdownTheme`。
  - `tree-utils.ts`：深度优先展平文档计算首篇与「上一篇 / 下一篇」，以及按 `docId` 查找祖先分类 ID 集合。
- [ ] **Step 3: 组装三栏动森阅读器与子组件**
  - `index.vue`（单根节点、`defineOptions({ name: "PublicDocs" })`、接入 `usePublicPageScroll()`）：编排 `/docs` 自动跳首篇、`/docs/:id` 并行拉取与递增请求序号防竞态、关键词 300ms 防抖/Enter 立即检索、标签单选/取消、筛选期间保留当前正文、祖先路径自动展开与高亮定位、动态 `document.title`、桌面/平板/手机三档响应式与抽屉开关。
  - `DocsNav.vue`：Sticky 64px 顶栏，含品牌回首页、导航激活态、时钟、昼夜开关、登录/工作台入口、窄屏「目录」「大纲」触发器。
  - `DocsSidebar.vue` & `DocsTreeNode.vue`：左栏搜索框、可折叠标签筛选胶囊、递归分类文档树（置顶标记/选中高亮/文档数）、无结果空态与「重置筛选」。
  - `DocsArticle.vue`：中栏最大宽 860px 正文卡片，含 `categoryPath` 面包屑、标题、元信息胶囊、可点击联动筛选标签、操作条（复制分享链接含非 HTTPS 回退、下载 HTML 复用 `downloadFile` + `buildDatedFileName`、打印存 PDF 复用 `useStyledHtmlPreview`）、`AnimalMarkdown`、`上一篇 / 下一篇`、加载态/404 空态/全站无公开文档引导态（已登录提供跳 `/develop/work-doc`）。
  - `DocsToc.vue`：右栏 220px Sticky `MdCatalog`，共享 `editorId`，`scrollElement` 指向 `document.documentElement`，`offsetTop: 88`，无标题时展示轻量提示。
  - 视觉与样式严格遵循无 `--x: var(--x)` 自引用、无 `:global()`、正文允许划选复制、不挂全屏视频与粒子。

---

### Task 6: 后台「工作文档」公开控制改造

**Files:**
- Modify: `blog-ui-vue3/app/src/types/api/work-doc.ts`
- Modify: `blog-ui-vue3/app/src/api/develop/work-doc.ts`
- Modify: `blog-ui-vue3/app/src/views/develop/work-doc/index.vue`
- Modify: `blog-ui-vue3/app/src/views/develop/work-doc/work-doc-edit.vue`

- [ ] **Step 1: 扩展类型与 API 层**
  - `types/api/work-doc.ts`：`WorkDocQueryParams`、`WorkDocItem`、`WorkDocForm` 均新增 `isPublic?: number`。
  - `api/develop/work-doc.ts`：`getPage` 透传 `is_public: filters.isPublic`；新增 `updatePublic(id: number, isPublic: number)` 调用 `POST ${BASE_URL}/public/${id}` 提交 `{ isPublic }`。
- [ ] **Step 2: 改造列表页 `views/develop/work-doc/index.vue`**
  - 筛选栏新增「公开状态」`AnimalSelect`（全部 / 公开 / 私密），`handleResetQuery()` 重置 `isPublic = undefined`。
  - 表格新增「公开」列并更新空行 `colspan="8"`，放置 `animal-island-vue` 的 `Switch`（`:model-value="row.isPublic === 1"`、`:loading` 与 `:disabled` 绑定行级 `publicLoadingIds: Set<number>` 防连点）；切换成功反馈 `@/utils/feedback` 提示，接口失败自动回滚行值并提示错误。
  - 操作列当 `row.isPublic === 1 && row.status === 1` 时显示新标签打开 `/#/docs/${row.id}` 的「前台」直达链接，保留原有「修改 / 链接 / 删除」。
- [ ] **Step 3: 改造编辑弹窗 `views/develop/work-doc/work-doc-edit.vue`**
  - 调整「标签 / 状态 / 置顶」行栅格为 `10 / 5 / 4 / 5` 并新增「公开」`Switch`（`公开` / `私密`）。
  - 新建默认 `isPublic: 0`（私密），编辑打开时回显 `info.isPublic ?? 0`，提交 `payload` 一并携带 `isPublic`。

---

# 集成验证与验收清单

### Task 7: 本地检查、远端部署与实机验收

- [ ] **Step 1: 后端静态检查、单仓同步与远端 Pest 测试**
  - 本地对所有改动 PHP 文件跑 `php -l` 零错误。
  - 清理本次改动路径的本地 `._*` 后，仅同步本次后端文件到 `ubuntu@10.10.9.184:/data/personal/projects/blog/`（排除 `._*`、`.env*`，不使用 `--delete`，不执行 `docker compose up`）。
  - 远端执行 `./vendor/bin/sail artisan migrate` 与 `./vendor/bin/sail pest tests/Feature/Api/Web/PublicWorkDocControllerTest.php tests/Feature/Api/Admin/WorkDocControllerTest.php`，全部通过。
  - `curl` 验证 `GET http://10.10.9.184:3925/api/public/docs/tree` 返回 `200` 且 `code: 0`，`GET http://10.10.9.184:3925/api/public/docs/999999` 返回 HTTP `404`。
- [ ] **Step 2: 前端静态构建门禁与单仓同步**
  - 在 `blog-ui-vue3/app` 执行 `pnpm run type-check`、`pnpm run build-only`，以及针对全部本次前端新增/改动文件的定向 `pnpm exec eslint <文件...>`，均零错误。
  - 清理本地 `._*` 后，仅同步本次前端文件到 `ubuntu@10.10.9.184:/data/personal/projects/blog-ui-vue3/`（排除 `._*`、`.env*`、`dist`，不执行 `docker compose up`）。
- [ ] **Step 3: 远端页面实机验收（`http://10.10.9.184:8083/`）**
  - [ ] 首页顶栏桌面端「开发文档」与移动端紧凑「文档」入口可正常跳转 `/#/docs`。
  - [ ] 未登录状态（及残留失效 token 场景）直达 `/#/docs` 与 `/#/docs/:id` 正常加载，无 401 重定向登录页。
  - [ ] `/#/docs` 有公开文档时自动 `replace` 至首篇，全站无公开文档时展示引导空态；访问不存在或私密文档 ID 时中栏展示优雅 404 引导态且左侧目录可正常切换其他文档。
  - [ ] 关键词搜索（300ms 防抖 / Enter）、标签单选与取消筛选、筛选期间保留当前正文且命中分类自动展开。
  - [ ] 昼夜切换联动全页配色与 `AnimalMarkdown` 明暗主题，无自引用 token 失效或样式穿透。
  - [ ] 右侧 `MdCatalog` 随正文滚动高亮并点击平滑定位（避开 64px 顶栏），文末「上一篇 / 下一篇」跳转准确。
  - [ ] 复制分享链接、下载带样式 HTML、打印存 PDF 三项操作链路正常。
  - [ ] 后台「工作文档」列表公开状态筛选、行级 `Switch` 切换、编辑弹窗默认私密/回显保存、`isPublic=1 && status=1` 显示「前台」直达链接均与前台实时联动。
  - [ ] 桌面（`≥1200px`）、平板（`768px~1199px` 右侧大纲抽屉）、手机（`<768px` 目录+大纲抽屉）宽度均无横向溢出，控制台无报错。
