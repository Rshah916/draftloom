import { useEffect, useState, type FormEvent } from 'react';
import { Folder, AlertTriangle, X } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useToastStore } from '@/store/toastStore';
import {
  FILE_TYPE_META,
  FOLDER_COLORS,
  MAX_FOLDER_DEPTH,
  PROJECT_SUBFOLDERS
} from '@/types/domain';
import { buildFolderTree, canMoveFolderToParent, type FolderTreeNode } from '@/lib/folderTree';
import { getDraftloomAPI } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dl-menu-shadow w-full max-w-md rounded-xl border border-[var(--dl-border-strong)] bg-[var(--dl-bg-elevated)] text-[var(--dl-text)]">
        <div className="flex items-center justify-between border-b border-[var(--dl-border)] px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function Modals() {
  const modal = useUiStore((s) => s.modal);
  const closeModal = useUiStore((s) => s.closeModal);
  const recoverySessions = useUiStore((s) => s.recoverySessions);
  const dismissRecovery = useUiStore((s) => s.dismissRecovery);
  const setRecoverySessions = useUiStore((s) => s.setRecoverySessions);

  const folders = useWorkspaceStore((s) => s.folders);
  const files = useWorkspaceStore((s) => s.files);
  const createFolder = useWorkspaceStore((s) => s.createFolder);
  const createProjectFolder = useWorkspaceStore((s) => s.createProjectFolder);
  const updateFolder = useWorkspaceStore((s) => s.updateFolder);
  const moveFolder = useWorkspaceStore((s) => s.moveFolder);
  const deleteFolderPermanently = useWorkspaceStore((s) => s.deleteFolderPermanently);
  const createFile = useWorkspaceStore((s) => s.createFile);
  const updateFile = useWorkspaceStore((s) => s.updateFile);
  const moveFile = useWorkspaceStore((s) => s.moveFile);
  const deleteFilePermanently = useWorkspaceStore((s) => s.deleteFilePermanently);
  const emptyTrash = useWorkspaceStore((s) => s.emptyTrash);
  const openFileInTab = useWorkspaceStore((s) => s.openFileInTab);
  const createWorkspace = useWorkspaceStore((s) => s.createWorkspace);
  const refreshWorkspaceData = useWorkspaceStore((s) => s.refreshWorkspaceData);

  const toast = useToastStore((s) => s.push);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[1].hex);
  const [projectMode, setProjectMode] = useState<'blank' | 'full_ux'>('blank');
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBusy(false);
    if (modal.kind === 'new-folder') {
      setName('');
      setDescription('');
      setColor(FOLDER_COLORS[0].hex);
    } else if (modal.kind === 'new-project') {
      setName('');
      setDescription('');
      setColor(FOLDER_COLORS[1].hex);
      setProjectMode('blank');
    } else if (modal.kind === 'new-file') {
      setName(modal.fileType === 'design' ? 'Untitled Design' : modal.fileType === 'whiteboard' ? 'Untitled Board' : 'Untitled Prototype');
      setDescription('');
    } else if (modal.kind === 'rename-folder') {
      const f = folders.find((x) => x.id === modal.folderId);
      setName(f?.name ?? '');
      setColor(f?.color ?? FOLDER_COLORS[0].hex);
      setDescription(f?.description ?? '');
    } else if (modal.kind === 'rename-file') {
      const f = files.find((x) => x.id === modal.fileId);
      setName(f?.title ?? '');
      setDescription(f?.description ?? '');
    } else if (modal.kind === 'move-file') {
      const f = files.find((x) => x.id === modal.fileId);
      setSelectedTargetId(f?.folderId ?? null);
    } else if (modal.kind === 'move-folder') {
      const f = folders.find((x) => x.id === modal.folderId);
      setSelectedTargetId(f?.parentId ?? null);
    } else if (modal.kind === 'new-workspace') {
      setName('');
      setColor(FOLDER_COLORS[3].hex);
    }
  }, [modal, folders, files]);

  // Show crash recovery dialog before regular modals if unclean exit occurred
  if (recoverySessions.length > 0 && modal.kind === 'none') {
    const latest = recoverySessions[0];
    return (
      <ModalShell
        title="Recover previous session?"
        onClose={() => dismissRecovery(latest.id)}
      >
        <div className="space-y-3 text-xs text-[var(--dl-text-secondary)]">
          <div className="flex items-start gap-2.5 rounded-lg bg-amber-500/10 p-3 text-amber-500">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">
              Draftloom did not close cleanly last time (last heartbeat{' '}
              <strong className="font-semibold">{formatDateTime(latest.lastHeartbeatAt)}</strong>).
              Local SQLite data is intact.
              {latest.fileTitle ? ` Reopen "${latest.fileTitle}"?` : ''}
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={async () => {
                await dismissRecovery(latest.id);
              }}
              className={secondaryBtn}
            >
              Dismiss
            </button>
            {latest.fileId && (
              <button
                type="button"
                onClick={async () => {
                  const file = await getDraftloomAPI().restoreRecoverySession(latest.id);
                  setRecoverySessions(recoverySessions.filter((r) => r.id !== latest.id));
                  if (file) {
                    await refreshWorkspaceData();
                    await openFileInTab(file.id);
                    toast({ tone: 'success', message: `Reopened "${file.title}"` });
                  }
                }}
                className={primaryBtn}
              >
                Reopen file
              </button>
            )}
          </div>
        </div>
      </ModalShell>
    );
  }

  if (modal.kind === 'none') return null;

  const submit = async (e: FormEvent, action: () => Promise<void>) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await action();
      closeModal();
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Operation failed' });
      setBusy(false);
    }
  };

  if (modal.kind === 'new-folder') {
    const parent = modal.parentId ? folders.find((f) => f.id === modal.parentId) : null;
    const nextDepth = (parent?.depth ?? 0) + 1;
    return (
      <ModalShell title="New folder" onClose={closeModal}>
        <form
          className="space-y-3"
          onSubmit={(e) =>
            submit(e, async () => {
              const fld = await createFolder({
                parentId: modal.parentId,
                name: name.trim(),
                color,
                description
              });
              toast({ tone: 'success', message: `Created folder "${fld.name}"` });
            })
          }
        >
          <div className="text-[11px] text-[var(--dl-text-muted)]">
            {parent ? `Inside "${parent.name}"` : 'At workspace top level'} • Depth level{' '}
            <span className="font-semibold text-[var(--dl-text)]">
              {nextDepth} / {MAX_FOLDER_DEPTH}
            </span>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--dl-text-secondary)]">Name</span>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Q1 Experiments"
              className={inputClass}
            />
          </label>
          <ColorPickerRow value={color} onChange={setColor} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className={secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={!name.trim() || busy} className={primaryBtn}>
              Create folder
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (modal.kind === 'new-project') {
    const parent = modal.parentId ? folders.find((f) => f.id === modal.parentId) : null;
    const canFullUx = (parent?.depth ?? 0) + 2 <= MAX_FOLDER_DEPTH;
    return (
      <ModalShell title="New project" onClose={closeModal}>
        <form
          className="space-y-4"
          onSubmit={(e) =>
            submit(e, async () => {
              const chosenMode = canFullUx ? projectMode : 'blank';
              const res = await createProjectFolder({
                parentId: modal.parentId,
                name: name.trim(),
                color,
                description,
                mode: chosenMode
              });
              toast({
                tone: 'success',
                message:
                  chosenMode === 'full_ux'
                    ? `Created "${res.root.name}" with 7 UX subfolders`
                    : `Created project "${res.root.name}"`
              });
            })
          }
        >
          <label className="block">
            <span className="dl-t-xs mb-1.5 block font-medium text-[var(--dl-text-secondary)]">
              Project name
            </span>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Checkout Redesign"
              className={inputClass}
            />
          </label>

          <div className="space-y-2">
            <span className="dl-t-xs block font-medium text-[var(--dl-text-secondary)]">
              Structure
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setProjectMode('blank')}
                className={`dl-r border p-3 text-left transition-colors ${
                  projectMode === 'blank'
                    ? 'border-[var(--dl-accent)] bg-[var(--dl-accent-soft)]'
                    : 'border-[var(--dl-border)] bg-[var(--dl-bg-input)] hover:border-[var(--dl-border-strong)]'
                }`}
              >
                <div className="dl-t-sm font-semibold text-[var(--dl-text)]">Blank</div>
                <div className="dl-t-xs mt-1 text-[var(--dl-text-muted)]">
                  One clean folder (default)
                </div>
              </button>
              <button
                type="button"
                disabled={!canFullUx}
                onClick={() => setProjectMode('full_ux')}
                className={`dl-r border p-3 text-left transition-colors disabled:opacity-40 ${
                  projectMode === 'full_ux' && canFullUx
                    ? 'border-[var(--dl-accent)] bg-[var(--dl-accent-soft)]'
                    : 'border-[var(--dl-border)] bg-[var(--dl-bg-input)] hover:border-[var(--dl-border-strong)]'
                }`}
              >
                <div className="dl-t-sm font-semibold text-[var(--dl-text)]">Full UX process</div>
                <div className="dl-t-xs mt-1 text-[var(--dl-text-muted)]">
                  Adds 7 workflow subfolders
                </div>
              </button>
            </div>
            {projectMode === 'full_ux' && canFullUx && (
              <div className="dl-r flex flex-wrap gap-1.5 bg-[var(--dl-bg-input)] p-2">
                {PROJECT_SUBFOLDERS.map((sub) => (
                  <span
                    key={sub.role}
                    className="dl-r-sm dl-t-xs inline-flex items-center gap-1.5 bg-[var(--dl-bg-surface)] px-2 py-0.5 text-[var(--dl-text)]"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: sub.color }} />
                    {sub.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <ColorPickerRow value={color} onChange={setColor} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className={secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={!name.trim() || busy} className={primaryBtn}>
              Create project
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (modal.kind === 'new-file') {
    const meta = FILE_TYPE_META[modal.fileType];
    const folder = modal.folderId ? folders.find((f) => f.id === modal.folderId) : null;
    return (
      <ModalShell title={`New ${meta.label.toLowerCase()}`} onClose={closeModal}>
        <form
          className="space-y-3"
          onSubmit={(e) =>
            submit(e, async () => {
              const file = await createFile({
                folderId: modal.folderId,
                type: modal.fileType,
                title: name.trim(),
                description
              });
              await openFileInTab(file.id);
              toast({ tone: 'success', message: `Created "${file.title}"` });
            })
          }
        >
          <div className="text-[11px] text-[var(--dl-text-muted)]">
            Destination:{' '}
            <span className="font-semibold text-[var(--dl-text)]">
              {folder ? folder.name : 'Drafts (unfiled)'}
            </span>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--dl-text-secondary)]">File name</span>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--dl-text-secondary)]">
              Description (optional)
            </span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary for search & handoff"
              className={inputClass}
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className={secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={!name.trim() || busy} className={primaryBtn}>
              Create & open
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (modal.kind === 'rename-folder') {
    return (
      <ModalShell title="Edit folder" onClose={closeModal}>
        <form
          className="space-y-3"
          onSubmit={(e) =>
            submit(e, async () => {
              await updateFolder({ id: modal.folderId, name: name.trim(), color, description });
              toast({ tone: 'success', message: 'Folder updated' });
            })
          }
        >
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--dl-text-secondary)]">Name</span>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              className={inputClass}
            />
          </label>
          <ColorPickerRow value={color} onChange={setColor} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className={secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={!name.trim() || busy} className={primaryBtn}>
              Save
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (modal.kind === 'rename-file') {
    return (
      <ModalShell title="Rename file" onClose={closeModal}>
        <form
          className="space-y-3"
          onSubmit={(e) =>
            submit(e, async () => {
              await updateFile({ id: modal.fileId, title: name.trim(), description });
              toast({ tone: 'success', message: 'File renamed' });
            })
          }
        >
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--dl-text-secondary)]">Title</span>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--dl-text-secondary)]">Description</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className={secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={!name.trim() || busy} className={primaryBtn}>
              Save
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (modal.kind === 'move-file' || modal.kind === 'move-folder') {
    const isFolderMove = modal.kind === 'move-folder';
    const tree = buildFolderTree(folders, false);

    const renderPickerNode = (node: FolderTreeNode, level = 0): React.ReactNode => {
      const check = isFolderMove
        ? canMoveFolderToParent(folders, modal.folderId, node.folder.id)
        : { allowed: true, reason: undefined };
      const selected = selectedTargetId === node.folder.id;
      return (
        <div key={node.folder.id}>
          <button
            type="button"
            disabled={!check.allowed}
            onClick={() => setSelectedTargetId(node.folder.id)}
            style={{ paddingLeft: `${10 + level * 14}px` }}
            title={check.reason}
            className={`flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left text-xs transition-colors ${
              !check.allowed
                ? 'cursor-not-allowed opacity-40'
                : selected
                  ? 'bg-[var(--dl-accent-soft)] font-medium text-[var(--dl-accent)] ring-1 ring-[var(--dl-accent)]'
                  : 'text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
            }`}
          >
            <Folder className="h-3.5 w-3.5 shrink-0" style={{ color: node.folder.color }} />
            <span className="truncate flex-1">{node.folder.name}</span>
            <span className="text-[10px] text-[var(--dl-text-muted)]">L{node.folder.depth}</span>
          </button>
          {node.children.map((c) => renderPickerNode(c, level + 1))}
        </div>
      );
    };

    return (
      <ModalShell
        title={isFolderMove ? 'Move folder' : 'Move file'}
        onClose={closeModal}
      >
        <form
          className="space-y-3"
          onSubmit={(e) =>
            submit(e, async () => {
              if (isFolderMove) {
                await moveFolder(modal.folderId, selectedTargetId);
                toast({ tone: 'success', message: 'Folder moved' });
              } else {
                await moveFile(modal.fileId, selectedTargetId);
                toast({
                  tone: 'success',
                  message: selectedTargetId ? 'File moved' : 'Moved file to Drafts'
                });
              }
            })
          }
        >
          <div className="max-h-64 overflow-y-auto rounded-lg border border-[var(--dl-border)] bg-[var(--dl-bg-input)] p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => setSelectedTargetId(null)}
              className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                selectedTargetId === null
                  ? 'bg-[var(--dl-accent-soft)] font-medium text-[var(--dl-accent)] ring-1 ring-[var(--dl-accent)]'
                  : 'text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
              }`}
            >
              <span>{isFolderMove ? 'Workspace top level (depth 1)' : 'Drafts (no folder)'}</span>
            </button>
            {tree.map((n) => renderPickerNode(n))}
          </div>
          <p className="text-[11px] text-[var(--dl-text-muted)]">
            Folders can nest up to {MAX_FOLDER_DEPTH} levels. Invalid or cyclic destinations are disabled.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={closeModal} className={secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={busy} className={primaryBtn}>
              Move here
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (modal.kind === 'new-workspace') {
    return (
      <ModalShell title="New workspace" onClose={closeModal}>
        <form
          className="space-y-3"
          onSubmit={(e) =>
            submit(e, async () => {
              const ws = await createWorkspace(name.trim(), color);
              toast({ tone: 'success', message: `Switched to "${ws.name}"` });
            })
          }
        >
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--dl-text-secondary)]">
              Workspace / team name
            </span>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Product Design Team"
              className={inputClass}
            />
          </label>
          <ColorPickerRow value={color} onChange={setColor} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className={secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={!name.trim() || busy} className={primaryBtn}>
              Create workspace
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (modal.kind === 'confirm-delete') {
    const isEmptyTrash = modal.targetKind === 'empty-trash';
    return (
      <ModalShell
        title={isEmptyTrash ? 'Empty Trash?' : 'Delete permanently?'}
        onClose={closeModal}
      >
        <form
          className="space-y-4"
          onSubmit={(e) =>
            submit(e, async () => {
              if (modal.targetKind === 'file' && modal.id) {
                await deleteFilePermanently(modal.id);
                toast({ tone: 'info', message: `Permanently deleted "${modal.label}"` });
              } else if (modal.targetKind === 'folder' && modal.id) {
                await deleteFolderPermanently(modal.id);
                toast({ tone: 'info', message: `Permanently deleted "${modal.label}"` });
              } else if (isEmptyTrash) {
                const res = await emptyTrash();
                toast({
                  tone: 'info',
                  message: `Emptied Trash (${res.deletedFolders} folder(s), ${res.deletedFiles} file(s))`
                });
              }
            })
          }
        >
          <p className="text-xs leading-relaxed text-[var(--dl-text-secondary)]">
            {isEmptyTrash ? (
              'All folders and files currently in Trash will be permanently removed from local SQLite storage. This cannot be undone.'
            ) : (
              <>
                <strong className="text-[var(--dl-text)]">"{modal.label}"</strong>
                {modal.targetKind === 'folder' ? ' and all of its contents' : ''} will be permanently removed. This cannot be undone.
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={closeModal} className={secondaryBtn}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[var(--dl-danger)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {isEmptyTrash ? 'Empty Trash' : 'Delete permanently'}
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  return null;
}

function ColorPickerRow({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-[var(--dl-text-secondary)]">Color</span>
      <div className="flex flex-wrap gap-2">
        {FOLDER_COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            title={c.label}
            aria-label={c.label}
            onClick={() => onChange(c.hex)}
            className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${
              value.toLowerCase() === c.hex.toLowerCase()
                ? 'ring-2 ring-[var(--dl-text)] ring-offset-2 ring-offset-[var(--dl-bg-elevated)]'
                : ''
            }`}
            style={{ backgroundColor: c.hex }}
          />
        ))}
      </div>
    </div>
  );
}

const inputClass =
  'w-full rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-bg-input)] px-3 py-2 text-xs text-[var(--dl-text)] placeholder:text-[var(--dl-text-muted)] focus:border-[var(--dl-accent)] focus:outline-none';
const primaryBtn =
  'rounded-lg bg-[var(--dl-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--dl-accent-text)] transition-colors hover:bg-[var(--dl-accent-hover)] disabled:opacity-50';
const secondaryBtn =
  'rounded-lg border border-[var(--dl-border-strong)] bg-transparent px-3.5 py-1.5 text-xs font-medium text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]';
