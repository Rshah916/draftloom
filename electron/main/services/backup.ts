import crypto from 'node:crypto';
import fs from 'node:fs';
import JSZip from 'jszip';
import { z } from 'zod';
import type { SqliteDatabase } from '../db/connection';
import {
  FileTypeSchema,
  MAX_FOLDER_DEPTH,
  SystemFolderRoleSchema
} from '../../../src/types/domain';
import { getFileById, getFileYjsState } from '../db/repositories/files';
import { getFolderById, listFolders } from '../db/repositories/folders';
import { upsertSearchEntry } from '../db/repositories/search';

const BackupFolderSchema = z.object({
  id: z.string().min(1),
  parentId: z.string().nullable(),
  name: z.string().min(1).max(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  depth: z.number().int().min(1).max(MAX_FOLDER_DEPTH),
  isProjectRoot: z.boolean(),
  systemRole: SystemFolderRoleSchema.nullable(),
  description: z.string(),
  isStarred: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const BackupFileSchema = z.object({
  id: z.string().min(1),
  folderId: z.string().nullable(),
  type: FileTypeSchema,
  title: z.string().min(1).max(160),
  description: z.string(),
  isStarred: z.boolean(),
  yjsStateBase64: z.string().nullable(),
  yjsClock: z.number().int().min(0),
  schemaVersion: z.number().int().min(1),
  pages: z.array(
    z.object({
      name: z.string(),
      sortOrder: z.number().int(),
      backgroundColor: z.string(),
      tokenModeId: z.string().nullable()
    })
  ),
  createdAt: z.string(),
  updatedAt: z.string()
});

const BackupManifestSchema = z.object({
  format: z.literal('draftloom-backup'),
  formatVersion: z.literal(1),
  scope: z.enum(['workspace', 'folder', 'file']),
  exportedAt: z.string(),
  appVersion: z.string(),
  folders: z.array(BackupFolderSchema),
  files: z.array(BackupFileSchema)
});

type BackupManifest = z.infer<typeof BackupManifestSchema>;

function collectSubtreeIds(db: SqliteDatabase, rootFolderId: string): string[] {
  const all = listFolders(db, getFolderById(db, rootFolderId)!.workspaceId).filter((f) => !f.isTrashed);
  const children = new Map<string, string[]>();
  for (const f of all) {
    if (!f.parentId) continue;
    const list = children.get(f.parentId) ?? [];
    list.push(f.id);
    children.set(f.parentId, list);
  }
  const result: string[] = [];
  const queue = [rootFolderId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    result.push(curr);
    for (const k of children.get(curr) ?? []) queue.push(k);
  }
  return result;
}

export async function exportBackupToFile(
  db: SqliteDatabase,
  options: {
    scope: 'workspace' | 'folder' | 'file';
    workspaceId: string;
    targetId?: string;
    destPath: string;
    appVersion: string;
  }
): Promise<{ exportedFolders: number; exportedFiles: number }> {
  let folderIds: string[] = [];
  let fileIds: string[] = [];

  if (options.scope === 'workspace') {
    const folders = db
      .prepare('SELECT id FROM folders WHERE workspace_id = ? AND is_trashed = 0 ORDER BY depth ASC, sort_order ASC')
      .all(options.workspaceId) as Array<{ id: string }>;
    folderIds = folders.map((f) => f.id);
    const files = db
      .prepare('SELECT id FROM files WHERE workspace_id = ? AND is_trashed = 0')
      .all(options.workspaceId) as Array<{ id: string }>;
    fileIds = files.map((f) => f.id);
  } else if (options.scope === 'folder') {
    if (!options.targetId) throw new Error('Folder ID required for folder backup');
    const folder = getFolderById(db, options.targetId);
    if (!folder || folder.isTrashed) throw new Error('Folder not found');
    folderIds = collectSubtreeIds(db, folder.id);
    const stmt = db.prepare('SELECT id FROM files WHERE folder_id = ? AND is_trashed = 0');
    for (const fid of folderIds) {
      const files = stmt.all(fid) as Array<{ id: string }>;
      for (const f of files) fileIds.push(f.id);
    }
  } else {
    if (!options.targetId) throw new Error('File ID required for file backup');
    const file = getFileById(db, options.targetId);
    if (!file || file.isTrashed) throw new Error('File not found');
    fileIds = [file.id];
  }

  const folderIdSet = new Set(folderIds);
  const manifestFolders: BackupManifest['folders'] = [];
  for (const id of folderIds) {
    const f = getFolderById(db, id);
    if (!f) continue;
    manifestFolders.push({
      id: f.id,
      parentId: f.parentId && folderIdSet.has(f.parentId) ? f.parentId : null,
      name: f.name,
      color: f.color,
      depth: f.depth,
      isProjectRoot: f.isProjectRoot,
      systemRole: f.systemRole,
      description: f.description,
      isStarred: f.isStarred,
      sortOrder: f.sortOrder,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt
    });
  }

  const manifestFiles: BackupManifest['files'] = [];
  const pagesStmt = db.prepare(
    'SELECT name, sort_order, background_color, token_mode_id FROM pages WHERE file_id = ? ORDER BY sort_order ASC'
  );
  for (const id of fileIds) {
    const file = getFileById(db, id);
    if (!file) continue;
    const yjsBuf = getFileYjsState(db, id);
    const pages = pagesStmt.all(id) as Array<{
      name: string;
      sort_order: number;
      background_color: string;
      token_mode_id: string | null;
    }>;
    manifestFiles.push({
      id: file.id,
      folderId: file.folderId && folderIdSet.has(file.folderId) ? file.folderId : null,
      type: file.type,
      title: file.title,
      description: file.description,
      isStarred: file.isStarred,
      yjsStateBase64: yjsBuf ? yjsBuf.toString('base64') : null,
      yjsClock: file.yjsClock,
      schemaVersion: file.schemaVersion,
      pages: pages.map((p) => ({
        name: p.name,
        sortOrder: p.sort_order,
        backgroundColor: p.background_color,
        tokenModeId: p.token_mode_id
      })),
      createdAt: file.createdAt,
      updatedAt: file.updatedAt
    });
  }

  const manifest: BackupManifest = {
    format: 'draftloom-backup',
    formatVersion: 1,
    scope: options.scope,
    exportedAt: new Date().toISOString(),
    appVersion: options.appVersion,
    folders: manifestFolders,
    files: manifestFiles
  };

  const zip = new JSZip();
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(options.destPath, buffer);

  return { exportedFolders: manifestFolders.length, exportedFiles: manifestFiles.length };
}

export async function importBackupFromFile(
  db: SqliteDatabase,
  options: {
    srcPath: string;
    workspaceId: string;
    targetFolderId: string | null;
  }
): Promise<{ importedFolders: number; importedFiles: number }> {
  const bytes = fs.readFileSync(options.srcPath);
  const zip = await JSZip.loadAsync(bytes);
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) {
    throw new Error('Invalid .draftloom backup: missing manifest.json');
  }
  const rawJson = await manifestFile.async('string');
  const parsed = BackupManifestSchema.parse(JSON.parse(rawJson));

  let baseDepth = 0;
  if (options.targetFolderId) {
    const target = getFolderById(db, options.targetFolderId);
    if (!target || target.isTrashed || target.workspaceId !== options.workspaceId) {
      throw new Error('Target folder unavailable');
    }
    baseDepth = target.depth;
  }

  // Remap folder & file IDs cleanly so imports never collide with existing data
  const folderIdMap = new Map<string, string>();
  const depthByOldId = new Map<string, number>();

  // Compute relative depth starting from roots (parentId === null)
  const childrenByOldParent = new Map<string | null, BackupManifest['folders']>();
  for (const f of parsed.folders) {
    const key = f.parentId;
    const list = childrenByOldParent.get(key) ?? [];
    list.push(f);
    childrenByOldParent.set(key, list);
  }

  const orderedFolders: Array<{ folder: BackupManifest['folders'][number]; newDepth: number }> = [];
  const walk = (oldParentId: string | null, parentNewDepth: number): void => {
    for (const f of childrenByOldParent.get(oldParentId) ?? []) {
      const newDepth = parentNewDepth + 1;
      if (newDepth > MAX_FOLDER_DEPTH) {
        throw new Error(
          `Cannot import here: nested folders would exceed maximum depth of ${MAX_FOLDER_DEPTH} levels.`
        );
      }
      folderIdMap.set(f.id, `fld_${crypto.randomUUID()}`);
      depthByOldId.set(f.id, newDepth);
      orderedFolders.push({ folder: f, newDepth });
      walk(f.id, newDepth);
    }
  };
  walk(null, baseDepth);

  const now = new Date().toISOString();
  db.transaction(() => {
    const insertFolder = db.prepare(
      `INSERT INTO folders
       (id, workspace_id, parent_id, name, color, depth, is_project_root, system_role, description, is_starred, sort_order, is_trashed, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    );
    for (const { folder, newDepth } of orderedFolders) {
      const newId = folderIdMap.get(folder.id)!;
      const newParentId = folder.parentId ? folderIdMap.get(folder.parentId) ?? options.targetFolderId : options.targetFolderId;
      insertFolder.run(
        newId,
        options.workspaceId,
        newParentId,
        folder.name,
        folder.color,
        newDepth,
        folder.isProjectRoot ? 1 : 0,
        folder.systemRole,
        folder.description,
        folder.isStarred ? 1 : 0,
        folder.sortOrder,
        folder.createdAt,
        now
      );
      upsertSearchEntry(db, {
        entityType: 'folder',
        entityId: newId,
        workspaceId: options.workspaceId,
        title: folder.name,
        body: folder.description
      });
    }

    const insertFile = db.prepare(
      `INSERT INTO files
       (id, workspace_id, folder_id, type, title, description, yjs_state, yjs_clock, active_page_id, is_starred, is_trashed, last_opened_at, schema_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
    );
    const insertPage = db.prepare(
      `INSERT INTO pages (id, file_id, name, sort_order, background_color, token_mode_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const file of parsed.files) {
      const newFileId = `fil_${crypto.randomUUID()}`;
      const newFolderId = file.folderId
        ? folderIdMap.get(file.folderId) ?? options.targetFolderId
        : options.targetFolderId;
      const yjsBuf = file.yjsStateBase64 ? Buffer.from(file.yjsStateBase64, 'base64') : null;
      const pageIds: string[] = [];

      const pagesToInsert =
        file.pages.length > 0
          ? file.pages
          : [{ name: 'Page 1', sortOrder: 0, backgroundColor: '#1E2028', tokenModeId: null }];

      for (let i = 0; i < pagesToInsert.length; i++) {
        pageIds.push(`pg_${crypto.randomUUID()}`);
      }

      insertFile.run(
        newFileId,
        options.workspaceId,
        newFolderId,
        file.type,
        file.title,
        file.description,
        yjsBuf,
        file.yjsClock,
        pageIds[0],
        file.isStarred ? 1 : 0,
        now,
        file.schemaVersion,
        file.createdAt,
        now
      );
      pagesToInsert.forEach((p, idx) => {
        insertPage.run(pageIds[idx], newFileId, p.name, p.sortOrder, p.backgroundColor, p.tokenModeId, now, now);
      });
      upsertSearchEntry(db, {
        entityType: 'file',
        entityId: newFileId,
        workspaceId: options.workspaceId,
        title: file.title,
        body: `${file.type} ${file.description}`
      });
    }
  })();

  return { importedFolders: orderedFolders.length, importedFiles: parsed.files.length };
}
