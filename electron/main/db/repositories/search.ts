import type { SqliteDatabase } from '../connection';

export function upsertSearchEntry(
  db: SqliteDatabase,
  entry: {
    entityType: 'folder' | 'file';
    entityId: string;
    workspaceId: string;
    title: string;
    body: string;
  }
): void {
  db.prepare('DELETE FROM search_fts WHERE entity_type = ? AND entity_id = ?').run(
    entry.entityType,
    entry.entityId
  );
  db.prepare(
    'INSERT INTO search_fts (entity_type, entity_id, workspace_id, title, body) VALUES (?, ?, ?, ?, ?)'
  ).run(entry.entityType, entry.entityId, entry.workspaceId, entry.title, entry.body);
}

export function removeSearchEntry(
  db: SqliteDatabase,
  entityType: 'folder' | 'file',
  entityId: string
): void {
  db.prepare('DELETE FROM search_fts WHERE entity_type = ? AND entity_id = ?').run(
    entityType,
    entityId
  );
}

function buildPrefixFtsQuery(raw: string): string | null {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/["*^():]/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

export function searchIds(
  db: SqliteDatabase,
  workspaceId: string,
  rawQuery: string
): { folderIds: string[]; fileIds: string[] } {
  const trimmed = rawQuery.trim();
  if (!trimmed) return { folderIds: [], fileIds: [] };

  const folderIds = new Set<string>();
  const fileIds = new Set<string>();

  const ftsQuery = buildPrefixFtsQuery(trimmed);
  if (ftsQuery) {
    try {
      const rows = db
        .prepare(
          `SELECT entity_type, entity_id FROM search_fts
           WHERE workspace_id = ? AND search_fts MATCH ?
           LIMIT 100`
        )
        .all(workspaceId, ftsQuery) as Array<{ entity_type: string; entity_id: string }>;
      for (const r of rows) {
        if (r.entity_type === 'folder') folderIds.add(r.entity_id);
        else if (r.entity_type === 'file') fileIds.add(r.entity_id);
      }
    } catch {
      // Fall back to LIKE below
    }
  }

  // Substring fallback so mid-word searches work seamlessly
  const like = `%${trimmed.replace(/[%_\\]/g, '\\$&')}%`;
  const likeFolders = db
    .prepare(
      `SELECT id FROM folders WHERE workspace_id = ? AND is_trashed = 0 AND (name LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') LIMIT 100`
    )
    .all(workspaceId, like, like) as Array<{ id: string }>;
  for (const r of likeFolders) folderIds.add(r.id);

  const likeFiles = db
    .prepare(
      `SELECT id FROM files WHERE workspace_id = ? AND is_trashed = 0 AND (title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') LIMIT 100`
    )
    .all(workspaceId, like, like) as Array<{ id: string }>;
  for (const r of likeFiles) fileIds.add(r.id);

  return { folderIds: Array.from(folderIds), fileIds: Array.from(fileIds) };
}
