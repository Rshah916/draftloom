import crypto from 'node:crypto';
import type { SqliteDatabase } from '../connection';
import * as Y from 'yjs';
import type { CanvasPreviewData, CanvasPreviewNode, FileRecord, FileType } from '../../../../src/types/domain';
import type {
  CreateFileInput,
  MoveFileInput,
  RestoreResult,
  UpdateFileInput
} from '../../../../src/types/ipc';
import { getFolderById } from './folders';
import { removeSearchEntry, upsertSearchEntry } from './search';

interface FileRow {
  id: string;
  workspace_id: string;
  folder_id: string | null;
  type: FileType;
  title: string;
  description: string;
  thumbnail_path: string | null;
  yjs_state: Buffer | null;
  yjs_clock: number;
  active_page_id: string | null;
  page_count: number;
  is_starred: number;
  is_trashed: number;
  trashed_at: string | null;
  trashed_with_parent_id: string | null;
  last_opened_at: string | null;
  remixed_from_item_id: string | null;
  remixed_from_author: string | null;
  cloud_file_id: string | null;
  cloud_sync_status: 'local' | 'synced' | 'dirty' | 'conflict';
  cloud_synced_at: string | null;
  schema_version: number;
  created_at: string;
  updated_at: string;
}

function extractCanvasPreview(yjsBlob: Buffer | Uint8Array | null, activePageId: string | null, fileType: FileType): CanvasPreviewData | null {
  const defaultBg = fileType === 'whiteboard' ? '#F8F9FB' : '#1E222A';
  if (!yjsBlob || yjsBlob.byteLength === 0) {
    return { pageName: 'Page 1', backgroundColor: defaultBg, nodeCount: 0, nodes: [] };
  }
  try {
    const doc = new Y.Doc();
    Y.applyUpdate(doc, yjsBlob instanceof Uint8Array ? yjsBlob : new Uint8Array(yjsBlob));
    const pages = doc.getMap<Y.Map<unknown>>('pages');
    let page = activePageId ? pages.get(activePageId) : undefined;
    if (!page) {
      const first = Array.from(pages.values())[0];
      page = first;
    }
    const pageName = typeof page?.get('name') === 'string' ? (page.get('name') as string) : 'Page 1';
    const backgroundColor =
      typeof page?.get('backgroundColor') === 'string'
        ? (page.get('backgroundColor') as string)
        : defaultBg;

    const nodesMap = doc.getMap<Record<string, unknown> | Y.Map<unknown>>('nodes');
    const nodes: CanvasPreviewNode[] = [];
    let totalCount = 0;

    nodesMap.forEach((raw, key) => {
      totalCount++;
      if (nodes.length >= 120) return;
      const getVal = (field: string): unknown =>
        raw instanceof Y.Map ? raw.get(field) : raw && typeof raw === 'object' ? raw[field] : undefined;
      const x = Number(getVal('x') ?? 0);
      const y = Number(getVal('y') ?? 0);
      const width = Number(getVal('width') ?? 0);
      const height = Number(getVal('height') ?? 0);
      if (width <= 0 || height <= 0) return;
      nodes.push({
        id: String(getVal('id') ?? key),
        type: String(getVal('type') ?? 'rect'),
        x,
        y,
        width,
        height,
        fill: typeof getVal('fill') === 'string' ? (getVal('fill') as string) : undefined,
        stroke: typeof getVal('stroke') === 'string' ? (getVal('stroke') as string) : undefined,
        cornerRadius: typeof getVal('cornerRadius') === 'number' ? (getVal('cornerRadius') as number) : undefined,
        text: typeof getVal('text') === 'string' ? (getVal('text') as string).slice(0, 60) : undefined
      });
    });

    return { pageName, backgroundColor, nodeCount: totalCount, nodes };
  } catch {
    return { pageName: 'Page 1', backgroundColor: defaultBg, nodeCount: 0, nodes: [] };
  }
}

