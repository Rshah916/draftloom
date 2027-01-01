import { useEffect, useRef } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  FolderInput,
  FolderPlus,
  GitBranch,
  LayoutGrid,
  Pencil,
  PlayCircle,
  RotateCcw,
  Star,
  Trash2,
  XCircle
} from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useToastStore } from '@/store/toastStore';
import { FOLDER_COLORS } from '@/types/domain';
import { canCreateFolderAtDepth } from '@/lib/folderTree';
import { getDraftloomAPI } from '@/lib/api';

export function ContextMenu() {
  const menu = useUiStore((s) => s.contextMenu);
  const close = useUiStore((s) => s.closeContextMenu);
  const openModal = useUiStore((s) => s.openModal);

  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const folders = useWorkspaceStore((s) => s.folders);
  const files = useWorkspaceStore((s) => s.files);
  const openFileInTab = useWorkspaceStore((s) => s.openFileInTab);
  const updateFile = useWorkspaceStore((s) => s.updateFile);
  const updateFolder = useWorkspaceStore((s) => s.updateFolder);
  const duplicateFile = useWorkspaceStore((s) => s.duplicateFile);
  const duplicateFolder = useWorkspaceStore((s) => s.duplicateFolder);
  const trashFile = useWorkspaceStore((s) => s.trashFile);
  const trashFolder = useWorkspaceStore((s) => s.trashFolder);
  const restoreFile = useWorkspaceStore((s) => s.restoreFile);
  const restoreFolder = useWorkspaceStore((s) => s.restoreFolder);
  const navigate = useWorkspaceStore((s) => s.navigate);
  const toast = useToastStore((s) => s.push);

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu, close]);

  if (!menu) return null;

  const left = Math.min(menu.x, window.innerWidth - 236);
  const top = Math.min(menu.y, window.innerHeight - 360);

  const run = async (fn: () => Promise<unknown> | unknown) => {
    close();
    try {
      await fn();
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Action failed' });
    }
  };

  const renderFileItems = (fileId: string, inTrash: boolean) => {
    const file = files.find((f) => f.id === fileId);
    if (!file) return null;

    if (inTrash) {
      return (
        <>
          <button
            type="button"
            onClick={() =>
              run(async () => {
                const res = await restoreFile(file.id);
                toast({
                  tone: 'success',
                  message: res.restoredToDrafts
                    ? `Restored "${file.title}" to Drafts`
                    : `Restored "${file.title}" to "${res.targetFolderName}"`
                });
              })
            }
            className={itemClass}
          >
            <RotateCcw className="h-3.5 w-3.5 text-emerald-500" />
            <span>Restore</span>
          </button>
          <div className="my-1 border-t border-[var(--dl-border)]" />
          <button
            type="button"
            onClick={() => {
              close();
              openModal({ kind: 'confirm-delete', targetKind: 'file', id: file.id, label: file.title });
            }}
            className={`${itemClass} text-[var(--dl-danger)] hover:bg-[var(--dl-danger-soft)]`}
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>Delete permanently…</span>
          </button>
        </>
      );
    }

    return (
      <>
        <button type="button" onClick={() => run(() => openFileInTab(file.id))} className={itemClass}>
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Open in tab</span>
        </button>
        <div className="my-1 border-t border-[var(--dl-border)]" />
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'rename-file', fileId: file.id });
          }}
          className={itemClass}
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>Rename…</span>
        </button>
        <button
          type="button"
          onClick={() =>
            run(async () => {
              const copy = await duplicateFile(file.id);
              toast({ tone: 'success', message: `Duplicated as "${copy.title}"` });
            })
          }
          className={itemClass}
        >
          <Copy className="h-3.5 w-3.5" />
          <span>Duplicate</span>
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'move-file', fileId: file.id });
          }}
          className={itemClass}
        >
          <FolderInput className="h-3.5 w-3.5" />
          <span>Move to folder…</span>
        </button>
        <button
          type="button"
          onClick={() =>
            run(async () => {
              await updateFile({ id: file.id, isStarred: !file.isStarred });
              toast({ tone: 'info', message: file.isStarred ? 'Removed from Starred' : 'Added to Starred' });
            })
          }
          className={itemClass}
        >
          <Star className={`h-3.5 w-3.5 ${file.isStarred ? 'fill-amber-400 text-amber-400' : ''}`} />
          <span>{file.isStarred ? 'Unstar' : 'Star'}</span>
        </button>
        <button
          type="button"
          onClick={() =>
            run(async () => {
              if (!activeWorkspace) return;
              const res = await getDraftloomAPI().exportBackup({
                scope: 'file',
                workspaceId: activeWorkspace.id,
                targetId: file.id
              });
              if (!res.canceled) {
                toast({ tone: 'success', message: 'Exported .draftloom backup' });
              }
            })
          }
          className={itemClass}
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export backup (.draftloom)</span>
        </button>
        <div className="my-1 border-t border-[var(--dl-border)]" />
        <button
          type="button"
          onClick={() =>
            run(async () => {
              await trashFile(file.id);
              toast({
                tone: 'info',
                message: `Moved "${file.title}" to Trash`,
                actionLabel: 'Undo',
                onAction: () => {
                  restoreFile(file.id).catch(() => {});
                }
              });
            })
          }
          className={`${itemClass} text-[var(--dl-danger)] hover:bg-[var(--dl-danger-soft)]`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete</span>
        </button>
      </>
    );
  };

  const renderFolderItems = (folderId: string, inTrash: boolean) => {
    const folder = folders.find((f) => f.id === folderId);
    if (!folder) return null;

    if (inTrash) {
      return (
        <>
          <button
            type="button"
            onClick={() =>
              run(async () => {
                const res = await restoreFolder(folder.id);
                toast({
                  tone: 'success',
                  message: res.restoredToDrafts
                    ? `Restored "${folder.name}" to top level`
                    : `Restored "${folder.name}"`
                });
              })
            }
            className={itemClass}
          >
            <RotateCcw className="h-3.5 w-3.5 text-emerald-500" />
            <span>Restore folder & contents</span>
          </button>
          <div className="my-1 border-t border-[var(--dl-border)]" />
          <button
            type="button"
            onClick={() => {
              close();
              openModal({ kind: 'confirm-delete', targetKind: 'folder', id: folder.id, label: folder.name });
            }}
            className={`${itemClass} text-[var(--dl-danger)] hover:bg-[var(--dl-danger-soft)]`}
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>Delete permanently…</span>
          </button>
        </>
      );
    }

    return (
      <>
        <button type="button" onClick={() => run(() => navigate('folder', folder.id))} className={itemClass}>
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Open folder</span>
        </button>
        <div className="my-1 border-t border-[var(--dl-border)]" />
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'new-file', fileType: 'design', folderId: folder.id });
          }}
          className={itemClass}
        >
          <LayoutGrid className="h-3.5 w-3.5 text-blue-500" />
          <span>New design file…</span>
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'new-file', fileType: 'whiteboard', folderId: folder.id });
          }}
          className={itemClass}
        >
          <GitBranch className="h-3.5 w-3.5 text-violet-500" />
          <span>New whiteboard…</span>
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'new-file', fileType: 'prototype', folderId: folder.id });
          }}
          className={itemClass}
        >
          <PlayCircle className="h-3.5 w-3.5 text-pink-500" />
          <span>New prototype…</span>
        </button>
        {canCreateFolderAtDepth(folder.depth) && (
          <button
            type="button"
            onClick={() => {
              close();
              openModal({ kind: 'new-folder', parentId: folder.id });
            }}
            className={itemClass}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>New subfolder…</span>
          </button>
        )}
        {canCreateFolderAtDepth(folder.depth) && (
          <button
            type="button"
            onClick={() => {
              close();
              openModal({ kind: 'new-project', parentId: folder.id });
            }}
            className={itemClass}
          >
            <FolderPlus className="h-3.5 w-3.5 text-emerald-500" />
            <span>New project…</span>
          </button>
        )}
        <div className="my-1 border-t border-[var(--dl-border)]" />
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'rename-folder', folderId: folder.id });
          }}
          className={itemClass}
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>Rename…</span>
        </button>
        <button
          type="button"
          onClick={() =>
            run(async () => {
              const copy = await duplicateFolder(folder.id);
              toast({ tone: 'success', message: `Duplicated as "${copy.name}"` });
            })
          }
          className={itemClass}
        >
          <Copy className="h-3.5 w-3.5" />
          <span>Duplicate folder</span>
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'move-folder', folderId: folder.id });
          }}
          className={itemClass}
        >
          <FolderInput className="h-3.5 w-3.5" />
          <span>Move…</span>
        </button>
        <button
          type="button"
          onClick={() =>
            run(async () => {
              await updateFolder({ id: folder.id, isStarred: !folder.isStarred });
              toast({ tone: 'info', message: folder.isStarred ? 'Removed from Starred' : 'Added to Starred' });
            })
          }
          className={itemClass}
        >
          <Star className={`h-3.5 w-3.5 ${folder.isStarred ? 'fill-amber-400 text-amber-400' : ''}`} />
          <span>{folder.isStarred ? 'Unstar' : 'Star'}</span>
        </button>

        {/* Color-code swatches */}
        <div className="px-2.5 py-1.5">
          <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
            Folder color
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FOLDER_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.label}
                aria-label={`Color folder ${c.label}`}
                onClick={() => run(() => updateFolder({ id: folder.id, color: c.hex }))}
                className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${
                  folder.color.toLowerCase() === c.hex.toLowerCase()
                    ? 'ring-2 ring-[var(--dl-text)] ring-offset-1 ring-offset-[var(--dl-bg-elevated)]'
                    : ''
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            run(async () => {
              if (!activeWorkspace) return;
              const res = await getDraftloomAPI().exportBackup({
                scope: 'folder',
                workspaceId: activeWorkspace.id,
                targetId: folder.id
              });
              if (!res.canceled) {
                toast({
                  tone: 'success',
                  message: `Exported ${res.exportedFolders} folder(s), ${res.exportedFiles} file(s)`
                });
              }
            })
          }
          className={itemClass}
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export backup (.draftloom)</span>
        </button>
        <div className="my-1 border-t border-[var(--dl-border)]" />
        <button
          type="button"
          onClick={() =>
            run(async () => {
              await trashFolder(folder.id);
              toast({
                tone: 'info',
                message: `Moved "${folder.name}" to Trash`,
                actionLabel: 'Undo',
                onAction: () => {
                  restoreFolder(folder.id).catch(() => {});
                }
              });
            })
          }
          className={`${itemClass} text-[var(--dl-danger)] hover:bg-[var(--dl-danger-soft)]`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete folder</span>
        </button>
      </>
    );
  };

  const renderEmptyItems = (folderId: string | null) => {
    const parentDepth = folderId ? folders.find((f) => f.id === folderId)?.depth ?? 0 : 0;
    return (
      <>
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'new-file', fileType: 'design', folderId });
          }}
          className={itemClass}
        >
          <LayoutGrid className="h-3.5 w-3.5 text-blue-500" />
          <span>New design file</span>
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'new-file', fileType: 'whiteboard', folderId });
          }}
          className={itemClass}
        >
          <GitBranch className="h-3.5 w-3.5 text-violet-500" />
          <span>New whiteboard</span>
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            openModal({ kind: 'new-file', fileType: 'prototype', folderId });
          }}
          className={itemClass}
        >
          <PlayCircle className="h-3.5 w-3.5 text-pink-500" />
          <span>New prototype</span>
        </button>
        <div className="my-1 border-t border-[var(--dl-border)]" />
        {canCreateFolderAtDepth(parentDepth) && (
          <button
            type="button"
            onClick={() => {
              close();
              openModal({ kind: 'new-folder', parentId: folderId });
            }}
            className={itemClass}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>New folder…</span>
          </button>
        )}
        {canCreateFolderAtDepth(parentDepth) && (
          <button
            type="button"
            onClick={() => {
              close();
              openModal({ kind: 'new-project', parentId: folderId });
            }}
            className={itemClass}
          >
            <FolderPlus className="h-3.5 w-3.5 text-emerald-500" />
            <span>New project…</span>
          </button>
        )}
      </>
    );
  };

  return (
    <div
      ref={ref}
      role="menu"
      style={{ left: Math.max(8, left), top: Math.max(8, top) }}
      className="dl-menu-shadow fixed z-[80] w-56 rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-bg-elevated)] p-1 text-xs text-[var(--dl-text)]"
    >
      {menu.target.kind === 'file' && renderFileItems(menu.target.fileId, menu.target.inTrash)}
      {menu.target.kind === 'folder' && renderFolderItems(menu.target.folderId, menu.target.inTrash)}
      {menu.target.kind === 'empty' && renderEmptyItems(menu.target.folderId)}
    </div>
  );
}

const itemClass =
  'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-[var(--dl-bg-hover)]';
