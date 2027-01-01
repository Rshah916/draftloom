import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronUp,
  Circle,
  Frame,
  Hand,
  Hexagon,
  ImagePlus,
  MessageSquare,
  Minus,
  MousePointer2,
  PenTool,
  Plus,
  Square,
  Type
} from 'lucide-react';
import { useEditorStore } from '@/store/editorStore';
import { FRAME_PRESETS, type EditorTool } from '@/types/editor';

// One icon set (Lucide), one size (16px), one stroke width (1.75)
const IC = { className: 'h-4 w-4', strokeWidth: 1.75 };

export function FloatingZoomBar({
  onFitView,
  onImportMedia
}: {
  onFitView: () => void;
  onImportMedia: () => void;
}) {
  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);
  const zoom = useEditorStore((s) => s.zoom);
  const panX = useEditorStore((s) => s.panX);
  const panY = useEditorStore((s) => s.panY);
  const setViewport = useEditorStore((s) => s.setViewport);
  const createNode = useEditorStore((s) => s.createNode);
  const activePageId = useEditorStore((s) => s.activePageId);

  const [lastShape, setLastShape] = useState<'rect' | 'ellipse' | 'polygon'>('rect');
  const [lastLine, setLastLine] = useState<'line' | 'arrow' | 'pen'>('line');
  const [openGroup, setOpenGroup] = useState<'frame' | 'shape' | 'line' | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setOpenGroup(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenGroup(null);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, []);

  const isShapeActive = tool === 'rect' || tool === 'ellipse' || tool === 'polygon';
  const isLineActive = tool === 'line' || tool === 'arrow' || tool === 'pen';

  const shapeIcon =
    lastShape === 'ellipse' ? <Circle {...IC} /> : lastShape === 'polygon' ? <Hexagon {...IC} /> : <Square {...IC} />;
  const lineIcon =
    lastLine === 'arrow' ? <ArrowRight {...IC} /> : lastLine === 'pen' ? <PenTool {...IC} /> : <Minus {...IC} />;

  const btnCls = (active: boolean) =>
    `dl-r flex h-8 w-8 items-center justify-center transition-colors ${
      active
        ? 'bg-[var(--dl-accent)] text-[var(--dl-accent-text)]'
        : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
    }`;

  const selectTool = (t: EditorTool) => {
    setOpenGroup(null);
    setTool(t);
  };

  return (
    <div
      ref={barRef}
      className="dl-menu-shadow dl-r-float pointer-events-auto flex items-center gap-0.5 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] px-2 py-1.5"
    >
      {/* Select */}
      <button type="button" onClick={() => selectTool('select')} className={btnCls(tool === 'select')} title="Select (V)" aria-label="Select (V)">
        <MousePointer2 {...IC} />
      </button>

      {/* Hand */}
      <button type="button" onClick={() => selectTool('hand')} className={btnCls(tool === 'hand')} title="Hand / Pan (H)" aria-label="Hand (H)">
        <Hand {...IC} />
      </button>

      {/* Frame (with preset chevron) */}
      <div className="relative flex items-center">
        <button type="button" onClick={() => selectTool('frame')} className={btnCls(tool === 'frame' || tool === 'section')} title="Frame (F)" aria-label="Frame (F)">
          <Frame {...IC} />
        </button>
        <button
          type="button"
          onClick={() => setOpenGroup(openGroup === 'frame' ? null : 'frame')}
          className="dl-r-sm flex h-8 w-4 items-center justify-center text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          title="Frame presets"
          aria-label="Frame presets"
        >
          <ChevronUp className="h-3 w-3" strokeWidth={1.75} />
        </button>
        {openGroup === 'frame' && (
          <div className="dl-menu-shadow dl-r-lg dl-t-xs absolute bottom-11 left-0 z-50 w-52 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-1.5">
            {FRAME_PRESETS.slice(0, 5).map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setOpenGroup(null);
                  if (!activePageId) return;
                  createNode({
                    type: 'frame',
                    pageId: activePageId,
                    name: p.category,
                    x: Math.round((-panX + 120) / zoom),
                    y: Math.round((-panY + 100) / zoom),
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
            <div className="my-1 h-px bg-[var(--dl-border)]" />
            <button
              type="button"
              onClick={() => selectTool('section')}
              className="dl-r flex w-full items-center justify-between px-2 py-1.5 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
            >
              <span>Section</span>
              <span className="font-mono text-[10px] text-[var(--dl-text-muted)]">S</span>
            </button>
          </div>
        )}
      </div>

      {/* Shape group: Rectangle, Ellipse, Polygon, Image */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => selectTool(lastShape)}
          className={btnCls(isShapeActive)}
          title={lastShape === 'rect' ? 'Rectangle (R)' : lastShape === 'ellipse' ? 'Ellipse (O)' : 'Polygon'}
          aria-label="Shape"
        >
          {shapeIcon}
        </button>
        <button
          type="button"
          onClick={() => setOpenGroup(openGroup === 'shape' ? null : 'shape')}
          className="dl-r-sm flex h-8 w-4 items-center justify-center text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          title="Shapes & image"
          aria-label="Shapes menu"
        >
          <ChevronUp className="h-3 w-3" strokeWidth={1.75} />
        </button>
        {openGroup === 'shape' && (
          <div className="dl-menu-shadow dl-r-lg dl-t-xs absolute bottom-11 left-0 z-50 w-44 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-1.5">
            <DropItem icon={<Square {...IC} />} label="Rectangle" shortcut="R" onClick={() => { setLastShape('rect'); selectTool('rect'); }} />
            <DropItem icon={<Circle {...IC} />} label="Ellipse" shortcut="O" onClick={() => { setLastShape('ellipse'); selectTool('ellipse'); }} />
            <DropItem icon={<Hexagon {...IC} />} label="Polygon" onClick={() => { setLastShape('polygon'); selectTool('polygon'); }} />
            <div className="my-1 h-px bg-[var(--dl-border)]" />
            <DropItem icon={<ImagePlus {...IC} />} label="Image / SVG…" onClick={() => { setOpenGroup(null); onImportMedia(); }} />
          </div>
        )}
      </div>

      {/* Line / Pen group: Line, Arrow, Pen */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => selectTool(lastLine)}
          className={btnCls(isLineActive)}
          title={lastLine === 'line' ? 'Line (L)' : lastLine === 'arrow' ? 'Arrow (A)' : 'Pen (P)'}
          aria-label="Line or Pen"
        >
          {lineIcon}
        </button>
        <button
          type="button"
          onClick={() => setOpenGroup(openGroup === 'line' ? null : 'line')}
          className="dl-r-sm flex h-8 w-4 items-center justify-center text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          title="Line, Arrow & Pen"
          aria-label="Line and Pen menu"
        >
          <ChevronUp className="h-3 w-3" strokeWidth={1.75} />
        </button>
        {openGroup === 'line' && (
          <div className="dl-menu-shadow dl-r-lg dl-t-xs absolute bottom-11 left-0 z-50 w-40 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-1.5">
            <DropItem icon={<Minus {...IC} />} label="Line" shortcut="L" onClick={() => { setLastLine('line'); selectTool('line'); }} />
            <DropItem icon={<ArrowRight {...IC} />} label="Arrow" shortcut="A" onClick={() => { setLastLine('arrow'); selectTool('arrow'); }} />
            <DropItem icon={<PenTool {...IC} />} label="Pen" shortcut="P" onClick={() => { setLastLine('pen'); selectTool('pen'); }} />
          </div>
        )}
      </div>

      {/* Text */}
      <button type="button" onClick={() => selectTool('text')} className={btnCls(tool === 'text')} title="Text (T)" aria-label="Text (T)">
        <Type {...IC} />
      </button>

      {/* Comment */}
      <button type="button" onClick={() => selectTool('comment')} className={btnCls(tool === 'comment')} title="Comment (C)" aria-label="Comment (C)">
        <MessageSquare {...IC} />
      </button>

      <div className="mx-1.5 h-5 w-px bg-[var(--dl-border)]" />

      {/* Zoom */}
      <button
        type="button"
        onClick={() => setViewport(zoom / 1.25, panX, panY)}
        className="dl-r flex h-8 w-7 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
        title="Zoom out (Ctrl+-)"
        aria-label="Zoom out"
      >
        <Minus {...IC} />
      </button>
      <button
        type="button"
        onClick={onFitView}
        className="dl-r dl-t-xs h-8 min-w-[46px] px-1.5 font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
        title="Click to fit canvas (Shift+1)"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => setViewport(zoom * 1.25, panX, panY)}
        className="dl-r flex h-8 w-7 items-center justify-center text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
        title="Zoom in (Ctrl++)"
        aria-label="Zoom in"
      >
        <Plus {...IC} />
      </button>
    </div>
  );
}

function DropItem({
  icon,
  label,
  shortcut,
  onClick
}: {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="dl-r flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
    >
      <span className="flex items-center gap-2">
        {icon}
        <span>{label}</span>
      </span>
      {shortcut && <span className="font-mono text-[10px] text-[var(--dl-text-muted)]">{shortcut}</span>}
    </button>
  );
}
