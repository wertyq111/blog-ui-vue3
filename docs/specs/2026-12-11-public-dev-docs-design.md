# 前台开发文档阅读页设计

- 日期：2026-12-11
- 范围：
  - 后端 `blog-dev`：`work_docs` 公开控制字段、后台管理接口扩展、独立公开文档 API 与 Pest 测试
  - 前端 `blog-ui-vue3`：公开文档阅读器（`/docs`、`/docs/:id`）、首页导航入口、后台工作文档公开状态管理
- 状态：设计已确认，待审阅规格后进入实施计划

## 1. 目标与核心决策

为个人博客新增面向访客公开展示的「开发文档」前台页面，直接复用后台现有工作文档体系（`work_docs` + `work_doc_categories`），做到内容唯一真源、安全边界清晰、开页即读。

| 决策项 | 结论 |
|---|---|
| 内容来源 | 复用现有 `work_docs` 与 `work_doc_categories`，不另建独立文档表 |
| 公开控制粒度 | 按单篇文档控制（`work_docs.is_public`，默认 `0` 私密，手动开启 `1` 公开） |
| 架构方案 | 独立公开控制器 `Api\Web\PublicWorkDocController` + 轻量目录树接口 + 动森三栏阅读器 |
| 访问权限 | 匿名可访问、链接可直达（`/#/docs` 与 `/#/docs/:id`），不要求登录 |
| 视觉风格 | 延续首页动森暖奶油/星夜主题与顶栏，不挂全屏滚动背景视频与粒子，保证长文与代码可读性 |
| 配套能力 | 首页导航入口、关键词搜索与标签筛选、自动章节大纲（TOC）、上一篇/下一篇、复制分享链接、导出 HTML / 打印存 PDF、后台列表筛选与快捷开关 |

## 2. 数据模型与后端设计（`blog-dev`）

### 2.1 数据库迁移

新增迁移文件（如 `2026_12_11_000000_add_is_public_to_work_docs_table.php`）：
- 在 `work_docs` 表 `is_pin` 列后新增字段：
  ```php
  $table->unsignedTinyInteger('is_public')
      ->default(0)
      ->index('index_is_public')
      ->after('is_pin')
      ->comment('是否公开 1公开 0私密');
  ```
- 存量记录默认全部为 `0`（私密），零误泄露风险。

### 2.2 公开可见性规则（`PublicWorkDocService` 单一真源）

所有公开接口统一通过 `App\Services\Api\Web\PublicWorkDocService` 判定可见性，杜绝各接口口径漂移。一篇文档在前台可见，**必须同时满足**：

1. 未软删除（由 `BaseModel` 既有全局作用域保证 `deleted_at = 0`）。
2. `work_docs.status = 1`（启用）且 `work_docs.is_public = 1`（公开）。
3. 分类链路有效：
   - 当 `category_id > 0`：该分类及沿 `parent_id` 向上直至根节点（`parent_id = 0`）的所有祖先分类均存在（未软删除）且 `status = 1`（同时防止循环引用死循环）。
   - 当 `category_id = 0`：归入 `uncategorizedDocs`（未分类分组），仅在存在匹配文档时由前端渲染。

目录树构建与修剪规则：
- 仅查询 `status = 1` 的分类，按 `sort ASC, id DESC` 排序并构建树。
- 公开文档按 `is_pin DESC, priority DESC, updated_at DESC, id DESC` 排序（与后台一致）。
- 递归裁剪空分支：若某分类节点自身无匹配文档且所有子分类均无匹配文档，则不输出该节点。
- **防 ID 探测**：对不存在、已删除、未公开、已停用或分类链停用的文档 ID，详情与导出接口统一返回 HTTP `404`（不区分「不存在」与「私密」）。

### 2.3 后台接口扩展（`auth:api` 组）

遵循 `blog-dev/docs/standards/backend-controller-style.md`：

- **`App\Models\Admin\WorkDoc`**：
  - `$fillable` 新增 `'is_public'`。
  - `$requestFilters` 新增 `'is_public' => ['column' => 'is_public', 'filterType' => 'exact']`。
