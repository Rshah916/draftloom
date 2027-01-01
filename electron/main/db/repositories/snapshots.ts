import crypto from 'node:crypto';
import type { SqliteDatabase } from '../connection';
import { getFileById, getFileYjsState } from './files';

export interface VersionSnapshotMeta {
  id: string;
  workspaceId: string;
  fileId: string;
  label: string;
  note: string;
  snapshotKind: 'auto' | 'manual' | 'pre_ai' | 'pre_restore';
  byteSize: number;
  createdBy: string;
  createdAt: string;
}

export function createSnapshot(
  db: SqliteDatabase,
  input: {
    workspaceId: string;
    fileId: string;
    label: string;
    note?: string;
    snapshotKind: 'auto' | 'manual' | 'pre_ai' | 'pre_restore';
    yjsState: Buffer;
  }
): string {
  const id = `snp_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO version_snapshots
     (id, workspace_id, file_id, label, note, snapshot_kind, yjs_state, byte_size, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'local', ?)`
  ).run(
    id,
    input.workspaceId,
    input.fileId,
    input.label.trim() || 'Named Version',
    input.note?.trim() ?? '',
    input.snapshotKind,
    input.yjsState,
    input.yjsState.byteLength,
    now
  );
  return id;
}

export function createNamedSnapshotFromCurrent(
  db: SqliteDatabase,
  fileId: string,
  label: string,
  note = ''
): VersionSnapshotMeta {
  const file = getFileById(db, fileId);
  if (!file) throw new Error('File not found');
  const buf = getFileYjsState(db, fileId) ?? Buffer.alloc(0);
  const id = createSnapshot(db, {
    workspaceId: file.workspaceId,
    fileId: file.id,
    label,
    note,
    snapshotKind: 'manual',
    yjsState: buf
  });
  return listSnapshots(db, fileId).find((s) => s.id === id)!;
}

export function listSnapshots(db: SqliteDatabase, fileId: string): VersionSnapshotMeta[] {
  const rows = db
    .prepare(
      `SELECT id, workspace_id, file_id, label, note, snapshot_kind, byte_size, created_by, created_at
       FROM version_snapshots
       WHERE file_id = ?
       ORDER BY created_at DESC`
    )
    .all(fileId) as unknown as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    workspaceId: String(r.workspace_id),
    fileId: String(r.file_id),
    label: String(r.label),
    note: String(r.note ?? ''),
    snapshotKind: String(r.snapshot_kind) as VersionSnapshotMeta['snapshotKind'],
    byteSize: Number(r.byte_size),
    createdBy: String(r.created_by),
    createdAt: String(r.created_at)
  }));
}

export function restoreSnapshot(db: SqliteDatabase, fileId: string, snapshotId: string): void {
  const file = getFileById(db, fileId);
  if (!file) throw new Error('File not found');
  const snap = db
    .prepare('SELECT yjs_state, label FROM version_snapshots WHERE id = ? AND file_id = ?')
    .get(snapshotId, fileId) as { yjs_state: Uint8Array; label: string } | undefined;
  if (!snap) throw new Error('Version snapshot not found');

  const currentBuf = getFileYjsState(db, fileId);
  db.transaction(() => {
    if (currentBuf) {
      createSnapshot(db, {
        workspaceId: file.workspaceId,
        fileId,
        label: `Before restoring "${snap.label}"`,
        snapshotKind: 'pre_restore',
        yjsState: currentBuf
      });
    }
    db.prepare('UPDATE files SET yjs_state = ?, yjs_clock = yjs_clock + 1, updated_at = ? WHERE id = ?').run(
      Buffer.from(snap.yjs_state),
      new Date().toISOString(),
      fileId
    );
  })();
}

export function deleteSnapshot(db: SqliteDatabase, snapshotId: string): void {
  db.prepare('DELETE FROM version_snapshots WHERE id = ?').run(snapshotId);
}