function mapFile(row: FileRow): FileRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    folderId: row.folder_id,
    type: row.type,
    title: row.title,
    description: row.description,
    thumbnailPath: row.thumbnail_path,
    canvasPreview: extractCanvasPreview(row.yjs_state, row.active_page_id, row.type),
    yjsClock: row.yjs_clock,
    activePageId: row.active_page_id,
    pageCount: row.page_count ?? 1,
    isStarred: row.is_starred === 1,
    isTrashed: row.is_trashed === 1,
    trashedAt: row.trashed_at,
    trashedWithParentId: row.trashed_with_parent_id,
    lastOpenedAt: row.last_opened_at,
    remixedFromItemId: row.remixed_from_item_id,
    remixedFromAuthor: row.remixed_from_author,
    cloudFileId: row.cloud_file_id,
    cloudSyncStatus: row.cloud_sync_status,
    cloudSyncedAt: row.cloud_synced_at,
    schemaVersion: row.schema_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const FILE_SELECT_SQL = `
  SELECT f.*,
    (SELECT COUNT(*) FROM pages p WHERE p.file_id = f.id) AS page_count
  FROM files f
`;

function createInitialYjsState(fileId: string, pageId: string, fileType: FileType): Buffer {
  const doc = new Y.Doc();
  const meta = doc.getMap('meta');
  meta.set('schemaVersion', 1);
  meta.set('fileId', fileId);
  meta.set('fileType', fileType);

  const pages = doc.getMap<Y.Map<unknown>>('pages');
  const page = new Y.Map<unknown>();
  page.set('id', pageId);
  page.set('name', 'Page 1');
  page.set('sortOrder', 0);
  page.set('backgroundColor', fileType === 'whiteboard' ? '#F8F9FB' : '#F2F4F7');
  pages.set(pageId, page);

  // Prepare flat CRDT maps for Phases 2–4
  doc.getMap('nodes');
  doc.getMap('components');
  doc.getMap('tokens');
  doc.getMap('prototypeVars');
  doc.getMap('styles');

  return Buffer.from(Y.encodeStateAsUpdate(doc));
}

export function listFiles(db: SqliteDatabase, workspaceId: string): FileRecord[] {
  const rows = db
    .prepare(`${FILE_SELECT_SQL} WHERE f.workspace_id = ? ORDER BY f.updated_at DESC`)
    .all(workspaceId) as unknown as FileRow[];
  return rows.map(mapFile);
}

export function getFileById(db: SqliteDatabase, id: string): FileRecord | null {
  const row = db.prepare(`${FILE_SELECT_SQL} WHERE f.id = ?`).get(id) as FileRow | undefined;
  return row ? mapFile(row) : null;
}

export function getFileYjsState(db: SqliteDatabase, id: string): Buffer | null {
  const row = db.prepare('SELECT yjs_state FROM files WHERE id = ?').get(id) as
    | { yjs_state: Buffer | null }
    | undefined;
  return row?.yjs_state ? Buffer.from(row.yjs_state) : null;
}

