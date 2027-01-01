import {
  ArrowRight,
  Circle,
  Frame,
  Grid,
  Hand,
  ImagePlus,
  Keyboard,
  LayoutGrid,
  Minus,
  MousePointer2,
  PenTool,
  Redo2,
  Square,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { useEditorStore } from '@/store/editorStore';
import { FRAME_PRESETS, type EditorTool } from '@/types/editor';
import { useState } from 'react';

const TOOLS: Array<{ id: EditorTool; label: string; key: string; icon: React.ReactNode }> = [
  { id: 'select', label: 'Select', key: 'V', icon: <MousePointer2 className="h-4 w-4" /> },
  { id: 'hand', label: 'Hand / Pan', key: 'H', icon: <Hand className="h-4 w-4" /> },
  { id: 'frame', label: 'Frame', key: 'F', icon: <Frame className="h-4 w-4" /> },
  { id: 'section', label: 'Section', key: 'S', icon: <LayoutGrid className="h-4 w-4" /> },
  { id: 'rect', label: 'Rectangle', key: 'R', icon: <Square className="h-4 w-4" /> },
  { id: 'ellipse', label: 'Ellipse', key: 'O', icon: <Circle className="h-4 w-4" /> },
  { id: 'line', label: 'Line', key: 'L', icon: <Minus className="h-4 w-4" /> },
  { id: 'arrow', label: 'Arrow', key: 'A', icon: <ArrowRight className="h-4 w-4" /> },
  { id: 'pen', label: 'Pen', key: 'P', icon: <PenTool className="h-4 w-4" /> },
  { id: 'text', label: 'Text', key: 'T', icon: <Type className="h-4 w-4" /> }
];

export function EditorToolbar({
  onImportMedia,
  onFitView
}: {
  onImportMedia: () => void;
  onFitView: () => void;
}) {
  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);
  const canUndo = useEditorStore((s) => s.canUndo);
  const canRedo = useEditorStore((s) => s.canRedo);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const zoom = useEditorStore((s) => s.zoom);
  const panX = useEditorStore((s) => s.panX);
  const panY = useEditorStore((s) => s.panY);
  const setViewport = useEditorStore((s) => s.setViewport);
  const showGrid8pt = useEditorStore((s) => s.showGrid8pt);
  const toggleGrid8pt = useEditorStore((s) => s.toggleGrid8pt);
  const setShowShortcutsModal = useEditorStore((s) => s.setShowShortcutsModal);
  const createNode = useEditorStore((s) => s.createNode);
  const activePageId = useEditorStore((s) => s.activePageId);

  const [presetOpen, setPresetOpen] = useState(false);

  return (
    <div className="dl-menu-shadow dl-r-lg pointer-events-auto flex items-center gap-1 bg-[var(--dl-bg-elevated)] px-2 py-1.5">
      {TOOLS.map((t) => {
        const active = tool === t.id;
        return (
          <div key={t.id} className="relative">
            <button
              type="button"
              onClick={() => {
                setTool(t.id);
                if (t.id === 'frame') setPresetOpen((v) => !v);
                else setPresetOpen(false);
              }}
              className={`dl-r flex h-8 w-8 items-center justify-center transition-colors ${
                active
                  ? 'bg-[var(--dl-accent)] text-[var(--dl-accent-text)]'
                  : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
              }`}
              title={`${t.label} (${t.key})`}
              aria-label={`${t.label} (${t.key})`}
            >
              {t.icon}
            </button>
            {t.id === 'frame' && presetOpen && (
              <div className="dl-menu-shadow dl-r-lg dl-t-xs absolute bottom-11 left-0 z-50 w-52 bg-[var(--dl-bg-elevated)] p-2">
                <div className="px-2 py-1 font-semibold text-[var(--dl-text-muted)]">Insert frame preset</div>
                {FRAME_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setPresetOpen(false);
                      if (!activePageId) return;
                      createNode({
                        type: 'frame',
                        pageId: activePageId,
                        name: p.category,
                        x: Math.round((-panX + 120) / zoom),
                        y: Math.round((-panY + 80) / zoom),
                        width: p.width,
                        height: p.height
                      });
                      setTool('select');
                    }}
                    className="dl-r flex w-full items-center justify-between px-2 py-1.5 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
                  >
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <div className="mx-1 h-5 w-px bg-[var(--dl-border-strong)]" />

      <button
        type="button"
        onClick={onImportMedia}
        className="dl-r flex h-8 w-8 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
        title="Import image or SVG"
        aria-label="Import image or SVG"
      >
        <ImagePlus className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={toggleGrid8pt}
        className={`dl-r flex h-8 w-8 items-center justify-center transition-colors ${
          showGrid8pt
            ? 'bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]'
            : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
        }`}
        title="Toggle 8pt dot grid"
        aria-label="Toggle 8pt dot grid"
      >
        <Grid className="h-4 w-4" />
      </button>

      <div className="mx-1 h-5 w-px bg-[var(--dl-border-strong)]" />

      <button
        type="button"
        disabled={!canUndo}
        onClick={undo}
        className="dl-r flex h-8 w-8 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] disabled:opacity-35"
        title="Undo (Ctrl+Z)"
        aria-label="Undo"
      >
        <Undo2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        disabled={!canRedo}
        onClick={redo}
        className="dl-r flex h-8 w-8 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] disabled:opacity-35"
        title="Redo (Ctrl+Shift+Z)"
        aria-label="Redo"
      >
        <Redo2 className="h-4 w-4" />
      </button>

      <div className="mx-1 h-5 w-px bg-[var(--dl-border-strong)]" />

      <button
        type="button"
        onClick={() => setViewport(zoom / 1.2, panX, panY)}
        className="dl-r flex h-8 w-7 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)]"
        title="Zoom out"
        aria-label="Zoom out"
      >
        <ZoomOut className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onFitView}
        className="dl-r dl-t-xs h-8 min-w-[44px] px-1 font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
        title="Click to fit canvas (Shift+1)"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => setViewport(zoom * 1.2, panX, panY)}
        className="dl-r flex h-8 w-7 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)]"
        title="Zoom in"
        aria-label="Zoom in"
      >
        <ZoomIn className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={() => setShowShortcutsModal(true)}
        className="dl-r flex h-8 w-8 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
        title="Keyboard shortcuts"
        aria-label="Keyboard shortcuts"
      >
        <Keyboard className="h-4 w-4" />
      </button>
    </div>
  );
}
