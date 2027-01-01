import { useState, type DragEvent } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Folder,
  FolderOpen,
  Layers,
  Plus,
  Scale,
  Search,
  Settings,
  Star,
  Trash2
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useUiStore } from '@/store/uiStore';
import { useToastStore } from '@/store/toastStore';
import { buildFolderTree, canCreateFolderAtDepth, canMoveFolderToParent, type FolderTreeNode } from '@/lib/folderTree';
import { getInitials } from '@/lib/format';
import { formatShortcut } from '@/lib/shortcuts';
import type { SidebarSection } from '@/types/domain';

interface FolderTreeItemProps {
  node: FolderTreeNode;
  dropTargetId: string | null;
  setDropTargetId: (id: string | null) => void;
}

function FolderTreeItem({ node, dropTargetId, setDropTargetId }: FolderTreeItemProps) {
  const { folder, children } = node;
  const currentFolderId = useWorkspaceStore((s) => s.currentFolderId);
  const sidebarSection = useWorkspaceStore((s) => s.sidebarSection);
  const expandedFolderIds = useWorkspaceStore((s) => s.expandedFolderIds);
  const folders = useWorkspaceStore((s) => s.folders);
  const dragPayload = useWorkspaceStore((s) => s.dragPayload);
  const setDragPayload = useWorkspaceStore((s) => s.setDragPayload);
  const navigate = useWorkspaceStore((s) => s.navigate);
  const toggleFolderExpanded = useWorkspaceStore((s) => s.toggleFolderExpanded);
  const moveFile = useWorkspaceStore((s) => s.moveFile);
  const moveFolder = useWorkspaceStore((s) => s.moveFolder);
  const openContextMenu = useUiStore((s) => s.openContextMenu);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useToastStore((s) => s.push);

  const isExpanded = expandedFolderIds.includes(folder.id);
  const isActive = sidebarSection === 'folder' && currentFolderId === folder.id;
  const isDropOver = dropTargetId === folder.id;

  const canDropHere = (): boolean => {
    if (!dragPayload) return false;
    if (dragPayload.kind === 'file') return true;
    if (dragPayload.kind === 'folder') {
      return canMoveFolderToParent(folders, dragPayload.id, folder.id).allowed;
    }
    return false;
  };

  const handleDragStart = (e: DragEvent) => {
    e.stopPropagation();
    e.dataTransfer.setData('application/x-draftloom', JSON.stringify({ kind: 'folder', id: folder.id }));
    e.dataTransfer.effectAllowed = 'move';
    setDragPayload({ kind: 'folder', id: folder.id });
  };

  const handleDragOver = (e: DragEvent) => {
    if (!canDropHere()) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dropTargetId !== folder.id) setDropTargetId(folder.id);
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetId(null);
    const payload = dragPayload;
    setDragPayload(null);
    if (!payload) return;
    try {
      if (payload.kind === 'file') {
        await moveFile(payload.id, folder.id);
        toast({ tone: 'success', message: `Moved file to "${folder.name}"` });
      } else if (payload.kind === 'folder') {
        const check = canMoveFolderToParent(folders, payload.id, folder.id);
        if (!check.allowed) {
          toast({ tone: 'warning', message: check.reason ?? 'Cannot move folder here' });
          return;
        }
        await moveFolder(payload.id, folder.id);
        toast({ tone: 'success', message: `Moved folder into "${folder.name}"` });
      }
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Move failed' });
    }
  };

  return (
    <div>
      <div
        draggable
        onDragStart={handleDragStart}
        onDragEnd={() => {
          setDragPayload(null);
          setDropTargetId(null);
        }}
        onDragOver={handleDragOver}
        onDragLeave={() => {
          if (dropTargetId === folder.id) setDropTargetId(null);
        }}
        onDrop={handleDrop}
        onClick={() => navigate('folder', folder.id)}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          openContextMenu(e.clientX, e.clientY, { kind: 'folder', folderId: folder.id, inTrash: false });
        }}
        style={{ paddingLeft: `${8 + (folder.depth - 1) * 12}px` }}
        className={`dl-r dl-t-sm group flex h-8 cursor-pointer items-center gap-1.5 pr-2 transition-colors ${
          isDropOver
            ? 'bg-[var(--dl-accent-soft)] ring-1 ring-[var(--dl-accent)]'
            : isActive
              ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
              : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFolderExpanded(folder.id);
          }}
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded ${
            children.length === 0 ? 'pointer-events-none opacity-0' : 'opacity-70 hover:opacity-100'
          }`}
          aria-label={isExpanded ? 'Collapse folder' : 'Expand folder'}
        >
          {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>

        {isExpanded && children.length > 0 ? (
          <FolderOpen className="h-4 w-4 shrink-0" style={{ color: folder.color }} />
        ) : (
          <Folder className="h-4 w-4 shrink-0" style={{ color: folder.color }} />
        )}

        <span className="flex-1 truncate">{folder.name}</span>

        {canCreateFolderAtDepth(folder.depth) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openModal({ kind: 'new-folder', parentId: folder.id });
            }}
            className="dl-r-sm hidden h-5 w-5 shrink-0 items-center justify-center text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)] group-hover:flex"
            title={`New subfolder inside ${folder.name}`}
            aria-label={`New subfolder in ${folder.name}`}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isExpanded && children.length > 0 && (
        <div className="space-y-0.5">
          {children.map((child) => (
            <FolderTreeItem
              key={child.folder.id}
              node={child}
              dropTargetId={dropTargetId}
              setDropTargetId={setDropTargetId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const switchWorkspace = useWorkspaceStore((s) => s.switchWorkspace);
  const folders = useWorkspaceStore((s) => s.folders);
  const files = useWorkspaceStore((s) => s.files);
  const sidebarSection = useWorkspaceStore((s) => s.sidebarSection);
  const navigate = useWorkspaceStore((s) => s.navigate);
  const dragPayload = useWorkspaceStore((s) => s.dragPayload);
  const setDragPayload = useWorkspaceStore((s) => s.setDragPayload);
  const moveFile = useWorkspaceStore((s) => s.moveFile);
  const moveFolder = useWorkspaceStore((s) => s.moveFolder);
  const trashFile = useWorkspaceStore((s) => s.trashFile);
  const trashFolder = useWorkspaceStore((s) => s.trashFolder);
  const restoreFile = useWorkspaceStore((s) => s.restoreFile);
  const restoreFolder = useWorkspaceStore((s) => s.restoreFolder);
  const activeFileTabId = useWorkspaceStore((s) => s.activeFileTabId);

  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useToastStore((s) => s.push);

  const [wsOpen, setWsOpen] = useState(false);
  // Collapsed by default per user design preference
  const [foldersExpanded, setFoldersExpanded] = useState(false);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const tree = buildFolderTree(folders, false);
  const draftsCount = files.filter((f) => !f.isTrashed && f.folderId === null).length;
  const trashCount =
    files.filter((f) => f.isTrashed && !f.trashedWithParentId).length +
    folders.filter((f) => f.isTrashed && !f.trashedWithParentId).length;
  const starredCount =
    files.filter((f) => !f.isTrashed && f.isStarred).length +
    folders.filter((f) => !f.isTrashed && f.isStarred).length;

  const isNavActive = (section: SidebarSection) => activeFileTabId === null && sidebarSection === section;

  const handleDropToDrafts = async (e: DragEvent) => {
    e.preventDefault();
    setDropTargetId(null);
    const payload = dragPayload;
    setDragPayload(null);
    if (!payload || payload.kind !== 'file') return;
    try {
      await moveFile(payload.id, null);
      toast({ tone: 'success', message: 'Moved file to Drafts' });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Move failed' });
    }
  };

  const handleDropToRootFolders = async (e: DragEvent) => {
    e.preventDefault();
    setDropTargetId(null);
    const payload = dragPayload;
    setDragPayload(null);
    if (!payload || payload.kind !== 'folder') return;
    const check = canMoveFolderToParent(folders, payload.id, null);
    if (!check.allowed) {
      toast({ tone: 'warning', message: check.reason ?? 'Cannot move here' });
      return;
    }
    try {
      await moveFolder(payload.id, null);
      toast({ tone: 'success', message: 'Moved folder to top level' });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Move failed' });
    }
  };

  const handleDropToTrash = async (e: DragEvent) => {
    e.preventDefault();
    setDropTargetId(null);
    const payload = dragPayload;
    setDragPayload(null);
    if (!payload) return;
    try {
      if (payload.kind === 'file') {
        await trashFile(payload.id);
        toast({
          tone: 'info',
          message: 'Moved file to Trash',
          actionLabel: 'Undo',
          onAction: () => {
            restoreFile(payload.id).catch(() => {});
          }
        });
      } else if (payload.kind === 'folder') {
        await trashFolder(payload.id);
        toast({
          tone: 'info',
          message: 'Moved folder to Trash',
          actionLabel: 'Undo',
          onAction: () => {
            restoreFolder(payload.id).catch(() => {});
          }
        });
      }
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Delete failed' });
    }
  };

  return (
    <aside className="flex w-64 shrink-0 flex-col bg-[var(--dl-bg-sidebar)] px-2 py-2">
      {/* Workspace switcher */}
      <div className="relative mb-2">
        <button
          type="button"
          onClick={() => setWsOpen((v) => !v)}
          className="dl-r flex w-full items-center gap-2 px-2 py-2 text-left transition-colors hover:bg-[var(--dl-bg-hover)]"
        >
          <span
            className="dl-r-sm dl-t-xs flex h-7 w-7 shrink-0 items-center justify-center font-semibold text-white"
            style={{ backgroundColor: activeWorkspace?.iconColor ?? '#2563EB' }}
          >
            {getInitials(activeWorkspace?.name ?? 'Personal Workspace')}
          </span>
          <div className="min-w-0 flex-1">
            <div className="dl-t-sm truncate font-semibold text-[var(--dl-text)]">
              {activeWorkspace?.name ?? 'Workspace'}
            </div>
            <div className="dl-t-xs truncate text-[var(--dl-text-muted)]">Local workspace</div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--dl-text-muted)]" />
        </button>

        {wsOpen && (
          <div className="dl-menu-shadow dl-r-lg dl-t-sm absolute left-0 right-0 top-14 z-40 bg-[var(--dl-bg-elevated)] p-2">
            <div className="dl-t-xs px-2 py-1 font-medium text-[var(--dl-text-muted)]">Workspaces</div>
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => {
                  setWsOpen(false);
                  if (ws.id !== activeWorkspace?.id) switchWorkspace(ws.id);
                }}
                className="dl-r flex w-full items-center gap-2 px-2 py-2 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
              >
                <span
                  className="dl-r-sm dl-t-xs flex h-6 w-6 items-center justify-center font-semibold text-white"
                  style={{ backgroundColor: ws.iconColor }}
                >
                  {getInitials(ws.name)}
                </span>
                <span className="flex-1 truncate">{ws.name}</span>
                {ws.id === activeWorkspace?.id && <Check className="h-4 w-4 text-[var(--dl-accent)]" />}
              </button>
            ))}
            <div className="my-1 border-t border-[var(--dl-border)]" />
            <button
              type="button"
              onClick={() => {
                setWsOpen(false);
                openModal({ kind: 'new-workspace' });
              }}
              className="dl-r flex w-full items-center gap-2 px-2 py-2 text-left text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
            >
              <Plus className="h-4 w-4" />
              <span>New workspace…</span>
            </button>
          </div>
        )}
      </div>

      {/* Single global Search (Ctrl+K) */}
      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className="dl-r dl-t-sm mb-4 flex h-9 w-full items-center gap-2 bg-[var(--dl-bg-input)] px-3 text-[var(--dl-text-muted)] transition-colors hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-left">Search</span>
        <kbd className="dl-t-xs opacity-80">{formatShortcut('Mod+K')}</kbd>
      </button>

      {/* Primary navigation — unbuilt items hidden */}
      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        <button
          type="button"
          onClick={() => navigate('recents')}
          className={`dl-r dl-t-sm flex h-9 w-full items-center gap-2 px-3 transition-colors ${
            isNavActive('recents')
              ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
              : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
        >
          <Clock className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Recents</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('drafts')}
          onDragOver={(e) => {
            if (dragPayload?.kind === 'file') {
              e.preventDefault();
              setDropTargetId('__drafts__');
            }
          }}
          onDragLeave={() => {
            if (dropTargetId === '__drafts__') setDropTargetId(null);
          }}
          onDrop={handleDropToDrafts}
          className={`dl-r dl-t-sm flex h-9 w-full items-center gap-2 px-3 transition-colors ${
            dropTargetId === '__drafts__'
              ? 'bg-[var(--dl-accent-soft)] ring-1 ring-[var(--dl-accent)]'
              : isNavActive('drafts')
                ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
                : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
        >
          <FileText className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Drafts</span>
          {draftsCount > 0 && (
            <span className="dl-t-xs text-[var(--dl-text-muted)]">{draftsCount}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate('starred')}
          className={`dl-r dl-t-sm flex h-9 w-full items-center gap-2 px-3 transition-colors ${
            isNavActive('starred')
              ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
              : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
        >
          <Star className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Starred</span>
          {starredCount > 0 && (
            <span className="dl-t-xs text-[var(--dl-text-muted)]">{starredCount}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate('trash')}
          onDragOver={(e) => {
            if (dragPayload?.kind === 'file' || dragPayload?.kind === 'folder') {
              e.preventDefault();
              setDropTargetId('__trash__');
            }
          }}
          onDragLeave={() => {
            if (dropTargetId === '__trash__') setDropTargetId(null);
          }}
          onDrop={handleDropToTrash}
          className={`dl-r dl-t-sm flex h-9 w-full items-center gap-2 px-3 transition-colors ${
            dropTargetId === '__trash__'
              ? 'bg-[var(--dl-danger-soft)] ring-1 ring-[var(--dl-danger)]'
              : isNavActive('trash')
                ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
                : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
        >
          <Trash2 className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Trash</span>
          {trashCount > 0 && (
            <span className="dl-t-xs text-[var(--dl-text-muted)]">{trashCount}</span>
          )}
        </button>

        {/* All folders — collapsed by default */}
        <div className="pt-4">
          <div
            onDragOver={(e) => {
              if (dragPayload?.kind === 'folder') {
                e.preventDefault();
                setDropTargetId('__root_folders__');
              }
            }}
            onDragLeave={() => {
              if (dropTargetId === '__root_folders__') setDropTargetId(null);
            }}
            onDrop={handleDropToRootFolders}
            className={`dl-r flex h-8 items-center gap-1 px-2 ${
              dropTargetId === '__root_folders__'
                ? 'bg-[var(--dl-accent-soft)] ring-1 ring-[var(--dl-accent)]'
                : ''
            }`}
          >
            <button
              type="button"
              onClick={() => setFoldersExpanded((v) => !v)}
              className="flex h-5 w-5 items-center justify-center text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
              aria-label={foldersExpanded ? 'Collapse folder tree' : 'Expand folder tree'}
              aria-expanded={foldersExpanded}
            >
              {foldersExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('all_folders')}
              className={`dl-t-xs flex-1 text-left font-semibold uppercase tracking-wide transition-colors ${
                isNavActive('all_folders')
                  ? 'text-[var(--dl-accent)]'
                  : 'text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]'
              }`}
            >
              All folders
            </button>
            <button
              type="button"
              onClick={() => openModal({ kind: 'new-folder', parentId: null })}
              className="dl-r-sm flex h-6 w-6 items-center justify-center text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
              title="New folder"
              aria-label="New folder"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          {foldersExpanded && (
            <div className="mt-1 space-y-0.5">
              {tree.length === 0 ? (
                <div className="dl-t-xs px-4 py-2 text-[var(--dl-text-muted)]">No folders yet.</div>
              ) : (
                tree.map((node) => (
                  <FolderTreeItem
                    key={node.folder.id}
                    node={node}
                    dropTargetId={dropTargetId}
                    setDropTargetId={setDropTargetId}
                  />
                ))
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Clean utility footer */}
      <div className="space-y-1 pt-2">
        <button
          type="button"
          onClick={() => navigate('design_systems')}
          className={`dl-r dl-t-sm flex h-8 w-full items-center gap-2 px-3 transition-colors ${
            isNavActive('design_systems')
              ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
              : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
        >
          <Layers className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Design Systems</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('credits')}
          className={`dl-r dl-t-sm flex h-8 w-full items-center gap-2 px-3 transition-colors ${
            isNavActive('credits')
              ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
              : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
        >
          <Scale className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Credits & Licenses</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('settings')}
          className={`dl-r dl-t-sm flex h-8 w-full items-center gap-2 px-3 transition-colors ${
            isNavActive('settings')
              ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
              : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Settings</span>
        </button>
      </div>
    </aside>
  );
}
