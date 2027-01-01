import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Download,
  FolderPlus,
  GitBranch,
  Globe,
  Grid,
  History,
  ImagePlus,
  Keyboard,
  LayoutGrid,
  Loader2,
  Menu,
  Moon,
  Play,
  PlayCircle,
  Plus,
  Save,
  Share2,
  Smartphone,
  Sun,
  WifiOff,
  X
} from 'lucide-react';
import { DraftloomLogo } from './DraftloomLogo';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useUiStore } from '@/store/uiStore';
import { useEditorStore } from '@/store/editorStore';
import { useEditorBarStore } from '@/store/editorBarStore';
import { useToastStore } from '@/store/toastStore';
import { applyThemeToDocument } from '@/lib/applyTheme';
import type { FileType } from '@/types/domain';

function FileTypeIcon({ type, active }: { type: FileType; active: boolean }) {
  const cls = `h-3.5 w-3.5 shrink-0 ${active ? 'text-[var(--dl-text)]' : 'text-[var(--dl-text-muted)]'}`;
  if (type === 'whiteboard') return <GitBranch className={cls} strokeWidth={1.6} />;
  if (type === 'prototype') return <PlayCircle className={cls} strokeWidth={1.6} />;
  return <LayoutGrid className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[var(--dl-accent)]' : 'text-[var(--dl-text-muted)]'}`} strokeWidth={1.6} />;
}

/** Smooth 10px concave inverted corner fillet joining a raised v.2 active tab to the bar surface below */
function TabCornerScoop({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      aria-hidden="true"
      width={10}
      height={10}
      viewBox="0 0 10 10"
      fill="none"
      className={`pointer-events-none absolute bottom-0 ${side === 'left' ? '-left-[10px]' : '-right-[10px]'}`}
    >
      {side === 'left' ? (
        <>
          <path d="M 10 0 A 10 10 0 0 1 0 10 L 10 10 Z" fill="var(--dl-bg-sidebar)" />
          <path d="M 10 0 A 10 10 0 0 1 0 10" stroke="var(--dl-border)" strokeWidth={1} />
        </>
      ) : (
        <>
          <path d="M 0 0 A 10 10 0 0 0 10 10 L 0 10 Z" fill="var(--dl-bg-sidebar)" />
          <path d="M 0 0 A 10 10 0 0 0 10 10" stroke="var(--dl-border)" strokeWidth={1} />
        </>
      )}
    </svg>
  );
}

