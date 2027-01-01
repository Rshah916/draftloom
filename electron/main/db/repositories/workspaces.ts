import crypto from 'node:crypto';
import type { SqliteDatabase } from '../connection';
import type { Workspace } from '../../../../src/types/domain';

interface WorkspaceRow {
  id: string;
  name: string;
  description: string;
  icon_color: string;
  is_personal: number;
  cloud_team_id: string | null;
  created_at: string;
  updated_at: string;
}

function mapWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    iconColor: row.icon_color,
    isPersonal: row.is_personal === 1,
    cloudTeamId: row.cloud_team_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function listWorkspaces(db: SqliteDatabase): Workspace[] {
  const rows = db
    .prepare('SELECT * FROM workspaces ORDER BY is_personal DESC, created_at ASC')
    .all() as unknown as WorkspaceRow[];
  return rows.map(mapWorkspace);
}

export function getWorkspaceById(db: SqliteDatabase, id: string): Workspace | null {
  const row = db.prepare('SELECT * FROM workspaces WHERE id = ?').get(id) as WorkspaceRow | undefined;
  return row ? mapWorkspace(row) : null;
}

export function ensureDefaultWorkspace(db: SqliteDatabase): Workspace {
  const existing = listWorkspaces(db);
  if (existing.length > 0) return existing[0];
  return createWorkspace(db, {
    name: 'Personal Workspace',
    description: 'Local offline-first design workspace',
    iconColor: '#2563EB',
    isPersonal: true
  });
}

export function createWorkspace(
  db: SqliteDatabase,
  input: { name: string; description?: string; iconColor?: string; isPersonal?: boolean }
): Workspace {
  const id = `ws_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO workspaces (id, name, description, icon_color, is_personal, cloud_team_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`
  ).run(
    id,
    input.name.trim(),
    input.description?.trim() ?? '',
    input.iconColor ?? '#2563EB',
    input.isPersonal ? 1 : 0,
    now,
    now
  );
  return getWorkspaceById(db, id)!;
}

export function renameWorkspace(db: SqliteDatabase, id: string, name: string): Workspace {
  const now = new Date().toISOString();
  const res = db
    .prepare('UPDATE workspaces SET name = ?, updated_at = ? WHERE id = ?')
    .run(name.trim(), now, id);
  if (Number(res.changes) === 0) {
    throw new Error('Workspace not found');
  }
  return getWorkspaceById(db, id)!;
}
