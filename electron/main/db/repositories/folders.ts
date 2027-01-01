import crypto from 'node:crypto';
import type { SqliteDatabase } from '../connection';
import {
  MAX_FOLDER_DEPTH,
  PROJECT_SUBFOLDERS,
  type FileRecord,
  type FolderRecord,
  type SystemFolderRole
} from '../../../../src/types/domain';
import type {
  CreateFolderInput,
  CreateProjectInput,
  MoveFolderInput,
  RestoreResult,
  UpdateFolderInput
} from '../../../../src/types/ipc';
import { removeSearchEntry, upsertSearchEntry } from './search';

interface FolderRow {
  id: string;
  workspace_id: string;
  parent_id: string | null;
  name: string;
  color: string;
  depth: number;
  is_project_root: number;
  system_role: SystemFolderRole | null;
  description: string;
  is_starred: number;
  sort_order: number;
  is_trashed: number;
  trashed_at: string | null;
  trashed_with_parent_id: string | null;
  created_at: string;
  updated_at: string;
}

export function mapFolder(row: FolderRow): FolderRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    parentId: row.parent_id,
    name: row.name,
    color: row.color,
    depth: row.depth,
    isProjectRoot: row.is_project_root === 1,
    systemRole: row.system_role,
    description: row.description,
    isStarred: row.is_starred === 1,
    sortOrder: row.sort_order,
    isTrashed: row.is_trashed === 1,
    trashedAt: row.trashed_at,
    trashedWithParentId: row.trashed_with_parent_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function listFolders(db: SqliteDatabase, workspaceId: string): FolderRecord[] {
  const rows = db
    .prepare('SELECT * FROM folders WHERE workspace_id = ? ORDER BY depth ASC, sort_order ASC, name COLLATE NOCASE ASC')
    .all(workspaceId) as unknown as FolderRow[];
  return rows.map(mapFolder);
}

export function getFolderById(db: SqliteDatabase, id: string): FolderRecord | null {
  const row = db.prepare('SELECT * FROM folders WHERE id = ?').get(id) as FolderRow | undefined;
  return row ? mapFolder(row) : null;
}

function getNextSortOrder(db: SqliteDatabase, workspaceId: string, parentId: string | null): number {
  const row = (
    parentId
      ? db
          .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM folders WHERE workspace_id = ? AND parent_id = ?')
          .get(workspaceId, parentId)
      : db
          .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM folders WHERE workspace_id = ? AND parent_id IS NULL')
          .get(workspaceId)
  ) as { next_order: number };
  return row.next_order;
}

function getDescendantIds(db: SqliteDatabase, rootId: string): string[] {
  const result: string[] = [];
  const stack: string[] = [rootId];
  const stmt = db.prepare('SELECT id FROM folders WHERE parent_id = ?');
  while (stack.length > 0) {
    const curr = stack.pop()!;
    const kids = stmt.all(curr) as Array<{ id: string }>;
    for (const k of kids) {
      result.push(k.id);
      stack.push(k.id);
    }
  }
  return result;
}

function getSubtreeHeight(db: SqliteDatabase, folderId: string, includeTrashed = false): number {
  const stmt = includeTrashed
    ? db.prepare('SELECT id FROM folders WHERE parent_id = ?')
    : db.prepare('SELECT id FROM folders WHERE parent_id = ? AND is_trashed = 0');
  const walk = (id: string, visited: Set<string>): number => {
    if (visited.has(id)) return 0;
    visited.add(id);
    const kids = stmt.all(id) as Array<{ id: string }>;
    if (kids.length === 0) return 0;
    let best = 0;
    for (const k of kids) {
      const h = walk(k.id, visited);
      if (h > best) best = h;
    }
    return 1 + best;
  };
  return walk(folderId, new Set<string>());
}

