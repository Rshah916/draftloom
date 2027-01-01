import { useState, type DragEvent } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HelpCircle,
  Layers,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  X
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useUiStore } from '@/store/uiStore';
import { useToastStore } from '@/store/toastStore';
import {
  buildFolderTree,
  canCreateFolderAtDepth,
  canMoveFolderToParent,
  type FolderTreeNode
} from '@/lib/folderTree';
import { getInitials } from '@/lib/format';
import { formatShortcut } from '@/lib/shortcuts';
import type { SidebarSection } from '@/types/domain';

const IC = { className: 'h-[18px] w-[18px] shrink-0', strokeWidth: 1.5 };
const DISMISS_KEY = 'draftloom_home_promo_dismissed';
const COLLAPSED_KEY = 'draftloom_home_sidebar_collapsed';

function FolderTreeItem({
  node,
  dropTargetId,
  setDropTargetId
}: {
  node: FolderTreeNode;
  dropTargetId: string | null;
  setDropTargetId: (id: string | null) => void;
}) {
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
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.setData('application/x-draftloom', JSON.stringify({ kind: 'folder', id: folder.id }));
          setDragPayload({ kind: 'folder', id: folder.id });
        }}
        onDragEnd={() => {
          setDragPayload(null);
          setDropTargetId(null);
        }}
        onDragOver={(e) => {
          if (!canDropHere()) return;
          e.preventDefault();
          e.stopPropagation();
          if (dropTargetId !== folder.id) setDropTargetId(folder.id);
        }}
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
        style={{ paddingLeft: `${10 + (folder.depth - 1) * 12}px` }}
        className={`dl-r dl-t-sm group flex h-8 cursor-pointer items-center gap-1.5 pr-2 ${
          isDropOver
            ? 'bg-[var(--dl-accent-soft)] ring-1 ring-[var(--dl-accent)]'
            : isActive
              ? 'bg-[var(--dl-accent-soft)] font-medium text-[var(--dl-accent)]'
              : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFolderExpanded(folder.id);
          }}
          className={`flex h-4 w-4 shrink-0 items-center justify-center ${
            children.length === 0 ? 'pointer-events-none opacity-0' : 'opacity-65 hover:opacity-100'
          }`}
        >
          {isExpanded ? <ChevronDown className="h-3 w-3" strokeWidth={1.5} /> : <ChevronRight className="h-3 w-3" strokeWidth={1.5} />}
        </button>
        {isExpanded && children.length > 0 ? (
          <FolderOpen className="h-3.5 w-3.5 shrink-0" style={{ color: folder.color }} strokeWidth={1.5} />
        ) : (
          <Folder className="h-3.5 w-3.5 shrink-0" style={{ color: folder.color }} strokeWidth={1.5} />
        )}
        <span className="flex-1 truncate">{folder.name}</span>
        {canCreateFolderAtDepth(folder.depth) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openModal({ kind: 'new-folder', parentId: folder.id });
            }}
            className="dl-r-sm hidden h-5 w-5 items-center justify-center text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] group-hover:flex"
            title={`New subfolder inside ${folder.name}`}
          >
            <Plus className="h-3 w-3" strokeWidth={1.5} />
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
  const setTourOpen = useUiStore((s) => s.setTourOpen);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useToastStore((s) => s.push);

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [promoDismissed, setPromoDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [wsOpen, setWsOpen] = useState(false);
  const [foldersExpanded, setFoldersExpanded] = useState(false);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
      } catch { /* ignore */ }
      if (next) setWsOpen(false);
      return next;
    });
  };

  const dismissPromo = () => {
    setPromoDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch { /* ignore */ }
  };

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

  const rowCls = (active: boolean, extra = '') =>
    `flex h-11 w-full items-center ${
      collapsed ? 'justify-center px-0' : 'gap-3 px-3'
    } rounded-[10px] text-[13px] transition-colors ${
      active
        ? 'bg-[var(--dl-accent-soft)] font-medium text-[var(--dl-accent)]'
        : 'text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
    } ${extra}`;

  return (
    <div className="flex shrink-0 bg-[var(--dl-bg-app)] p-3 pr-0">
      <aside
        style={{
          width: collapsed ? 64 : 240,
          boxShadow: 'var(--dl-glass-shadow)'
        }}
        className="relative flex h-full flex-col rounded-[16px] border border-[var(--dl-border)] bg-[var(--dl-bg-surface)] transition-[width] duration-[180ms] ease-out"
      >
        {/* Round collapse button sitting on the panel right edge */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-5 z-30 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--dl-border)] bg-[var(--dl-bg-surface)] text-[var(--dl-text-secondary)] shadow-sm hover:text-[var(--dl-text)]"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </button>

        {/* Workspace Switcher & Search */}
        <div className={`relative space-y-2 p-3 pb-2 ${collapsed ? 'flex flex-col items-center px-2' : ''}`}>
          <button
            type="button"
            onClick={() => (collapsed ? setWsOpen(false) : setWsOpen((v) => !v))}
            title={activeWorkspace?.name ?? 'Workspace'}
            className={`flex h-10 items-center rounded-[10px] hover:bg-[var(--dl-bg-hover)] ${
              collapsed ? 'w-10 justify-center' : 'w-full gap-2.5 px-1.5 text-left'
            }`}
          >
            <span
              className="dl-t-xs flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] font-medium text-white"
              style={{ backgroundColor: activeWorkspace?.iconColor ?? 'var(--dl-accent)' }}
            >
              {getInitials(activeWorkspace?.name ?? 'PW')}
            </span>
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--dl-text)]">
                  {activeWorkspace?.name ?? 'Workspace'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--dl-text-muted)]" strokeWidth={1.5} />
              </>
            )}
          </button>

          {wsOpen && !collapsed && (
            <div className="dl-glass dl-r-lg dl-t-sm absolute left-3 right-3 top-14 z-40 p-1.5">
              <div className="dl-t-xs px-2 py-1 text-[var(--dl-text-muted)]">Workspaces</div>
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    setWsOpen(false);
                    if (ws.id !== activeWorkspace?.id) switchWorkspace(ws.id);
                  }}
                  className="dl-r flex h-8 w-full items-center gap-2 px-2 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
                >
                  <span
                    className="dl-t-xs flex h-5 w-5 items-center justify-center rounded-[5px] font-medium text-white"
                    style={{ backgroundColor: ws.iconColor }}
                  >
                    {getInitials(ws.name)}
                  </span>
                  <span className="flex-1 truncate">{ws.name}</span>
                  {ws.id === activeWorkspace?.id && <Check className="h-3.5 w-3.5 text-[var(--dl-accent)]" strokeWidth={1.5} />}
                </button>
              ))}
              <div className="my-1 border-t border-[var(--dl-border)]" />
              <button
                type="button"
                onClick={() => {
                  setWsOpen(false);
                  openModal({ kind: 'new-workspace' });
                }}
                className="dl-r flex h-8 w-full items-center gap-2 px-2 text-left text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>New workspace…</span>
              </button>
            </div>
          )}

          {/* Global Search trigger (Ctrl+K) */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title={`Search (${formatShortcut('Mod+K')})`}
            aria-label="Search"
            className={`flex h-9 items-center rounded-[10px] bg-[var(--dl-bg-input)] text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)] ${
              collapsed ? 'w-10 justify-center' : 'w-full gap-2 px-3 text-[12px]'
            }`}
          >
            <Search className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">Search</span>
                <kbd className="dl-t-xs opacity-75">{formatShortcut('Mod+K')}</kbd>
              </>
            )}
          </button>
        </div>

        {/* Scrollable Menu & Workspace sections */}
        <nav
          className={`flex-1 overflow-y-auto py-2 ${collapsed ? 'space-y-1 px-2' : 'space-y-4 px-3'}`}
          aria-label="Home navigation"
        >
          {/* Menu */}
          <div className="space-y-0.5">
            {!collapsed && (
              <div className="px-3 pb-1 text-[11px] font-medium text-[var(--dl-text-muted)]">
                Menu
              </div>
            )}

            <button type="button" onClick={() => navigate('recents')} title="Recents" className={rowCls(isNavActive('recents'))}>
              <Clock {...IC} />
              {!collapsed && <span className="flex-1 text-left">Recents</span>}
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
              title="Drafts"
              className={rowCls(
                isNavActive('drafts'),
                dropTargetId === '__drafts__' ? 'ring-1 ring-[var(--dl-accent)]' : ''
              )}
            >
              <FileText {...IC} />
              {!collapsed && (
                <>
                  <span className="flex-1 text-left">Drafts</span>
                  {draftsCount > 0 && <span className="dl-t-xs text-[var(--dl-text-muted)]">{draftsCount}</span>}
                </>
              )}
            </button>

            <button type="button" onClick={() => navigate('starred')} title="Starred" className={rowCls(isNavActive('starred'))}>
              <Star {...IC} />
              {!collapsed && (
                <>
                  <span className="flex-1 text-left">Starred</span>
                  {starredCount > 0 && <span className="dl-t-xs text-[var(--dl-text-muted)]">{starredCount}</span>}
                </>
              )}
            </button>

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
            >
              <button
                type="button"
                onClick={() => {
                  if (collapsed) navigate('all_folders');
                  else {
                    setFoldersExpanded((v) => !v);
                    navigate('all_folders');
                  }
                }}
                title="Folders"
                className={rowCls(
                  isNavActive('all_folders'),
                  dropTargetId === '__root_folders__' ? 'ring-1 ring-[var(--dl-accent)]' : ''
                )}
              >
                <Folder {...IC} />
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left">Folders</span>
                    {foldersExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--dl-text-muted)]" strokeWidth={1.5} />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--dl-text-muted)]" strokeWidth={1.5} />
                    )}
                  </>
                )}
              </button>

              {!collapsed && foldersExpanded && (
                <div className="mt-0.5 space-y-0.5 pl-1">
                  {tree.length === 0 ? (
                    <div className="dl-t-xs px-4 py-1.5 text-[var(--dl-text-muted)]">No folders yet.</div>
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
          </div>

          <div className="border-t border-[var(--dl-border)]" />

          {/* Workspace */}
          <div className="space-y-0.5">
            {!collapsed && (
              <div className="px-3 pb-1 text-[11px] font-medium text-[var(--dl-text-muted)]">
                Workspace
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate('design_systems')}
              title="Design Systems"
              className={rowCls(isNavActive('design_systems'))}
            >
              <Layers {...IC} />
              {!collapsed && <span className="flex-1 text-left">Design Systems</span>}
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
              title="Trash"
              className={rowCls(
                isNavActive('trash'),
                dropTargetId === '__trash__' ? 'ring-1 ring-[var(--dl-danger)]' : ''
              )}
            >
              <Trash2 {...IC} />
              {!collapsed && (
                <>
                  <span className="flex-1 text-left">Trash</span>
                  {trashCount > 0 && <span className="dl-t-xs text-[var(--dl-text-muted)]">{trashCount}</span>}
                </>
              )}
            </button>

            <button type="button" onClick={() => navigate('settings')} title="Settings" className={rowCls(isNavActive('settings'))}>
              <Settings {...IC} />
              {!collapsed && <span className="flex-1 text-left">Settings</span>}
            </button>

            <button type="button" onClick={() => setTourOpen(true)} title="Help & guided tour" className={rowCls(false)}>
              <HelpCircle {...IC} />
              {!collapsed && <span className="flex-1 text-left">Help</span>}
            </button>
          </div>
        </nav>

        {/* Bottom dismissible gradient card: "Start a new project" (no pricing / no upgrade) */}
        {!promoDismissed && (
          <div className={collapsed ? 'flex justify-center p-2.5' : 'p-2.5'}>
            {collapsed ? (
              <button
                type="button"
                onClick={() => openModal({ kind: 'new-project', parentId: null })}
                title="Start a new project"
                aria-label="Start a new project"
                style={{
                  background: 'linear-gradient(145deg, var(--dl-accent-hover) 0%, var(--dl-accent) 100%)'
                }}
                className="flex h-11 w-11 items-center justify-center rounded-[12px] text-[var(--dl-accent-text)] shadow-sm hover:opacity-95"
              >
                <FolderPlus className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </button>
            ) : (
              <div
                style={{
                  background:
                    'linear-gradient(160deg, color-mix(in srgb, var(--dl-accent) 32%, var(--dl-bg-surface)) 0%, var(--dl-accent) 68%, color-mix(in srgb, var(--dl-accent) 65%, #0f172a) 100%)'
                }}
                className="relative space-y-3 rounded-[14px] p-3.5 text-white"
              >
                <button
                  type="button"
                  onClick={dismissPromo}
                  title="Dismiss"
                  aria-label="Dismiss card"
                  className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-white/90 hover:bg-white/25"
                >
                  <X className="h-3 w-3" strokeWidth={1.5} />
                </button>
                <div className="flex items-center gap-2.5 pr-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20">
                    <FolderPlus className="h-4 w-4 text-white" strokeWidth={1.5} />
                  </span>
                  <span className="text-[13px] font-medium leading-tight">Start a new project</span>
                </div>
                <p className="text-[11px] leading-snug text-white/85">
                  Keep research, designs, and prototypes organized in one folder.
                </p>
                <button
                  type="button"
                  onClick={() => openModal({ kind: 'new-project', parentId: null })}
                  className="flex h-9 w-full items-center justify-center rounded-full bg-white text-[12px] font-medium text-[#1D1D1F] shadow-sm hover:bg-white/95"
                >
                  New project
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
