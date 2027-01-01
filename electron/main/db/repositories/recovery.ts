import crypto from 'node:crypto';
import type { SqliteDatabase } from '../connection';
import type { RecoverySessionInfo } from '../../../../src/types/domain';

export function startRecoverySession(db: SqliteDatabase, workspaceId: string): string {
  const id = `rec_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO recovery_sessions (id, workspace_id, file_id, started_at, last_heartbeat_at, clean_exit, recovery_yjs_blob)
     VALUES (?, ?, NULL, ?, ?, 0, NULL)`
  ).run(id, workspaceId, now, now);
  return id;
}

export function heartbeatRecoverySession(
  db: SqliteDatabase,
  sessionId: string,
  activeFileId: string | null
): void {
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE recovery_sessions SET file_id = ?, last_heartbeat_at = ? WHERE id = ?'
  ).run(activeFileId, now, sessionId);
}

export function markSessionCleanExit(db: SqliteDatabase, sessionId: string): void {
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE recovery_sessions SET clean_exit = 1, last_heartbeat_at = ? WHERE id = ?'
  ).run(now, sessionId);
}

export function getUncleanSessions(
  db: SqliteDatabase,
  excludeSessionId?: string
): RecoverySessionInfo[] {
  const rows = (
    excludeSessionId
      ? db
          .prepare(
            `SELECT r.id, r.workspace_id, r.file_id, r.started_at, r.last_heartbeat_at, f.title AS file_title
             FROM recovery_sessions r
             LEFT JOIN files f ON f.id = r.file_id AND f.is_trashed = 0
             WHERE r.clean_exit = 0 AND r.id <> ?
             ORDER BY r.last_heartbeat_at DESC
             LIMIT 10`
          )
          .all(excludeSessionId)
      : db
          .prepare(
            `SELECT r.id, r.workspace_id, r.file_id, r.started_at, r.last_heartbeat_at, f.title AS file_title
             FROM recovery_sessions r
             LEFT JOIN files f ON f.id = r.file_id AND f.is_trashed = 0
             WHERE r.clean_exit = 0
             ORDER BY r.last_heartbeat_at DESC
             LIMIT 10`
          )
          .all()
  ) as Array<{
    id: string;
    workspace_id: string;
    file_id: string | null;
    started_at: string;
    last_heartbeat_at: string;
    file_title: string | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    workspaceId: r.workspace_id,
    fileId: r.file_id,
    fileTitle: r.file_title,
    startedAt: r.started_at,
    lastHeartbeatAt: r.last_heartbeat_at
  }));
}

export function dismissRecoverySession(db: SqliteDatabase, sessionId: string): void {
  db.prepare('DELETE FROM recovery_sessions WHERE id = ?').run(sessionId);
}

export function getRecoverySession(
  db: SqliteDatabase,
  sessionId: string
): { id: string; workspace_id: string; file_id: string | null } | null {
  const row = db
    .prepare('SELECT id, workspace_id, file_id FROM recovery_sessions WHERE id = ?')
    .get(sessionId) as { id: string; workspace_id: string; file_id: string | null } | undefined;
  return row ?? null;
}
