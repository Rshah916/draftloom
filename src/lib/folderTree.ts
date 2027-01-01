import { FolderRecord, MAX_FOLDER_DEPTH } from '@/types/domain';

export interface FolderTreeNode {
  folder: FolderRecord;
  children: FolderTreeNode[];
}

export function buildFolderTree(folders: FolderRecord[], includeTrashed = false): FolderTreeNode[] {
  const filtered = folders.filter((f) => (includeTrashed ? true : !f.isTrashed));
  const map = new Map<string, FolderTreeNode>();
  for (const folder of filtered) {
    map.set(folder.id, { folder, children: [] });
  }
  const roots: FolderTreeNode[] = [];
  for (const folder of filtered) {
    const node = map.get(folder.id)!;
    if (folder.parentId && map.has(folder.parentId)) {
      map.get(folder.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRecursive = (nodes: FolderTreeNode[]): void => {
    nodes.sort((a, b) => {
      if (a.folder.sortOrder !== b.folder.sortOrder) return a.folder.sortOrder - b.folder.sortOrder;
      return a.folder.name.localeCompare(b.folder.name, undefined, { sensitivity: 'base' });
    });
    for (const n of nodes) sortRecursive(n.children);
  };
  sortRecursive(roots);
  return roots;
}

export function getFolderBreadcrumbs(folders: FolderRecord[], folderId: string | null): FolderRecord[] {
  if (!folderId) return [];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain: FolderRecord[] = [];
  const seen = new Set<string>();
  let curr: FolderRecord | undefined = byId.get(folderId);
  while (curr && !seen.has(curr.id)) {
    seen.add(curr.id);
    chain.unshift(curr);
    curr = curr.parentId ? byId.get(curr.parentId) : undefined;
  }
  return chain;
}

export function getDescendantFolderIds(folders: FolderRecord[], rootId: string): Set<string> {
  const childrenMap = new Map<string, string[]>();
  for (const f of folders) {
    if (!f.parentId) continue;
    const list = childrenMap.get(f.parentId) ?? [];
    list.push(f.id);
    childrenMap.set(f.parentId, list);
  }
  const result = new Set<string>();
  const stack = [rootId];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    const kids = childrenMap.get(curr) ?? [];
    for (const kid of kids) {
      if (!result.has(kid)) {
        result.add(kid);
        stack.push(kid);
      }
    }
  }
  return result;
}

/**
 * Returns the height of the subtree rooted at folderId (0 if leaf folder).
 */
export function getSubtreeHeight(folders: FolderRecord[], folderId: string): number {
  const childrenMap = new Map<string, string[]>();
  for (const f of folders) {
    if (!f.parentId || f.isTrashed) continue;
    const list = childrenMap.get(f.parentId) ?? [];
    list.push(f.id);
    childrenMap.set(f.parentId, list);
  }
  const walk = (id: string, visited: Set<string>): number => {
    if (visited.has(id)) return 0;
    visited.add(id);
    const kids = childrenMap.get(id) ?? [];
    if (kids.length === 0) return 0;
    let maxChild = 0;
    for (const k of kids) {
      const h = walk(k, visited);
      if (h > maxChild) maxChild = h;
    }
    return 1 + maxChild;
  };
  return walk(folderId, new Set<string>());
}

export function canMoveFolderToParent(
  folders: FolderRecord[],
  movingFolderId: string,
  targetParentId: string | null
): { allowed: boolean; reason?: string; resultingMaxDepth: number } {
  const moving = folders.find((f) => f.id === movingFolderId);
  if (!moving) return { allowed: false, reason: 'Folder not found', resultingMaxDepth: 0 };
  if (targetParentId === movingFolderId) {
    return { allowed: false, reason: 'A folder cannot be moved into itself', resultingMaxDepth: 0 };
  }
  if (moving.parentId === targetParentId) {
    return { allowed: false, reason: 'Already in this location', resultingMaxDepth: moving.depth };
  }
  const descendants = getDescendantFolderIds(folders, movingFolderId);
  if (targetParentId && descendants.has(targetParentId)) {
    return { allowed: false, reason: 'Cannot move a folder into its own subfolder', resultingMaxDepth: 0 };
  }
  let targetDepth = 0;
  if (targetParentId) {
    const parent = folders.find((f) => f.id === targetParentId && !f.isTrashed);
    if (!parent) return { allowed: false, reason: 'Destination folder unavailable', resultingMaxDepth: 0 };
    targetDepth = parent.depth;
  }
  const subtreeHeight = getSubtreeHeight(folders, movingFolderId);
  const newRootDepth = targetDepth + 1;
  const resultingMaxDepth = newRootDepth + subtreeHeight;
  if (resultingMaxDepth > MAX_FOLDER_DEPTH) {
    return {
      allowed: false,
      reason: `Max nesting depth is ${MAX_FOLDER_DEPTH} levels (would reach level ${resultingMaxDepth})`,
      resultingMaxDepth
    };
  }
  return { allowed: true, resultingMaxDepth };
}

export function canCreateProjectAtDepth(parentDepth: number): boolean {
  // Project root is parentDepth + 1, its 7 subfolders are parentDepth + 2.
  return parentDepth + 2 <= MAX_FOLDER_DEPTH;
}

export function canCreateFolderAtDepth(parentDepth: number): boolean {
  return parentDepth + 1 <= MAX_FOLDER_DEPTH;
}
