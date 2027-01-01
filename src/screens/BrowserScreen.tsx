import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  LayoutGrid,
  LayoutList,
  MoreHorizontal,
  PlayCircle,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload
} from 'lucide-react';
import { FileThumbnail } from '@/components/FileThumbnail';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useUiStore } from '@/store/uiStore';
import { useToastStore } from '@/store/toastStore';
import {
  FILE_TYPE_META,
  type FileRecord,
  type FileType,
  type FolderRecord,
  type SortField
} from '@/types/domain';
import {
  canCreateFolderAtDepth,
  canMoveFolderToParent,
  getFolderBreadcrumbs
} from '@/lib/folderTree';
import { formatRelativeTime } from '@/lib/format';
import { getDraftloomAPI } from '@/lib/api';

const SORT_LABELS: Record<SortField, string> = {
  updated_at: 'Last modified',
  created_at: 'Date created',
  name: 'Name',
  type: 'File type'
};

export function BrowserScreen() {
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const folders = useWorkspaceStore((s) => s.folders);
  const files = useWorkspaceStore((s) => s.files);
  const sidebarSection = useWorkspaceStore((s) => s.sidebarSection);
  const currentFolderId = useWorkspaceStore((s) => s.currentFolderId);
  const filterType = useWorkspaceStore((s) => s.filterType);
  const setFilterType = useWorkspaceStore((s) => s.setFilterType);
  const navigate = useWorkspaceStore((s) => s.navigate);
  const openFileInTab = useWorkspaceStore((s) => s.openFileInTab);
  const updateFile = useWorkspaceStore((s) => s.updateFile);
  const moveFile = useWorkspaceStore((s) => s.moveFile);
  const moveFolder = useWorkspaceStore((s) => s.moveFolder);
  const restoreFile = useWorkspaceStore((s) => s.restoreFile);
  const restoreFolder = useWorkspaceStore((s) => s.restoreFolder);
  const refreshWorkspaceData = useWorkspaceStore((s) => s.refreshWorkspaceData);
  const dragPayload = useWorkspaceStore((s) => s.dragPayload);
  const setDragPayload = useWorkspaceStore((s) => s.setDragPayload);

  const settings = useUiStore((s) => s.settings);
  const updateSettings = useUiStore((s) => s.updateSettings);
  const openContextMenu = useUiStore((s) => s.openContextMenu);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useToastStore((s) => s.push);

  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const newMenuRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (newMenuRef.current && !newMenuRef.current.contains(e.target as Node)) setNewMenuOpen(false);
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  const currentFolder = useMemo(
    () =>
      sidebarSection === 'folder' && currentFolderId
        ? folders.find((f) => f.id === currentFolderId) ?? null
        : null,
    [sidebarSection, currentFolderId, folders]
  );

  const breadcrumbs = useMemo(
    () => (currentFolder ? getFolderBreadcrumbs(folders, currentFolder.id) : []),
    [folders, currentFolder]
  );

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const isTrash = sidebarSection === 'trash';
  const isHome = sidebarSection === 'recents';

  const sortFiles = (list: FileRecord[]) => {
    const dir = settings.sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (settings.sortBy === 'name') {
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }) * dir;
      }
      if (settings.sortBy === 'type') {
        return a.type.localeCompare(b.type) * dir;
      }
      if (settings.sortBy === 'created_at') {
        return a.createdAt.localeCompare(b.createdAt) * dir;
      }
      return (a.lastOpenedAt ?? a.updatedAt).localeCompare(b.lastOpenedAt ?? b.updatedAt) * dir;
    });
  };

  const sortFolders = (list: FolderRecord[]) => {
    const dir = settings.sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (settings.sortBy === 'name' || settings.sortBy === 'type') {
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) * dir;
      }
      if (settings.sortBy === 'created_at') {
        return a.createdAt.localeCompare(b.createdAt) * dir;
      }
      return a.updatedAt.localeCompare(b.updatedAt) * dir;
    });
  };

  const { continueFiles, visibleFolders, visibleFiles } = useMemo(() => {
    let outFolders: FolderRecord[] = [];
    let outFiles: FileRecord[] = [];
    let recentSlice: FileRecord[] = [];

    if (isHome) {
      const activeFiles = files.filter((f) => !f.isTrashed);
      const filtered = filterType === 'all' ? activeFiles : activeFiles.filter((f) => f.type === filterType);
      recentSlice = [...filtered]
        .sort((a, b) => (b.lastOpenedAt ?? b.updatedAt).localeCompare(a.lastOpenedAt ?? a.updatedAt))
        .slice(0, 4);
      const recentIds = new Set(recentSlice.map((f) => f.id));
      outFolders = sortFolders(folders.filter((f) => !f.isTrashed && f.parentId === null));
      // Avoid showing identical duplicate cards when total files <= 4
      outFiles = sortFiles(filtered.filter((f) => !recentIds.has(f.id)));
    } else if (sidebarSection === 'drafts') {
      outFiles = sortFiles(files.filter((f) => !f.isTrashed && f.folderId === null));
    } else if (sidebarSection === 'all_folders') {
      outFolders = sortFolders(folders.filter((f) => !f.isTrashed && f.parentId === null));
    } else if (sidebarSection === 'folder' && currentFolderId) {
      outFolders = sortFolders(folders.filter((f) => !f.isTrashed && f.parentId === currentFolderId));
      outFiles = sortFiles(files.filter((f) => !f.isTrashed && f.folderId === currentFolderId));
    } else if (sidebarSection === 'starred') {
      outFolders = sortFolders(folders.filter((f) => !f.isTrashed && f.isStarred));
      outFiles = sortFiles(files.filter((f) => !f.isTrashed && f.isStarred));
    } else if (sidebarSection === 'trash') {
      outFolders = sortFolders(folders.filter((f) => f.isTrashed && !f.trashedWithParentId));
      outFiles = sortFiles(files.filter((f) => f.isTrashed && !f.trashedWithParentId));
    }

    if (!isHome && filterType !== 'all') {
      outFiles = outFiles.filter((f) => f.type === filterType);
    }

    return { continueFiles: recentSlice, visibleFolders: outFolders, visibleFiles: outFiles };
  }, [folders, files, sidebarSection, currentFolderId, isHome, filterType, settings.sortBy, settings.sortDir]);

  const pageTitle = useMemo(() => {
    if (isHome) return 'Home';
    if (sidebarSection === 'drafts') return 'Drafts';
    if (sidebarSection === 'all_folders') return 'All folders';
    if (sidebarSection === 'starred') return 'Starred';
    if (sidebarSection === 'trash') return 'Trash';
    return currentFolder?.name ?? 'Folders';
  }, [isHome, sidebarSection, currentFolder]);

  const targetFolderForNew = sidebarSection === 'folder' ? currentFolderId : null;
  const parentDepth = currentFolder?.depth ?? 0;

  const getFolderItemCounts = (folderId: string) =>
    folders.filter((f) => !f.isTrashed && f.parentId === folderId).length +
    files.filter((f) => !f.isTrashed && f.folderId === folderId).length;

  const handleImportBackup = async () => {
    if (!activeWorkspace) return;
    try {
      const res = await getDraftloomAPI().importBackup(activeWorkspace.id, targetFolderForNew);
      if (!res.canceled) {
        await refreshWorkspaceData();
        toast({
          tone: 'success',
          message: `Imported ${res.importedFolders ?? 0} folder(s) and ${res.importedFiles ?? 0} file(s)`
        });
      }
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Import failed' });
    }
  };

  const handleDropOnFolder = async (e: DragEvent, targetFolder: FolderRecord) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetId(null);
    const payload = dragPayload;
    setDragPayload(null);
    if (!payload) return;
    try {
      if (payload.kind === 'file') {
        await moveFile(payload.id, targetFolder.id);
        toast({ tone: 'success', message: `Moved file to "${targetFolder.name}"` });
      } else if (payload.kind === 'folder') {
        const check = canMoveFolderToParent(folders, payload.id, targetFolder.id);
        if (!check.allowed) {
          toast({ tone: 'warning', message: check.reason ?? 'Cannot move here' });
          return;
        }
        await moveFolder(payload.id, targetFolder.id);
        toast({ tone: 'success', message: `Moved folder to "${targetFolder.name}"` });
      }
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Move failed' });
    }
  };

  const renderFileCard = (file: FileRecord) => {
    const meta = FILE_TYPE_META[file.type];
    return (
      <div
        key={file.id}
        draggable={!file.isTrashed}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-draftloom', JSON.stringify({ kind: 'file', id: file.id }));
          setDragPayload({ kind: 'file', id: file.id });
        }}
        onDragEnd={() => setDragPayload(null)}
        onClick={() => {
          if (!file.isTrashed) openFileInTab(file.id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          openContextMenu(e.clientX, e.clientY, {
            kind: 'file',
            fileId: file.id,
            inTrash: file.isTrashed
          });
        }}
        className="dl-r-lg group cursor-pointer overflow-hidden bg-[var(--dl-bg-surface)] transition-transform duration-150 hover:-translate-y-0.5"
        style={{ boxShadow: '0 0 0 1px var(--dl-border)' }}
      >
        {/* Large real-canvas thumbnail */}
        <div
          className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--dl-canvas-blank-bg)]"
          style={{ borderBottom: '1px solid var(--dl-border)' }}
        >
          <FileThumbnail
            type={file.type}
            thumbnailPath={file.thumbnailPath}
            canvasPreview={file.canvasPreview}
          />

          {/* Hover actions: Star and "..." menu */}
          {!file.isTrashed && (
            <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateFile({ id: file.id, isStarred: !file.isStarred });
                }}
                className="dl-r-sm flex h-8 w-8 items-center justify-center bg-[var(--dl-bg-elevated)]/95 text-[var(--dl-text)] shadow-sm hover:bg-[var(--dl-bg-elevated)]"
                title={file.isStarred ? 'Unstar' : 'Star'}
                aria-label={file.isStarred ? `Unstar ${file.title}` : `Star ${file.title}`}
              >
                <Star
                  className={`h-4 w-4 ${
                    file.isStarred ? 'fill-[var(--dl-warn)] text-[var(--dl-warn)]' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openContextMenu(e.clientX, e.clientY, {
                    kind: 'file',
                    fileId: file.id,
                    inTrash: false
                  });
                }}
                className="dl-r-sm flex h-8 w-8 items-center justify-center bg-[var(--dl-bg-elevated)]/95 text-[var(--dl-text)] shadow-sm hover:bg-[var(--dl-bg-elevated)]"
                title="More actions"
                aria-label={`More actions for ${file.title}`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Keep persistent star indicator subtly visible when starred */}
          {!file.isTrashed && file.isStarred && (
            <div className="pointer-events-none absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--dl-bg-elevated)]/90 group-hover:opacity-0">
              <Star className="h-3.5 w-3.5 fill-[var(--dl-warn)] text-[var(--dl-warn)]" />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2" style={{ padding: 'var(--dl-pad-card)' }}>
          <div className="min-w-0 flex-1">
            <div className="dl-t-sm truncate font-semibold text-[var(--dl-text)]">{file.title}</div>
            <div className="dl-t-xs mt-1 truncate text-[var(--dl-text-muted)]">
              {meta.shortLabel} •{' '}
              {file.isTrashed
                ? `Deleted ${formatRelativeTime(file.trashedAt)}`
                : formatRelativeTime(file.lastOpenedAt ?? file.updatedAt)}
            </div>
          </div>

          {file.isTrashed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                restoreFile(file.id).then((res) =>
                  toast({
                    tone: 'success',
                    message: res.restoredToDrafts
                      ? `Restored "${file.title}" to Drafts`
                      : `Restored "${file.title}"`
                  })
                );
              }}
              className="dl-r flex h-8 w-8 shrink-0 items-center justify-center text-[var(--dl-success)] hover:bg-[var(--dl-bg-hover)]"
              title="Restore file"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderFileRow = (file: FileRecord) => {
    const parentFolder = file.folderId ? folderMap.get(file.folderId) : null;
    const meta = FILE_TYPE_META[file.type];
    return (
      <div
        key={file.id}
        draggable={!file.isTrashed}
        onDragStart={() => setDragPayload({ kind: 'file', id: file.id })}
        onDragEnd={() => setDragPayload(null)}
        onClick={() => !file.isTrashed && openFileInTab(file.id)}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          openContextMenu(e.clientX, e.clientY, {
            kind: 'file',
            fileId: file.id,
            inTrash: file.isTrashed
          });
        }}
        style={{ height: 'var(--dl-row-h)' }}
        className="dl-r dl-t-sm group flex cursor-pointer items-center gap-4 bg-[var(--dl-bg-surface)] px-4 transition-colors hover:bg-[var(--dl-bg-hover)]"
      >
        <div className="dl-r-sm h-6 w-10 shrink-0 overflow-hidden bg-[var(--dl-canvas-blank-bg)]">
          <FileThumbnail
            type={file.type}
            thumbnailPath={file.thumbnailPath}
            canvasPreview={file.canvasPreview}
          />
        </div>
        <span className="min-w-0 flex-1 truncate font-medium text-[var(--dl-text)]">{file.title}</span>
        <span className="dl-t-xs hidden w-24 text-[var(--dl-text-muted)] sm:inline">{meta.shortLabel}</span>
        <span className="dl-t-xs hidden w-36 truncate text-[var(--dl-text-muted)] md:inline">
          {parentFolder ? parentFolder.name : 'Drafts'}
        </span>
        <span className="dl-t-xs w-24 text-right text-[var(--dl-text-muted)]">
          {formatRelativeTime(file.lastOpenedAt ?? file.updatedAt)}
        </span>
        <div className="flex w-16 items-center justify-end gap-1">
          {file.isTrashed ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                restoreFile(file.id);
              }}
              className="dl-r-sm p-1 text-[var(--dl-success)] hover:bg-[var(--dl-bg-hover)]"
              title="Restore"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateFile({ id: file.id, isStarred: !file.isStarred });
                }}
                className={`dl-r-sm p-1 ${
                  file.isStarred
                    ? 'text-[var(--dl-warn)] opacity-100'
                    : 'text-[var(--dl-text-muted)] opacity-0 group-hover:opacity-100'
                }`}
                title={file.isStarred ? 'Unstar' : 'Star'}
              >
                <Star className={`h-4 w-4 ${file.isStarred ? 'fill-[var(--dl-warn)]' : ''}`} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openContextMenu(e.clientX, e.clientY, {
                    kind: 'file',
                    fileId: file.id,
                    inTrash: false
                  });
                }}
                className="dl-r-sm p-1 text-[var(--dl-text-muted)] opacity-0 hover:text-[var(--dl-text)] group-hover:opacity-100"
                title="More actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderFolderChips = (list: FolderRecord[]) => (
    <div className="flex flex-wrap gap-2">
      {list.map((folder) => {
        const isOver = dropTargetId === folder.id;
        const count = getFolderItemCounts(folder.id);
        return (
          <div
            key={folder.id}
            draggable={!folder.isTrashed}
            onDragStart={(e) => {
              e.dataTransfer.setData(
                'application/x-draftloom',
                JSON.stringify({ kind: 'folder', id: folder.id })
              );
              setDragPayload({ kind: 'folder', id: folder.id });
            }}
            onDragEnd={() => {
              setDragPayload(null);
              setDropTargetId(null);
            }}
            onDragOver={(e) => {
              if (folder.isTrashed || !dragPayload) return;
              if (
                dragPayload.kind === 'file' ||
                canMoveFolderToParent(folders, dragPayload.id, folder.id).allowed
              ) {
                e.preventDefault();
                setDropTargetId(folder.id);
              }
            }}
            onDragLeave={() => {
              if (dropTargetId === folder.id) setDropTargetId(null);
            }}
            onDrop={(e) => !folder.isTrashed && handleDropOnFolder(e, folder)}
            onClick={() => !folder.isTrashed && navigate('folder', folder.id)}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openContextMenu(e.clientX, e.clientY, {
                kind: 'folder',
                folderId: folder.id,
                inTrash: folder.isTrashed
              });
            }}
            className={`dl-r dl-t-sm group flex h-10 max-w-full cursor-pointer items-center gap-2 bg-[var(--dl-bg-chip)] px-3 transition-colors hover:bg-[var(--dl-bg-hover)] ${
              isOver ? 'ring-2 ring-[var(--dl-accent)]' : ''
            }`}
          >
            <Folder className="h-4 w-4 shrink-0" style={{ color: folder.color }} />
            <span className="max-w-[200px] truncate font-medium text-[var(--dl-text)]">
              {folder.name}
            </span>
            {!folder.isTrashed && (
              <span className="dl-t-xs text-[var(--dl-text-muted)]">{count}</span>
            )}
            {folder.isTrashed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  restoreFolder(folder.id);
                }}
                className="ml-1 text-[var(--dl-success)]"
                title="Restore folder"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  const isEmpty = visibleFolders.length === 0 && visibleFiles.length === 0;
  const activeFilterCount = filterType === 'all' ? 0 : 1;

  return (
    <div
      className="flex h-full flex-col overflow-hidden bg-[var(--dl-bg-app)]"
      onContextMenu={(e) => {
        if (isTrash) return;
        e.preventDefault();
        openContextMenu(e.clientX, e.clientY, { kind: 'empty', folderId: targetFolderForNew });
      }}
    >
      {/* Minimal clean header: Breadcrumb + Title + Filter Icon + View Toggle + Single New Button */}
      <div
        className="flex shrink-0 items-center justify-between gap-4"
        style={{ padding: 'var(--dl-pad-page) var(--dl-pad-page) 8px var(--dl-pad-page)' }}
      >
        <div className="min-w-0">
          {sidebarSection === 'folder' && breadcrumbs.length > 0 && (
            <div className="dl-t-xs mb-1 flex items-center gap-1 text-[var(--dl-text-muted)]">
              <button
                type="button"
                onClick={() => navigate('all_folders')}
                onDragOver={(e) => {
                  if (dragPayload?.kind === 'folder') e.preventDefault();
                }}
                onDrop={async (e) => {
                  e.preventDefault();
                  const p = dragPayload;
                  setDragPayload(null);
                  if (p?.kind === 'folder') {
                    await moveFolder(p.id, null).catch((err) =>
                      toast({ tone: 'error', message: String(err) })
                    );
                  }
                }}
                className="hover:text-[var(--dl-text)]"
              >
                {activeWorkspace?.name ?? 'Workspace'}
              </button>
              {breadcrumbs.map((crumb) => (
                <span key={crumb.id} className="flex min-w-0 items-center gap-1">
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  <button
                    type="button"
                    onClick={() => navigate('folder', crumb.id)}
                    onDragOver={(e) => {
                      if (dragPayload) e.preventDefault();
                    }}
                    onDrop={(e) => handleDropOnFolder(e, crumb)}
                    className="flex items-center gap-1.5 truncate hover:text-[var(--dl-text)]"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: crumb.color }}
                    />
                    <span className="truncate">{crumb.name}</span>
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            {currentFolder && (
              <FolderOpen className="h-5 w-5 shrink-0" style={{ color: currentFolder.color }} />
            )}
            <h1 className="dl-t-xl truncate font-semibold tracking-tight text-[var(--dl-text)]">
              {pageTitle}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Small icon filter + sort popover */}
          <div className="relative" ref={filterRef}>
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className={`dl-r relative flex h-9 w-9 items-center justify-center transition-colors hover:bg-[var(--dl-bg-hover)] ${
                activeFilterCount > 0
                  ? 'bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]'
                  : 'text-[var(--dl-text-secondary)]'
              }`}
              title="Filter and sort"
              aria-label="Filter and sort"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {activeFilterCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--dl-accent)]" />
              )}
            </button>
            {filterOpen && (
              <div className="dl-menu-shadow dl-r-lg dl-t-sm absolute right-0 top-11 z-40 w-56 bg-[var(--dl-bg-elevated)] p-2">
                <div className="dl-t-xs px-2 py-1 font-medium text-[var(--dl-text-muted)]">File type</div>
                {(['all', 'design', 'whiteboard', 'prototype'] as Array<FileType | 'all'>).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`dl-r flex w-full items-center justify-between px-2 py-1.5 text-left hover:bg-[var(--dl-bg-hover)] ${
                      filterType === t
                        ? 'font-semibold text-[var(--dl-accent)]'
                        : 'text-[var(--dl-text)]'
                    }`}
                  >
                    <span>{t === 'all' ? 'All files' : FILE_TYPE_META[t].label}</span>
                  </button>
                ))}
                <div className="my-2 border-t border-[var(--dl-border)]" />
                <div className="dl-t-xs px-2 py-1 font-medium text-[var(--dl-text-muted)]">Sort by</div>
                {(Object.keys(SORT_LABELS) as SortField[]).map((field) => (
                  <button
                    key={field}
                    type="button"
                    onClick={() => updateSettings({ sortBy: field })}
                    className={`dl-r flex w-full items-center justify-between px-2 py-1.5 text-left hover:bg-[var(--dl-bg-hover)] ${
                      settings.sortBy === field
                        ? 'font-semibold text-[var(--dl-accent)]'
                        : 'text-[var(--dl-text)]'
                    }`}
                  >
                    <span>{SORT_LABELS[field]}</span>
                  </button>
                ))}
                <div className="my-2 border-t border-[var(--dl-border)]" />
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({ sortDir: settings.sortDir === 'asc' ? 'desc' : 'asc' })
                  }
                  className="dl-r flex w-full items-center gap-2 px-2 py-1.5 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
                >
                  {settings.sortDir === 'asc' ? (
                    <ArrowUpAZ className="h-4 w-4" />
                  ) : (
                    <ArrowDownAZ className="h-4 w-4" />
                  )}
                  <span>{settings.sortDir === 'asc' ? 'Ascending' : 'Descending'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Grid / List toggle */}
          <div className="dl-r flex items-center bg-[var(--dl-bg-input)] p-1">
            <button
              type="button"
              onClick={() => updateSettings({ viewMode: 'grid' })}
              className={`dl-r-sm flex h-7 w-7 items-center justify-center transition-colors ${
                settings.viewMode === 'grid'
                  ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
                  : 'text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]'
              }`}
              title="Grid view"
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ viewMode: 'list' })}
              className={`dl-r-sm flex h-7 w-7 items-center justify-center transition-colors ${
                settings.viewMode === 'list'
                  ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
                  : 'text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]'
              }`}
              title="List view"
              aria-label="List view"
            >
              <LayoutList className="h-4 w-4" />
            </button>
          </div>

          {/* Single Primary "New" Button (includes New project) OR Empty Trash */}
          {isTrash ? (
            <button
              type="button"
              disabled={isEmpty}
              onClick={() =>
                openModal({ kind: 'confirm-delete', targetKind: 'empty-trash', label: 'Trash' })
              }
              className="dl-r dl-t-sm flex h-9 items-center gap-2 bg-[var(--dl-danger-soft)] px-4 font-medium text-[var(--dl-danger)] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
              Empty Trash
            </button>
          ) : (
            <div className="relative" ref={newMenuRef}>
              <button
                type="button"
                onClick={() => setNewMenuOpen((v) => !v)}
                className="dl-r dl-t-sm flex h-9 items-center gap-2 bg-[var(--dl-accent)] px-4 font-medium text-[var(--dl-accent-text)] transition-colors hover:bg-[var(--dl-accent-hover)]"
              >
                <Plus className="h-4 w-4" />
                <span>New</span>
              </button>
              {newMenuOpen && (
                <div className="dl-menu-shadow dl-r-lg dl-t-sm absolute right-0 top-11 z-40 w-56 bg-[var(--dl-bg-elevated)] p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      openModal({ kind: 'new-file', fileType: 'design', folderId: targetFolderForNew });
                    }}
                    className={menuItemCls}
                  >
                    <LayoutGrid className="h-4 w-4 text-[var(--dl-accent)]" />
                    <span>Design file</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      openModal({
                        kind: 'new-file',
                        fileType: 'whiteboard',
                        folderId: targetFolderForNew
                      });
                    }}
                    className={menuItemCls}
                  >
                    <GitBranch className="h-4 w-4 text-[var(--dl-text-secondary)]" />
                    <span>Whiteboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      openModal({
                        kind: 'new-file',
                        fileType: 'prototype',
                        folderId: targetFolderForNew
                      });
                    }}
                    className={menuItemCls}
                  >
                    <PlayCircle className="h-4 w-4 text-[var(--dl-text-secondary)]" />
                    <span>Prototype</span>
                  </button>
                  <div className="my-1 border-t border-[var(--dl-border)]" />
                  <button
                    type="button"
                    disabled={!canCreateFolderAtDepth(parentDepth)}
                    onClick={() => {
                      setNewMenuOpen(false);
                      openModal({ kind: 'new-project', parentId: targetFolderForNew });
                    }}
                    className={`${menuItemCls} disabled:opacity-40`}
                  >
                    <FolderPlus className="h-4 w-4 text-[var(--dl-text-secondary)]" />
                    <span>New project…</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canCreateFolderAtDepth(parentDepth)}
                    onClick={() => {
                      setNewMenuOpen(false);
                      openModal({ kind: 'new-folder', parentId: targetFolderForNew });
                    }}
                    className={`${menuItemCls} disabled:opacity-40`}
                  >
                    <Folder className="h-4 w-4 text-[var(--dl-text-secondary)]" />
                    <span>New folder…</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Content */}
      <div
        className="flex-1 overflow-y-auto"
        style={{ padding: '16px var(--dl-pad-page) var(--dl-pad-page) var(--dl-pad-page)' }}
      >
        <div className="space-y-8">
          {/* Quick Actions row (Home only) */}
          {isHome && (
            <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => openModal({ kind: 'new-file', fileType: 'design', folderId: null })}
                className={quickActionCls}
              >
                <span className="dl-r flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]">
                  <LayoutGrid className="h-5 w-5" />
                </span>
                <span className="min-w-0 text-left">
                  <span className="dl-t-sm block truncate font-semibold text-[var(--dl-text)]">
                    New design
                  </span>
                  <span className="dl-t-xs block truncate text-[var(--dl-text-muted)]">
                    UI screens & systems
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => openModal({ kind: 'new-file', fileType: 'whiteboard', folderId: null })}
                className={quickActionCls}
              >
                <span className="dl-r flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--dl-bg-input)] text-[var(--dl-text)]">
                  <GitBranch className="h-5 w-5" />
                </span>
                <span className="min-w-0 text-left">
                  <span className="dl-t-sm block truncate font-semibold text-[var(--dl-text)]">
                    New whiteboard
                  </span>
                  <span className="dl-t-xs block truncate text-[var(--dl-text-muted)]">
                    Research & flows
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => openModal({ kind: 'new-file', fileType: 'prototype', folderId: null })}
                className={quickActionCls}
              >
                <span className="dl-r flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--dl-bg-input)] text-[var(--dl-text)]">
                  <PlayCircle className="h-5 w-5" />
                </span>
                <span className="min-w-0 text-left">
                  <span className="dl-t-sm block truncate font-semibold text-[var(--dl-text)]">
                    New prototype
                  </span>
                  <span className="dl-t-xs block truncate text-[var(--dl-text-muted)]">
                    Interactive flows
                  </span>
                </span>
              </button>

              <button type="button" onClick={handleImportBackup} className={quickActionCls}>
                <span className="dl-r flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--dl-bg-input)] text-[var(--dl-text)]">
                  <Upload className="h-5 w-5" />
                </span>
                <span className="min-w-0 text-left">
                  <span className="dl-t-sm block truncate font-semibold text-[var(--dl-text)]">
                    Import
                  </span>
                  <span className="dl-t-xs block truncate text-[var(--dl-text-muted)]">
                    Open .draftloom backup
                  </span>
                </span>
              </button>
            </section>
          )}

          {/* Friendly empty state with ONE clear action */}
          {isEmpty ? (
            <section className="dl-r-lg flex min-h-[280px] flex-col items-center justify-center bg-[var(--dl-bg-surface)] p-12 text-center">
              <FolderOpen className="mb-4 h-10 w-10 text-[var(--dl-text-muted)]" />
              <h2 className="dl-t-base font-semibold text-[var(--dl-text)]">
                {isTrash
                  ? 'Your Trash is empty'
                  : sidebarSection === 'drafts'
                    ? 'No drafts yet'
                    : sidebarSection === 'starred'
                      ? 'No starred items yet'
                      : 'Ready for your first file'}
              </h2>
              <p className="dl-t-sm mt-2 max-w-sm text-[var(--dl-text-muted)]">
                {isTrash
                  ? 'Items you delete stay here until you restore or remove them permanently.'
                  : sidebarSection === 'drafts'
                    ? 'Unfiled files live here until you organize them into a folder.'
                    : sidebarSection === 'starred'
                      ? 'Hover over any file card and click the star icon to pin it here.'
                      : 'Start a blank canvas and organize it into folders whenever you like.'}
              </p>
              {!isTrash && sidebarSection !== 'starred' && (
                <button
                  type="button"
                  onClick={() =>
                    openModal({ kind: 'new-file', fileType: 'design', folderId: targetFolderForNew })
                  }
                  className="dl-r dl-t-sm mt-6 flex h-10 items-center gap-2 bg-[var(--dl-accent)] px-6 font-medium text-[var(--dl-accent-text)] transition-colors hover:bg-[var(--dl-accent-hover)]"
                >
                  <Plus className="h-4 w-4" />
                  Create design file
                </button>
              )}
            </section>
          ) : (
            <>
              {/* Home: Continue working */}
              {isHome && continueFiles.length > 0 && (
                <section className="space-y-4">
                  <h2 className="dl-t-base font-semibold text-[var(--dl-text)]">Continue working</h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {continueFiles.map(renderFileCard)}
                  </div>
                </section>
              )}

              {/* Folders as small single-line chips above files */}
              {visibleFolders.length > 0 && (
                <section className="space-y-2">
                  <h2 className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
                    Folders
                  </h2>
                  {renderFolderChips(visibleFolders)}
                </section>
              )}

              {/* Files section */}
              {visibleFiles.length > 0 && (
                <section className="space-y-4">
                  <h2 className="dl-t-base font-semibold text-[var(--dl-text)]">
                    {isHome ? 'All files' : 'Files'}
                  </h2>
                  {settings.viewMode === 'grid' ? (
                    <div
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                      style={{ gap: 'var(--dl-gap)' }}
                    >
                      {visibleFiles.map(renderFileCard)}
                    </div>
                  ) : (
                    <div className="space-y-2">{visibleFiles.map(renderFileRow)}</div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const quickActionCls =
  'dl-r-lg flex items-center gap-4 bg-[var(--dl-bg-surface)] p-4 transition-colors hover:bg-[var(--dl-bg-hover)]';
const menuItemCls =
  'dl-r flex w-full items-center gap-2 px-3 py-2 text-left text-[var(--dl-text)] transition-colors hover:bg-[var(--dl-bg-hover)]';