export function createFile(db: SqliteDatabase, input: CreateFileInput): FileRecord {
  if (input.folderId) {
    const folder = getFolderById(db, input.folderId);
    if (!folder || folder.isTrashed) {
      throw new Error('Target folder not found');
    }
    if (folder.workspaceId !== input.workspaceId) {
      throw new Error('Cannot create file in a different workspace');
    }
  }

  const fileId = `fil_${crypto.randomUUID()}`;
  const pageId = `pg_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const yjsBuf = createInitialYjsState(fileId, pageId, input.type);
  const title = input.title.trim();
  const desc = input.description?.trim() ?? '';

  db.transaction(() => {
    db.prepare(
      `INSERT INTO files
       (id, workspace_id, folder_id, type, title, description, yjs_state, yjs_clock, active_page_id, is_starred, is_trashed, last_opened_at, schema_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 0, 0, ?, 1, ?, ?)`
    ).run(fileId, input.workspaceId, input.folderId, input.type, title, desc, yjsBuf, pageId, now, now, now);

    db.prepare(
      `INSERT INTO pages (id, file_id, name, sort_order, background_color, created_at, updated_at)
       VALUES (?, ?, 'Page 1', 0, ?, ?, ?)`
    ).run(pageId, fileId, input.type === 'whiteboard' ? '#F8F9FB' : '#F2F4F7', now, now);

    upsertSearchEntry(db, {
      entityType: 'file',
      entityId: fileId,
      workspaceId: input.workspaceId,
      title,
      body: `${input.type} ${desc}`
    });
  })();

  return getFileById(db, fileId)!;
}

export function updateFile(db: SqliteDatabase, input: UpdateFileInput): FileRecord {
  const existing = getFileById(db, input.id);
  if (!existing) throw new Error('File not found');

  const title = input.title?.trim() ?? existing.title;
  const description = input.description?.trim() ?? existing.description;
  const isStarred =
    input.isStarred !== undefined ? (input.isStarred ? 1 : 0) : existing.isStarred ? 1 : 0;
  const now = new Date().toISOString();
  const lastOpenedAt = input.markOpened ? now : existing.lastOpenedAt;

  db.transaction(() => {
    db.prepare(
      `UPDATE files SET title = ?, description = ?, is_starred = ?, last_opened_at = ?, updated_at = ? WHERE id = ?`
    ).run(title, description, isStarred, lastOpenedAt, input.markOpened && !input.title && !input.description && input.isStarred === undefined ? existing.updatedAt : now, input.id);

    if (!existing.isTrashed) {
      upsertSearchEntry(db, {
        entityType: 'file',
        entityId: input.id,
        workspaceId: existing.workspaceId,
        title,
        body: `${existing.type} ${description}`
      });
    }
  })();

  return getFileById(db, input.id)!;
}

export function moveFile(db: SqliteDatabase, input: MoveFileInput): FileRecord {
  const existing = getFileById(db, input.id);
  if (!existing || existing.isTrashed) throw new Error('File not found');

  if (input.targetFolderId) {
    const folder = getFolderById(db, input.targetFolderId);
    if (!folder || folder.isTrashed) {
      throw new Error('Destination folder not found');
    }
    if (folder.workspaceId !== existing.workspaceId) {
      throw new Error('Cannot move file to another workspace');
    }
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE files SET folder_id = ?, updated_at = ? WHERE id = ?').run(
    input.targetFolderId,
    now,
    input.id
  );
  return getFileById(db, input.id)!;
}

export function duplicateFile(
  db: SqliteDatabase,
  sourceFileId: string,
  overrideFolderId?: string | null,
  customTitle?: string
): FileRecord {
  const raw = db.prepare('SELECT * FROM files WHERE id = ?').get(sourceFileId) as FileRow | undefined;
  if (!raw) throw new Error('File not found');

  const newFileId = `fil_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const targetFolderId = overrideFolderId !== undefined ? overrideFolderId : raw.folder_id;
  const newTitle = customTitle ?? `${raw.title} (Copy)`;

  db.transaction(() => {
    const pages = db.prepare('SELECT * FROM pages WHERE file_id = ? ORDER BY sort_order ASC').all(raw.id) as Array<{
      id: string;
      name: string;
      sort_order: number;
      background_color: string;
      token_mode_id: string | null;
    }>;

    let firstNewPageId: string | null = null;
    db.prepare(
      `INSERT INTO files
       (id, workspace_id, folder_id, type, title, description, thumbnail_path, yjs_state, yjs_clock, active_page_id, is_starred, is_trashed, last_opened_at, schema_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, ?, ?, ?, ?)`
    ).run(
      newFileId,
      raw.workspace_id,
      targetFolderId,
      raw.type,
      newTitle,
      raw.description,
      raw.thumbnail_path,
      raw.yjs_state,
      raw.yjs_clock,
      now,
      raw.schema_version,
      now,
      now
    );

    const insertPage = db.prepare(
      `INSERT INTO pages (id, file_id, name, sort_order, background_color, token_mode_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const p of pages) {
      const newPageId = `pg_${crypto.randomUUID()}`;
      if (!firstNewPageId) firstNewPageId = newPageId;
      insertPage.run(newPageId, newFileId, p.name, p.sort_order, p.background_color, p.token_mode_id, now, now);
    }
    if (firstNewPageId) {
      db.prepare('UPDATE files SET active_page_id = ? WHERE id = ?').run(firstNewPageId, newFileId);
    }

    upsertSearchEntry(db, {
      entityType: 'file',
      entityId: newFileId,
      workspaceId: raw.workspace_id,
      title: newTitle,
      body: `${raw.type} ${raw.description}`
    });
  })();

  return getFileById(db, newFileId)!;
}

export function trashFile(db: SqliteDatabase, id: string): void {
  const existing = getFileById(db, id);
  if (!existing || existing.isTrashed) return;
  const now = new Date().toISOString();

  db.transaction(() => {
    db.prepare(
      'UPDATE files SET is_trashed = 1, trashed_at = ?, trashed_with_parent_id = NULL, updated_at = ? WHERE id = ?'
    ).run(now, now, id);
    db.prepare('DELETE FROM open_file_tabs WHERE file_id = ?').run(id);
    removeSearchEntry(db, 'file', id);
  })();
}

export function restoreFile(db: SqliteDatabase, id: string): RestoreResult {
  const existing = getFileById(db, id);
  if (!existing || !existing.isTrashed) {
    return { restoredToDrafts: false, targetFolderName: null };
  }

  let targetFolderId = existing.folderId;
  let restoredToDrafts = false;
  let targetFolderName: string | null = null;

  if (targetFolderId) {
    const folder = getFolderById(db, targetFolderId);
    if (!folder || folder.isTrashed) {
      targetFolderId = null;
      restoredToDrafts = true;
    } else {
      targetFolderName = folder.name;
    }
  } else {
    restoredToDrafts = true;
  }

  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare(
      'UPDATE files SET folder_id = ?, is_trashed = 0, trashed_at = NULL, trashed_with_parent_id = NULL, updated_at = ? WHERE id = ?'
    ).run(targetFolderId, now, id);
    upsertSearchEntry(db, {
      entityType: 'file',
      entityId: existing.id,
      workspaceId: existing.workspaceId,
      title: existing.title,
      body: `${existing.type} ${existing.description}`
    });
  })();

  return { restoredToDrafts, targetFolderName };
}

export function deleteFilePermanently(db: SqliteDatabase, id: string): void {
  db.transaction(() => {
    removeSearchEntry(db, 'file', id);
    db.prepare('DELETE FROM files WHERE id = ?').run(id);
  })();
}

export function emptyTrash(
  db: SqliteDatabase,
  workspaceId: string
): { deletedFolders: number; deletedFiles: number } {
  let deletedFolders = 0;
  let deletedFiles = 0;
  db.transaction(() => {
    const trashedFiles = db
      .prepare('SELECT id FROM files WHERE workspace_id = ? AND is_trashed = 1')
      .all(workspaceId) as Array<{ id: string }>;
    for (const f of trashedFiles) {
      removeSearchEntry(db, 'file', f.id);
    }
    deletedFiles = Number(
      db.prepare('DELETE FROM files WHERE workspace_id = ? AND is_trashed = 1').run(workspaceId).changes
    );

    const trashedFolders = db
      .prepare('SELECT id FROM folders WHERE workspace_id = ? AND is_trashed = 1 ORDER BY depth DESC')
      .all(workspaceId) as Array<{ id: string }>;
    for (const fld of trashedFolders) {
      removeSearchEntry(db, 'folder', fld.id);
      deletedFolders += Number(db.prepare('DELETE FROM folders WHERE id = ?').run(fld.id).changes);
    }
  })();
  return { deletedFolders, deletedFiles };
}
