import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Circle,
  Component,
  Frame,
  Hand,
  Hexagon,
  ImagePlus,
  MessageSquare,
  Minus,
  MousePointer2,
  PenTool,
  Plus,
  Smartphone,
  Square,
  Type
} from 'lucide-react';
import { useEditorStore } from '@/store/editorStore';
import { useToastStore } from '@/store/toastStore';
import { FRAME_PRESETS, type EditorTool } from '@/types/editor';

// One icon set (Lucide), 18px outline icons with 1.5 stroke weight
const IC = { className: 'h-[18px] w-[18px]', strokeWidth: 1.5 };

const MENU_WIDTH = 240;
const MENU_RADIUS = 24;
const MENU_PAD = 8;
const ROW_HEIGHT = 44;
const NECK_GAP = 14;
const BAR_HEIGHT = 56;
const BAR_RADIUS = BAR_HEIGHT / 2; // 28

interface InsertMenuItem {
  id: 'image' | 'component' | 'device-frame';
  label: string;
  icon: React.ReactNode;
  action: () => void;
}

/**
 * Builds the continuous single-shape silhouette joining the upward insert menu
 * and the glowing "+" circular end-cap of the 56px bottom toolbar.
 */
function buildUnifiedMenuPaths(rowCount: number) {
  const hBody = rowCount * ROW_HEIGHT + MENU_PAD * 2;
  const barTop = hBody + NECK_GAP;
  const barCenterY = barTop + BAR_RADIUS;
  const hTotal = barTop + BAR_HEIGHT;
  const r = MENU_RADIUS;
  const w = MENU_WIDTH;
  const stemRight = 54; // Aligns cleanly in the gap between "+" (x=8..48) and Select (x=54..94)
  const filletStart = stemRight + NECK_GAP + 6; // 74 — smooth monotonic concave curve (no pinch/slit)

  // Closed path for translucent blurred backdrop + clip-path
  const fillPath = [
    `M 0 ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    `H ${w - r}`,
    `A ${r} ${r} 0 0 1 ${w} ${r}`,
    `V ${hBody - r}`,
    `A ${r} ${r} 0 0 1 ${w - r} ${hBody}`,
    `H ${filletStart}`,
    `C ${stemRight + 8} ${hBody}, ${stemRight} ${hBody + 5}, ${stemRight} ${barTop}`,
    `L ${stemRight} ${barTop + 3}`,
    `L ${BAR_HEIGHT} ${barTop + 3}`,
    `L ${BAR_HEIGHT} ${barCenterY}`,
    `A ${BAR_RADIUS} ${BAR_RADIUS} 0 0 1 ${BAR_RADIUS} ${hTotal}`,
    `A ${BAR_RADIUS} ${BAR_RADIUS} 0 0 1 0 ${barCenterY}`,
    'Z'
  ].join(' ');

  // Open stroke path (0.5px inset) leaving bottom open so it fuses seamlessly into #141414 bar
  const strokePath = [
    `M 0.5 ${barCenterY}`,
    `V ${r}`,
    `A ${r - 0.5} ${r - 0.5} 0 0 1 ${r} 0.5`,
    `H ${w - r}`,
    `A ${r - 0.5} ${r - 0.5} 0 0 1 ${w - 0.5} ${r}`,
    `V ${hBody - r}`,
    `A ${r - 0.5} ${r - 0.5} 0 0 1 ${w - r} ${hBody - 0.5}`,
    `H ${filletStart}`,
    `C ${stemRight + 8} ${hBody - 0.5}, ${stemRight + 0.5} ${hBody + 5}, ${stemRight + 0.5} ${barTop}`
  ].join(' ');

  return { fillPath, strokePath, hBody, barTop, hTotal };
}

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
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const createComponentFromSelected = useEditorStore((s) => s.createComponentFromSelected);
  const setLeftPanelOpen = useEditorStore((s) => s.setLeftPanelOpen);
  const setLeftTab = useEditorStore((s) => s.setLeftTab);
  const toast = useToastStore((s) => s.push);

  const [lastShape, setLastShape] = useState<'rect' | 'ellipse' | 'polygon'>('rect');
  const [lastLine, setLastLine] = useState<'line' | 'arrow' | 'pen'>('line');
  const [openGroup, setOpenGroup] = useState<'frame' | 'shape' | 'line' | null>(null);
  const [insertOpen, setInsertOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);

  // Only show items that are genuinely built and working (no fake buttons)
  const insertItems = useMemo<InsertMenuItem[]>(
    () => [
      {
        id: 'image',
        label: 'Image',
        icon: <ImagePlus {...IC} />,
        action: () => onImportMedia()
      },
      {
        id: 'component',
        label: 'Component',
        icon: <Component {...IC} />,
        action: () => {
          if (selectedIds.length > 0) {
            createComponentFromSelected();
            toast({ tone: 'success', message: 'Created component from selection' });
          } else {
            setLeftPanelOpen(true);
            setLeftTab('assets');
            toast({ tone: 'info', message: 'Opened Assets — pick a component or select a frame to convert' });
          }
        }
      },
      {
        id: 'device-frame',
        label: 'Device frame',
        icon: <Smartphone {...IC} />,
        action: () => {
          if (!activePageId) return;
          const phone = FRAME_PRESETS[0];
          createNode({
            type: 'frame',
            pageId: activePageId,
            name: phone.category,
            x: Math.round((-panX + 120) / zoom),
            y: Math.round((-panY + 100) / zoom),
            width: phone.width,
            height: phone.height
          });
          setTool('select');
          toast({ tone: 'success', message: `Inserted ${phone.label}` });
        }
      }
    ],
    [activePageId, createComponentFromSelected, createNode, onImportMedia, panX, panY, selectedIds.length, setLeftPanelOpen, setLeftTab, setTool, toast, zoom]
  );

  const menuGeom = useMemo(() => buildUnifiedMenuPaths(insertItems.length), [insertItems.length]);

  useEffect(() => {
    const closeOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
        setInsertOpen(false);
      }
    };
    window.addEventListener('mousedown', closeOutside);
    return () => window.removeEventListener('mousedown', closeOutside);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        if (insertOpen || openGroup) {
          e.stopPropagation();
          setInsertOpen(false);
          setOpenGroup(null);
        }
        return;
      }

      if (insertOpen) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveIndex((idx) => (idx + 1) % insertItems.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveIndex((idx) => (idx - 1 + insertItems.length) % insertItems.length);
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const chosen = insertItems[activeIndex];
          setInsertOpen(false);
          if (chosen) chosen.action();
          return;
        }
      }

      if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setOpenGroup(null);
        setInsertOpen((v) => {
          const next = !v;
          if (next) setActiveIndex(0);
          return next;
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, insertItems, insertOpen, openGroup]);

  const isShapeActive = tool === 'rect' || tool === 'ellipse' || tool === 'polygon';
  const isLineActive = tool === 'line' || tool === 'arrow' || tool === 'pen';

  const shapeIcon =
    lastShape === 'ellipse' ? <Circle {...IC} /> : lastShape === 'polygon' ? <Hexagon {...IC} /> : <Square {...IC} />;
  const lineIcon =
    lastLine === 'arrow' ? <ArrowRight {...IC} /> : lastLine === 'pen' ? <PenTool {...IC} /> : <Minus {...IC} />;

  // Round 40px dark buttons with subtle dark fills; "+" remains the only bright item in the bar
  const btnCls = (active: boolean, wide = false) =>
    `flex h-10 ${wide ? 'gap-0.5 px-2.5' : 'w-10'} items-center justify-center rounded-full transition-colors ${
      active
        ? 'bg-white/[0.16] text-white'
        : 'bg-white/[0.06] text-white/75 hover:bg-white/[0.11] hover:text-white'
    }`;

  const selectTool = (t: EditorTool) => {
    setOpenGroup(null);
    setInsertOpen(false);
    setTool(t);
  };

  const handleGroupClick = (group: 'frame' | 'shape' | 'line', primaryTool: EditorTool, isActive: boolean) => {
    setInsertOpen(false);
    if (isActive) {
      setOpenGroup(openGroup === group ? null : group);
    } else {
      setOpenGroup(null);
      setTool(primaryTool);
    }
  };

  return (
    <div
      ref={barRef}
      className="pointer-events-auto relative flex h-14 items-center gap-1.5 rounded-full px-2"
      style={{
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.24), 0 2px 6px rgba(0, 0, 0, 0.12)'
      }}
    >
      {/* Solid dark charcoal #141414 toolbar pill surface */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 rounded-full border border-white/[0.09] bg-[#141414]"
      />

      {/* Unified upward insert menu joined seamlessly to the "+" button */}
      {insertOpen && (
        <div
          role="menu"
          aria-label="Insert menu"
          className="dl-toolbar-menu-enter pointer-events-none absolute bottom-0 left-0 z-10"
          style={{
            width: MENU_WIDTH,
            height: menuGeom.hTotal,
            filter: 'drop-shadow(0 10px 24px rgba(0, 0, 0, 0.22))'
          }}
        >
          {/* Blurred translucent dark surface clipped to the exact unified path */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              clipPath: `path('${menuGeom.fillPath}')`,
              background: `linear-gradient(180deg, rgba(28, 28, 30, 0.88) 0%, rgba(22, 22, 24, 0.90) ${menuGeom.hBody}px, #141414 ${menuGeom.barTop}px, #141414 100%)`,
              backdropFilter: 'blur(24px) saturate(160%)',
              WebkitBackdropFilter: 'blur(24px) saturate(160%)'
            }}
          />
          {/* Thin light edge tracing the unified silhouette down into the bar */}
          <svg
            aria-hidden="true"
            width={MENU_WIDTH}
            height={menuGeom.hTotal}
            viewBox={`0 0 ${MENU_WIDTH} ${menuGeom.hTotal}`}
            fill="none"
            className="pointer-events-none absolute inset-0"
          >
            <path d={menuGeom.strokePath} stroke="rgba(255, 255, 255, 0.13)" strokeWidth={1} />
          </svg>

          {/* Interactive 44px rows with pill-shaped hover */}
          <div
            className="pointer-events-auto absolute left-0 top-0 flex flex-col p-2"
            style={{ width: MENU_WIDTH, height: menuGeom.hBody }}
          >
            {insertItems.map((item, idx) => {
              const highlighted = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    setInsertOpen(false);
                    item.action();
                  }}
                  className={`flex h-11 w-full items-center gap-3 rounded-full px-3.5 text-left text-[13px] font-medium transition-colors ${
                    highlighted ? 'bg-white/[0.11] text-white' : 'text-white/80 hover:bg-white/[0.11] hover:text-white'
                  }`}
                >
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center transition-colors"
                    style={{ color: highlighted ? 'var(--dl-toolbar-accent-tint)' : 'rgba(255, 255, 255, 0.56)' }}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Toolbar controls above surface/neck (z-20) */}
      {/* + Insert Button — only bright item in the bar */}
      <button
        type="button"
        onClick={() => {
          setOpenGroup(null);
          setInsertOpen((v) => {
            const next = !v;
            if (next) setActiveIndex(0);
            return next;
          });
        }}
        className="relative z-20 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-shadow hover:brightness-105"
        style={{
          background: 'var(--dl-toolbar-accent-grad)',
          color: 'var(--dl-toolbar-accent-icon)',
          boxShadow:
            'var(--dl-toolbar-accent-glow), inset 0 1px 1.5px rgba(255, 255, 255, 0.62), inset 0 -2px 4px rgba(0, 0, 0, 0.25)'
        }}
        title="Insert (I)"
        aria-label="Insert (I)"
        aria-haspopup="menu"
        aria-expanded={insertOpen}
      >
        <Plus
          className={`h-[19px] w-[19px] transition-transform duration-[160ms] ease-out ${insertOpen ? 'rotate-45' : 'rotate-0'}`}
          strokeWidth={2}
        />
      </button>

      {/* Select */}
      <button type="button" onClick={() => selectTool('select')} className={`relative z-20 ${btnCls(tool === 'select')}`} title="Select (V)" aria-label="Select (V)">
        <MousePointer2 {...IC} />
      </button>

      {/* Hand */}
      <button type="button" onClick={() => selectTool('hand')} className={`relative z-20 ${btnCls(tool === 'hand')}`} title="Hand / Pan (H)" aria-label="Hand (H)">
        <Hand {...IC} />
      </button>

      {/* Frame (merged chevron) */}
      <div className="relative z-20">
        <button
          type="button"
          onClick={() => handleGroupClick('frame', 'frame', tool === 'frame' || tool === 'section')}
          className={btnCls(tool === 'frame' || tool === 'section', true)}
          title="Frame (F) — click again for presets"
          aria-label="Frame (F)"
        >
          <Frame {...IC} />
          <ChevronDown className="h-2.5 w-2.5 opacity-60" strokeWidth={1.5} />
        </button>
        {openGroup === 'frame' && (
          <div className="dl-t-sm absolute bottom-14 left-0 z-50 w-52 rounded-[20px] border border-white/[0.12] bg-[#18181A]/90 p-1.5 backdrop-blur-xl">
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
                className="flex h-9 w-full items-center justify-between rounded-full px-3 text-left text-white/90 hover:bg-white/[0.10]"
              >
                <span>{p.label}</span>
              </button>
            ))}
            <div className="mx-2 my-1 h-px bg-white/[0.10]" />
            <button
              type="button"
              onClick={() => selectTool('section')}
              className="flex h-9 w-full items-center justify-between rounded-full px-3 text-left text-white/90 hover:bg-white/[0.10]"
            >
              <span>Section</span>
              <span className="font-mono text-[11px] text-white/45">S</span>
            </button>
          </div>
        )}
      </div>

      {/* Shape (merged chevron: Rectangle, Ellipse, Polygon, Image) */}
      <div className="relative z-20">
        <button
          type="button"
          onClick={() => handleGroupClick('shape', lastShape, isShapeActive)}
          className={btnCls(isShapeActive, true)}
          title="Shape (R) — click again for Rectangle, Ellipse, Polygon, Image"
          aria-label="Shape"
        >
          {shapeIcon}
          <ChevronDown className="h-2.5 w-2.5 opacity-60" strokeWidth={1.5} />
        </button>
        {openGroup === 'shape' && (
          <div className="dl-t-sm absolute bottom-14 left-0 z-50 w-44 rounded-[20px] border border-white/[0.12] bg-[#18181A]/90 p-1.5 backdrop-blur-xl">
            <DropItem icon={<Square {...IC} />} label="Rectangle" shortcut="R" onClick={() => { setLastShape('rect'); selectTool('rect'); }} />
            <DropItem icon={<Circle {...IC} />} label="Ellipse" shortcut="O" onClick={() => { setLastShape('ellipse'); selectTool('ellipse'); }} />
            <DropItem icon={<Hexagon {...IC} />} label="Polygon" onClick={() => { setLastShape('polygon'); selectTool('polygon'); }} />
            <div className="mx-2 my-1 h-px bg-white/[0.10]" />
            <DropItem icon={<ImagePlus {...IC} />} label="Image / SVG…" onClick={() => { setOpenGroup(null); onImportMedia(); }} />
          </div>
        )}
      </div>

      {/* Line / Pen (merged chevron: Line, Arrow, Pen) */}
      <div className="relative z-20">
        <button
          type="button"
          onClick={() => handleGroupClick('line', lastLine, isLineActive)}
          className={btnCls(isLineActive, true)}
          title="Line / Pen (L) — click again for Line, Arrow, Pen"
          aria-label="Line or Pen"
        >
          {lineIcon}
          <ChevronDown className="h-2.5 w-2.5 opacity-60" strokeWidth={1.5} />
        </button>
        {openGroup === 'line' && (
          <div className="dl-t-sm absolute bottom-14 left-0 z-50 w-40 rounded-[20px] border border-white/[0.12] bg-[#18181A]/90 p-1.5 backdrop-blur-xl">
            <DropItem icon={<Minus {...IC} />} label="Line" shortcut="L" onClick={() => { setLastLine('line'); selectTool('line'); }} />
            <DropItem icon={<ArrowRight {...IC} />} label="Arrow" shortcut="A" onClick={() => { setLastLine('arrow'); selectTool('arrow'); }} />
            <DropItem icon={<PenTool {...IC} />} label="Pen" shortcut="P" onClick={() => { setLastLine('pen'); selectTool('pen'); }} />
          </div>
        )}
      </div>

      {/* Text */}
      <button type="button" onClick={() => selectTool('text')} className={`relative z-20 ${btnCls(tool === 'text')}`} title="Text (T)" aria-label="Text (T)">
        <Type {...IC} />
      </button>

      {/* Comment */}
      <button type="button" onClick={() => selectTool('comment')} className={`relative z-20 ${btnCls(tool === 'comment')}`} title="Comment (C)" aria-label="Comment (C)">
        <MessageSquare {...IC} />
      </button>

      <div className="relative z-20 mx-1 h-5 w-px bg-white/[0.12]" />

      {/* Zoom */}
      <button
        type="button"
        onClick={() => setViewport(zoom / 1.25, panX, panY)}
        className="relative z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.06] text-white/75 transition-colors hover:bg-white/[0.11] hover:text-white"
        title="Zoom out (Ctrl+-)"
        aria-label="Zoom out"
      >
        <Minus {...IC} />
      </button>
      <button
        type="button"
        onClick={onFitView}
        className="dl-t-sm relative z-20 h-10 min-w-[52px] rounded-full bg-white/[0.04] px-2 font-medium text-white/90 transition-colors hover:bg-white/[0.11] hover:text-white"
        title="Click to fit canvas (Shift+1)"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => setViewport(zoom * 1.25, panX, panY)}
        className="relative z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.06] text-white/75 transition-colors hover:bg-white/[0.11] hover:text-white"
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
      className="flex h-9 w-full items-center justify-between gap-2 rounded-full px-3 text-left text-white/90 hover:bg-white/[0.10]"
    >
      <span className="flex items-center gap-2.5">
        <span className="text-white/55">{icon}</span>
        <span>{label}</span>
      </span>
      {shortcut && <span className="font-mono text-[11px] text-white/45">{shortcut}</span>}
    </button>
  );
}
