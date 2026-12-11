import type {
  PublicDocCategoryNode,
  PublicDocSummary,
  PublicDocTreeData,
} from "@/types/api/public-doc";

/** 按目录树深度优先顺序展平全部文档（与侧栏从上到下的渲染顺序一致） */
export function flattenPublicDocs(tree: PublicDocTreeData | null | undefined): PublicDocSummary[] {
  if (!tree) {
    return [];
  }

  const result: PublicDocSummary[] = [];

  const walk = (nodes: PublicDocCategoryNode[]): void => {
    for (const node of nodes) {
      if (node.docs?.length) {
        result.push(...node.docs);
      }
      if (node.children?.length) {
        walk(node.children);
      }
    }
  };

  walk(tree.categories ?? []);
  if (tree.uncategorizedDocs?.length) {
    result.push(...tree.uncategorizedDocs);
  }

  return result;
}

/** 计算指定文档在有序列表中的上一篇与下一篇 */
export function findDocNeighbors(
  docs: PublicDocSummary[],
  docId: number | null
): { prev: PublicDocSummary | null; next: PublicDocSummary | null } {
  if (docId == null || !docs.length) {
    return { prev: null, next: null };
  }
  const index = docs.findIndex((item) => item.id === docId);
  if (index === -1) {
    return { prev: null, next: null };
  }
  return {
    prev: index > 0 ? docs[index - 1] : null,
    next: index < docs.length - 1 ? docs[index + 1] : null,
  };
}

/** 查找文档所属的全部祖先分类 ID（从根分类到直属分类） */
export function findAncestorCategoryIds(
  categories: PublicDocCategoryNode[],
  docId: number
): number[] {
  for (const node of categories) {
    if (node.docs?.some((doc) => doc.id === docId)) {
      return [node.id];
    }
    if (node.children?.length) {
      const childPath = findAncestorCategoryIds(node.children, docId);
      if (childPath.length) {
        return [node.id, ...childPath];
      }
    }
  }
  return [];
}

/** 收集目录树中的全部分类 ID（筛选命中时用于自动展开匹配分支） */
export function collectAllCategoryIds(categories: PublicDocCategoryNode[]): number[] {
  const ids: number[] = [];

  const walk = (nodes: PublicDocCategoryNode[]): void => {
    for (const node of nodes) {
      ids.push(node.id);
      if (node.children?.length) {
        walk(node.children);
      }
    }
  };

  walk(categories);
  return ids;
}

/** 递归统计某分类节点及其子分类下的文档总数 */
export function countCategoryDocs(node: PublicDocCategoryNode): number {
  const ownCount = node.docs?.length ?? 0;
  const childCount = (node.children ?? []).reduce(
    (sum, child) => sum + countCategoryDocs(child),
    0
  );
  return ownCount + childCount;
}
