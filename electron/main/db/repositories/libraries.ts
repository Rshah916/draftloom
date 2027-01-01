import crypto from 'node:crypto';
import type { SqliteDatabase } from '../connection';
import type { SharedLibraryItem } from '../../../../src/types/editor';
import { getFileById } from './files';

interface LibraryRow {
  id: string;
  workspace_id: string;
  source_file_id: string;
  name: string;
  payload_json: string;
  updated_at: string;
  source_title: string;
}

export function listSharedLibraries(db: SqliteDatabase, workspaceId: string): SharedLibraryItem[] {
  const rows = db
    .prepare(
      `SELECT l.id, l.workspace_id, l.source_file_id, l.name, l.payload_json, l.updated_at, f.title AS source_title
       FROM shared_libraries l
       JOIN files f ON f.id = l.source_file_id AND f.is_trashed = 0
       WHERE l.workspace_id = ?
       ORDER BY l.updated_at DESC`
    )
    .all(workspaceId) as unknown as LibraryRow[];

  return rows.map((r) => {
    const parsed = JSON.parse(r.payload_json) as Omit<
      SharedLibraryItem,
      'id' | 'workspaceId' | 'sourceFileId' | 'sourceFileTitle' | 'name' | 'updatedAt'
    >;
    return {
      id: r.id,
      workspaceId: r.workspace_id,
      sourceFileId: r.source_file_id,
      sourceFileTitle: r.source_title,
      name: r.name,
      components: parsed.components ?? [],
      colorStyles: parsed.colorStyles ?? [],
      textStyles: parsed.textStyles ?? [],
      variables: parsed.variables ?? [],
      modes: parsed.modes ?? [],
      updatedAt: r.updated_at
    };
  });
}

export function publishSharedLibrary(
  db: SqliteDatabase,
  input: {
    workspaceId: string;
    sourceFileId: string;
    name: string;
    payload: Omit<
      SharedLibraryItem,
      'id' | 'workspaceId' | 'sourceFileId' | 'sourceFileTitle' | 'name' | 'updatedAt'
    >;
  }
): SharedLibraryItem {
  const file = getFileById(db, input.sourceFileId);
  if (!file) throw new Error('Source file not found');
  const now = new Date().toISOString();
  const payloadJson = JSON.stringify(input.payload);
  const existing = db
    .prepare('SELECT id FROM shared_libraries WHERE source_file_id = ?')
    .get(input.sourceFileId) as { id: string } | undefined;

  const id = existing?.id ?? `lib_${crypto.randomUUID()}`;
  if (existing) {
    db.prepare(
      'UPDATE shared_libraries SET name = ?, payload_json = ?, updated_at = ? WHERE id = ?'
    ).run(input.name.trim(), payloadJson, now, id);
  } else {
    db.prepare(
      `INSERT INTO shared_libraries (id, workspace_id, source_file_id, name, payload_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, input.workspaceId, input.sourceFileId, input.name.trim(), payloadJson, now, now);
  }

  return listSharedLibraries(db, input.workspaceId).find((l) => l.id === id)!;
}

export function removeSharedLibrary(db: SqliteDatabase, libraryId: string): void {
  db.prepare('DELETE FROM shared_libraries WHERE id = ?').run(libraryId);
}
