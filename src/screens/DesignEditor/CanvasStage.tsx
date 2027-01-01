import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Arrow as KonvaArrow,
  Circle,
  Ellipse,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer
} from 'react-konva';
import type Konva from 'konva';
import { useEditorStore } from '@/store/editorStore';
import { useUiStore } from '@/store/uiStore';
import { NodeSpatialIndex } from '@/engine/spatialIndex';
import {
  computeDistanceLines,
  computeSnapGuides,
  getWorldBox,
  snapToGrid,
  type Box,
  type MeasureLine,
  type SnapGuide
} from '@/engine/geometry';
import {
  computeBoxFromDrag,
  computeDragSpacingLines,
  computeLineEndpoint,
  finalizeBoxFromDrag,
  getPolygonPoints,
  getStrokeDashArray,
  screenToWorld,
  type Point2D
} from '@/engine/drawing';
import { getDraftloomAPI } from '@/lib/api';
import { resolveNodeFill, resolveNodeRadius, resolveNodeText } from '@/engine/svgExport';
import {
  COLOR_BLINDNESS_MODES,
  computeFocusOrder,
  countTextOverflowWarnings
} from '@/engine/accessibility';
import { generateHandoffSpec } from '@/engine/handoff';
import { EditorContextMenu, type EditorMenuAction } from './EditorContextMenu';
import { useToastStore } from '@/store/toastStore';
import type { DesignNode, PathPoint } from '@/types/editor';

function CanvasImageNode({
  node,
  onSelect,
  onDragEnd,
  onDragMove,
  onHover,
  draggable
}: {
  node: DesignNode;
  onSelect: (e: Konva.KonvaEventObject<MouseEvent>) => void;
  onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onHover: (hovering: boolean) => void;
  draggable: boolean;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!node.imageSrc) {
      setImg(null);
      return;
    }
    const el = new window.Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => setImg(el);
    el.src = node.imageSrc;
  }, [node.imageSrc]);

  return img ? (
    <KonvaImage
      id={node.id}
      name="design-node"
      image={img}
      x={node.x}
      y={node.y}
      width={node.width}
      height={node.height}
      opacity={node.opacity}
      rotation={node.rotation}
      cornerRadius={node.cornerRadius}
      draggable={draggable}
      onClick={onSelect}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
    />
  ) : (
    <Rect
      id={node.id}
      name="design-node"
      x={node.x}
      y={node.y}
      width={node.width}
      height={node.height}
      fill="#CBD5E1"
      cornerRadius={node.cornerRadius}
      draggable={draggable}
      onClick={onSelect}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
    />
  );
}

