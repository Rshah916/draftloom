import fs from 'node:fs';
import path from 'node:path';
import type { SqliteDatabase } from '../connection';
import { getFileById, getFileYjsState } from './files';
import { createSnapshot } from './snapshots';

export interface SaveDocumentInput {
  fileId: string;
  yjsUpdateBase64: string;
  activePageId: string | null;
  pages: Array<{
    id: string;
    name: string;
    sortOrder: number;
    backgroundColor: string;
    tokenModeId: string | null;
  }>;
  sections: Array<{
    id: string;
    pageId: string;
    name: string;
    color: string;
    x: number;
    y: number;
    width: number;
    height: number;
    isReadyForDev: boolean;
  }>;
  frames: Array<{
    id: string;
    pageId: string;
    sectionId: string | null;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
    isReadyForDev: boolean;
  }>;
  thumbnailDataUrl?: string | null;
}

export function loadDocumentState(db: SqliteDatabase, fileId: string): {
  fileId: string;
  yjsStateBase64: string | null;
  activePageId: string | null;
  yjsClock: number;
} {
  const file = getFileById(db, fileId);
  if (!file) throw new Error('File not found');
  const buf = getFileYjsState(db, fileId);
  return {
    fileId,
    yjsStateBase64: buf ? buf.toString('base64') : null,
    activePageId: file.activePageId,
    yjsClock: file.yjsClock
  };
}

export function saveDocumentState(
  db: SqliteDatabase,
  assetsRoot: string,
  input: SaveDocumentInput
): { savedAt: string; yjsClock: number; thumbnailPath: string | null } {
  const existing = getFileById(db, input.fileId);
  if (!existing) throw new Error('File not found');

  const yjsBuf = Buffer.from(input.yjsUpdateBase64, 'base64');
  const now = new Date().toISOString();
  const nextClock = existing.yjsClock + 1;

  let thumbnailPath: string | null = existing.thumbnailPath;
  if (input.thumbnailDataUrl && input.thumbnailDataUrl.startsWith('data:image/png;base64,')) {
    const thumbsDir = path.join(assetsRoot, 'thumbs');
    fs.mkdirSync(thumbsDir, { recursive: true });
    const base64Data = input.thumbnailDataUrl.replace(/^data:image\/png;base64,/, '');
    const rel = `thumbs/${input.fileId}.png`;
    fs.writeFileSync(path.join(assetsRoot, rel), Buffer.from(base64Data, 'base64'));
    thumbnailPath = rel;
  }

  db.transaction(() => {
    db.prepare(
      `UPDATE files
       SET yjs_state = ?, yjs_clock = ?, active_page_id = ?, thumbnail_path = ?, updated_at = ?
       WHERE id = ?`
    ).run(yjsBuf, nextClock, input.activePageId, thumbnailPath, now, input.fileId);

    // Sync lightweight projections for search, prototyping & insight linking
    db.prepare('DELETE FROM frames_index WHERE file_id = ?').run(input.fileId);
    db.prepare('DELETE FROM sections_index WHERE file_id = ?').run(input.fileId);
    db.prepare('DELETE FROM pages WHERE file_id = ?').run(input.fileId);

    const insPage = db.prepare(
      `INSERT INTO pages (id, file_id, name, sort_order, background_color, token_mode_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const p of input.pages) {
      insPage.run(p.id, input.fileId, p.name, p.sortOrder, p.backgroundColor, p.tokenModeId, now, now);
    }

    const insSec = db.prepare(
      `INSERT INTO sections_index (id, file_id, page_id, name, color, x, y, width, height, is_ready_for_dev, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const validPageIds = new Set(input.pages.map((p) => p.id));
    for (const s of input.sections) {
      if (!validPageIds.has(s.pageId)) continue;
      insSec.run(s.id, input.fileId, s.pageId, s.name, s.color, s.x, s.y, s.width, s.height, s.isReadyForDev ? 1 : 0, now);
    }

    const validSectionIds = new Set(input.sections.map((s) => s.id));
    const insFrame = db.prepare(
      `INSERT INTO frames_index (id, file_id, page_id, section_id, name, x, y, width, height, is_ready_for_dev, thumbnail_path, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`
    );
    for (const f of input.frames) {
      if (!validPageIds.has(f.pageId)) continue;
      const sid = f.sectionId && validSectionIds.has(f.sectionId) ? f.sectionId : null;
      insFrame.run(f.id, input.fileId, f.pageId, sid, f.name, f.x, f.y, f.width, f.height, f.isReadyForDev ? 1 : 0, now);
    }

    // Periodic auto-snapshot every 20 saves for Version History (Phase 8 UI)
    if (nextClock % 20 === 0) {
      createSnapshot(db, {
        workspaceId: existing.workspaceId,
        fileId: existing.id,
        label: `Autosave #${nextClock}`,
        snapshotKind: 'auto',
        yjsState: yjsBuf
      });
    }
  })();

  return { savedAt: now, yjsClock: nextClock, thumbnailPath };
}
