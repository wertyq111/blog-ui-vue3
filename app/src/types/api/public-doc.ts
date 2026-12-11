/** 公开文档目录树查询参数 */
export interface PublicDocTreeParams {
  keyword?: string;
  tag?: string;
}

/** 公开文档摘要（目录树条目，不含正文 content） */
export interface PublicDocSummary {
  id: number;
  categoryId: number;
  title: string;
  templateType: string;
  tags: string[];
  priority: number;
  source: string;
  isPin: number;
  updateTime: string;
}

/** 公开文档分类树节点 */
export interface PublicDocCategoryNode {
  id: number;
  parentId: number;
  name: string;
  icon: string;
  description: string;
  sort: number;
  docs: PublicDocSummary[];
  children: PublicDocCategoryNode[];
}

/** 公开文档标签统计项 */
export interface PublicDocTagStat {
  name: string;
  count: number;
}

/** 公开文档目录树响应载荷 */
export interface PublicDocTreeData {
  categories: PublicDocCategoryNode[];
  uncategorizedDocs: PublicDocSummary[];
  tags: PublicDocTagStat[];
  total: number;
}

/** 公开文档面包屑节点 */
export interface PublicDocCategoryPathItem {
  id: number;
  name: string;
}

/** 公开文档详情 */
export interface PublicDocDetail {
  id: number;
  categoryId: number;
  categoryPath: PublicDocCategoryPathItem[];
  title: string;
  content: string;
  templateType: string;
  tags: string[];
  priority: number;
  source: string;
  isPin: number;
  createTime: string;
  updateTime: string;
}