- **`App\Http\Requests\Api\Admin\WorkDocRequest`**：
  - `index` 新增 `'is_public' => ['nullable', 'integer', 'in:0,1']` 与 `'filter.is_public' => ['nullable', 'integer', 'in:0,1']`。
  - `add`、`edit` 新增 `'is_public' => ['nullable', 'integer', 'in:0,1']`。
  - 新增 `updatePublic` 分支：`'is_public' => ['required', 'integer', 'in:0,1']`。
  - `attributes()` 新增 `'is_public' => '是否公开'`。
- **`App\Http\Controllers\Api\Admin\WorkDocController`**：
  - 新增 `updatePublic(WorkDoc $workDoc, WorkDocRequest $request)`：设置 `$workDoc->is_public = (int) $request->input('is_public')`（`FormRequest::prepareForValidation()` 已将前端小驼峰 `isPublic` 补齐为 `is_public`），调用 `$workDoc->edit()` 并返回 `$this->resource($workDoc)`。
- **路由 `routes/api.php`**：
  - 在 `work-doc` 组内新增 `Route::post('public/{workDoc}', 'updatePublic')->name('update-public')`，**必须排在通配 `Route::post('{workDoc}', 'edit')` 之前**。

### 2.4 前台公开接口（无鉴权组 `/api/public/docs/*`）

在 `routes/api.php` 的无 `auth:api` 区域新增路由组（与 `weather` 同级）：

```php
Route::controller(PublicWorkDocController::class)
    ->prefix('public/docs')
    ->name('public.docs.')
    ->group(function () {
        Route::get('tree', 'tree')->name('tree');
        Route::get('{id}/export', 'export')->whereNumber('id')->name('export');
        Route::get('{id}', 'info')->whereNumber('id')->name('info');
    });
```

- 控制器：`App\Http\Controllers\Api\Web\PublicWorkDocController`，构造函数注入 `PublicWorkDocService` 与 `StyledHtmlExportService`。
- 校验：`App\Http\Requests\Api\Web\PublicWorkDocRequest`：
  - `tree`：`keyword`（`nullable|string|max:100`）、`tag`（`nullable|string|max:50`）。

#### 接口契约