export function TopTabBar() {
  const openTabs = useWorkspaceStore((s) => s.openTabs);
  const files = useWorkspaceStore((s) => s.files);
  const activeFileTabId = useWorkspaceStore((s) => s.activeFileTabId);
  const activateHomeTab = useWorkspaceStore((s) => s.activateHomeTab);
  const activateFileTab = useWorkspaceStore((s) => s.activateFileTab);
  const closeFileTab = useWorkspaceStore((s) => s.closeFileTab);
  const reorderFileTabs = useWorkspaceStore((s) => s.reorderFileTabs);
  const updateFile = useWorkspaceStore((s) => s.updateFile);
  const currentFolderId = useWorkspaceStore((s) => s.currentFolderId);
  const sidebarSection = useWorkspaceStore((s) => s.sidebarSection);

  const settings = useUiStore((s) => s.settings);
  const systemPrefersDark = useUiStore((s) => s.systemPrefersDark);
  const isOnline = useUiStore((s) => s.isOnline);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const openModal = useUiStore((s) => s.openModal);

  const editorActions = useEditorBarStore((s) => s.actions);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const showGrid8pt = useEditorStore((s) => s.showGrid8pt);
  const toggleGrid8pt = useEditorStore((s) => s.toggleGrid8pt);
  const showLayoutGrids = useEditorStore((s) => s.showLayoutGrids);
  const toggleLayoutGrids = useEditorStore((s) => s.toggleLayoutGrids);
  const setShowShortcutsModal = useEditorStore((s) => s.setShowShortcutsModal);
  const setPresenting = useEditorStore((s) => s.setPresenting);
  const addBreakpointSet = useEditorStore((s) => s.addBreakpointSet);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const toast = useToastStore((s) => s.push);

  const [plusOpen, setPlusOpen] = useState(false);
  const [editorMenuOpen, setEditorMenuOpen] = useState(false);
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const plusRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const tabScrollRef = useRef<HTMLDivElement>(null);
  const tabElsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (plusRef.current && !plusRef.current.contains(e.target as Node)) setPlusOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setEditorMenuOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlusOpen(false);
        setEditorMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  const fileMap = new Map(files.map((f) => [f.id, f]));
  const targetFolderForNew = sidebarSection === 'folder' ? currentFolderId : null;
  const activePalette = applyThemeToDocument(settings.themeConfig, systemPrefersDark);
  const hasActiveFile = activeFileTabId !== null;
  const isDesignEditor = Boolean(editorActions && activeFileTabId === editorActions.fileId);

  useEffect(() => {
    if (!activeFileTabId) return;
    const raf = requestAnimationFrame(() => {
      const el = tabElsRef.current.get(activeFileTabId);
      const box = tabScrollRef.current;
      if (!el || !box) return;
      const scoopPad = 14;
      if (el.offsetLeft - scoopPad < box.scrollLeft) {
        box.scrollLeft = Math.max(0, el.offsetLeft - scoopPad);
      } else if (el.offsetLeft + el.offsetWidth + scoopPad > box.scrollLeft + box.clientWidth) {
        box.scrollLeft = el.offsetLeft + el.offsetWidth + scoopPad - box.clientWidth;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [activeFileTabId, openTabs.length, isDesignEditor]);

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

  const commitRename = async (fileId: string, originalTitle: string) => {
    setRenamingId(null);
    const trimmed = renameDraft.trim();
    if (!trimmed || trimmed === originalTitle) return;
    try {
      await updateFile({ id: fileId, title: trimmed });
      toast({ tone: 'success', message: `Renamed to "${trimmed}"` });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Rename failed' });
    }
  };

  // Reserve space for native Windows minimize / maximize / close overlay buttons at any DPI scaling
  const overlayPadRight = 'max(148px, calc(100vw - env(titlebar-area-width, calc(100vw - 148px)) + 8px))';

  return (
    <header
      className="dl-drag-region dl-t-sm relative z-40 flex h-[48px] shrink-0 flex-col bg-[var(--dl-bg-tabstrip)] select-none"
    >
      {/* Main 44px tab row (4px surface floor beneath flows into raised v.2 active tab => 48px total) */}
      <div
        className="flex h-[44px] w-full min-w-0 shrink-0 items-end gap-1 pl-2"
        style={{ paddingRight: overlayPadRight }}
      >
        {/* Left: Menu (design files), Home button, scrolling open file tabs, "+" */}
        <div className="flex h-full min-w-0 items-end gap-1">
          {isDesignEditor && editorActions && (
            <div ref={menuRef} className="dl-no-drag relative mb-[6px] flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => setEditorMenuOpen((v) => !v)}
                className="flex h-[32px] w-[32px] items-center justify-center rounded-[8px] text-[var(--dl-text-secondary)] transition-colors duration-150 hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
                title="Menu"
                aria-label="Menu"
              >
                <Menu className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </button>

              {editorMenuOpen && (
                <div className="dl-glass dl-r-lg dl-t-sm absolute left-0 top-10 z-50 w-56 p-1.5">
                  <EditorMenuItem icon={<Save className="h-4 w-4" strokeWidth={1.5} />} label="Save now" shortcut="Ctrl+S" onClick={() => { setEditorMenuOpen(false); editorActions.onSaveNow(); }} />
                  <EditorMenuItem label="Undo" shortcut="Ctrl+Z" onClick={() => { setEditorMenuOpen(false); undo(); }} />
                  <EditorMenuItem label="Redo" shortcut="Ctrl+Shift+Z" onClick={() => { setEditorMenuOpen(false); redo(); }} />
                  <EditorMenuItem icon={<History className="h-4 w-4" strokeWidth={1.5} />} label="Version history" onClick={() => { setEditorMenuOpen(false); editorActions.onOpenHistory(); }} />
                  <div className="my-1 h-px bg-[var(--dl-border)]" />
                  <EditorMenuItem
                    icon={<Smartphone className="h-4 w-4" strokeWidth={1.5} />}
                    label="Add breakpoints (D / T / P)"
                    onClick={() => {
                      setEditorMenuOpen(false);
                      addBreakpointSet();
                      setTimeout(editorActions.onFitView, 50);
                      toast({ tone: 'success', message: 'Added linked Desktop • Tablet • Phone' });
                    }}
                  />
                  <EditorMenuItem icon={<ImagePlus className="h-4 w-4" strokeWidth={1.5} />} label="Import image or SVG" onClick={() => { setEditorMenuOpen(false); editorActions.onImportMedia(); }} />
                  <div className="my-1 h-px bg-[var(--dl-border)]" />
                  <EditorMenuItem icon={<Download className="h-4 w-4" strokeWidth={1.5} />} label="Export PNG (2x)" onClick={() => { setEditorMenuOpen(false); editorActions.onExport(null, 2, 'png'); }} />
                  <EditorMenuItem icon={<Download className="h-4 w-4" strokeWidth={1.5} />} label="Export SVG" onClick={() => { setEditorMenuOpen(false); editorActions.onExport(null, 1, 'svg'); }} />
                  <EditorMenuItem icon={<Download className="h-4 w-4" strokeWidth={1.5} />} label="Export PDF" onClick={() => { setEditorMenuOpen(false); editorActions.onExport(null, 1, 'pdf'); }} />
                  <EditorMenuItem icon={<Code2 className="h-4 w-4" strokeWidth={1.5} />} label="Export React + Tailwind" onClick={() => { setEditorMenuOpen(false); editorActions.onExportReact(); }} />
                  <EditorMenuItem icon={<Globe className="h-4 w-4" strokeWidth={1.5} />} label="Export Static Site" onClick={() => { setEditorMenuOpen(false); editorActions.onExportStaticSite(); }} />
                  <div className="my-1 h-px bg-[var(--dl-border)]" />
                  <EditorMenuItem icon={<Grid className="h-4 w-4" strokeWidth={1.5} />} label={showGrid8pt ? 'Hide 8pt grid' : 'Show 8pt grid'} onClick={() => { toggleGrid8pt(); setEditorMenuOpen(false); }} />
                  <EditorMenuItem icon={<LayoutGrid className="h-4 w-4" strokeWidth={1.5} />} label={showLayoutGrids ? 'Hide column grids' : 'Show column grids'} onClick={() => { toggleLayoutGrids(); setEditorMenuOpen(false); }} />
                  <EditorMenuItem
                    icon={activePalette.isDark ? <Sun className="h-4 w-4" strokeWidth={1.5} /> : <Moon className="h-4 w-4" strokeWidth={1.5} />}
                    label={`Switch to ${activePalette.isDark ? 'light' : 'dark'} theme`}
                    onClick={() => { toggleTheme(); setEditorMenuOpen(false); }}
                  />
                  <EditorMenuItem icon={<Keyboard className="h-4 w-4" strokeWidth={1.5} />} label="Keyboard shortcuts" onClick={() => { setEditorMenuOpen(false); setShowShortcutsModal(true); }} />
                </div>
              )}
            </div>
          )}

          {/* Home button */}
          <button
            type="button"
            onClick={() => activateHomeTab()}
            className={`dl-no-drag mb-[6px] flex h-[32px] shrink-0 items-center gap-1.5 rounded-[8px] px-2 font-medium transition-colors duration-150 ${
              !hasActiveFile
                ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)] shadow-sm'
                : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
            }`}
            title="Home"
            aria-label="Home"
          >
            <DraftloomLogo size={18} />
            {!hasActiveFile && <span className="hidden text-[12px] sm:inline">Draftloom</span>}
          </button>

          {/* Scrolling open file tabs (v.2 style: raised active tab w/ smooth bottom concave curves) */}
          <div
            ref={tabScrollRef}
            onWheel={(e) => {
              const el = tabScrollRef.current;
              if (!el || el.scrollWidth <= el.clientWidth) return;
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                el.scrollLeft += e.deltaY;
              }
            }}
            className="dl-no-drag dl-no-scrollbar relative flex h-full min-w-0 shrink items-end gap-[4px] overflow-x-auto overflow-y-hidden px-[12px] pt-[8px]"
          >
            {openTabs.map((tab) => {
              const file = fileMap.get(tab.fileId) ?? tab.file;
              if (!file) return null;
              const active = activeFileTabId === tab.fileId;
              const isRenaming = renamingId === tab.fileId;

              return (
                <div
                  key={tab.fileId}
                  ref={(node) => {
                    if (node) tabElsRef.current.set(tab.fileId, node);
                    else tabElsRef.current.delete(tab.fileId);
                  }}
                  draggable={!isRenaming}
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
                  onDoubleClick={() => {
                    setRenameDraft(file.title);
                    setRenamingId(tab.fileId);
                  }}
                  className={`group relative flex shrink-0 items-center gap-1.5 pl-3 pr-2 transition-colors duration-150 ${
                    active
                      ? 'z-10 h-[36px] min-w-[100px] max-w-[196px] rounded-t-[12px] border-x border-t border-[var(--dl-border)] bg-[var(--dl-bg-sidebar)] text-[var(--dl-text)]'
                      : 'mb-[4px] h-[30px] min-w-[84px] max-w-[172px] rounded-[9px] text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
                  } ${draggingTabId === tab.fileId ? 'opacity-50' : ''}`}
                  title={file.title}
                >
                  {active && (
                    <>
                      <TabCornerScoop side="left" />
                      <TabCornerScoop side="right" />
                      {/* Mask the bottom 1px seam directly below the active tab */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-[1px] left-0 right-0 h-[2px] bg-[var(--dl-bg-sidebar)]"
                      />
                    </>
                  )}

                  <FileTypeIcon type={file.type} active={active} />

                  {isRenaming ? (
                    <input
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => commitRename(file.id, file.title)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(file.id, file.title);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      className="w-28 rounded bg-[var(--dl-bg-input)] px-1.5 py-0.5 text-[12px] font-medium text-[var(--dl-text)] focus:outline-none focus:ring-1 focus:ring-[var(--dl-accent)]"
                    />
                  ) : (
                    <span className="truncate text-[12px] font-medium">{file.title}</span>
                  )}

                  <button
                    type="button"
                    aria-label={`Close ${file.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      closeFileTab(tab.fileId);
                    }}
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] text-[var(--dl-text-muted)] transition-opacity duration-150 hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)] ${
                      active ? 'opacity-75' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <X className="h-3 w-3" strokeWidth={1.75} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* "+" New file/project button */}
          <div className="dl-no-drag relative mb-[6px] shrink-0" ref={plusRef}>
            <button
              type="button"
              onClick={() => setPlusOpen((v) => !v)}
              className="flex h-[32px] w-[32px] items-center justify-center rounded-[8px] text-[var(--dl-text-muted)] transition-colors duration-150 hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
              title="Create new"
              aria-label="Create new"
            >
              <Plus className="h-[16px] w-[16px]" strokeWidth={1.75} />
            </button>
            {plusOpen && (
              <div className="dl-menu-shadow dl-r-lg dl-t-sm absolute left-0 top-10 z-50 w-52 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-2">
                <button
                  type="button"
                  onClick={() => {
                    setPlusOpen(false);
                    openModal({ kind: 'new-file', fileType: 'design', folderId: targetFolderForNew });
                  }}
                  className={itemCls}
                >
                  <LayoutGrid className="h-4 w-4 text-[var(--dl-accent)]" strokeWidth={1.5} />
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
                  <GitBranch className="h-4 w-4 text-[var(--dl-text-secondary)]" strokeWidth={1.5} />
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
                  <PlayCircle className="h-4 w-4 text-[var(--dl-text-secondary)]" strokeWidth={1.5} />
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
                  <FolderPlus className="h-4 w-4 text-[var(--dl-text-secondary)]" strokeWidth={1.5} />
                  <span>New project</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Empty draggable spacer — drags window & double-click maximizes */}
        <div className="dl-drag-region h-full min-w-4 flex-1" />

        {/* Right: Save status, Preview, Share (design files) OR Offline + Theme toggle (Home/other) */}
        <div className="dl-no-drag mb-[6px] flex shrink-0 items-center gap-1.5">
          {!isOnline && (
            <span
              className="dl-t-xs dl-r flex items-center gap-1.5 bg-[var(--dl-bg-chip)] px-2 py-1 font-medium text-[var(--dl-warn)]"
              title="Offline mode active — all local features work normally."
            >
              <WifiOff className="h-3.5 w-3.5" />
              Offline
            </span>
          )}

          {isDesignEditor && editorActions ? (
            <>
              <span
                className="flex h-[28px] w-[28px] items-center justify-center rounded-[7px] text-[var(--dl-text-muted)]"
                title={saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'All changes saved' : 'Unsaved changes'}
                aria-label={saveStatus}
              >
                {saveStatus === 'saving' ? (
                  <Loader2 className="h-[14px] w-[14px] animate-spin" strokeWidth={1.75} />
                ) : saveStatus === 'saved' ? (
                  <Check className="h-[14px] w-[14px] text-[var(--dl-success)]" strokeWidth={1.75} />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                )}
              </span>

              <button
                type="button"
                onClick={() => setPresenting(true)}
                className="dl-t-sm flex h-[30px] items-center gap-1.5 rounded-[8px] bg-[var(--dl-bg-hover)] px-3 font-medium text-[var(--dl-text)] transition-colors duration-150 hover:opacity-90"
                title="Preview prototype"
              >
                <Play className="h-[13px] w-[13px]" strokeWidth={1.5} />
                <span>Preview</span>
              </button>

              <button
                type="button"
                onClick={() => editorActions.onOpenShare()}
                className="dl-t-sm flex h-[30px] items-center gap-1.5 rounded-[8px] bg-[var(--dl-accent)] px-3 font-medium text-[var(--dl-accent-text)] transition-colors duration-150 hover:bg-[var(--dl-accent-hover)]"
                title="Share & export"
              >
                <Share2 className="h-[13px] w-[13px]" strokeWidth={1.5} />
                <span>Share</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => toggleTheme()}
              className="flex h-[32px] w-[32px] items-center justify-center rounded-[8px] text-[var(--dl-text-secondary)] transition-colors duration-150 hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
              title={`Switch to ${activePalette.isDark ? 'Light' : 'Dark'} theme`}
              aria-label="Toggle light or dark theme"
            >
              {activePalette.isDark ? <Sun className="h-[16px] w-[16px]" strokeWidth={1.5} /> : <Moon className="h-[16px] w-[16px]" strokeWidth={1.5} />}
            </button>
          )}
        </div>
      </div>

      {/* Bottom 4px continuous floor seamlessly catching the active v.2 tab's concave curves */}
      <div
        className={`h-[4px] w-full shrink-0 border-b border-[var(--dl-border)] transition-colors duration-150 ${
          hasActiveFile ? 'bg-[var(--dl-bg-sidebar)]' : 'bg-[var(--dl-bg-tabstrip)]'
        }`}
      />
    </header>
  );
}

function EditorMenuItem({
  icon,
  label,
  shortcut,
  onClick
}: {
  icon?: React.ReactNode;
  label: string;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="dl-r flex w-full items-center justify-between gap-3 px-2 py-1.5 text-left text-[var(--dl-text)] transition-colors duration-150 hover:bg-[var(--dl-bg-hover)]"
    >
      <span className="flex items-center gap-2 truncate">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      {shortcut && <span className="font-mono text-[10px] text-[var(--dl-text-muted)]">{shortcut}</span>}
    </button>
  );
}

const itemCls =
  'dl-r flex w-full items-center gap-2 px-3 py-2 text-left text-[var(--dl-text)] transition-colors duration-150 hover:bg-[var(--dl-bg-hover)]';