function updateSubtreeDepth(db: SqliteDatabase, rootId: string, newRootDepth: number): void {
  const updateStmt = db.prepare('UPDATE folders SET depth = ?, updated_at = ? WHERE id = ?');
  const kidsStmt = db.prepare('SELECT id FROM folders WHERE parent_id = ?');
  const now = new Date().toISOString();
  const stack: Array<{ id: string; depth: number }> = [{ id: rootId, depth: newRootDepth }];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr.depth < 1 || curr.depth > MAX_FOLDER_DEPTH) {
      throw new Error(`Maximum folder nesting depth is ${MAX_FOLDER_DEPTH} levels`);
    }
    updateStmt.run(curr.depth, now, curr.id);
    const kids = kidsStmt.all(curr.id) as Array<{ id: string }>;
    for (const k of kids) {
      stack.push({ id: k.id, depth: curr.depth + 1 });
    }
  }
}

export function createFolder(db: SqliteDatabase, input: CreateFolderInput): FolderRecord {
  let depth = 1;
  if (input.parentId) {
    const parent = getFolderById(db, input.parentId);
    if (!parent || parent.isTrashed) {
      throw new Error('Parent folder not found');
    }
    if (parent.workspaceId !== input.workspaceId) {
      throw new Error('Cannot create folder inside a different workspace');
    }
    depth = parent.depth + 1;
  }
  if (depth > MAX_FOLDER_DEPTH) {
    throw new Error(`Cannot nest deeper than ${MAX_FOLDER_DEPTH} folder levels`);
  }

  const id = `fld_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const sortOrder = getNextSortOrder(db, input.workspaceId, input.parentId);
  const color = input.color ?? '#64748B';
  const desc = input.description?.trim() ?? '';

  db.transaction(() => {
    db.prepare(
      `INSERT INTO folders
       (id, workspace_id, parent_id, name, color, depth, is_project_root, system_role, description, is_starred, sort_order, is_trashed, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, 0, ?, 0, ?, ?)`
    ).run(id, input.workspaceId, input.parentId, input.name.trim(), color, depth, desc, sortOrder, now, now);

    upsertSearchEntry(db, {
      entityType: 'folder',
      entityId: id,
      workspaceId: input.workspaceId,
      title: input.name.trim(),
      body: desc
    });
  })();

  return getFolderById(db, id)!;
}

export function createProjectFolder(
  db: SqliteDatabase,
  input: CreateProjectInput
): { root: FolderRecord; subfolders: FolderRecord[] } {
  const parentId = input.parentId ?? null;
  let parentDepth = 0;
  if (parentId) {
    const parent = getFolderById(db, parentId);
    if (!parent || parent.isTrashed) {
      throw new Error('Parent folder not found');
    }
    if (parent.workspaceId !== input.workspaceId) {
      throw new Error('Cannot create project inside a different workspace');
    }
    parentDepth = parent.depth;
  }
  const mode = input.mode ?? 'blank';
  const requiredLevels = mode === 'full_ux' ? 2 : 1;
  if (parentDepth + requiredLevels > MAX_FOLDER_DEPTH) {
    throw new Error(
      mode === 'full_ux'
        ? `Full UX process creates 7 subfolders and needs 2 available nesting levels (max depth is ${MAX_FOLDER_DEPTH}).`
        : `Cannot nest deeper than ${MAX_FOLDER_DEPTH} folder levels.`
    );
  }

  const rootId = `fld_${crypto.randomUUID()}`;
  const rootDepth = parentDepth + 1;
  const now = new Date().toISOString();
  const subIds: string[] = [];

  db.transaction(() => {
    const sortOrder = getNextSortOrder(db, input.workspaceId, parentId);
    const rootColor = input.color ?? '#2563EB';
    const rootDesc =
      input.description?.trim() ??
      (mode === 'full_ux' ? 'Project folder with Full UX process subfolders' : 'Project folder');

    db.prepare(
      `INSERT INTO folders
       (id, workspace_id, parent_id, name, color, depth, is_project_root, system_role, description, is_starred, sort_order, is_trashed, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, NULL, ?, 0, ?, 0, ?, ?)`
    ).run(
      rootId,
      input.workspaceId,
      parentId,
      input.name.trim(),
      rootColor,
      rootDepth,
      rootDesc,
      sortOrder,
      now,
      now
    );
    upsertSearchEntry(db, {
      entityType: 'folder',
      entityId: rootId,
      workspaceId: input.workspaceId,
      title: input.name.trim(),
      body: rootDesc
    });

    if (mode === 'full_ux') {
      const insertSub = db.prepare(
        `INSERT INTO folders
         (id, workspace_id, parent_id, name, color, depth, is_project_root, system_role, description, is_starred, sort_order, is_trashed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, 0, ?, 0, ?, ?)`
      );

      PROJECT_SUBFOLDERS.forEach((sub, idx) => {
        const subId = `fld_${crypto.randomUUID()}`;
        subIds.push(subId);
        insertSub.run(
          subId,
          input.workspaceId,
          rootId,
          sub.name,
          sub.color,
          rootDepth + 1,
          sub.role,
          sub.description,
          idx,
          now,
          now
        );
        upsertSearchEntry(db, {
          entityType: 'folder',
          entityId: subId,
          workspaceId: input.workspaceId,
          title: sub.name,
          body: sub.description
        });
      });
    }
  })();

  return {
    root: getFolderById(db, rootId)!,
    subfolders: subIds.map((id) => getFolderById(db, id)!)
  };
}

export function updateFolder(db: SqliteDatabase, input: UpdateFolderInput): FolderRecord {
  const existing = getFolderById(db, input.id);
  if (!existing) throw new Error('Folder not found');

  const name = input.name?.trim() ?? existing.name;
  const color = input.color ?? existing.color;
  const description = input.description?.trim() ?? existing.description;
  const isStarred = input.isStarred !== undefined ? (input.isStarred ? 1 : 0) : existing.isStarred ? 1 : 0;
  const now = new Date().toISOString();

  db.transaction(() => {
    db.prepare(
      `UPDATE folders SET name = ?, color = ?, description = ?, is_starred = ?, updated_at = ? WHERE id = ?`
    ).run(name, color, description, isStarred, now, input.id);
    if (!existing.isTrashed) {
      upsertSearchEntry(db, {
        entityType: 'folder',
        entityId: input.id,
        workspaceId: existing.workspaceId,
        title: name,
        body: description
      });
    }
  })();

  return getFolderById(db, input.id)!;
}

export function moveFolder(db: SqliteDatabase, input: MoveFolderInput): FolderRecord[] {
  const moving = getFolderById(db, input.id);
  if (!moving || moving.isTrashed) throw new Error('Folder not found');

  if (input.targetParentId === moving.id) {
    throw new Error('Cannot move a folder into itself');
  }

  let targetDepth = 0;
  if (input.targetParentId) {
    const target = getFolderById(db, input.targetParentId);
    if (!target || target.isTrashed) {
      throw new Error('Destination folder not found');
    }
    if (target.workspaceId !== moving.workspaceId) {
      throw new Error('Cannot move a folder to another workspace');
    }
    const descendants = getDescendantIds(db, moving.id);
    if (descendants.includes(target.id)) {
      throw new Error('Cannot move a folder into one of its subfolders');
    }
    targetDepth = target.depth;
  }

  const subtreeHeight = getSubtreeHeight(db, moving.id, false);
  const newRootDepth = targetDepth + 1;
  if (newRootDepth + subtreeHeight > MAX_FOLDER_DEPTH) {
    throw new Error(
      `Cannot move here: maximum folder depth is ${MAX_FOLDER_DEPTH} levels (would reach level ${newRootDepth + subtreeHeight}).`
    );
  }

  const now = new Date().toISOString();
  db.transaction(() => {
    const sortOrder = getNextSortOrder(db, moving.workspaceId, input.targetParentId);
    db.prepare('UPDATE folders SET parent_id = ?, sort_order = ?, updated_at = ? WHERE id = ?').run(
      input.targetParentId,
      sortOrder,
      now,
      moving.id
    );
    updateSubtreeDepth(db, moving.id, newRootDepth);
  })();

  return listFolders(db, moving.workspaceId);
}

export function trashFolder(db: SqliteDatabase, id: string): void {
  const root = getFolderById(db, id);
  if (!root || root.isTrashed) return;
  const now = new Date().toISOString();

  db.transaction(() => {
    const descendants = getDescendantIds(db, id);
    const allFolderIds = [id, ...descendants];

    // Mark root folder
    db.prepare(
      'UPDATE folders SET is_trashed = 1, trashed_at = ?, trashed_with_parent_id = NULL, updated_at = ? WHERE id = ?'
    ).run(now, now, id);
    removeSearchEntry(db, 'folder', id);

    // Mark descendant folders not already trashed independently
    const trashSubFolder = db.prepare(
      'UPDATE folders SET is_trashed = 1, trashed_at = ?, trashed_with_parent_id = ?, updated_at = ? WHERE id = ? AND is_trashed = 0'
    );
    for (const subId of descendants) {
      trashSubFolder.run(now, id, now, subId);
      removeSearchEntry(db, 'folder', subId);
    }

    // Mark active files inside subtree
    const getFilesStmt = db.prepare('SELECT id FROM files WHERE folder_id = ? AND is_trashed = 0');
    const trashFileStmt = db.prepare(
      'UPDATE files SET is_trashed = 1, trashed_at = ?, trashed_with_parent_id = ?, updated_at = ? WHERE id = ?'
    );
    const closeTabStmt = db.prepare('DELETE FROM open_file_tabs WHERE file_id = ?');

    for (const fId of allFolderIds) {
      const files = getFilesStmt.all(fId) as Array<{ id: string }>;
      for (const file of files) {
        trashFileStmt.run(now, id, now, file.id);
        closeTabStmt.run(file.id);
        removeSearchEntry(db, 'file', file.id);
      }
    }
  })();
}

export function restoreFolder(db: SqliteDatabase, id: string): RestoreResult {
  const root = getFolderById(db, id);
  if (!root || !root.isTrashed) {
    return { restoredToDrafts: false, targetFolderName: null };
  }
  const now = new Date().toISOString();
  let restoredToRoot = false;
  let targetParentId = root.parentId;
  let newDepth = 1;
  let targetFolderName: string | null = null;

  if (targetParentId) {
    const parent = getFolderById(db, targetParentId);
    const height = getSubtreeHeight(db, id, true);
    if (!parent || parent.isTrashed || parent.depth + 1 + height > MAX_FOLDER_DEPTH) {
      targetParentId = null;
      newDepth = 1;
      restoredToRoot = true;
    } else {
      newDepth = parent.depth + 1;
      targetFolderName = parent.name;
    }
  }

  db.transaction(() => {
    db.prepare(
      'UPDATE folders SET parent_id = ?, is_trashed = 0, trashed_at = NULL, trashed_with_parent_id = NULL, updated_at = ? WHERE id = ?'
    ).run(targetParentId, now, id);

    // Restore folders trashed with this parent
    db.prepare(
      'UPDATE folders SET is_trashed = 0, trashed_at = NULL, trashed_with_parent_id = NULL, updated_at = ? WHERE trashed_with_parent_id = ?'
    ).run(now, id);

    // Restore files trashed with this parent
    db.prepare(
      'UPDATE files SET is_trashed = 0, trashed_at = NULL, trashed_with_parent_id = NULL, updated_at = ? WHERE trashed_with_parent_id = ?'
    ).run(now, id);

    // Recompute depths for the restored subtree
    updateSubtreeDepth(db, id, newDepth);

    // Re-index restored items
    const restoredFolders = [id, ...getDescendantIds(db, id)];
    const getF = db.prepare('SELECT id, workspace_id, name, description FROM folders WHERE id = ? AND is_trashed = 0');
    const getFiles = db.prepare('SELECT id, workspace_id, title, description FROM files WHERE folder_id = ? AND is_trashed = 0');
    for (const fid of restoredFolders) {
      const f = getF.get(fid) as { id: string; workspace_id: string; name: string; description: string } | undefined;
      if (f) {
        upsertSearchEntry(db, {
          entityType: 'folder',
          entityId: f.id,
          workspaceId: f.workspace_id,
          title: f.name,
          body: f.description
        });
      }
      const files = getFiles.all(fid) as Array<{ id: string; workspace_id: string; title: string; description: string }>;
      for (const file of files) {
        upsertSearchEntry(db, {
          entityType: 'file',
          entityId: file.id,
          workspaceId: file.workspace_id,
          title: file.title,
          body: file.description
        });
      }
    }
  })();

  return { restoredToDrafts: restoredToRoot, targetFolderName };
}

export function deleteFolderPermanently(db: SqliteDatabase, id: string): void {
  const root = getFolderById(db, id);
  if (!root) return;

  db.transaction(() => {
    const descendants = getDescendantIds(db, id);
    const allFolderIds = [id, ...descendants];

    const getFilesStmt = db.prepare('SELECT id FROM files WHERE folder_id = ?');
    const delFileStmt = db.prepare('DELETE FROM files WHERE id = ?');
    for (const fid of allFolderIds) {
      const files = getFilesStmt.all(fid) as Array<{ id: string }>;
      for (const file of files) {
        removeSearchEntry(db, 'file', file.id);
        delFileStmt.run(file.id);
      }
      removeSearchEntry(db, 'folder', fid);
    }

    // Delete from deepest to root cleanly
    const delFolderStmt = db.prepare('DELETE FROM folders WHERE id = ?');
    for (const fid of allFolderIds.reverse()) {
      delFolderStmt.run(fid);
    }
  })();
}

export function duplicateFolder(
  db: SqliteDatabase,
  id: string,
  createFileClone: (db: SqliteDatabase, sourceFileId: string, newFolderId: string | null) => FileRecord
): { root: FolderRecord; folders: FolderRecord[]; files: FileRecord[] } {
  const source = getFolderById(db, id);
  if (!source || source.isTrashed) throw new Error('Folder not found');

  const idMap = new Map<string, string>();
  const createdFolderIds: string[] = [];
  const createdFiles: FileRecord[] = [];
  const now = new Date().toISOString();

  db.transaction(() => {
    const cloneFolderNode = (srcId: string, newParentId: string | null, isRoot: boolean): void => {
      const src = getFolderById(db, srcId);
      if (!src || src.isTrashed) return;
      const newId = `fld_${crypto.randomUUID()}`;
      idMap.set(src.id, newId);
      createdFolderIds.push(newId);

      const newName = isRoot ? `${src.name} (Copy)` : src.name;
      const sortOrder = getNextSortOrder(db, src.workspaceId, newParentId);

      db.prepare(
        `INSERT INTO folders
         (id, workspace_id, parent_id, name, color, depth, is_project_root, system_role, description, is_starred, sort_order, is_trashed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?)`
      ).run(
        newId,
        src.workspaceId,
        newParentId,
        newName,
        src.color,
        src.depth,
        src.isProjectRoot ? 1 : 0,
        src.systemRole,
        src.description,
        sortOrder,
        now,
        now
      );
      upsertSearchEntry(db, {
        entityType: 'folder',
        entityId: newId,
        workspaceId: src.workspaceId,
        title: newName,
        body: src.description
      });

      // Clone active files inside src folder
      const fileRows = db
        .prepare('SELECT id FROM files WHERE folder_id = ? AND is_trashed = 0')
        .all(src.id) as Array<{ id: string }>;
      for (const fr of fileRows) {
        createdFiles.push(createFileClone(db, fr.id, newId));
      }

      // Recurse children
      const childRows = db
        .prepare('SELECT id FROM folders WHERE parent_id = ? AND is_trashed = 0 ORDER BY sort_order ASC, name ASC')
        .all(src.id) as Array<{ id: string }>;
      for (const cr of childRows) {
        cloneFolderNode(cr.id, newId, false);
      }
    };

    cloneFolderNode(source.id, source.parentId, true);
  })();

  const newRootId = idMap.get(source.id)!;
  return {
    root: getFolderById(db, newRootId)!,
    folders: createdFolderIds.map((fid) => getFolderById(db, fid)!),
    files: createdFiles
  };
}
