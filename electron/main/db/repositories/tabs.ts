import type { SqliteDatabase } from '../connection';
import type { OpenFileTab } from '../../../../src/types/domain';
import { getFileById, updateFile } from './files';

interface TabRow {
  file_id: string;
  workspace_id: string;
  tab_order: number;
  is_active: number;
  opened_at: string;
}

export function listOpenTabs(db: SqliteDatabase, workspaceId: string): OpenFileTab[] {
  const rows = db
    .prepare('SELECT * FROM open_file_tabs WHERE workspace_id = ? ORDER BY tab_order ASC')
    .all(workspaceId) as unknown as TabRow[];

  const result: OpenFileTab[] = [];
  for (const r of rows) {
    const file = getFileById(db, r.file_id);
    if (!file || file.isTrashed) {
      db.prepare('DELETE FROM open_file_tabs WHERE file_id = ?').run(r.file_id);
      continue;
    }
    result.push({
      fileId: r.file_id,
      workspaceId: r.workspace_id,
      tabOrder: r.tab_order,
      isActive: r.is_active === 1,
      openedAt: r.opened_at,
      file
    });
  }
  return result;
}

export function openTab(db: SqliteDatabase, workspaceId: string, fileId: string): OpenFileTab[] {
  const file = getFileById(db, fileId);
  if (!file || file.isTrashed) {
    throw new Error('File not found or is in Trash');
  }
  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare('UPDATE open_file_tabs SET is_active = 0 WHERE workspace_id = ?').run(workspaceId);
    const existing = db
      .prepare('SELECT file_id FROM open_file_tabs WHERE file_id = ?')
      .get(fileId) as { file_id: string } | undefined;

    if (existing) {
      db.prepare('UPDATE open_file_tabs SET is_active = 1 WHERE file_id = ?').run(fileId);
    } else {
      const next = (
        db
          .prepare('SELECT COALESCE(MAX(tab_order), -1) + 1 AS next_order FROM open_file_tabs WHERE workspace_id = ?')
          .get(workspaceId) as { next_order: number }
      ).next_order;
      db.prepare(
        'INSERT INTO open_file_tabs (file_id, workspace_id, tab_order, is_active, opened_at) VALUES (?, ?, ?, 1, ?)'
      ).run(fileId, workspaceId, next, now);
    }
    updateFile(db, { id: fileId, markOpened: true });
  })();
  return listOpenTabs(db, workspaceId);
}

export function closeTab(db: SqliteDatabase, workspaceId: string, fileId: string): OpenFileTab[] {
  db.transaction(() => {
    const existing = db
      .prepare('SELECT tab_order, is_active FROM open_file_tabs WHERE file_id = ? AND workspace_id = ?')
      .get(fileId, workspaceId) as { tab_order: number; is_active: number } | undefined;
    if (!existing) return;

    db.prepare('DELETE FROM open_file_tabs WHERE file_id = ? AND workspace_id = ?').run(
      fileId,
      workspaceId
    );

    const remaining = db
      .prepare('SELECT file_id FROM open_file_tabs WHERE workspace_id = ? ORDER BY tab_order ASC')
      .all(workspaceId) as Array<{ file_id: string }>;

    const reindex = db.prepare('UPDATE open_file_tabs SET tab_order = ? WHERE file_id = ?');
    remaining.forEach((r, idx) => reindex.run(idx, r.file_id));

    if (existing.is_active === 1 && remaining.length > 0) {
      const fallbackIdx = Math.min(existing.tab_order, remaining.length - 1);
      db.prepare('UPDATE open_file_tabs SET is_active = 1 WHERE file_id = ?').run(
        remaining[fallbackIdx].file_id
      );
    }
  })();
  return listOpenTabs(db, workspaceId);
}

export function setActiveTab(
  db: SqliteDatabase,
  workspaceId: string,
  fileId: string | null
): OpenFileTab[] {
  db.transaction(() => {
    db.prepare('UPDATE open_file_tabs SET is_active = 0 WHERE workspace_id = ?').run(workspaceId);
    if (fileId) {
      db.prepare('UPDATE open_file_tabs SET is_active = 1 WHERE workspace_id = ? AND file_id = ?').run(
        workspaceId,
        fileId
      );
      updateFile(db, { id: fileId, markOpened: true });
    }
  })();
  return listOpenTabs(db, workspaceId);
}

export function reorderTabs(
  db: SqliteDatabase,
  workspaceId: string,
  orderedFileIds: string[]
): OpenFileTab[] {
  db.transaction(() => {
    const stmt = db.prepare('UPDATE open_file_tabs SET tab_order = ? WHERE workspace_id = ? AND file_id = ?');
    orderedFileIds.forEach((id, idx) => stmt.run(idx, workspaceId, id));
  })();
  return listOpenTabs(db, workspaceId);
}
