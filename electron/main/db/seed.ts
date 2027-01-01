import type { SqliteDatabase } from './connection';
import { createFile } from './repositories/files';
import { createProjectFolder } from './repositories/folders';

export function seedInitialWorkspaceData(db: SqliteDatabase, workspaceId: string): void {
  const already = db.prepare("SELECT key FROM app_settings WHERE key = 'seeded_v1'").get();
  if (already) return;

  db.transaction(() => {
    const { root } = createProjectFolder(db, {
      workspaceId,
      parentId: null,
      name: 'Mobile Banking Redesign',
      color: '#2563EB',
      description: 'Sample blank project folder ready for your designs.',
      mode: 'blank'
    });

    createFile(db, {
      workspaceId,
      folderId: root.id,
      type: 'design',
      title: 'Core Flows — iOS & Android',
      description: 'Account overview, transfers, and card controls'
    });
    createFile(db, {
      workspaceId,
      folderId: root.id,
      type: 'whiteboard',
      title: 'User Interviews & Empathy Map',
      description: 'Synthesis board ready for Phase 4 research canvas'
    });
    createFile(db, {
      workspaceId,
      folderId: root.id,
      type: 'prototype',
      title: 'Onboarding Interactive Flow',
      description: 'Clickable prototype walkthrough (Phase 3)'
    });

    // One unfiled draft so Drafts has an immediate real example
    createFile(db, {
      workspaceId,
      folderId: null,
      type: 'design',
      title: 'Quick Exploration Sketch',
      description: 'Unfiled draft — drag into any folder when ready'
    });

    db.prepare(
      "INSERT OR REPLACE INTO app_settings (key, value_json, updated_at) VALUES ('seeded_v1', 'true', ?)"
    ).run(new Date().toISOString());
  })();
}