export function CanvasStage({
  onStageReady,
  onFitView,
  onExportNode
}: {
  onStageReady?: (stage: Konva.Stage | null) => void;
  onFitView?: () => void;
  onExportNode?: (nodeId: string | null, scale: 1 | 2 | 3, format: 'png' | 'svg' | 'pdf') => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const spatialRef = useRef(new NodeSpatialIndex());
  const toast = useToastStore((s) => s.push);

  const [stageSize, setStageSize] = useState({ width: 900, height: 600 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isHoveringNode, setIsHoveringNode] = useState(false);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [dragSpacingLines, setDragSpacingLines] = useState<MeasureLine[]>([]);
  const [drawDraft, setDrawDraft] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    shift: boolean;
    alt: boolean;
    snappedEnd?: boolean;
  } | null>(null);
  const [marquee, setMarquee] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const [lineHandleDrag, setLineHandleDrag] = useState<{
    nodeId: string;
    start: Point2D;
    end: Point2D;
    snapped?: Point2D | null;
  } | null>(null);
  const [commentDraft, setCommentDraft] = useState<{ x: number; y: number; text: string } | null>(null);
  const [penPoints, setPenPoints] = useState<PathPoint[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextVal, setEditingTextVal] = useState('');
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; nodeId: string | null } | null>(null);
  const lastDrawWorldRef = useRef<Point2D | null>(null);
  const drawDraftRef = useRef(drawDraft);
  drawDraftRef.current = drawDraft;
  const marqueeRef = useRef(marquee);
  marqueeRef.current = marquee;
  const spaceRef = useRef(spacePressed);
  spaceRef.current = spacePressed;

  const fileId = useEditorStore((s) => s.fileId);
  const pages = useEditorStore((s) => s.pages);
  const activePageId = useEditorStore((s) => s.activePageId);
  const nodesById = useEditorStore((s) => s.nodesById);
  const variables = useEditorStore((s) => s.variables);
  const modes = useEditorStore((s) => s.modes);
  const tool = useEditorStore((s) => s.tool);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const hoveredNodeId = useEditorStore((s) => s.hoveredNodeId);
  const altPressed = useEditorStore((s) => s.altPressed);
  const zoom = useEditorStore((s) => s.zoom);
  const panX = useEditorStore((s) => s.panX);
  const panY = useEditorStore((s) => s.panY);
  const showGrid8pt = useEditorStore((s) => s.showGrid8pt);
  const snapTo8pt = useEditorStore((s) => s.snapTo8pt);
  const showLayoutGrids = useEditorStore((s) => s.showLayoutGrids);
  const rightTab = useEditorStore((s) => s.rightTab);
  const flowStartFrameId = useEditorStore((s) => s.flowStartFrameId);
  const colorBlindnessMode = useEditorStore((s) => s.colorBlindnessMode);
  const textScalePreview = useEditorStore((s) => s.textScalePreview);
  const showFocusOrder = useEditorStore((s) => s.showFocusOrder);
  const customFocusOrder = useEditorStore((s) => s.customFocusOrder);

  const setTool = useEditorStore((s) => s.setTool);
  const setSelectedIds = useEditorStore((s) => s.setSelectedIds);
  const toggleSelection = useEditorStore((s) => s.toggleSelection);
  const setHoveredNodeId = useEditorStore((s) => s.setHoveredNodeId);
  const setViewport = useEditorStore((s) => s.setViewport);
  const createNode = useEditorStore((s) => s.createNode);
  const updateNodes = useEditorStore((s) => s.updateNodes);
  const resizeNodeWithConstraints = useEditorStore((s) => s.resizeNodeWithConstraints);
  const registerThumbnailProvider = useEditorStore((s) => s.registerThumbnailProvider);

  const gridBase = useUiStore((s) => s.settings.gridBase) || 8;
  const themeConfig = useUiStore((s) => s.settings.themeConfig);
  const systemPrefersDark = useUiStore((s) => s.systemPrefersDark);
  const isDarkTheme =
    themeConfig.preset === 'dark' ||
    themeConfig.preset === 'midnight' ||
    themeConfig.preset === 'high-contrast' ||
    (themeConfig.preset === 'system' && systemPrefersDark);
  const canvasAccent = themeConfig.accentColor || (isDarkTheme ? '#0A84FF' : '#0066CC');
  const frameLabelMuted = isDarkTheme ? '#AEAEB2' : '#636366';
  const activePage = pages.find((p) => p.id === activePageId) ?? null;
  const activeModeId = activePage?.tokenModeId ?? modes[0]?.id ?? 'light';

  // Keep container size synced
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Expose stage ref + real canvas PNG thumbnail generator
  useEffect(() => {
    onStageReady?.(stageRef.current);
    registerThumbnailProvider(() => {
      const st = stageRef.current;
      if (!st || !activePageId) return null;
      const pageNodes = Object.values(nodesById).filter((n) => n.pageId === activePageId && n.visible);
      if (pageNodes.length === 0) return null;
      try {
        return st.toDataURL({ mimeType: 'image/png', pixelRatio: 0.35, quality: 0.85 });
      } catch {
        return null;
      }
    });
    return () => {
      registerThumbnailProvider(null);
      onStageReady?.(null);
    };
  }, [activePageId, nodesById, onStageReady, registerThumbnailProvider]);

  // Track Spacebar for temporary Hand pan
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setSpacePressed(true);
      }
      if (e.key === 'Enter' && tool === 'pen' && penPoints.length >= 2 && activePageId) {
        finishPenPath(false);
      }
      if (e.key === 'Escape' && tool === 'pen') {
        setPenPoints([]);
        setTool('select');
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  });

  // Rebuild R-tree spatial index when nodes or page change
  useMemo(() => {
    if (activePageId) spatialRef.current.rebuild(nodesById, activePageId);
  }, [nodesById, activePageId]);

  // Viewport-culled visible ID set (keeps 1,000+ layers smooth!)
  const visibleIdSet = useMemo(() => {
    const minX = -panX / zoom;
    const minY = -panY / zoom;
    const maxX = (stageSize.width - panX) / zoom;
    const maxY = (stageSize.height - panY) / zoom;
    return spatialRef.current.queryViewport(minX, minY, maxX, maxY, 220);
  }, [nodesById, activePageId, panX, panY, zoom, stageSize]);

  // Attach Konva Transformer to selected NON-LINE nodes (lines show endpoint handles instead!)
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    if (tool !== 'select') {
      tr.nodes([]);
      return;
    }
    const konvaNodes = selectedIds
      .filter((id) => {
        const n = nodesById[id];
        return Boolean(n && n.type !== 'line' && n.type !== 'arrow');
      })
      .map((id) => stage.findOne(`#${id}`))
      .filter((n): n is Konva.Node => Boolean(n));
    tr.nodes(konvaNodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, nodesById, tool, visibleIdSet]);

  const toWorld = (clientX: number, clientY: number): Point2D => {
    const stage = stageRef.current;
    if (!stage) return { x: 0, y: 0 };
    const rect = stage.container().getBoundingClientRect();
    return screenToWorld(clientX, clientY, rect.left, rect.top, panX, panY, zoom);
  };

  // All shape boxes on active page for line endpoint snapping
  const getPageSnapBoxes = (excludeId?: string): Box[] => {
    if (!activePageId) return [];
    return Object.values(nodesById)
      .filter(
        (n) =>
          n.pageId === activePageId &&
          n.visible &&
          n.id !== excludeId &&
          n.type !== 'line' &&
          n.type !== 'arrow' &&
          n.type !== 'path'
      )
      .map((n) => getWorldBox(n, nodesById));
  };

  const finishPenPath = (closed: boolean) => {
    if (!activePageId || penPoints.length < 2) {
      setPenPoints([]);
      return;
    }
    const minX = Math.min(...penPoints.map((p) => p.x));
    const minY = Math.min(...penPoints.map((p) => p.y));
    const maxX = Math.max(...penPoints.map((p) => p.x));
    const maxY = Math.max(...penPoints.map((p) => p.y));
    createNode({
      type: 'path',
      pageId: activePageId,
      name: 'Vector',
      x: Math.round(minX),
      y: Math.round(minY),
      width: Math.max(8, Math.round(maxX - minX)),
      height: Math.max(8, Math.round(maxY - minY)),
      points: penPoints.map((p) => ({ x: Math.round(p.x - minX), y: Math.round(p.y - minY) })),
      closedPath: closed,
      fill: closed ? '#3B82F6' : 'transparent',
      stroke: '#0F172A',
      strokeWidth: 2
    });
    setPenPoints([]);
    setTool('select');
  };

  const finalizeActiveDraft = (draft: NonNullable<typeof drawDraft>) => {
    if (!activePageId) return;
    const start = { x: draft.startX, y: draft.startY };
    const cur = { x: draft.curX, y: draft.curY };

    if (tool === 'line' || tool === 'arrow') {
      const end = computeLineEndpoint(start, cur, {
        shift: draft.shift,
        snapBoxes: getPageSnapBoxes(),
        snapThreshold: 8 / zoom
      });
      const distScreen = Math.hypot(end.x - start.x, end.y - start.y) * zoom;
      const ex = distScreen < 4 ? start.x + 120 : end.x;
      const ey = distScreen < 4 ? start.y : end.y;
      const nx = Math.round(Math.min(start.x, ex));
      const ny = Math.round(Math.min(start.y, ey));
      createNode({
        type: tool,
        pageId: activePageId,
        x: nx,
        y: ny,
        width: Math.max(2, Math.round(Math.abs(ex - start.x))),
        height: Math.max(2, Math.round(Math.abs(ey - start.y))),
        stroke: '#0F172A',
        strokeWidth: 2,
        arrowStart: false,
        arrowEnd: tool === 'arrow',
        points: [
          { x: Math.round(start.x - nx), y: Math.round(start.y - ny) },
          { x: Math.round(ex - nx), y: Math.round(ey - ny) }
        ]
      });
    } else if (tool === 'frame' || tool === 'section' || tool === 'rect' || tool === 'ellipse' || tool === 'polygon') {
      const defaultW = tool === 'frame' ? 390 : tool === 'section' ? 720 : 100;
      const defaultH = tool === 'frame' ? 844 : tool === 'section' ? 480 : 100;
      const box = finalizeBoxFromDrag(start, cur, zoom, {
        shift: draft.shift,
        alt: draft.alt,
        defaultW,
        defaultH
      });
      createNode({
        type: tool,
        pageId: activePageId,
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        cornerRadius: tool === 'rect' ? 8 : tool === 'section' ? 12 : 0,
        polygonSides: tool === 'polygon' ? 6 : undefined
      });
    }
    setDrawDraft(null);
    lastDrawWorldRef.current = null;
    setTool('select');
  };

  // Track window mousemove/mouseup during active draw or marquee so drags never drop off-canvas
  useEffect(() => {
    if (!drawDraft && !marquee) return;
    const onWinMove = (ev: MouseEvent) => {
      const world = toWorld(ev.clientX, ev.clientY);
      const d = drawDraftRef.current;
      if (d) {
        const prev = lastDrawWorldRef.current;
        lastDrawWorldRef.current = world;
        if (spaceRef.current && prev) {
          const dx = world.x - prev.x;
          const dy = world.y - prev.y;
          setDrawDraft({
            startX: d.startX + dx,
            startY: d.startY + dy,
            curX: d.curX + dx,
            curY: d.curY + dy,
            shift: ev.shiftKey,
            alt: ev.altKey
          });
        } else if (tool === 'line' || tool === 'arrow') {
          const snapped = computeLineEndpoint(
            { x: d.startX, y: d.startY },
            world,
            { shift: ev.shiftKey, snapBoxes: getPageSnapBoxes(), snapThreshold: 8 / zoom }
          );
          setDrawDraft({
            ...d,
            curX: snapped.x,
            curY: snapped.y,
            shift: ev.shiftKey,
            alt: ev.altKey,
            snappedEnd: snapped.snapped
          });
        } else {
          setDrawDraft({ ...d, curX: world.x, curY: world.y, shift: ev.shiftKey, alt: ev.altKey });
        }
      }
      const m = marqueeRef.current;
      if (m) {
        setMarquee({ ...m, curX: world.x, curY: world.y });
      }
    };

    const onWinUp = () => {
      const d = drawDraftRef.current;
      if (d) finalizeActiveDraft(d);
      const m = marqueeRef.current;
      if (m && activePageId) {
        const mx1 = Math.min(m.startX, m.curX);
        const my1 = Math.min(m.startY, m.curY);
        const mx2 = Math.max(m.startX, m.curX);
        const my2 = Math.max(m.startY, m.curY);
        if (mx2 - mx1 > 4 / zoom || my2 - my1 > 4 / zoom) {
          const hits = Object.values(nodesById)
            .filter((n) => n.pageId === activePageId && n.visible && !n.locked)
            .filter((n) => {
              const b = getWorldBox(n, nodesById);
              return b.x >= mx1 && b.y >= my1 && b.x + b.width <= mx2 && b.y + b.height <= my2;
            })
            .map((n) => n.id);
          if (hits.length > 0) setSelectedIds(hits);
        }
        setMarquee(null);
      }
    };

    window.addEventListener('mousemove', onWinMove);
    window.addEventListener('mouseup', onWinUp);
    return () => {
      window.removeEventListener('mousemove', onWinMove);
      window.removeEventListener('mouseup', onWinUp);
    };
  });

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (spacePressed || tool === 'hand' || e.evt.button === 1) return;
    if (e.evt.button === 2) return;
    const isEmptyClick = e.target === e.target.getStage() || e.target.name() === 'bg-hit';
    const world = toWorld(e.evt.clientX, e.evt.clientY);

    if (tool === 'comment') {
      setCommentDraft({ x: world.x, y: world.y, text: '' });
      return;
    }

    if (tool === 'pen') {
      if (penPoints.length >= 3) {
        const first = penPoints[0];
        if (Math.hypot(first.x - world.x, first.y - world.y) < 12 / zoom) {
          finishPenPath(true);
          return;
        }
      }
      setPenPoints((pts) => [...pts, { x: Math.round(world.x), y: Math.round(world.y) }]);
      return;
    }

    if (tool === 'text' && activePageId) {
      const created = createNode({
        type: 'text',
        pageId: activePageId,
        name: 'Text',
        x: Math.round(world.x),
        y: Math.round(world.y),
        width: 220,
        height: 36,
        text: 'Heading',
        fontSize: 20,
        fontWeight: 600,
        fill: '#0F172A'
      });
      setTool('select');
      setEditingTextId(created.id);
      setEditingTextVal(created.text);
      return;
    }

    if (tool !== 'select') {
      // Exact world coordinates — zero grid jump while starting box or line!
      const startPt =
        tool === 'line' || tool === 'arrow'
          ? computeLineEndpoint(world, world, { snapBoxes: getPageSnapBoxes(), snapThreshold: 8 / zoom })
          : world;
      lastDrawWorldRef.current = world;
      setDrawDraft({
        startX: startPt.x,
        startY: startPt.y,
        curX: startPt.x,
        curY: startPt.y,
        shift: e.evt.shiftKey,
        alt: e.evt.altKey
      });
      return;
    }

    if (isEmptyClick) {
      if (!e.evt.shiftKey) setSelectedIds([]);
      setMarquee({ startX: world.x, startY: world.y, curX: world.x, curY: world.y });
    }
  };

  const handleStageMouseMove = () => {};
  const handleStageMouseUp = () => {};

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    if (e.evt.ctrlKey || e.evt.metaKey) {
      const scaleBy = 1.09;
      const oldZoom = zoom;
      const stage = stageRef.current;
      if (!stage) return;
      const pointer = stage.getPointerPosition();
      if (!pointer) return;
      const mousePointTo = {
        x: (pointer.x - panX) / oldZoom,
        y: (pointer.y - panY) / oldZoom
      };
      const newZoom = Math.min(8, Math.max(0.1, e.evt.deltaY > 0 ? oldZoom / scaleBy : oldZoom * scaleBy));
      setViewport(newZoom, pointer.x - mousePointTo.x * newZoom, pointer.y - mousePointTo.y * newZoom);
    } else {
      setViewport(zoom, panX - e.evt.deltaX, panY - e.evt.deltaY);
    }
  };

  const handleNodeDragMove = (node: DesignNode, e: Konva.KonvaEventObject<DragEvent>) => {
    const rawX = e.target.x();
    const rawY = e.target.y();
    const siblingNodes = Object.values(nodesById).filter(
      (n) => n.pageId === node.pageId && n.id !== node.id && n.parentId === node.parentId && n.visible
    );
    const siblings = siblingNodes.map((n) => ({ x: n.x, y: n.y, width: n.width, height: n.height }));

    const moving: Box = { x: rawX, y: rawY, width: node.width, height: node.height };
    const snap = computeSnapGuides(moving, siblings, 6 / zoom);
    let nx = rawX + snap.dx;
    let ny = rawY + snap.dy;
    if (snapTo8pt && snap.dx === 0) nx = snapToGrid(nx, gridBase);
    if (snapTo8pt && snap.dy === 0) ny = snapToGrid(ny, gridBase);
    e.target.x(nx);
    e.target.y(ny);
    setSnapGuides(snap.guides);

    // Show live spacing values in world coords
    const parentPos = node.parentId && nodesById[node.parentId] ? getWorldBox(nodesById[node.parentId], nodesById) : { x: 0, y: 0 };
    const worldMoving: Box = { x: nx + parentPos.x, y: ny + parentPos.y, width: node.width, height: node.height };
    const worldSiblings = siblingNodes.map((s) => getWorldBox(s, nodesById));
    setDragSpacingLines(computeDragSpacingLines(worldMoving, worldSiblings));
  };

  const handleNodeDragEnd = (node: DesignNode, e: Konva.KonvaEventObject<DragEvent>) => {
    setSnapGuides([]);
    setDragSpacingLines([]);
    const nx = Math.round(e.target.x());
    const ny = Math.round(e.target.y());
    if (nx !== node.x || ny !== node.y) {
      updateNodes([{ id: node.id, patch: { x: nx, y: ny } }]);
    }
  };

  const handleNodeTransformEnd = (node: DesignNode, konvaNode: Konva.Node) => {
    const scaleX = konvaNode.scaleX();
    const scaleY = konvaNode.scaleY();
    const rot = konvaNode.rotation();
    konvaNode.scaleX(1);
    konvaNode.scaleY(1);
    const nw = Math.max(2, node.width * scaleX);
    const nh = Math.max(2, node.height * scaleY);
    resizeNodeWithConstraints(node.id, konvaNode.x(), konvaNode.y(), nw, nh, rot);
  };

  // Recursive node renderer (respecting R-tree viewport culling for root nodes!)
  const renderNode = (node: DesignNode, isRoot: boolean): React.ReactNode => {
    if (!node.visible) return null;
    if (isRoot && !visibleIdSet.has(node.id) && !selectedIds.includes(node.id)) {
      return null;
    }

    const fill = resolveNodeFill(node, variables, activeModeId);
    const radius = resolveNodeRadius(node, variables, activeModeId);
    const canDrag = tool === 'select' && !spacePressed && !node.locked;
    const isSel = selectedIds.includes(node.id);
    const shadow = node.effects.find((ef) => ef.visible && ef.type === 'drop-shadow');

    const onSelect = (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (tool !== 'select' || spacePressed) return;
      e.cancelBubble = true;
      toggleSelection(node.id, e.evt.shiftKey);
    };

    const onHover = (h: boolean) => {
      setHoveredNodeId(h ? node.id : null);
      setIsHoveringNode(h && tool === 'select' && !node.locked);
    };

    if (node.type === 'frame' || node.type === 'section' || node.type === 'group' || node.type === 'component' || node.type === 'instance') {
      const labelColor = node.type === 'component' ? '#9333EA' : frameLabelMuted;
      const children = node.childrenIds.map((cid) => nodesById[cid]).filter((c): c is DesignNode => Boolean(c));
      return (
        <Group
          key={node.id}
          id={node.id}
          name="design-node"
          x={node.x}
          y={node.y}
          width={node.width}
          height={node.height}
          rotation={node.rotation}
          opacity={node.opacity}
          draggable={canDrag}
          onClick={onSelect}
          onDragMove={(e) => handleNodeDragMove(node, e)}
          onDragEnd={(e) => handleNodeDragEnd(node, e)}
          onTransformEnd={(e) => handleNodeTransformEnd(node, e.target)}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
        >
          {/* Label above frame / section / component / breakpoint */}
          {isRoot && node.type !== 'group' && (
            <Text
              x={0}
              y={-22 / Math.max(0.32, zoom)}
              text={
                node.breakpointRole
                  ? `${node.name} · ${Math.round(node.width)}${node.sourceNodeId ? ' · Linked' : ' · Master'}`
                  : `${node.type === 'component' ? '◆ ' : ''}${node.name}${node.isReadyForDev ? '  ✓ Dev' : ''}`
              }
              fontSize={Math.min(34, Math.max(11, 13 / Math.max(0.38, zoom)))}
              fontFamily="Inter, sans-serif"
              fontStyle="500"
              fill={node.breakpointRole === 'desktop' ? canvasAccent : labelColor}
              listening={false}
            />
          )}

          {/* Container Surface */}
          {node.type !== 'group' && (
            <Rect
              width={node.width}
              height={node.height}
              fill={fill}
              opacity={node.fillOpacity}
              stroke={
                isSel && node.type === 'component'
                  ? '#9333EA'
                  : node.stroke !== 'transparent'
                    ? node.stroke
                    : node.type === 'component'
                      ? '#A855F7'
                      : node.type === 'frame'
                        ? 'rgba(15,23,42,0.12)'
                        : undefined
              }
              strokeWidth={
                node.strokeWidth > 0 ? node.strokeWidth : node.type === 'component' || node.type === 'frame' ? 1 : 0
              }
              cornerRadius={radius}
              shadowEnabled={Boolean(shadow)}
              shadowOffsetX={shadow?.x ?? 0}
              shadowOffsetY={shadow?.y ?? 0}
              shadowBlur={shadow?.blur ?? 0}
              shadowColor={shadow?.color ?? 'rgba(0,0,0,0.2)'}
            />
          )}

          {/* Frame layout grids */}
          {showLayoutGrids &&
            node.layoutGrids
              .filter((g) => g.visible)
              .map((g) => {
                if (g.kind === 'columns' && g.count > 0) {
                  const totalGutter = (g.count - 1) * g.gutter;
                  const colW = (node.width - g.margin * 2 - totalGutter) / g.count;
                  return Array.from({ length: g.count }).map((_, i) => (
                    <Rect
                      key={`${g.id}-${i}`}
                      x={g.margin + i * (colW + g.gutter)}
                      y={0}
                      width={Math.max(1, colW)}
                      height={node.height}
                      fill={g.color}
                      listening={false}
                    />
                  ));
                }
                if (g.kind === 'rows' && g.count > 0) {
                  const totalGutter = (g.count - 1) * g.gutter;
                  const rowH = (node.height - g.margin * 2 - totalGutter) / g.count;
                  return Array.from({ length: g.count }).map((_, i) => (
                    <Rect
                      key={`${g.id}-${i}`}
                      x={0}
                      y={g.margin + i * (rowH + g.gutter)}
                      width={node.width}
                      height={Math.max(1, rowH)}
                      fill={g.color}
                      listening={false}
                    />
                  ));
                }
                return null;
              })}

          {/* Nested Children */}
          <Group
            clipFunc={
              node.clipContent
                ? (ctx) => {
                    ctx.beginPath();
                    ctx.rect(0, 0, node.width, node.height);
                    ctx.closePath();
                  }
                : undefined
            }
          >
            {children.map((c) => renderNode(c, false))}
          </Group>
        </Group>
      );
    }

    if (node.type === 'ellipse') {
      return (
        <Ellipse
          key={node.id}
          id={node.id}
          name="design-node"
          x={node.x + node.width / 2}
          y={node.y + node.height / 2}
          radiusX={Math.max(2, node.width / 2)}
          radiusY={Math.max(2, node.height / 2)}
          fill={fill}
          opacity={node.opacity}
          stroke={node.stroke !== 'transparent' ? node.stroke : undefined}
          strokeWidth={node.strokeWidth}
          draggable={canDrag}
          onClick={onSelect}
          onDragMove={(e) => {
            const fake = { ...e, target: { ...e.target, x: () => e.target.x() - node.width / 2, y: () => e.target.y() - node.height / 2 } };
            void fake;
          }}
          onDragEnd={(e) => {
            updateNodes([{ id: node.id, patch: { x: Math.round(e.target.x() - node.width / 2), y: Math.round(e.target.y() - node.height / 2) } }]);
          }}
          onTransformEnd={(e) => {
            const el = e.target;
            const nw = Math.max(4, node.width * el.scaleX());
            const nh = Math.max(4, node.height * el.scaleY());
            el.scaleX(1);
            el.scaleY(1);
            resizeNodeWithConstraints(node.id, el.x() - nw / 2, el.y() - nh / 2, nw, nh);
          }}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
        />
      );
    }

    if (node.type === 'polygon') {
      const polyPts = getPolygonPoints(node.width, node.height, node.polygonSides ?? 6);
      return (
        <Line
          key={node.id}
          id={node.id}
          name="design-node"
          x={node.x}
          y={node.y}
          points={polyPts}
          closed
          fill={fill}
          opacity={node.opacity * node.fillOpacity}
          stroke={node.stroke !== 'transparent' ? node.stroke : undefined}
          strokeWidth={node.strokeWidth}
          dash={getStrokeDashArray(node.strokeDash, node.strokeWidth)}
          rotation={node.rotation}
          draggable={canDrag}
          onClick={onSelect}
          onDragMove={(e) => handleNodeDragMove(node, e)}
          onDragEnd={(e) => handleNodeDragEnd(node, e)}
          onTransformEnd={(e) => handleNodeTransformEnd(node, e.target)}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
        />
      );
    }

    if (node.type === 'line' || node.type === 'arrow') {
      const pts = node.points ?? [
        { x: 0, y: 0 },
        { x: node.width, y: node.height }
      ];
      const liveDrag = lineHandleDrag?.nodeId === node.id ? lineHandleDrag : null;
      const parentPos = node.parentId && nodesById[node.parentId] ? getWorldBox(nodesById[node.parentId], nodesById) : { x: 0, y: 0 };
      const flat = liveDrag
        ? [liveDrag.start.x - parentPos.x - node.x, liveDrag.start.y - parentPos.y - node.y, liveDrag.end.x - parentPos.x - node.x, liveDrag.end.y - parentPos.y - node.y]
        : pts.flatMap((p) => [p.x, p.y]);
      const showStartArrow = Boolean(node.arrowStart);
      const showEndArrow = node.arrowEnd ?? node.type === 'arrow';
      const dash = getStrokeDashArray(node.strokeDash, node.strokeWidth);
      const strokeColor = node.stroke && node.stroke !== 'transparent' ? node.stroke : '#0F172A';
      return showStartArrow || showEndArrow ? (
        <KonvaArrow
          key={node.id}
          id={node.id}
          name="design-node"
          x={node.x}
          y={node.y}
          points={flat}
          stroke={strokeColor}
          fill={strokeColor}
          strokeWidth={Math.max(1, node.strokeWidth)}
          dash={dash}
          hitStrokeWidth={Math.max(12, 12 / zoom)}
          pointerAtBeginning={showStartArrow}
          pointerAtEnding={showEndArrow}
          pointerLength={10}
          pointerWidth={8}
          draggable={canDrag}
          onClick={onSelect}
          onDragEnd={(e) => handleNodeDragEnd(node, e)}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
        />
      ) : (
        <Line
          key={node.id}
          id={node.id}
          name="design-node"
          x={node.x}
          y={node.y}
          points={flat}
          stroke={strokeColor}
          strokeWidth={Math.max(1, node.strokeWidth)}
          dash={dash}
          hitStrokeWidth={Math.max(12, 12 / zoom)}
          draggable={canDrag}
          onClick={onSelect}
          onDragEnd={(e) => handleNodeDragEnd(node, e)}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
        />
      );
    }

    if (node.type === 'path' && node.points && node.points.length >= 2) {
      return (
        <Line
          key={node.id}
          id={node.id}
          name="design-node"
          x={node.x}
          y={node.y}
          points={node.points.flatMap((p) => [p.x, p.y])}
          closed={Boolean(node.closedPath)}
          fill={node.closedPath ? fill : undefined}
          stroke={node.stroke || '#0F172A'}
          strokeWidth={Math.max(1, node.strokeWidth)}
          lineJoin="round"
          lineCap="round"
          opacity={node.opacity}
          draggable={canDrag}
          onClick={onSelect}
          onDragEnd={(e) => handleNodeDragEnd(node, e)}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
        />
      );
    }

    if (node.type === 'text') {
      const displayText = resolveNodeText(node, variables, activeModeId);
      return (
        <Text
          key={node.id}
          id={node.id}
          name="design-node"
          x={node.x}
          y={node.y}
          width={node.width}
          text={displayText}
          fontFamily={node.fontFamily}
          fontSize={node.fontSize * textScalePreview}
          fontStyle={String(node.fontWeight)}
          lineHeight={node.lineHeight}
          letterSpacing={node.letterSpacing}
          align={node.textAlign}
          fill={fill}
          opacity={node.opacity}
          rotation={node.rotation}
          visible={editingTextId !== node.id}
          draggable={canDrag}
          onClick={onSelect}
          onDblClick={(e) => {
            e.cancelBubble = true;
            setEditingTextId(node.id);
            setEditingTextVal(node.text);
          }}
          onDragMove={(e) => handleNodeDragMove(node, e)}
          onDragEnd={(e) => handleNodeDragEnd(node, e)}
          onTransformEnd={(e) => handleNodeTransformEnd(node, e.target)}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
        />
      );
    }

    if (node.type === 'image') {
      return (
        <CanvasImageNode
          key={node.id}
          node={node}
          draggable={canDrag}
          onSelect={onSelect}
          onDragMove={(e) => handleNodeDragMove(node, e)}
          onDragEnd={(e) => handleNodeDragEnd(node, e)}
          onHover={onHover}
        />
      );
    }

    return (
      <Rect
        key={node.id}
        id={node.id}
        name="design-node"
        x={node.x}
        y={node.y}
        width={node.width}
        height={node.height}
        fill={fill}
        opacity={node.opacity * node.fillOpacity}
        stroke={node.stroke !== 'transparent' ? node.stroke : undefined}
        strokeWidth={node.strokeWidth}
        cornerRadius={radius}
        rotation={node.rotation}
        shadowEnabled={Boolean(shadow)}
        shadowOffsetX={shadow?.x ?? 0}
        shadowOffsetY={shadow?.y ?? 0}
        shadowBlur={shadow?.blur ?? 0}
        shadowColor={shadow?.color ?? 'rgba(0,0,0,0.2)'}
        draggable={canDrag}
        onClick={onSelect}
        onDragMove={(e) => handleNodeDragMove(node, e)}
        onDragEnd={(e) => handleNodeDragEnd(node, e)}
        onTransformEnd={(e) => handleNodeTransformEnd(node, e.target)}
        onMouseEnter={() => onHover(true)}
        onMouseLeave={() => onHover(false)}
      />
    );
  };

  const rootNodes = useMemo(() => {
    if (!activePageId) return [];
    const list = Object.values(nodesById).filter((n) => n.pageId === activePageId && n.parentId === null);
    // Sections always draw behind frames/layers
    return list.sort((a, b) => (a.type === 'section' ? -1 : 0) - (b.type === 'section' ? -1 : 0));
  }, [nodesById, activePageId]);

  // Alt-measure lines between selected node & hovered node (or parent)
  const measureLines = useMemo(() => {
    if (!altPressed || selectedIds.length !== 1) return [];
    const src = nodesById[selectedIds[0]];
    if (!src) return [];
    const targetId =
      hoveredNodeId && hoveredNodeId !== src.id ? hoveredNodeId : src.parentId;
    if (!targetId) return [];
    const target = nodesById[targetId];
    if (!target) return [];
    return computeDistanceLines(getWorldBox(src, nodesById), getWorldBox(target, nodesById));
  }, [altPressed, selectedIds, hoveredNodeId, nodesById]);

  // Prototype noodle wires rendered when Prototype tab is open
  const prototypeWires = useMemo(() => {
    if (rightTab !== 'prototype' || !activePageId) return [];
    const wires: Array<{ key: string; points: number[]; color: string }> = [];
    for (const node of Object.values(nodesById)) {
      if (node.pageId !== activePageId || !node.interactions) continue;
      const srcBox = getWorldBox(node, nodesById);
      const sx = srcBox.x + srcBox.width;
      const sy = srcBox.y + srcBox.height / 2;
      for (const inter of node.interactions) {
        const targets: Array<{ id: string; color: string }> = [];
        if (inter.action.kind === 'navigate' || inter.action.kind === 'overlay') {
          targets.push({ id: inter.action.targetFrameId, color: inter.action.kind === 'overlay' ? '#7C3AED' : '#2563EB' });
        } else if (inter.action.kind === 'conditional') {
          targets.push({ id: inter.action.thenTargetFrameId, color: '#059669' });
          if (inter.action.elseTargetFrameId) {
            targets.push({ id: inter.action.elseTargetFrameId, color: '#D97706' });
          }
        }
        for (const t of targets) {
          const dest = nodesById[t.id];
          if (!dest || dest.pageId !== activePageId) continue;
          const db = getWorldBox(dest, nodesById);
          const dx = db.x;
          const dy = db.y + Math.min(80, db.height / 2);
          const curve = Math.max(60, Math.abs(dx - sx) * 0.45);
          wires.push({
            key: `${node.id}-${inter.id}-${t.id}`,
            points: [sx, sy, sx + curve, sy, dx - curve, dy, dx, dy],
            color: t.color
          });
        }
      }
    }
    return wires;
  }, [rightTab, nodesById, activePageId]);

  const flowStartBox = useMemo(() => {
    if (rightTab !== 'prototype' || !flowStartFrameId) return null;
    const f = nodesById[flowStartFrameId];
    if (!f || f.pageId !== activePageId) return null;
    return getWorldBox(f, nodesById);
  }, [rightTab, flowStartFrameId, nodesById, activePageId]);

  const focusOrderOverlay = useMemo(() => {
    if (!showFocusOrder || !activePageId) return [];
    return computeFocusOrder(nodesById, activePageId, customFocusOrder);
  }, [showFocusOrder, activePageId, nodesById, customFocusOrder]);

  const overflowWarningBoxes = useMemo(() => {
    if (textScalePreview <= 1 || !activePageId) return [];
    return countTextOverflowWarnings(nodesById, activePageId, textScalePreview)
      .map((id) => nodesById[id])
      .filter(Boolean)
      .map((n) => getWorldBox(n, nodesById));
  }, [textScalePreview, activePageId, nodesById]);

  // Inline textarea position
  const editingNode = editingTextId ? nodesById[editingTextId] : null;
  const editingWorldPos = editingNode ? getWorldBox(editingNode, nodesById) : null;

  // 8pt background grid lines (only visible viewport)
  const gridDots = useMemo(() => {
    if (!showGrid8pt || zoom < 0.6) return [];
    const step = gridBase;
    const minX = Math.floor((-panX / zoom) / step) * step;
    const maxX = Math.ceil(((stageSize.width - panX) / zoom) / step) * step;
    const minY = Math.floor((-panY / zoom) / step) * step;
    const maxY = Math.ceil(((stageSize.height - panY) / zoom) / step) * step;
    const pts: Array<{ x: number; y: number }> = [];
    if ((maxX - minX) / step > 100 || (maxY - minY) / step > 80) return [];
    for (let x = minX; x <= maxX; x += step) {
      for (let y = minY; y <= maxY; y += step) {
        pts.push({ x, y });
      }
    }
    return pts;
  }, [showGrid8pt, gridBase, zoom, panX, panY, stageSize]);

  // Single selected line/arrow shows ONLY two draggable endpoint handles (no box!)
  const selectedLineNode = useMemo(() => {
    if (selectedIds.length !== 1) return null;
    const n = nodesById[selectedIds[0]];
    if (!n || (n.type !== 'line' && n.type !== 'arrow')) return null;
    return n;
  }, [selectedIds, nodesById]);

  const cursorStyle = isPanning
    ? 'grabbing'
    : spacePressed || tool === 'hand'
      ? 'grab'
      : tool !== 'select'
        ? 'crosshair'
        : isHoveringNode
          ? 'move'
          : 'default';

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.container().getBoundingClientRect();
    const hit = stage.getIntersection({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    let hitId: string | null = null;
    let cur: Konva.Node | null = hit ?? null;
    while (cur && cur !== stage) {
      if (cur.id() && nodesById[cur.id()]) {
        hitId = cur.id();
        break;
      }
      cur = cur.getParent();
    }
    if (hitId && !selectedIds.includes(hitId)) {
      setSelectedIds([hitId]);
    }
    setCtxMenu({ x: e.clientX, y: e.clientY, nodeId: hitId });
  };

  const buildContextMenuItems = (): EditorMenuAction[] => {
    const st = useEditorStore.getState();
    const target = ctxMenu?.nodeId ? nodesById[ctxMenu.nodeId] : null;
    if (!target) {
      return [
        {
          label: 'Add breakpoints (D / T / P)',
          onClick: () => {
            st.addBreakpointSet();
            if (onFitView) setTimeout(onFitView, 50);
          }
        },
        {
          label: 'Insert frame',
          shortcut: 'F',
          onClick: () => {
            if (!activePageId) return;
            const w = toWorld(ctxMenu?.x ?? 400, ctxMenu?.y ?? 300);
            st.createNode({ type: 'frame', pageId: activePageId, x: Math.round(w.x), y: Math.round(w.y), width: 390, height: 844 });
          }
        },
        { divider: true },
        { label: showGrid8pt ? 'Hide 8pt dot grid' : 'Show 8pt dot grid', onClick: () => st.toggleGrid8pt() },
        { label: 'Fit all breakpoints', shortcut: 'Shift+1', onClick: () => onFitView?.() },
        { label: 'Zoom to 100%', shortcut: 'Shift+0', onClick: () => st.setViewport(1, panX, panY) }
      ];
    }

    const items: EditorMenuAction[] = [
      { label: 'Duplicate', shortcut: 'Ctrl+D', onClick: () => st.duplicateSelected() },
      { label: 'Bring to front', onClick: () => st.reorderNodeZ(target.id, 'front') },
      { label: 'Send to back', onClick: () => st.reorderNodeZ(target.id, 'back') },
      { divider: true },
      { label: 'Group selection', shortcut: 'Ctrl+G', disabled: st.selectedIds.length < 2, onClick: () => st.groupSelected() },
      { label: 'Ungroup', shortcut: 'Ctrl+Shift+G', disabled: target.type !== 'group', onClick: () => st.ungroupSelected() },
      { label: 'Toggle Auto Layout', shortcut: 'Shift+A', onClick: () => st.toggleAutoLayoutOnSelected() },
      { label: 'Create component', shortcut: 'Ctrl+Alt+K', onClick: () => st.createComponentFromSelected() }
    ];
    if (target.sourceNodeId && (target.overrides?.length ?? 0) > 0) {
      items.push({
        label: 'Reset breakpoint overrides',
        onClick: () => {
          st.resetNodeOverride(target.id);
          toast({ tone: 'info', message: 'Reset overrides to match Desktop' });
        }
      });
    }
    items.push(
      { divider: true },
      {
        label: 'Copy CSS',
        onClick: () => {
          const spec = generateHandoffSpec(target, variables, activeModeId);
          navigator.clipboard.writeText(spec.css);
          toast({ tone: 'success', message: 'Copied CSS' });
        }
      },
      { label: 'Export PNG (2x)', onClick: () => onExportNode?.(target.id, 2, 'png') },
      { divider: true },
      {
        label: target.locked ? 'Unlock' : 'Lock',
        onClick: () => updateNodes([{ id: target.id, patch: { locked: !target.locked } }], false)
      },
      {
        label: target.visible ? 'Hide' : 'Show',
        onClick: () => updateNodes([{ id: target.id, patch: { visible: !target.visible } }], false)
      },
      { label: 'Delete', shortcut: 'Del', danger: true, onClick: () => st.deleteSelected() }
    );
    return items;
  };

  return (
    <div
      ref={containerRef}
      onContextMenu={handleContextMenu}
      className="relative h-full w-full overflow-hidden"
      style={{ backgroundColor: 'var(--dl-bg-app)', cursor: cursorStyle }}
    >
      {/* Offline SVG Color Blindness Simulation Filters */}
      <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden="true">
        <defs>
          {COLOR_BLINDNESS_MODES.filter((m) => m.id !== 'normal').map((m) => (
            <filter key={m.id} id={`dl-cvd-${m.id}`}>
              <feColorMatrix type="matrix" values={m.matrix} />
            </filter>
          ))}
        </defs>
      </svg>

      <div
        className="h-full w-full"
        style={{
          filter: colorBlindnessMode !== 'normal' ? `url(#dl-cvd-${colorBlindnessMode})` : undefined
        }}
      >
      <Stage
        ref={stageRef}
        width={stageSize.width}
        height={stageSize.height}
        x={panX}
        y={panY}
        scaleX={zoom}
        scaleY={zoom}
        draggable={spacePressed || tool === 'hand'}
        onDragStart={(e) => {
          if (e.target === e.target.getStage()) setIsPanning(true);
        }}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage()) {
            setIsPanning(false);
            setViewport(zoom, e.target.x(), e.target.y());
          }
        }}
        onWheel={handleWheel}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
      >
        {/* Layer 1: Non-interactive 8pt grid */}
        <Layer listening={false}>
          {gridDots.map((pt, i) => (
            <Circle key={i} x={pt.x} y={pt.y} radius={0.75 / zoom} fill="rgba(15,23,42,0.22)" />
          ))}
        </Layer>

        {/* Layer 2: Viewport-culled Scene Nodes */}
        <Layer>
          {rootNodes.map((n) => renderNode(n, true))}
        </Layer>

        {/* Layer 3: Transformer, Guides, Marquee, Pen Draft, Alt-Measure */}
        <Layer>
          {tool === 'select' && (
            <Transformer
              ref={transformerRef}
              rotateEnabled
              rotateAnchorOffset={20}
              rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
              borderStroke="#2563EB"
              borderStrokeWidth={1.5}
              anchorStroke="#2563EB"
              anchorFill="#FFFFFF"
              anchorSize={7}
              anchorCornerRadius={2}
              boundBoxFunc={(oldBox, newBox) =>
                newBox.width < 2 || newBox.height < 2 ? oldBox : newBox
              }
            />
          )}

          {/* Selected Line / Arrow: ONLY two circular endpoint handles (no bounding box!) */}
          {tool === 'select' && selectedLineNode && (() => {
            const p0 = selectedLineNode.points?.[0] ?? { x: 0, y: 0 };
            const p1 = selectedLineNode.points?.[1] ?? { x: selectedLineNode.width, y: selectedLineNode.height };
            const parentPos = selectedLineNode.parentId && nodesById[selectedLineNode.parentId]
              ? getWorldBox(nodesById[selectedLineNode.parentId], nodesById)
              : { x: 0, y: 0 };
            const ws = lineHandleDrag?.nodeId === selectedLineNode.id
              ? lineHandleDrag.start
              : { x: parentPos.x + selectedLineNode.x + p0.x, y: parentPos.y + selectedLineNode.y + p0.y };
            const we = lineHandleDrag?.nodeId === selectedLineNode.id
              ? lineHandleDrag.end
              : { x: parentPos.x + selectedLineNode.x + p1.x, y: parentPos.y + selectedLineNode.y + p1.y };
            const commitEndpoints = (sPt: Point2D, ePt: Point2D) => {
              const lx1 = sPt.x - parentPos.x;
              const ly1 = sPt.y - parentPos.y;
              const lx2 = ePt.x - parentPos.x;
              const ly2 = ePt.y - parentPos.y;
              const nx = Math.round(Math.min(lx1, lx2));
              const ny = Math.round(Math.min(ly1, ly2));
              updateNodes([{
                id: selectedLineNode.id,
                patch: {
                  x: nx,
                  y: ny,
                  width: Math.max(2, Math.round(Math.abs(lx2 - lx1))),
                  height: Math.max(2, Math.round(Math.abs(ly2 - ly1))),
                  points: [
                    { x: Math.round(lx1 - nx), y: Math.round(ly1 - ny) },
                    { x: Math.round(lx2 - nx), y: Math.round(ly2 - ny) }
                  ]
                }
              }], false);
              setLineHandleDrag(null);
            };
            const snapBoxes = getPageSnapBoxes(selectedLineNode.id);
            return (
              <Group>
                {lineHandleDrag?.snapped && (
                  <Circle
                    x={lineHandleDrag.snapped.x}
                    y={lineHandleDrag.snapped.y}
                    radius={9 / zoom}
                    stroke="#EC4899"
                    strokeWidth={1.5 / zoom}
                    listening={false}
                  />
                )}
                {(['start', 'end'] as const).map((which) => {
                  const pt = which === 'start' ? ws : we;
                  return (
                    <Circle
                      key={which}
                      x={pt.x}
                      y={pt.y}
                      radius={5.5 / zoom}
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth={2 / zoom}
                      draggable
                      onMouseEnter={() => {
                        const container = stageRef.current?.container();
                        if (container) container.style.cursor = 'crosshair';
                      }}
                      onMouseLeave={() => {
                        const container = stageRef.current?.container();
                        if (container) container.style.cursor = cursorStyle;
                      }}
                      onDragMove={(e) => {
                        const raw = { x: e.target.x(), y: e.target.y() };
                        const other = which === 'start' ? we : ws;
                        const snapped = computeLineEndpoint(other, raw, {
                          shift: e.evt.shiftKey,
                          snapBoxes,
                          snapThreshold: 8 / zoom
                        });
                        e.target.x(snapped.x);
                        e.target.y(snapped.y);
                        setLineHandleDrag({
                          nodeId: selectedLineNode.id,
                          start: which === 'start' ? { x: snapped.x, y: snapped.y } : ws,
                          end: which === 'end' ? { x: snapped.x, y: snapped.y } : we,
                          snapped: snapped.snapped ? { x: snapped.x, y: snapped.y } : null
                        });
                      }}
                      onDragEnd={(e) => {
                        const finalPt = { x: e.target.x(), y: e.target.y() };
                        const finalStart = which === 'start' ? finalPt : ws;
                        const finalEnd = which === 'end' ? finalPt : we;
                        commitEndpoints(finalStart, finalEnd);
                      }}
                    />
                  );
                })}
              </Group>
            );
          })()}

          {snapGuides.map((g, i) => (
            <Line
              key={i}
              points={
                g.orientation === 'vertical'
                  ? [g.position, g.start, g.position, g.end]
                  : [g.start, g.position, g.end, g.position]
              }
              stroke="#EC4899"
              strokeWidth={1 / zoom}
              dash={[4 / zoom, 3 / zoom]}
              listening={false}
            />
          ))}

          {[...measureLines, ...dragSpacingLines].map((m, i) => (
            <Group key={i} listening={false}>
              <Line
                points={[m.x1, m.y1, m.x2, m.y2]}
                stroke="#EF4444"
                strokeWidth={1.2 / zoom}
              />
              <Rect
                x={(m.x1 + m.x2) / 2 - 16 / zoom}
                y={(m.y1 + m.y2) / 2 - 9 / zoom}
                width={32 / zoom}
                height={18 / zoom}
                cornerRadius={4 / zoom}
                fill="#EF4444"
              />
              <Text
                x={(m.x1 + m.x2) / 2 - 16 / zoom}
                y={(m.y1 + m.y2) / 2 - 6 / zoom}
                width={32 / zoom}
                align="center"
                text={`${m.distance}`}
                fontSize={10 / zoom}
                fontStyle="600"
                fill="#FFFFFF"
              />
            </Group>
          ))}

          {/* Live drawing preview + W x H pill label */}
          {drawDraft && (() => {
            if (tool === 'line' || tool === 'arrow') {
              return (
                <Group listening={false}>
                  <Line
                    points={[drawDraft.startX, drawDraft.startY, drawDraft.curX, drawDraft.curY]}
                    stroke="#2563EB"
                    strokeWidth={2 / zoom}
                  />
                  {drawDraft.snappedEnd && (
                    <Circle
                      x={drawDraft.curX}
                      y={drawDraft.curY}
                      radius={7 / zoom}
                      stroke="#EC4899"
                      strokeWidth={1.5 / zoom}
                    />
                  )}
                </Group>
              );
            }
            const b = computeBoxFromDrag(
              { x: drawDraft.startX, y: drawDraft.startY },
              { x: drawDraft.curX, y: drawDraft.curY },
              { shift: drawDraft.shift, alt: drawDraft.alt }
            );
            const label = `${Math.round(b.width)} × ${Math.round(b.height)}`;
            return (
              <Group listening={false}>
                {tool === 'ellipse' ? (
                  <Ellipse
                    x={b.x + b.width / 2}
                    y={b.y + b.height / 2}
                    radiusX={Math.max(1, b.width / 2)}
                    radiusY={Math.max(1, b.height / 2)}
                    fill="rgba(37,99,235,0.12)"
                    stroke="#2563EB"
                    strokeWidth={1.2 / zoom}
                  />
                ) : tool === 'polygon' ? (
                  <Line
                    x={b.x}
                    y={b.y}
                    points={getPolygonPoints(Math.max(2, b.width), Math.max(2, b.height), 6)}
                    closed
                    fill="rgba(37,99,235,0.12)"
                    stroke="#2563EB"
                    strokeWidth={1.2 / zoom}
                  />
                ) : (
                  <Rect
                    x={b.x}
                    y={b.y}
                    width={b.width}
                    height={b.height}
                    fill="rgba(37,99,235,0.12)"
                    stroke="#2563EB"
                    strokeWidth={1.2 / zoom}
                  />
                )}
                <Rect
                  x={b.x + b.width / 2 - 36 / zoom}
                  y={b.y + b.height + 8 / zoom}
                  width={72 / zoom}
                  height={20 / zoom}
                  cornerRadius={5 / zoom}
                  fill="#2563EB"
                />
                <Text
                  x={b.x + b.width / 2 - 36 / zoom}
                  y={b.y + b.height + 12 / zoom}
                  width={72 / zoom}
                  align="center"
                  text={label}
                  fontSize={11 / zoom}
                  fontStyle="600"
                  fill="#FFFFFF"
                />
              </Group>
            );
          })()}

          {marquee && (
            <Rect
              x={Math.min(marquee.startX, marquee.curX)}
              y={Math.min(marquee.startY, marquee.curY)}
              width={Math.abs(marquee.curX - marquee.startX)}
              height={Math.abs(marquee.curY - marquee.startY)}
              fill="rgba(37,99,235,0.08)"
              stroke="#2563EB"
              strokeWidth={1 / zoom}
              listening={false}
            />
          )}

          {penPoints.length > 0 && (
            <Group listening={false}>
              <Line
                points={penPoints.flatMap((p) => [p.x, p.y])}
                stroke="#2563EB"
                strokeWidth={2 / zoom}
              />
              {penPoints.map((p, i) => (
                <Circle
                  key={i}
                  x={p.x}
                  y={p.y}
                  radius={(i === 0 ? 5 : 3.5) / zoom}
                  fill="#FFFFFF"
                  stroke="#2563EB"
                  strokeWidth={1.5 / zoom}
                />
              ))}
            </Group>
          )}

          {/* Prototype connection wires */}
          {prototypeWires.map((w) => (
            <KonvaArrow
              key={w.key}
              points={w.points}
              bezier
              stroke={w.color}
              fill={w.color}
              strokeWidth={2 / zoom}
              pointerLength={8 / zoom}
              pointerWidth={7 / zoom}
              listening={false}
            />
          ))}

          {flowStartBox && (
            <Group listening={false} x={flowStartBox.x} y={flowStartBox.y - 44 / Math.max(0.6, zoom)}>
              <Rect width={74 / Math.max(0.6, zoom)} height={20 / Math.max(0.6, zoom)} rx={5 / Math.max(0.6, zoom)} fill="#2563EB" />
              <Text
                x={8 / Math.max(0.6, zoom)}
                y={4 / Math.max(0.6, zoom)}
                text="▶ Flow 1"
                fontSize={11 / Math.max(0.6, zoom)}
                fontStyle="600"
                fill="#FFFFFF"
              />
            </Group>
          )}

          {/* Text Scaling Overflow Indicators */}
          {overflowWarningBoxes.map((b, i) => (
            <Rect
              key={`ov-${i}`}
              x={b.x}
              y={b.y}
              width={b.width}
              height={b.height}
              stroke="#F59E0B"
              strokeWidth={1.5 / zoom}
              dash={[5 / zoom, 3 / zoom]}
              listening={false}
            />
          ))}

          {/* Focus Order Reading Path & Numbered Badges */}
          {showFocusOrder && focusOrderOverlay.length > 0 && (
            <Group listening={false}>
              {focusOrderOverlay.map((item, i) => {
                const next = focusOrderOverlay[i + 1];
                if (!next || next.frameId !== item.frameId) return null;
                return (
                  <Line
                    key={`fl-${item.nodeId}`}
                    points={[item.x + 2, item.y + 2, next.x + 2, next.y + 2]}
                    stroke={canvasAccent}
                    strokeWidth={1.5 / zoom}
                    dash={[5 / zoom, 4 / zoom]}
                    opacity={0.75}
                  />
                );
              })}
              {focusOrderOverlay.map((item) => {
                const r = 11 / Math.max(0.35, zoom);
                return (
                  <Group key={`fb-${item.nodeId}`} x={item.x} y={item.y}>
                    <Circle radius={r} fill={canvasAccent} stroke="#FFFFFF" strokeWidth={1.5 / Math.max(0.35, zoom)} />
                    <Text
                      x={-r}
                      y={-r * 0.55}
                      width={r * 2}
                      align="center"
                      text={String(item.order)}
                      fontSize={r * 1.1}
                      fontFamily="Inter, sans-serif"
                      fontStyle="600"
                      fill="#FFFFFF"
                    />
                  </Group>
                );
              })}
            </Group>
          )}
        </Layer>
      </Stage>
      </div>

      {/* Blank canvas gentle keyboard hint */}
      {rootNodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="dl-r-lg bg-white/85 px-6 py-4 text-center shadow-sm backdrop-blur-sm">
            <div className="dl-t-sm font-semibold text-slate-800">Blank canvas</div>
            <div className="dl-t-xs mt-1 text-slate-600">
              Press F for a frame, R for a rectangle, T for text, or P for the pen tool.
            </div>
          </div>
        </div>
      )}

      {/* Inline text editor overlay */}
      {editingNode && editingWorldPos && (
        <textarea
          autoFocus
          value={editingTextVal}
          onChange={(e) => setEditingTextVal(e.target.value)}
          onBlur={() => {
            updateNodes([{ id: editingNode.id, patch: { text: editingTextVal, name: editingTextVal.slice(0, 24) || 'Text' } }]);
            setEditingTextId(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
              updateNodes([{ id: editingNode.id, patch: { text: editingTextVal, name: editingTextVal.slice(0, 24) || 'Text' } }]);
              setEditingTextId(null);
            }
          }}
          style={{
            position: 'absolute',
            left: editingWorldPos.x * zoom + panX,
            top: editingWorldPos.y * zoom + panY,
            width: Math.max(120, editingNode.width * zoom),
            minHeight: Math.max(32, editingNode.height * zoom),
            fontSize: `${editingNode.fontSize * zoom}px`,
            fontFamily: editingNode.fontFamily,
            fontWeight: editingNode.fontWeight,
            lineHeight: editingNode.lineHeight,
            textAlign: editingNode.textAlign,
            color: editingNode.fill
          }}
          className="z-30 resize-none rounded border-2 border-[var(--dl-accent)] bg-white/90 p-0.5 focus:outline-none"
        />
      )}

      {/* Comment popover input */}
      {commentDraft && (
        <div
          style={{
            position: 'absolute',
            left: Math.min(stageSize.width - 240, Math.max(12, commentDraft.x * zoom + panX)),
            top: Math.min(stageSize.height - 110, Math.max(12, commentDraft.y * zoom + panY))
          }}
          className="dl-menu-shadow dl-r-lg z-40 w-56 space-y-2 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-2.5"
        >
          <textarea
            autoFocus
            rows={2}
            value={commentDraft.text}
            onChange={(e) => setCommentDraft({ ...commentDraft, text: e.target.value })}
            placeholder="Add a review comment…"
            className="dl-r-sm dl-t-xs w-full resize-none bg-[var(--dl-bg-input)] p-2 text-[var(--dl-text)] focus:outline-none"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => { setCommentDraft(null); setTool('select'); }}
              className="dl-r-sm dl-t-xs px-2 py-1 text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!commentDraft.text.trim() || !fileId}
              onClick={async () => {
                if (!fileId || !commentDraft.text.trim()) return;
                await getDraftloomAPI().researchAddComment({ fileId, body: commentDraft.text.trim() });
                toast({ tone: 'success', message: 'Comment saved locally' });
                setCommentDraft(null);
                setTool('select');
              }}
              className="dl-r-sm dl-t-xs bg-[var(--dl-accent)] px-2.5 py-1 font-medium text-[var(--dl-accent-text)] disabled:opacity-40"
            >
              Post
            </button>
          </div>
        </div>
      )}

      {/* Pen hint pill */}
      {tool === 'pen' && (
        <div className="dl-r dl-t-xs absolute bottom-16 left-1/2 -translate-x-1/2 bg-[var(--dl-bg-elevated)] px-3 py-1.5 text-[var(--dl-text)] shadow-md">
          Click to place points • Click first point to close • Enter to finish • Esc to cancel
        </div>
      )}

      {ctxMenu && (
        <EditorContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          items={buildContextMenuItems()}
          onClose={() => setCtxMenu(null)}
        />
      )}
    </div>
  );
}