1. **`GET /api/public/docs/tree`**
   - 查询参数：`keyword`（可选，对 `title` 和 `content` 做转义 `%`/`_`/`\` 后的 `LIKE` 子串匹配，支持 1~2 字中英文短词且兼容 SQLite 测试）、`tag`（可选，精确命中文档 `tags` 数组中的一项）。
   - 响应信封（`code: 0`）：
     ```json
     {
       "code": 0,
       "msg": "",
       "data": {
         "categories": [
           {
             "id": 1,
             "parentId": 0,
             "name": "后端架构",
             "icon": "folder",
             "description": "Laravel 与服务端约定",
             "sort": 1,
             "docs": [
               {
                 "id": 12,
                 "categoryId": 1,
                 "title": "接口规范",
                 "templateType": "design",
                 "tags": ["Laravel", "规范"],
                 "priority": 8,
                 "source": "blog",
                 "isPin": 1,
                 "updateTime": "2026-12-11 09:30:00"
               }
             ],
             "children": []
           }
         ],
         "uncategorizedDocs": [],
         "tags": [
           { "name": "Laravel", "count": 5 },
           { "name": "Vue3", "count": 3 }
         ],
         "total": 8
       }
     }
     ```
   - 说明：
     - 文档摘要明确排除 `content`，保持目录树载荷轻量。
     - `tags` 始终基于**全量有效公开文档**（不受当前 `tag`/`keyword` 筛选影响）去重统计并按 `count DESC, name ASC` 排序，避免用户点击某个标签后其余可选标签消失。

2. **`GET /api/public/docs/{id}`**
   - 命中公开有效文档返回 `200` + `{ code: 0, msg: "", data: { ... } }`：
     - 字段：`id`, `categoryId`, `categoryPath`（`Array<{ id: number; name: string }>`, 从根分类到当前分类）, `title`, `content`, `templateType`, `tags`, `priority`, `source`, `isPin`, `createTime`, `updateTime`。
     - 显式白名单构造响应，不暴露 `create_user`、`update_user` 等内部管理字段。
   - 不满足可见性规则或不存在时返回 HTTP `404`（`{ code: 404, msg: "文档不存在或未公开" }`）。

3. **`GET /api/public/docs/{id}/export`**
   - 复用 `PublicWorkDocService::findPublicDoc(int $id)`；不满足条件返回 HTTP `404`。
   - 通过后调用 `$this->styledHtmlExportService->render((string) $doc->title, (string) $doc->content)`，返回 `200` + `Content-Type: text/html; charset=utf-8`。

## 3. 前台开发文档阅读页设计（`blog-ui-vue3`）

### 3.1 路由、权限守卫与请求隔离

- **`src/router/index.ts`**（放在 `PathCatchAll` 之前）：
  ```ts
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
  ```
  两个路径指向同一 SFC，切换文档仅变更路由参数 `:id` 与正文内容，不重新挂载侧栏目录树。
- **`src/router/guards/permission.ts`**：
  - 未登录分支放行条件改为 `whiteList.includes(to.path) || Boolean(to.meta?.public)`。
  - 已登录访客访问 `/docs` 或 `/docs/:id` 照常放行；动态路由生成后仍由 `constantRoutes` 匹配，不会误落 `PathCatchAll`。
- **`src/api/public-doc.ts` & `src/types/api/public-doc.ts`**：
  - 所有公开请求显式设置 `headers: { Authorization: "no-auth" }`（复用 `src/utils/request.ts` 既有支持），确保浏览器本地若残留过期 token 也不会触发 401 重定向登录页。
  - `getInfo(id)` 传入 `__silent: true`，使 404 由阅读器中栏以优雅的「文档不存在或未公开」空态展示，而不重复弹全局红色错误 toast。
  - 方法清单：`getTree(params?: PublicDocTreeParams)`、`getInfo(id: number)`、`exportHtml(id: number)`。
- **首页入口 `src/views/home/components/HomeNav.vue`**：
  - 在 `.nav-links` 中「关于」后增加 `<router-link class="nav-link" to="/docs">`「开发文档」，沿用 `.nav-link-finger` 小手指避让动效。
  - 移动端（`≤ 900px`，`.nav-links` 隐藏时）在顶栏右侧操作区保留紧凑的「文档」链接入口，确保移动端首页同样可达。

### 3.2 视觉体系与昼夜主题

- **画布与配色**：
  - 根容器 `.docs-page` 接入 `usePublicPageScroll()`，不设 `user-select: none`（正文与代码块允许自由划选复制）。
  - 白天直接继承 `:root` 全局 `--ai-*` token（**严禁写 `--x: var(--x)` 自引用**，遵循 `lessons.md` l74），背景采用柔和暖奶油渐变（`linear-gradient(180deg, #f8f5ea 0%, #f3efe0 100%)`），正文卡片为 `--ai-paper` 配 2px `--ai-border` 描边与 24px 圆角。
  - 夜间类 `.docs-page--night` 统一覆写 `--ai-text`、`--ai-text-2`、`--ai-primary`、`--ai-primary-active`、`--ai-border`、`--ai-outline`、`--ai-paper`、`--ai-btn-face`、`--ai-btn-shadow` 等 token，与首页星夜色系保持一致；子组件 scoped 样式直接写 `.docs-page--night .xxx`（**严禁使用 `:global()`**，遵循 `lessons.md` l72）。
  - 不挂首页的全屏滚动视频与飘落粒子。
- **昼夜状态 `src/views/docs/day-night.ts`**：
  - 默认按本机当前小时判定昼/夜（19:00–05:00 为星夜，其余为白天），提供本地时钟 `HH:mm` 与手动切换开关 `toggleDayNight()`，同时产出 `markdownTheme: ComputedRef<"light" | "dark">` 驱动正文渲染主题。
- **`src/components/AnimalMarkdown/index.vue` 轻量增强**：
  - 新增两个可选 props：
    - `theme?: "light" | "dark"`（未传时保持现有 `settingsStore.effectiveDarkMode` 行为，对所有后台页面 100% 兼容）
    - `editorId?: string`（透传给 `MdPreview` 的 `id` / `editorId` 属性，用于与 `MdCatalog` 绑定）

### 3.3 页面结构与组件边界（`src/views/docs/`）

遵循 `frontend-conventions.md`：页面主文件为 `index.vue`（单根节点，`defineOptions({ name: "PublicDocs" })`），私有子组件放 `components/`，不建 `shared/` 目录。

| 文件 | 职责 |
|---|---|
| `views/docs/index.vue` | 顶层编排：路由 `:id` 与目录树同步、防抖搜索/标签筛选、请求序号防竞态、昼夜状态、移动端抽屉开关、更新 `document.title` |
| `views/docs/day-night.ts` | 文档页时钟与昼夜切换逻辑 |
| `views/docs/tree-utils.ts` | 纯函数：按目录树深度优先顺序展平文档列表（计算首篇与「上一篇 / 下一篇」）、按 `docId` 查找所有祖先分类 ID |
| `views/docs/components/DocsNav.vue` | Sticky 顶栏（高 64px）：品牌回首页、导航（首页 / 开发文档激活）、时钟、昼夜开关、登录/进入工作台按钮、窄屏「目录」「大纲」抽屉触发器 |
| `views/docs/components/DocsSidebar.vue` | 左栏（桌面 280px，Sticky 贴顶独立滚动）：关键词搜索框（300ms 防抖 + Enter 立即查）、可折叠标签胶囊筛选栏、支持多级折叠的分类与文档树（分类树递归组件 `DocsTreeNode.vue`）、筛选无结果空态与「重置筛选」 |
| `views/docs/components/DocsTreeNode.vue` | 单个分类节点及子节点/文档列表的递归展示（分类图标、折叠箭头、文档数量、置顶标记、当前选中高亮） |
| `views/docs/components/DocsArticle.vue` | 中栏主阅读卡片（最大宽 860px）：面包屑 `categoryPath`、标题、元信息胶囊（模板类型/项目来源/更新时间）、可点击联动左侧筛选的标签、操作条（复制分享链接、下载 HTML、打印存 PDF）、`AnimalMarkdown`（`previewOnly` + `editorId` + `theme`）、文末「上一篇 / 下一篇」卡片、以及加载态/404 空态/全站无公开文档引导态 |
| `views/docs/components/DocsToc.vue` | 右栏大纲（桌面 220px，Sticky 贴顶独立滚动）：封装 `md-editor-v3` 的 `MdCatalog`，绑定同一 `editorId`，配置 `scrollElement`（`document.documentElement`）与 `offsetTop`（88px 避开 sticky 顶栏），无标题时展示轻量提示 |

### 3.4 核心交互与边界行为

1. **打开 `/#/docs`（无 ID）**：
   - 加载目录树后，若展平列表非空，自动 `router.replace(\`/docs/\${firstDoc.id}\`)` 进入首篇文档。
   - 若全站尚无任何公开文档，展示动森风空态卡片；若当前已登录，提供「前往工作文档设置公开」按钮跳转 `/develop/work-doc`。
2. **直达 `/#/docs/:id`**：
   - 并行拉取目录树与文档详情（维护递增请求序号 `detailRequestSeq`，丢弃慢速旧响应）。
   - 目录树就绪后自动展开该文档的祖先分类路径，并将选中项滚动至侧栏可视区域内。
   - 详情返回 404 时：中栏展示「该文档不存在或未公开」及「查看第一篇公开文档」（若有）按钮，左侧目录树仍可正常点击阅读其他文档。
3. **搜索与标签筛选**：
   - 关键词变更 300ms 防抖请求 `GET /public/docs/tree`；标签点击立即请求（再次点击已选标签取消筛选）。
   - 筛选期间若当前已打开一篇文档，不强行清空正文，避免打断正在阅读的内容；侧栏实时展示命中分类与文档列表（筛选命中时自动展开匹配分类），用户点击任意结果即切换正文。
4. **复制链接、导出 HTML、打印存 PDF**：
   - 复制链接生成 `${window.location.origin}${window.location.pathname}#/docs/${doc.id}`，优先使用 `navigator.clipboard.writeText`，非安全上下文自动回退 `textarea + execCommand("copy")`（与后台一致）。
   - 下载 HTML 调用 `PublicDocAPI.exportHtml(doc.id)` 并复用 `downloadFile` + `buildDatedFileName(doc.title, "开发文档")`。
   - 打印存 PDF 复用 `useStyledHtmlPreview` + 隐藏 `iframe`，与 `work-doc-preview.vue` 保持同一条成熟链路。
5. **响应式布局**：
   - `≥ 1200px`：左栏 280px + 中栏自适应（最大 860px）+ 右栏大纲 220px。
   - `768px ~ 1199px`：左栏 260px + 中栏，右栏大纲通过顶栏「大纲」按钮以右侧抽屉滑出。
   - `< 768px`：单栏正文阅读，目录与大纲均通过顶栏按钮以抽屉形式打开，选中文档或章节后自动关闭抽屉。

## 4. 后台管理端配套改动（`blog-ui-vue3`）

- **`src/types/api/work-doc.ts`**：`WorkDocQueryParams`、`WorkDocItem`、`WorkDocForm` 新增 `isPublic?: number`。
- **`src/api/develop/work-doc.ts`**：
  - `getPage` 透传 `is_public: filters.isPublic`。
  - 新增 `updatePublic(id: number, isPublic: number)` 调用 `POST /work-doc/public/${id}`。
- **`src/views/develop/work-doc/index.vue`**：
  - 筛选栏新增「公开状态」（全部 / 公开 / 私密），`handleResetQuery()` 一并重置 `isPublic = undefined`。
  - 表格新增「公开」列，放置动森 `Switch` 直接切换该行公开状态；维护行级 `publicLoadingIds: Set<number>` 防连点，接口失败回滚行数据并提示。
  - 当行满足 `row.isPublic === 1 && row.status === 1` 时，操作列额外显示「前台」链接（`target="_blank"` 打开 `/#/docs/${row.id}`）；原有「修改 / 链接 / 删除」行为保持不变。
- **`src/views/develop/work-doc/work-doc-edit.vue`**：
  - 在状态/置顶同行新增「公开」`Switch`（新建默认 `isPublic: 0`，编辑回显并随提交保存）。

## 5. 测试与验证计划

### 5.1 后端 Pest 测试（`blog-dev`，远端 Sail 运行）

- 新增 `tests/Feature/Api/Web/PublicWorkDocControllerTest.php`：
  1. 未登录可访问 `/api/public/docs/tree`，仅返回 `is_public=1 && status=1` 且分类链启用的文档，过滤私密/停用/软删文档与停用父分类下的文档。
  2. 空分类及纯私密分类分支自动裁剪；未分类公开文档落入 `uncategorizedDocs`。
  3. 目录树文档摘要不包含 `content` 字段，排序严格遵循 `is_pin DESC, priority DESC, updated_at DESC, id DESC`。
  4. `keyword` 同时匹配标题和正文（覆盖中文短词与 `%`/`_` 特殊字符转义）；`tag` 精确过滤，且返回的全量 `tags` 列表仍包含全部公开文档的标签计数。
  5. `GET /api/public/docs/{id}` 公开文档返回完整正文、`categoryPath` 面包屑，且不暴露 `createUser`/`updateUser`；私密、停用、停用父分类、不存在 ID 均返回 404。
  6. `GET /api/public/docs/{id}/export` 公开文档返回带样式 `text/html`；私密/停用/不存在文档返回 404。
- 扩充 `tests/Feature/Api/Admin/WorkDocControllerTest.php`：
  1. 新增文档未传 `is_public` 时默认为 `0`，显式传 `1` 时持久化为 `1`。
  2. 列表接口支持按 `is_public=0/1` 精确筛选。
  3. `POST /api/work-doc/public/{workDoc}` 可在 `0`/`1` 间切换，非法值返回 422。

### 5.2 前端与远端集成验证

- 本地检查：`pnpm type-check`、`pnpm build-only`，以及针对本次新增/改动文件的 `pnpm eslint`。
- 远端同步与验证（分仓同步到 `ubuntu@10.10.9.184`，清理本地 `._*` 且 rsync 排除 `.env` / `._*`，不执行 `docker compose up`）：
  - 后端执行 `./vendor/bin/sail artisan migrate` 与 Pest 测试集。
  - 前端在 `http://10.10.9.184:8083/` 验证：首页顶栏跳转 `/#/docs`、未登录直接访问 `/#/docs` 与 `/#/docs/:id`、404 文档提示态、搜索与标签筛选、昼夜切换与 Markdown 主题联动、右侧 `MdCatalog` 滚动高亮与点击跳转、上一篇/下一篇、复制分享链接、导出 HTML 与打印预览、后台公开开关实时联动、以及桌面/平板/手机宽度无横向溢出。
