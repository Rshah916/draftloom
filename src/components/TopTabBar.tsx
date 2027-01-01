import { useEffect, useRef, useState } from 'react';
import {
  FolderPlus,
  GitBranch,
  Home,
  LayoutGrid,
  Moon,
  PlayCircle,
  Plus,
  Sun,
  WifiOff,
  X
} from 'lucide-react';
import { DraftloomLogo } from './DraftloomLogo';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useUiStore } from '@/store/uiStore';
import { applyThemeToDocument } from '@/lib/applyTheme';
import type { FileType } from '@/types/domain';

function FileTypeIcon({ type }: { type: FileType }) {
  if (type === 'whiteboard') return <GitBranch className="h-3.5 w-3.5 shrink-0 text-[var(--dl-text-secondary)]" />;
  if (type === 'prototype') return <PlayCircle className="h-3.5 w-3.5 shrink-0 text-[var(--dl-text-secondary)]" />;
  return <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[var(--dl-accent)]" />;
}

export function TopTabBar() {
  const openTabs = useWorkspaceStore((s) => s.openTabs);
  const files = useWorkspaceStore((s) => s.files);
  const activeFileTabId = useWorkspaceStore((s) => s.activeFileTabId);
  const activateHomeTab = useWorkspaceStore((s) => s.activateHomeTab);
  const activateFileTab = useWorkspaceStore((s) => s.activateFileTab);
  const closeFileTab = useWorkspaceStore((s) => s.closeFileTab);
  const reorderFileTabs = useWorkspaceStore((s) => s.reorderFileTabs);
  const currentFolderId = useWorkspaceStore((s) => s.currentFolderId);
  const sidebarSection = useWorkspaceStore((s) => s.sidebarSection);

  const settings = useUiStore((s) => s.settings);
  const systemPrefersDark = useUiStore((s) => s.systemPrefersDark);
  const isOnline = useUiStore((s) => s.isOnline);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const openModal = useUiStore((s) => s.openModal);

  const [plusOpen, setPlusOpen] = useState(false);
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!plusOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setPlusOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [plusOpen]);

  const fileMap = new Map(files.map((f) => [f.id, f]));
  const targetFolderForNew = sidebarSection === 'folder' ? currentFolderId : null;
  const activePalette = applyThemeToDocument(settings.themeConfig, systemPrefersDark);

  const handleTabDrop = (targetId: string) => {
    if (!draggingTabId || draggingTabId === targetId) return;
    const ids = openTabs.map((t) => t.fileId);
    const fromIdx = ids.indexOf(draggingTabId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const reordered = [...ids];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setDraggingTabId(null);
    reorderFileTabs(reordered);
  };

  return (
    <header className="dl-drag-region dl-t-sm flex h-10 shrink-0 items-center justify-between border-b border-[var(--dl-border)] bg-[var(--dl-bg-topbar)] pl-2 pr-36">
      <div className="dl-no-drag flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pr-2">
        <button
          type="button"
          onClick={() => activateHomeTab()}
          className={`dl-r flex h-7 shrink-0 items-center gap-1.5 px-2.5 font-medium ${
            activeFileTabId === null
              ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
              : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
          title="Home"
        >
          <DraftloomLogo size={16} />
          <span className="hidden sm:inline">Draftloom</span>
          <Home className="h-3.5 w-3.5 sm:hidden" />
        </button>

        {openTabs.map((tab) => {
          const file = fileMap.get(tab.fileId) ?? tab.file;
          if (!file) return null;
          const active = activeFileTabId === tab.fileId;
          return (
            <div
              key={tab.fileId}
              draggable
              onDragStart={() => setDraggingTabId(tab.fileId)}
              onDragEnd={() => setDraggingTabId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleTabDrop(tab.fileId)}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  closeFileTab(tab.fileId);
                }
              }}
              onClick={() => activateFileTab(tab.fileId)}
              className={`dl-r group flex h-7 max-w-[196px] shrink-0 cursor-pointer items-center gap-1.5 pl-2.5 pr-1.5 ${
                active
                  ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
                  : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
              } ${draggingTabId === tab.fileId ? 'opacity-50' : ''}`}
              title={file.title}
            >
              <FileTypeIcon type={file.type} />
              <span className="truncate font-medium">{file.title}</span>
              <button
                type="button"
                aria-label={`Close ${file.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  closeFileTab(tab.fileId);
                }}
                className="dl-r-sm flex h-5 w-5 shrink-0 items-center justify-center text-[var(--dl-text-muted)] opacity-0 transition-opacity hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)] group-hover:opacity-100"
                style={{ opacity: active ? 0.8 : undefined }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setPlusOpen((v) => !v)}
            className="dl-r flex h-8 w-8 shrink-0 items-center justify-center text-[var(--dl-text-muted)] transition-colors hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
            title="Create new"
            aria-label="Create new"
          >
            <Plus className="h-4 w-4" />
          </button>
          {plusOpen && (
            <div className="dl-menu-shadow dl-r-lg dl-t-sm absolute left-0 top-10 z-50 w-52 bg-[var(--dl-bg-elevated)] p-2">
              <button
                type="button"
                onClick={() => {
                  setPlusOpen(false);
                  openModal({ kind: 'new-file', fileType: 'design', folderId: targetFolderForNew });
                }}
                className={itemCls}
              >
                <LayoutGrid className="h-4 w-4 text-[var(--dl-accent)]" />
                <span>New design</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlusOpen(false);
                  openModal({ kind: 'new-file', fileType: 'whiteboard', folderId: targetFolderForNew });
                }}
                className={itemCls}
              >
                <GitBranch className="h-4 w-4 text-[var(--dl-text-secondary)]" />
                <span>New whiteboard</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlusOpen(false);
                  openModal({ kind: 'new-file', fileType: 'prototype', folderId: targetFolderForNew });
                }}
                className={itemCls}
              >
                <PlayCircle className="h-4 w-4 text-[var(--dl-text-secondary)]" />
                <span>New prototype</span>
              </button>
              <div className="my-1 border-t border-[var(--dl-border)]" />
              <button
                type="button"
                onClick={() => {
                  setPlusOpen(false);
                  openModal({ kind: 'new-project', parentId: targetFolderForNew });
                }}
                className={itemCls}
              >
                <FolderPlus className="h-4 w-4 text-[var(--dl-text-secondary)]" />
                <span>New project</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="dl-no-drag flex shrink-0 items-center gap-2">
        {!isOnline && (
          <span
            className="dl-t-xs dl-r flex items-center gap-1.5 bg-[var(--dl-bg-chip)] px-2 py-1 font-medium text-[var(--dl-warn)]"
            title="Offline mode active — all local features work normally."
          >
            <WifiOff className="h-3.5 w-3.5" />
            Offline
          </span>
        )}
        <button
          type="button"
          onClick={() => toggleTheme()}
          className="dl-r flex h-7 w-7 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          title={`Switch to ${activePalette.isDark ? 'Light' : 'Dark'} theme`}
          aria-label="Toggle light or dark theme"
        >
          {activePalette.isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}

const itemCls =
  'dl-r flex w-full items-center gap-2 px-3 py-2 text-left text-[var(--dl-text)] transition-colors hover:bg-[var(--dl-bg-hover)]';
