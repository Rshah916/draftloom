import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Download,
  Globe,
  Grid,
  History,
  ImagePlus,
  Keyboard,
  LayoutGrid,
  Loader2,
  Menu,
  Play,
  Save,
  Share2,
  Smartphone,
  X
} from 'lucide-react';
import { useEditorStore } from '@/store/editorStore';
import { useToastStore } from '@/store/toastStore';

const ICON_PROPS = { className: 'h-4 w-4', strokeWidth: 1.75 };

export function TopEditorBar({
  fileTitle,
  onRenameFile,
  onImportMedia,
  onFitView,
  onExport,
  onExportReact,
  onExportStaticSite,
  onOpenHistory,
  onSaveNow
}: {
  fileTitle: string;
  onRenameFile: (title: string) => void;
  onImportMedia: () => void;
  onFitView: () => void;
  onExport: (nodeId: string | null, scale: 1 | 2 | 3, format: 'png' | 'svg' | 'pdf') => void;
  onExportReact: () => void;
  onExportStaticSite: () => void;
  onOpenHistory: () => void;
  onSaveNow: () => void;
}) {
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

  const [menuOpen, setMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(fileTitle);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftTitle(fileTitle);
  }, [fileTitle]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setShareOpen(false);
      }
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, []);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== fileTitle) onRenameFile(trimmed);
    else setDraftTitle(fileTitle);
  };

  return (
    <>
      {/* Minimal top bar: ONLY Menu, File Name, Preview, Share */}
      <header className="relative z-40 grid h-10 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-[var(--dl-border)] bg-[var(--dl-bg-sidebar)] px-2.5">
        {/* Left: Menu */}
        <div ref={menuRef} className="relative flex items-center">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="dl-r flex h-8 w-8 items-center justify-center text-[var(--dl-text-secondary)] transition-colors hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
            title="Menu"
            aria-label="Menu"
          >
            <Menu {...ICON_PROPS} />
          </button>

          {menuOpen && (
            <div className="dl-menu-shadow dl-r-lg dl-t-xs absolute left-0 top-10 z-50 w-56 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-1.5">
              <MenuItem icon={<Save {...ICON_PROPS} />} label="Save now" shortcut="Ctrl+S" onClick={() => { setMenuOpen(false); onSaveNow(); }} />
              <MenuItem label="Undo" shortcut="Ctrl+Z" onClick={() => { setMenuOpen(false); undo(); }} />
              <MenuItem label="Redo" shortcut="Ctrl+Shift+Z" onClick={() => { setMenuOpen(false); redo(); }} />
              <MenuItem icon={<History {...ICON_PROPS} />} label="Version history" onClick={() => { setMenuOpen(false); onOpenHistory(); }} />
              <div className="my-1 h-px bg-[var(--dl-border)]" />
              <MenuItem
                icon={<Smartphone {...ICON_PROPS} />}
                label="Add breakpoints (D / T / P)"
                onClick={() => {
                  setMenuOpen(false);
                  addBreakpointSet();
                  setTimeout(onFitView, 50);
                  toast({ tone: 'success', message: 'Added linked Desktop • Tablet • Phone' });
                }}
              />
              <MenuItem icon={<ImagePlus {...ICON_PROPS} />} label="Import image or SVG" onClick={() => { setMenuOpen(false); onImportMedia(); }} />
              <div className="my-1 h-px bg-[var(--dl-border)]" />
              <MenuItem icon={<Download {...ICON_PROPS} />} label="Export PNG (2x)" onClick={() => { setMenuOpen(false); onExport(null, 2, 'png'); }} />
              <MenuItem icon={<Download {...ICON_PROPS} />} label="Export SVG" onClick={() => { setMenuOpen(false); onExport(null, 1, 'svg'); }} />
              <MenuItem icon={<Download {...ICON_PROPS} />} label="Export PDF" onClick={() => { setMenuOpen(false); onExport(null, 1, 'pdf'); }} />
              <MenuItem icon={<Code2 {...ICON_PROPS} />} label="Export React + Tailwind" onClick={() => { setMenuOpen(false); onExportReact(); }} />
              <MenuItem icon={<Globe {...ICON_PROPS} />} label="Export Static Site" onClick={() => { setMenuOpen(false); onExportStaticSite(); }} />
              <div className="my-1 h-px bg-[var(--dl-border)]" />
              <MenuItem icon={<Grid {...ICON_PROPS} />} label={showGrid8pt ? 'Hide 8pt grid' : 'Show 8pt grid'} onClick={() => { toggleGrid8pt(); setMenuOpen(false); }} />
              <MenuItem icon={<LayoutGrid {...ICON_PROPS} />} label={showLayoutGrids ? 'Hide column grids' : 'Show column grids'} onClick={() => { toggleLayoutGrids(); setMenuOpen(false); }} />
              <MenuItem icon={<Keyboard {...ICON_PROPS} />} label="Keyboard shortcuts" onClick={() => { setMenuOpen(false); setShowShortcutsModal(true); }} />
            </div>
          )}
        </div>

        {/* Center: File Name */}
        <div className="flex min-w-0 items-center justify-center gap-2">
          {editingTitle ? (
            <input
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') {
                  setDraftTitle(fileTitle);
                  setEditingTitle(false);
                }
              }}
              className="dl-r-sm dl-t-base w-56 bg-[var(--dl-bg-input)] px-2 py-0.5 text-center font-medium text-[var(--dl-text)] focus:outline-none focus:ring-1 focus:ring-[var(--dl-accent)]"
            />
          ) : (
            <button
              type="button"
              onDoubleClick={() => setEditingTitle(true)}
              className="dl-t-base max-w-[280px] truncate font-medium text-[var(--dl-text)] hover:opacity-80"
              title="Double-click to rename file"
            >
              {fileTitle}
            </button>
          )}
          <span className="flex items-center text-[var(--dl-text-muted)]" title={saveStatus}>
            {saveStatus === 'saving' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
            ) : saveStatus === 'saved' ? (
              <Check className="h-3.5 w-3.5 text-[var(--dl-success)]" strokeWidth={1.75} />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            )}
          </span>
        </div>

        {/* Right: Preview & Share */}
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setPresenting(true)}
            className="dl-r dl-t-sm flex h-7 items-center gap-1.5 bg-[var(--dl-bg-input)] px-2.5 font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
            title="Preview prototype"
          >
            <Play {...ICON_PROPS} />
            <span>Preview</span>
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="dl-r dl-t-sm flex h-7 items-center gap-1.5 bg-[var(--dl-accent)] px-2.5 font-medium text-[var(--dl-accent-text)] hover:bg-[var(--dl-accent-hover)]"
            title="Share & export"
          >
            <Share2 {...ICON_PROPS} />
            <span>Share</span>
          </button>
        </div>
      </header>

      {/* Honest Offline Share Modal */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setShareOpen(false)}
        >
          <div className="dl-menu-shadow dl-r-lg w-full max-w-md space-y-4 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-5 text-[var(--dl-text)]">
            <div className="flex items-center justify-between">
              <h2 className="dl-t-base font-semibold">Share & Export</h2>
              <button type="button" onClick={() => setShareOpen(false)} className="text-[var(--dl-text-muted)]">
                <X {...ICON_PROPS} />
              </button>
            </div>
            <div className="dl-r dl-t-xs bg-[var(--dl-bg-surface)] p-3 leading-relaxed text-[var(--dl-text-secondary)]">
              <strong className="text-[var(--dl-text)]">Cloud share links need internet</strong> (optional Supabase free tier — not connected yet). Everything works 100% locally with zero limits:
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { setShareOpen(false); onExport(null, 2, 'png'); }}
                className="dl-r dl-t-xs flex items-center justify-center gap-1.5 bg-[var(--dl-bg-input)] py-2.5 font-medium hover:bg-[var(--dl-bg-hover)]"
              >
                <Download {...ICON_PROPS} /> PNG (2x)
              </button>
              <button
                type="button"
                onClick={() => { setShareOpen(false); onExport(null, 1, 'pdf'); }}
                className="dl-r dl-t-xs flex items-center justify-center gap-1.5 bg-[var(--dl-bg-input)] py-2.5 font-medium hover:bg-[var(--dl-bg-hover)]"
              >
                <Download {...ICON_PROPS} /> PDF Deck
              </button>
              <button
                type="button"
                onClick={() => { setShareOpen(false); onExportReact(); }}
                className="dl-r dl-t-xs flex items-center justify-center gap-1.5 bg-[var(--dl-bg-input)] py-2.5 font-medium hover:bg-[var(--dl-bg-hover)]"
              >
                <Code2 {...ICON_PROPS} /> React + Tailwind
              </button>
              <button
                type="button"
                onClick={() => { setShareOpen(false); onExportStaticSite(); }}
                className="dl-r dl-t-xs flex items-center justify-center gap-1.5 bg-[var(--dl-accent)] py-2.5 font-medium text-[var(--dl-accent-text)]"
              >
                <Globe {...ICON_PROPS} /> Static HTML Site
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MenuItem({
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
      className="dl-r flex w-full items-center justify-between gap-3 px-2 py-1.5 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
    >
      <span className="flex items-center gap-2 truncate">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      {shortcut && <span className="font-mono text-[10px] text-[var(--dl-text-muted)]">{shortcut}</span>}
    </button>
  );
}
