import { describe, expect, it } from 'vitest';
import {
  buildFolderTree,
  canCreateFolderAtDepth,
  canCreateProjectAtDepth,
  canMoveFolderToParent,
  getFolderBreadcrumbs,
  getSubtreeHeight
} from '@/lib/folderTree';
import type { FolderRecord } from '@/types/domain';

function mkFolder(id: string, parentId: string | null, depth: number, name = id): FolderRecord {
  return {
    id,
    workspaceId: 'ws_1',
    parentId,
    name,
    color: '#2563EB',
    depth,
    isProjectRoot: false,
    systemRole: null,
    description: '',
    isStarred: false,
    sortOrder: 0,
    isTrashed: false,
    trashedAt: null,
    trashedWithParentId: null,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z'
  };
}

describe('folderTree utilities', () => {
  it('builds nested trees and breadcrumbs accurately', () => {
    const folders = [
      mkFolder('a', null, 1, 'Alpha'),
      mkFolder('b', 'a', 2, 'Beta'),
      mkFolder('c', 'b', 3, 'Gamma')
    ];
    const tree = buildFolderTree(folders);
    expect(tree).toHaveLength(1);
    expect(tree[0].children[0].children[0].folder.name).toBe('Gamma');
    expect(getFolderBreadcrumbs(folders, 'c').map((f) => f.id)).toEqual(['a', 'b', 'c']);
  });

  it('prevents cycles when moving a folder into itself or a descendant', () => {
    const folders = [
      mkFolder('a', null, 1),
      mkFolder('b', 'a', 2),
      mkFolder('c', 'b', 3)
    ];
    expect(canMoveFolderToParent(folders, 'a', 'a').allowed).toBe(false);
    expect(canMoveFolderToParent(folders, 'a', 'b').allowed).toBe(false);
    expect(canMoveFolderToParent(folders, 'a', 'c').allowed).toBe(false);
  });

  it('enforces max nesting depth of 10 levels including subtree height', () => {
    const chain: FolderRecord[] = [];
    for (let d = 1; d <= 9; d++) {
      chain.push(mkFolder(`n${d}`, d === 1 ? null : `n${d - 1}`, d));
    }
    // Moving a 2-node subtree (height 1) under n9 (depth 9) would reach depth 11 -> blocked
    chain.push(mkFolder('x1', null, 1));
    chain.push(mkFolder('x2', 'x1', 2));
    expect(getSubtreeHeight(chain, 'x1')).toBe(1);
    expect(canMoveFolderToParent(chain, 'x1', 'n9').allowed).toBe(false);
    expect(canMoveFolderToParent(chain, 'x1', 'n8').allowed).toBe(true);
    expect(canCreateFolderAtDepth(9)).toBe(true);
    expect(canCreateFolderAtDepth(10)).toBe(false);
    expect(canCreateProjectAtDepth(8)).toBe(true);
    expect(canCreateProjectAtDepth(9)).toBe(false);
  });
});
