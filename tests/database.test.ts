import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, closeDatabase, type DatabaseContext } from '../electron/main/db/connection';
import { ensureDefaultWorkspace } from '../electron/main/db/repositories/workspaces';
import {
  createFolder,
  createProjectFolder,
  listFolders,
  moveFolder,
  restoreFolder,
  trashFolder
} from '../electron/main/db/repositories/folders';
import {
  createFile,
  listFiles,
  moveFile,
  restoreFile,
  trashFile
} from '../electron/main/db/repositories/files';
import { searchIds } from '../electron/main/db/repositories/search';
import { PROJECT_SUBFOLDERS } from '../src/types/domain';

let ctx: DatabaseContext | null = null;

afterEach(() => {
  closeDatabase(ctx);
  ctx = null;
});

describe('Draftloom SQLite repositories', () => {
  it('creates a blank project by default and 7 subfolders when Full UX process is selected', () => {
    ctx = openDatabase(':memory:');
    const ws = ensureDefaultWorkspace(ctx.db);
    const blank = createProjectFolder(ctx.db, {
      workspaceId: ws.id,
      parentId: null,
      name: 'Blank App',
      color: '#2563EB',
      mode: 'blank'
    });
    expect(blank.root.isProjectRoot).toBe(true);
    expect(blank.subfolders).toHaveLength(0);

    const { root, subfolders } = createProjectFolder(ctx.db, {
      workspaceId: ws.id,
      parentId: null,
      name: 'Client Portal',
      color: '#2563EB',
      mode: 'full_ux'
    });
    expect(root.isProjectRoot).toBe(true);
    expect(root.depth).toBe(1);
    expect(subfolders).toHaveLength(7);
    expect(subfolders.map((s) => s.name)).toEqual(PROJECT_SUBFOLDERS.map((p) => p.name));
    expect(subfolders.every((s) => s.depth === 2 && s.parentId === root.id)).toBe(true);
  });

  it('enforces max folder depth of 10 levels on create and move', () => {
    ctx = openDatabase(':memory:');
    const ws = ensureDefaultWorkspace(ctx.db);

    let parentId: string | null = null;
    for (let i = 1; i <= 10; i++) {
      const fld = createFolder(ctx.db, {
        workspaceId: ws.id,
        parentId,
        name: `Level ${i}`
      });
      expect(fld.depth).toBe(i);
      parentId = fld.id;
    }

    expect(() =>
      createFolder(ctx.db, {
        workspaceId: ws.id,
        parentId,
        name: 'Level 11 (should fail)'
      })
    ).toThrow(/10/);

    const subtreeRoot = createFolder(ctx.db, { workspaceId: ws.id, parentId: null, name: 'SubRoot' });
    createFolder(ctx.db, { workspaceId: ws.id, parentId: subtreeRoot.id, name: 'SubChild' });
    const level9 = listFolders(ctx.db, ws.id).find((f) => f.name === 'Level 9')!;
    expect(() =>
      moveFolder(ctx.db, { id: subtreeRoot.id, targetParentId: level9.id })
    ).toThrow(/10/);
  });

  it('keeps unfiled files in Drafts and restores orphaned trashed files to Drafts', () => {
    ctx = openDatabase(':memory:');
    const ws = ensureDefaultWorkspace(ctx.db);
    const fld = createFolder(ctx.db, { workspaceId: ws.id, parentId: null, name: 'Temp' });
    const file = createFile(ctx.db, {
      workspaceId: ws.id,
      folderId: fld.id,
      type: 'design',
      title: 'Dashboard Wireframe'
    });
    expect(file.folderId).toBe(fld.id);

    // Move to Drafts
    const draft = moveFile(ctx.db, { id: file.id, targetFolderId: null });
    expect(draft.folderId).toBeNull();

    // Put back in folder, trash file, trash folder, then restore file -> falls back to Drafts
    moveFile(ctx.db, { id: file.id, targetFolderId: fld.id });
    trashFile(ctx.db, file.id);
    trashFolder(ctx.db, fld.id);
    const restored = restoreFile(ctx.db, file.id);
    expect(restored.restoredToDrafts).toBe(true);
    expect(listFiles(ctx.db, ws.id)[0].folderId).toBeNull();
  });

  it('cascades soft-delete and restore cleanly and indexes FTS5 search', () => {
    ctx = openDatabase(':memory:');
    const ws = ensureDefaultWorkspace(ctx.db);
    const { root, subfolders } = createProjectFolder(ctx.db, {
      workspaceId: ws.id,
      parentId: null,
      name: 'Travel App',
      mode: 'full_ux'
    });
    const file = createFile(ctx.db, {
      workspaceId: ws.id,
      folderId: subfolders[0].id,
      type: 'whiteboard',
      title: 'Booking Journey Map'
    });

    const hit = searchIds(ctx.db, ws.id, 'Booking');
    expect(hit.fileIds).toContain(file.id);

    trashFolder(ctx.db, root.id);
    expect(listFiles(ctx.db, ws.id).every((f) => f.isTrashed)).toBe(true);
    expect(searchIds(ctx.db, ws.id, 'Booking').fileIds).not.toContain(file.id);

    restoreFolder(ctx.db, root.id);
    expect(listFiles(ctx.db, ws.id).every((f) => !f.isTrashed)).toBe(true);
    expect(searchIds(ctx.db, ws.id, 'Booking').fileIds).toContain(file.id);
  });
});
