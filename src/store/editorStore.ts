import { create } from 'zustand';
import * as Y from 'yjs';
import {
  DEFAULT_AUTO_LAYOUT,
  DEFAULT_CONSTRAINTS,
  type ColorStyle,
  type DesignNode,
  type DesignNodeType,
  type DesignVariable,
  type DtcgTokenDocument,
  type EditorPage,
  type EditorTool,
  type SharedLibraryItem,
  type TextStyle,
  type VariableMode
} from '@/types/editor';
import { computeAutoLayout } from '@/engine/autoLayout';
import type { ColorBlindnessMode } from '@/engine/accessibility';
import {
  applyPatchWithBreakpoints,
  buildResponsiveBreakpointSet,
  resetBreakpointOverride
} from '@/engine/breakpoints';
import { applyConstraintsOnParentResize } from '@/engine/constraints';
import { alignNodes, computeSmartTidyPositions, distributeNodes } from '@/engine/geometry';
import type { DevicePresetId, PrototypeInteraction } from '@/types/prototype';
import { getDraftloomAPI } from '@/lib/api';

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export interface EditorState {
  fileId: string | null;
  workspaceId: string | null;
  loading: boolean;
  saveStatus: 'saved' | 'saving' | 'dirty' | 'error';
  lastSavedAt: string | null;

  // Document snapshot synced from Y.Doc
  pages: EditorPage[];
  activePageId: string | null;
  nodesById: Record<string, DesignNode>;
  modes: VariableMode[];
  variables: DesignVariable[];
  colorStyles: ColorStyle[];
  textStyles: TextStyle[];
  sharedLibraries: SharedLibraryItem[];

  // UI & Canvas viewport
  tool: EditorTool;
  selectedIds: string[];
  hoveredNodeId: string | null;
  altPressed: boolean;
  zoom: number;
  panX: number;
  panY: number;
  showGrid8pt: boolean;
  snapTo8pt: boolean;
  showLayoutGrids: boolean;
  showShortcutsModal: boolean;
  leftTab: 'pages' | 'layers' | 'assets';
  rightTab: 'design' | 'prototype' | 'inspect' | 'accessibility';
  colorBlindnessMode: ColorBlindnessMode;
  textScalePreview: 1 | 1.25 | 1.5 | 2;
  showFocusOrder: boolean;
  customFocusOrder: string[];
  leftPanelOpen: boolean;
  leftPanelWidth: number;
  rightPanelOpen: boolean;
  rightPanelWidth: number;
  canUndo: boolean;
  canRedo: boolean;

  // Prototyping / Presentation state (Phase 3)
  flowStartFrameId: string | null;
  devicePreset: DevicePresetId;
  isPresenting: boolean;

  // Lifecycle
  loadFile: (workspaceId: string, fileId: string, options?: { seedBreakpointsIfEmpty?: boolean }) => Promise<void>;
  unloadFile: () => void;
  saveNow: (thumbnailDataUrl?: string | null) => Promise<void>;
  scheduleSave: () => void;
  registerThumbnailProvider: (fn: (() => string | null) | null) => void;

  // History
  undo: () => void;
  redo: () => void;

  // Tool & Viewport
  setTool: (tool: EditorTool) => void;
  setSelectedIds: (ids: string[]) => void;
  toggleSelection: (id: string, additive: boolean) => void;
  setHoveredNodeId: (id: string | null) => void;
  setAltPressed: (pressed: boolean) => void;
  setViewport: (zoom: number, panX: number, panY: number) => void;
  setLeftTab: (tab: 'pages' | 'layers' | 'assets') => void;
  setRightTab: (tab: 'design' | 'prototype' | 'inspect' | 'accessibility') => void;
  setColorBlindnessMode: (mode: ColorBlindnessMode) => void;
  setTextScalePreview: (scale: 1 | 1.25 | 1.5 | 2) => void;
  setShowFocusOrder: (show: boolean) => void;
  setCustomFocusOrder: (ids: string[]) => void;
  setLeftPanelOpen: (open: boolean) => void;
  setLeftPanelWidth: (width: number) => void;
  setRightPanelOpen: (open: boolean) => void;
  setRightPanelWidth: (width: number) => void;
  addBreakpointSet: () => void;
  resetNodeOverride: (nodeId: string, prop?: keyof DesignNode) => void;
  setFlowStartFrameId: (frameId: string | null) => void;
  setDevicePreset: (preset: DevicePresetId) => void;
  setPresenting: (presenting: boolean) => void;
  addInteraction: (nodeId: string, interaction: PrototypeInteraction) => void;
  updateInteraction: (nodeId: string, interactionId: string, next: PrototypeInteraction) => void;
  removeInteraction: (nodeId: string, interactionId: string) => void;
  toggleGrid8pt: () => void;
  toggleSnapTo8pt: () => void;
  toggleLayoutGrids: () => void;
  setShowShortcutsModal: (open: boolean) => void;

  // Pages
  addPage: (name?: string) => EditorPage;
  renamePage: (pageId: string, name: string) => void;
  deletePage: (pageId: string) => void;
  setActivePage: (pageId: string) => void;
  updatePageProps: (pageId: string, patch: Partial<Pick<EditorPage, 'backgroundColor' | 'tokenModeId'>>) => void;

  // Nodes
  createNode: (partial: Partial<DesignNode> & { type: DesignNodeType }) => DesignNode;
  insertNodes: (nodes: DesignNode[]) => void;
  updateNodes: (patches: Array<{ id: string; patch: Partial<DesignNode> }>, applyLayout?: boolean) => void;
  resizeNodeWithConstraints: (id: string, x: number, y: number, width: number, height: number, rotation?: number) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  reorderNodeZ: (id: string, dir: 'front' | 'back' | 'forward' | 'backward') => void;
  alignSelected: (mode: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;
  tidySelected: (gap?: number) => void;
  toggleAutoLayoutOnSelected: () => void;

  // Components & Instances
  createComponentFromSelected: () => void;
  insertInstance: (mainComponentId: string, x?: number, y?: number) => void;
  detachInstance: (instanceId: string) => void;
  resetInstanceOverrides: (instanceId: string) => void;
  insertSharedComponent: (comp: SharedLibraryItem['components'][number]) => void;

  // Styles & Variables
  addVariableMode: (name: string) => void;
  renameVariableMode: (modeId: string, name: string) => void;
  addVariable: (input: Omit<DesignVariable, 'id'>) => void;
  updateVariable: (id: string, patch: Partial<DesignVariable>) => void;
  deleteVariable: (id: string) => void;
  exportTokensDocument: () => DtcgTokenDocument;
  importTokensDocument: (doc: DtcgTokenDocument) => void;
  addColorStyle: (style: Omit<ColorStyle, 'id'>) => void;
  deleteColorStyle: (id: string) => void;
  addTextStyle: (style: Omit<TextStyle, 'id'>) => void;
  deleteTextStyle: (id: string) => void;

  // Shared Libraries across files
  refreshLibraries: () => Promise<void>;
  publishCurrentFileAsLibrary: (name: string) => Promise<void>;
  removeLibrary: (libraryId: string) => Promise<void>;
  importLibraryTokens: (library: SharedLibraryItem) => void;
}

// Non-reactive Yjs runtime refs
let ydoc: Y.Doc | null = null;
let undoManager: Y.UndoManager | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let thumbnailProvider: (() => string | null) | null = null;

function readPages(doc: Y.Doc): EditorPage[] {
  const map = doc.getMap<Y.Map<unknown> | Record<string, unknown>>('pages');
  const out: EditorPage[] = [];
  map.forEach((raw, id) => {
    const get = (k: string): unknown =>
      raw instanceof Y.Map ? raw.get(k) : raw && typeof raw === 'object' ? raw[k] : undefined;
    out.push({
      id: String(get('id') ?? id),
      name: String(get('name') ?? 'Page 1'),
      sortOrder: Number(get('sortOrder') ?? 0),
      backgroundColor: String(get('backgroundColor') ?? '#F2F4F7'),
      tokenModeId: typeof get('tokenModeId') === 'string' ? (get('tokenModeId') as string) : null
    });
  });
  return out.sort((a, b) => a.sortOrder - b.sortOrder);
}

function readNodes(doc: Y.Doc): Record<string, DesignNode> {
  const map = doc.getMap<string>('nodes');
  const out: Record<string, DesignNode> = {};
  map.forEach((val, key) => {
    try {
      if (typeof val === 'string') {
        out[key] = JSON.parse(val) as DesignNode;
      } else if (val && typeof val === 'object') {
        out[key] = val as unknown as DesignNode;
      }
    } catch {
      // Ignore malformed legacy entry
    }
  });
  return out;
}

function readJsonArray<T>(doc: Y.Doc, mapKey: string): T[] {
  const meta = doc.getMap('meta');
  const raw = meta.get(mapKey);
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(doc: Y.Doc, mapKey: string, items: T[]): void {
  doc.getMap('meta').set(mapKey, JSON.stringify(items));
}

function makeDefaultNode(partial: Partial<DesignNode> & { type: DesignNodeType; pageId: string }): DesignNode {
  const id = partial.id ?? makeId('nd');
  const defaultsByType: Record<DesignNodeType, { w: number; h: number; fill: string; name: string }> = {
    frame: { w: 390, h: 844, fill: '#FFFFFF', name: 'Frame' },
    section: { w: 800, h: 600, fill: '#E2E8F0', name: 'Section' },
    group: { w: 200, h: 200, fill: 'transparent', name: 'Group' },
    rect: { w: 100, h: 100, fill: '#3B82F6', name: 'Rectangle' },
    ellipse: { w: 100, h: 100, fill: '#6366F1', name: 'Ellipse' },
    polygon: { w: 100, h: 100, fill: '#8B5CF6', name: 'Polygon' },
    line: { w: 160, h: 2, fill: 'transparent', name: 'Line' },
    arrow: { w: 160, h: 2, fill: 'transparent', name: 'Arrow' },
    path: { w: 160, h: 120, fill: 'transparent', name: 'Vector' },
    text: { w: 220, h: 36, fill: '#0F172A', name: 'Text' },
    image: { w: 240, h: 180, fill: '#CBD5E1', name: 'Image' },
    component: { w: 200, h: 48, fill: '#2563EB', name: 'Component' },
    instance: { w: 200, h: 48, fill: '#2563EB', name: 'Instance' }
  };
  const d = defaultsByType[partial.type];

  return {
    id,
    pageId: partial.pageId,
    parentId: partial.parentId ?? null,
    childrenIds: partial.childrenIds ? [...partial.childrenIds] : [],
    type: partial.type,
    name: partial.name ?? d.name,
    x: partial.x ?? 80,
    y: partial.y ?? 80,
    width: partial.width ?? d.w,
    height: partial.height ?? d.h,
    rotation: partial.rotation ?? 0,
    opacity: partial.opacity ?? 1,
    visible: partial.visible ?? true,
    locked: partial.locked ?? false,
    fill: partial.fill ?? d.fill,
    fillOpacity: partial.fillOpacity ?? (partial.type === 'section' ? 0.35 : 1),
    stroke:
      partial.stroke ??
      (partial.type === 'line' || partial.type === 'arrow' || partial.type === 'path'
        ? '#334155'
        : partial.type === 'section'
          ? '#94A3B8'
          : 'transparent'),
    strokeWidth:
      partial.strokeWidth ??
      (partial.type === 'line' || partial.type === 'arrow' || partial.type === 'path'
        ? 2
        : partial.type === 'section'
          ? 1
          : 0),
    cornerRadius: partial.cornerRadius ?? (partial.type === 'section' ? 12 : 0),
    clipContent: partial.clipContent ?? partial.type === 'frame',
    effects: partial.effects ?? [],
    text: partial.text ?? (partial.type === 'text' ? 'Type something' : ''),
    fontFamily: partial.fontFamily ?? 'Inter',
    fontSize: partial.fontSize ?? 16,
    fontWeight: partial.fontWeight ?? 500,
    lineHeight: partial.lineHeight ?? 1.4,
    letterSpacing: partial.letterSpacing ?? 0,
    textAlign: partial.textAlign ?? 'left',
    points: partial.points,
    closedPath: partial.closedPath,
    strokeDash: partial.strokeDash ?? 'solid',
    arrowStart: partial.arrowStart ?? false,
    arrowEnd: partial.arrowEnd ?? partial.type === 'arrow',
    polygonSides: partial.polygonSides ?? (partial.type === 'polygon' ? 6 : undefined),
    imageSrc: partial.imageSrc,
    constraints: partial.constraints ?? { ...DEFAULT_CONSTRAINTS },
    autoLayout: partial.autoLayout ?? { ...DEFAULT_AUTO_LAYOUT },
    layoutGrids: partial.layoutGrids ?? [],
    absolutePosition: partial.absolutePosition ?? false,
    isReadyForDev: partial.isReadyForDev ?? false,
    sectionColor: partial.sectionColor ?? (partial.type === 'section' ? '#64748B' : undefined),
    componentMeta: partial.componentMeta,
    mainComponentId: partial.mainComponentId,
    instanceOverrides: partial.instanceOverrides,
    tokenBindings: partial.tokenBindings ?? {},
    exportPresets: partial.exportPresets ?? [],
    interactions: partial.interactions
  };
}

export const useEditorStore = create<EditorState>((set, get) => {
  const syncFromDoc = () => {
    if (!ydoc) return;
    const pages = readPages(ydoc);
    const nodesById = readNodes(ydoc);
    const modes = readJsonArray<VariableMode>(ydoc, 'variableModes');
    const variables = readJsonArray<DesignVariable>(ydoc, 'variables');
    const colorStyles = readJsonArray<ColorStyle>(ydoc, 'colorStyles');
    const textStyles = readJsonArray<TextStyle>(ydoc, 'textStyles');
    set((s) => ({
      pages,
      activePageId:
        s.activePageId && pages.some((p) => p.id === s.activePageId)
          ? s.activePageId
          : pages[0]?.id ?? null,
      nodesById,
      modes: modes.length > 0 ? modes : [{ id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }],
      variables,
      colorStyles,
      textStyles,
      canUndo: (undoManager?.undoStack.length ?? 0) > 0,
      canRedo: (undoManager?.redoStack.length ?? 0) > 0
    }));
  };

  const transact = (fn: (doc: Y.Doc, nodesMap: Y.Map<string>) => void) => {
    if (!ydoc) return;
    ydoc.transact(() => {
      fn(ydoc!, ydoc!.getMap<string>('nodes'));
    }, 'local');
    syncFromDoc();
    get().scheduleSave();
  };

  const applyParentAutoLayout = (nodesMap: Y.Map<string>, parentId: string | null) => {
    if (!parentId || !ydoc) return;
    const all = readNodes(ydoc);
    const parent = all[parentId];
    if (!parent || !parent.autoLayout.enabled) return;
    const patches = computeAutoLayout(parent, all);
    for (const p of patches) {
      const target = all[p.id];
      if (!target) continue;
      const updated: DesignNode = {
        ...target,
        x: p.x ?? target.x,
        y: p.y ?? target.y,
        width: p.width ?? target.width,
        height: p.height ?? target.height
      };
      nodesMap.set(updated.id, JSON.stringify(updated));
    }
  };

  return {
    fileId: null,
    workspaceId: null,
    loading: false,
    saveStatus: 'saved',
    lastSavedAt: null,

    pages: [],
    activePageId: null,
    nodesById: {},
    modes: [
      { id: 'light', name: 'Light' },
      { id: 'dark', name: 'Dark' }
    ],
    variables: [],
    colorStyles: [],
    textStyles: [],
    sharedLibraries: [],

    tool: 'select',
    selectedIds: [],
    hoveredNodeId: null,
    altPressed: false,
    zoom: 1,
    panX: 80,
    panY: 80,
    showGrid8pt: false,
    snapTo8pt: true,
    showLayoutGrids: true,
    showShortcutsModal: false,
    leftTab: 'layers',
    rightTab: 'design',
    colorBlindnessMode: 'normal',
    textScalePreview: 1,
    showFocusOrder: false,
    customFocusOrder: [],
    leftPanelOpen: true,
    leftPanelWidth: 240,
    rightPanelOpen: true,
    rightPanelWidth: 260,
    canUndo: false,
    canRedo: false,
    flowStartFrameId: null,
    devicePreset: 'phone-generic',
    isPresenting: false,

    loadFile: async (workspaceId, fileId, options) => {
      if (get().fileId === fileId && ydoc) return;
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      set({ loading: true, fileId, workspaceId, selectedIds: [], saveStatus: 'saved' });

      const api = getDraftloomAPI();
      const [loaded, libs] = await Promise.all([
        api.loadDocument(fileId),
        api.listSharedLibraries(workspaceId)
      ]);

      const doc = new Y.Doc();
      if (loaded.yjsStateBase64) {
        try {
          Y.applyUpdate(doc, base64ToUint8(loaded.yjsStateBase64));
        } catch {
          // Initialize cleanly if state was empty
        }
      }

      // Ensure at least one page exists
      const pagesMap = doc.getMap<Y.Map<unknown>>('pages');
      if (pagesMap.size === 0) {
        const pid = loaded.activePageId ?? makeId('pg');
        const p = new Y.Map<unknown>();
        p.set('id', pid);
        p.set('name', 'Page 1');
        p.set('sortOrder', 0);
        p.set('backgroundColor', '#E8ECF2');
        pagesMap.set(pid, p);
      }

      // Optionally seed side-by-side Desktop / Tablet / Phone breakpoints on brand-new design files
      const nodesMapInit = doc.getMap<string>('nodes');
      if (options?.seedBreakpointsIfEmpty && nodesMapInit.size === 0) {
        const firstPageId = readPages(doc)[0]?.id;
        if (firstPageId) {
          const seededNodes = buildResponsiveBreakpointSet(firstPageId, makeId, { originX: 0, originY: 0 });
          for (const n of seededNodes) {
            nodesMapInit.set(n.id, JSON.stringify(n));
          }
        }
      }

      // Seed default Light/Dark variable modes on brand-new files (free multi-mode!)
      const existingModes = readJsonArray<VariableMode>(doc, 'variableModes');
      if (existingModes.length === 0) {
        writeJsonArray<VariableMode>(doc, 'variableModes', [
          { id: 'light', name: 'Light' },
          { id: 'dark', name: 'Dark' }
        ]);
      }

      ydoc = doc;
      undoManager = new Y.UndoManager([doc.getMap('nodes'), doc.getMap('pages'), doc.getMap('meta')], {
        trackedOrigins: new Set(['local'])
      });

      const pages = readPages(doc);
      const activePageId =
        loaded.activePageId && pages.some((p) => p.id === loaded.activePageId)
          ? loaded.activePageId
          : pages[0]?.id ?? null;
      const meta = doc.getMap('meta');
      const savedFlowStart = typeof meta.get('flowStartFrameId') === 'string' ? (meta.get('flowStartFrameId') as string) : null;
      const savedDevice = typeof meta.get('devicePreset') === 'string' ? (meta.get('devicePreset') as DevicePresetId) : 'phone-generic';

      set({
        loading: false,
        pages,
        activePageId,
        nodesById: readNodes(doc),
        modes: readJsonArray<VariableMode>(doc, 'variableModes'),
        variables: readJsonArray<DesignVariable>(doc, 'variables'),
        colorStyles: readJsonArray<ColorStyle>(doc, 'colorStyles'),
        textStyles: readJsonArray<TextStyle>(doc, 'textStyles'),
        sharedLibraries: libs,
        flowStartFrameId: savedFlowStart,
        devicePreset: savedDevice,
        isPresenting: false,
        canUndo: false,
        canRedo: false,
        zoom: 0.9,
        panX: 60,
        panY: 60
      });
    },

    unloadFile: () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
        get().saveNow().catch(() => {});
      }
      undoManager?.destroy();
      undoManager = null;
      ydoc?.destroy();
      ydoc = null;
      set({ fileId: null, selectedIds: [], nodesById: {}, pages: [] });
    },

    registerThumbnailProvider: (fn) => {
      thumbnailProvider = fn;
    },

    scheduleSave: () => {
      set({ saveStatus: 'dirty' });
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        saveTimer = null;
        get().saveNow().catch(() => {});
      }, 650);
    },

    saveNow: async (overrideThumb) => {
      if (!ydoc || !get().fileId) return;
      const fileId = get().fileId!;
      set({ saveStatus: 'saving' });
      try {
        const update = Y.encodeStateAsUpdate(ydoc);
        const pages = readPages(ydoc);
        const nodes = Object.values(readNodes(ydoc));
        const sections = nodes
          .filter((n) => n.type === 'section')
          .map((n) => ({
            id: n.id,
            pageId: n.pageId,
            name: n.name,
            color: n.sectionColor ?? '#64748B',
            x: n.x,
            y: n.y,
            width: n.width,
            height: n.height,
            isReadyForDev: Boolean(n.isReadyForDev)
          }));
        const frames = nodes
          .filter((n) => n.type === 'frame' || n.type === 'component')
          .map((n) => ({
            id: n.id,
            pageId: n.pageId,
            sectionId: n.parentId && sections.some((s) => s.id === n.parentId) ? n.parentId : null,
            name: n.name,
            x: n.x,
            y: n.y,
            width: n.width,
            height: n.height,
            isReadyForDev: Boolean(n.isReadyForDev)
          }));

        const thumb = overrideThumb !== undefined ? overrideThumb : thumbnailProvider?.() ?? null;
        const res = await getDraftloomAPI().saveDocument({
          fileId,
          yjsUpdateBase64: uint8ToBase64(update),
          activePageId: get().activePageId,
          pages,
          sections,
          frames,
          thumbnailDataUrl: thumb
        });
        set({ saveStatus: 'saved', lastSavedAt: res.savedAt });
      } catch {
        set({ saveStatus: 'error' });
      }
    },

    undo: () => {
      if (!undoManager || undoManager.undoStack.length === 0) return;
      undoManager.undo();
      syncFromDoc();
      get().scheduleSave();
    },

    redo: () => {
      if (!undoManager || undoManager.redoStack.length === 0) return;
      undoManager.redo();
      syncFromDoc();
      get().scheduleSave();
    },

    setTool: (tool) => set({ tool }),
    setSelectedIds: (selectedIds) => set({ selectedIds }),
    toggleSelection: (id, additive) =>
      set((s) => {
        if (!additive) return { selectedIds: [id] };
        const exists = s.selectedIds.includes(id);
        return {
          selectedIds: exists ? s.selectedIds.filter((x) => x !== id) : [...s.selectedIds, id]
        };
      }),
    setHoveredNodeId: (hoveredNodeId) => set({ hoveredNodeId }),
    setAltPressed: (altPressed) => set({ altPressed }),
    setViewport: (zoom, panX, panY) =>
      set({ zoom: Math.min(8, Math.max(0.1, zoom)), panX, panY }),
    setLeftTab: (leftTab) => set({ leftTab }),
    setRightTab: (rightTab) => set({ rightTab }),
    setColorBlindnessMode: (colorBlindnessMode) => set({ colorBlindnessMode }),
    setTextScalePreview: (textScalePreview) => set({ textScalePreview }),
    setShowFocusOrder: (showFocusOrder) => set({ showFocusOrder }),
    setCustomFocusOrder: (customFocusOrder) => set({ customFocusOrder }),
    setLeftPanelOpen: (leftPanelOpen) => set({ leftPanelOpen }),
    setLeftPanelWidth: (width) => set({ leftPanelWidth: Math.min(400, Math.max(200, Math.round(width))) }),
    setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
    setRightPanelWidth: (width) => set({ rightPanelWidth: Math.min(420, Math.max(232, Math.round(width))) }),
    addBreakpointSet: () => {
      const pageId = get().activePageId;
      if (!pageId) return;
      const pageNodes = Object.values(get().nodesById).filter((n) => n.pageId === pageId && n.parentId === null);
      const maxY = pageNodes.length > 0 ? Math.max(...pageNodes.map((n) => n.y + n.height)) + 120 : 0;
      const built = buildResponsiveBreakpointSet(pageId, makeId, { originX: 0, originY: maxY });
      transact((_doc, nodesMap) => {
        for (const n of built) nodesMap.set(n.id, JSON.stringify(n));
      });
      const desktopRoot = built.find((n) => n.breakpointRole === 'desktop');
      if (desktopRoot) set({ selectedIds: [desktopRoot.id] });
    },
    resetNodeOverride: (nodeId, prop) => {
      transact((doc, nodesMap) => {
        const all = readNodes(doc);
        const restored = resetBreakpointOverride(all, nodeId, prop);
        if (!restored) return;
        nodesMap.set(nodeId, JSON.stringify(restored));
        if (restored.parentId) applyParentAutoLayout(nodesMap, restored.parentId);
      });
    },
    setFlowStartFrameId: (frameId) => {
      transact((doc) => {
        doc.getMap('meta').set('flowStartFrameId', frameId ?? '');
      });
      set({ flowStartFrameId: frameId });
    },
    setDevicePreset: (devicePreset) => {
      transact((doc) => {
        doc.getMap('meta').set('devicePreset', devicePreset);
      });
      set({ devicePreset });
    },
    setPresenting: (isPresenting) => set({ isPresenting }),
    addInteraction: (nodeId, interaction) => {
      const node = get().nodesById[nodeId];
      if (!node) return;
      const next = [...(node.interactions ?? []), interaction];
      get().updateNodes([{ id: nodeId, patch: { interactions: next } }], false);
    },
    updateInteraction: (nodeId, interactionId, nextInter) => {
      const node = get().nodesById[nodeId];
      if (!node) return;
      const next = (node.interactions ?? []).map((it) => (it.id === interactionId ? nextInter : it));
      get().updateNodes([{ id: nodeId, patch: { interactions: next } }], false);
    },
    removeInteraction: (nodeId, interactionId) => {
      const node = get().nodesById[nodeId];
      if (!node) return;
      const next = (node.interactions ?? []).filter((it) => it.id !== interactionId);
      get().updateNodes([{ id: nodeId, patch: { interactions: next } }], false);
    },
    toggleGrid8pt: () => set((s) => ({ showGrid8pt: !s.showGrid8pt })),
    toggleSnapTo8pt: () => set((s) => ({ snapTo8pt: !s.snapTo8pt })),
    toggleLayoutGrids: () => set((s) => ({ showLayoutGrids: !s.showLayoutGrids })),
    setShowShortcutsModal: (showShortcutsModal) => set({ showShortcutsModal }),

    // Pages
    addPage: (name) => {
      const pid = makeId('pg');
      const count = get().pages.length;
      const page: EditorPage = {
        id: pid,
        name: name?.trim() || `Page ${count + 1}`,
        sortOrder: count,
        backgroundColor: '#F2F4F7',
        tokenModeId: get().modes[0]?.id ?? 'light'
      };
      transact((doc) => {
        const pagesMap = doc.getMap<Y.Map<unknown>>('pages');
        const p = new Y.Map<unknown>();
        p.set('id', page.id);
        p.set('name', page.name);
        p.set('sortOrder', page.sortOrder);
        p.set('backgroundColor', page.backgroundColor);
        p.set('tokenModeId', page.tokenModeId);
        pagesMap.set(pid, p);
      });
      set({ activePageId: pid, selectedIds: [] });
      return page;
    },

    renamePage: (pageId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      transact((doc) => {
        const p = doc.getMap<Y.Map<unknown>>('pages').get(pageId);
        if (p instanceof Y.Map) p.set('name', trimmed);
      });
    },

    deletePage: (pageId) => {
      if (get().pages.length <= 1) return;
      transact((doc, nodesMap) => {
        doc.getMap('pages').delete(pageId);
        const all = readNodes(doc);
        for (const n of Object.values(all)) {
          if (n.pageId === pageId) nodesMap.delete(n.id);
        }
      });
      set({ selectedIds: [] });
    },

    setActivePage: (pageId) => set({ activePageId: pageId, selectedIds: [] }),

    updatePageProps: (pageId, patch) => {
      transact((doc) => {
        const p = doc.getMap<Y.Map<unknown>>('pages').get(pageId);
        if (!(p instanceof Y.Map)) return;
        if (patch.backgroundColor !== undefined) p.set('backgroundColor', patch.backgroundColor);
        if (patch.tokenModeId !== undefined) p.set('tokenModeId', patch.tokenModeId);
      });
    },

    // Nodes
    createNode: (partial) => {
      const pageId = partial.pageId ?? get().activePageId!;
      const node = makeDefaultNode({ ...partial, pageId });
      transact((_doc, nodesMap) => {
        nodesMap.set(node.id, JSON.stringify(node));
        if (node.parentId) {
          const parentRaw = nodesMap.get(node.parentId);
          if (typeof parentRaw === 'string') {
            const parent = JSON.parse(parentRaw) as DesignNode;
            if (!parent.childrenIds.includes(node.id)) {
              parent.childrenIds = [...parent.childrenIds, node.id];
              nodesMap.set(parent.id, JSON.stringify(parent));
            }
          }
          applyParentAutoLayout(nodesMap, node.parentId);
        }
      });
      set({ selectedIds: [node.id] });
      return node;
    },

    insertNodes: (nodes) => {
      if (nodes.length === 0) return;
      transact((_doc, nodesMap) => {
        for (const n of nodes) {
          nodesMap.set(n.id, JSON.stringify(n));
          if (n.parentId) {
            const pRaw = nodesMap.get(n.parentId);
            if (typeof pRaw === 'string') {
              const p = JSON.parse(pRaw) as DesignNode;
              if (!p.childrenIds.includes(n.id)) {
                p.childrenIds = [...p.childrenIds, n.id];
                nodesMap.set(p.id, JSON.stringify(p));
              }
            }
          }
        }
      });
      set({ selectedIds: nodes.filter((n) => !n.parentId || !nodes.some((x) => x.id === n.parentId)).map((n) => n.id) });
    },

    updateNodes: (patches, applyLayout = true) => {
      if (patches.length === 0) return;
      transact((doc, nodesMap) => {
        const all = readNodes(doc);
        const touchedParents = new Set<string>();
        for (const { id, patch } of patches) {
          const cascaded = applyPatchWithBreakpoints(all, id, patch);
          for (const [cid, next] of Object.entries(cascaded)) {
            all[cid] = next;
            nodesMap.set(cid, JSON.stringify(next));
            if (next.autoLayout.enabled) touchedParents.add(next.id);
            if (next.parentId) touchedParents.add(next.parentId);
          }
        }
        if (applyLayout) {
          for (const pid of touchedParents) applyParentAutoLayout(nodesMap, pid);
        }
      });
    },

    resizeNodeWithConstraints: (id, x, y, width, height, rotation) => {
      const curr = get().nodesById[id];
      if (!curr) return;
      const oldW = curr.width;
      const oldH = curr.height;
      const nw = Math.max(2, Math.round(width));
      const nh = Math.max(2, Math.round(height));
      transact((doc, nodesMap) => {
        const all = readNodes(doc);
        const node = all[id];
        if (!node) return;
        const updated: DesignNode = {
          ...node,
          x: Math.round(x),
          y: Math.round(y),
          width: nw,
          height: nh,
          ...(rotation !== undefined ? { rotation: Math.round(rotation * 10) / 10 } : {})
        };
        nodesMap.set(id, JSON.stringify(updated));
        const constraintPatches = applyConstraintsOnParentResize(node, oldW, oldH, nw, nh, all);
        for (const cp of constraintPatches) {
          const child = all[cp.id];
          if (!child) continue;
          nodesMap.set(
            cp.id,
            JSON.stringify({
              ...child,
              x: cp.x ?? child.x,
              y: cp.y ?? child.y,
              width: cp.width ?? child.width,
              height: cp.height ?? child.height
            })
          );
        }
        if (updated.autoLayout.enabled) applyParentAutoLayout(nodesMap, updated.id);
        if (updated.parentId) applyParentAutoLayout(nodesMap, updated.parentId);
      });
    },

    deleteSelected: () => {
      const sel = get().selectedIds;
      if (sel.length === 0) return;
      transact((doc, nodesMap) => {
        const all = readNodes(doc);
        const toDelete = new Set<string>();
        const stack = [...sel];
        while (stack.length > 0) {
          const curr = stack.pop()!;
          if (toDelete.has(curr)) continue;
          toDelete.add(curr);
          const node = all[curr];
          if (node) for (const c of node.childrenIds) stack.push(c);
        }
        const affectedParents = new Set<string>();
        for (const id of toDelete) {
          const node = all[id];
          if (node?.parentId && !toDelete.has(node.parentId)) {
            const p = all[node.parentId];
            if (p) {
              p.childrenIds = p.childrenIds.filter((c) => c !== id);
              nodesMap.set(p.id, JSON.stringify(p));
              affectedParents.add(p.id);
            }
          }
          nodesMap.delete(id);
        }
        for (const pid of affectedParents) applyParentAutoLayout(nodesMap, pid);
      });
      set({ selectedIds: [] });
    },

    duplicateSelected: () => {
      const sel = get().selectedIds;
      if (sel.length === 0) return;
      const newRootIds: string[] = [];
      transact((doc, nodesMap) => {
        const all = readNodes(doc);
        const cloneSubtree = (srcId: string, parentId: string | null, isRoot: boolean): string => {
          const src = all[srcId];
          const newId = makeId('nd');
          const clonedKids = src.childrenIds
            .filter((cid) => Boolean(all[cid]))
            .map((cid) => cloneSubtree(cid, newId, false));
          const copy: DesignNode = {
            ...src,
            id: newId,
            name: isRoot ? `${src.name} copy` : src.name,
            parentId,
            childrenIds: clonedKids,
            x: isRoot ? src.x + 24 : src.x,
            y: isRoot ? src.y + 24 : src.y
          };
          nodesMap.set(newId, JSON.stringify(copy));
          return newId;
        };

        for (const id of sel) {
          const src = all[id];
          if (!src) continue;
          const nid = cloneSubtree(id, src.parentId, true);
          newRootIds.push(nid);
          if (src.parentId && all[src.parentId]) {
            const p = all[src.parentId];
            p.childrenIds = [...p.childrenIds, nid];
            nodesMap.set(p.id, JSON.stringify(p));
            applyParentAutoLayout(nodesMap, p.id);
          }
        }
      });
      set({ selectedIds: newRootIds });
    },

    groupSelected: () => {
      const sel = get().selectedIds;
      const pageId = get().activePageId;
      if (sel.length < 2 || !pageId) return;
      const all = get().nodesById;
      const nodes = sel.map((id) => all[id]).filter(Boolean);
      const sharedParent = nodes.every((n) => n.parentId === nodes[0].parentId) ? nodes[0].parentId : null;
      const minX = Math.min(...nodes.map((n) => n.x));
      const minY = Math.min(...nodes.map((n) => n.y));
      const maxX = Math.max(...nodes.map((n) => n.x + n.width));
      const maxY = Math.max(...nodes.map((n) => n.y + n.height));
      const groupId = makeId('nd');

      transact((doc, nodesMap) => {
        const live = readNodes(doc);
        const group = makeDefaultNode({
          id: groupId,
          pageId,
          parentId: sharedParent,
          type: 'group',
          name: 'Group',
          x: minX,
          y: minY,
          width: Math.max(16, maxX - minX),
          height: Math.max(16, maxY - minY),
          childrenIds: sel
        });
        nodesMap.set(groupId, JSON.stringify(group));
        for (const id of sel) {
          const child = live[id];
          if (!child) continue;
          if (child.parentId && live[child.parentId]) {
            const oldP = live[child.parentId];
            oldP.childrenIds = oldP.childrenIds.filter((c) => c !== id);
            nodesMap.set(oldP.id, JSON.stringify(oldP));
          }
          nodesMap.set(
            id,
            JSON.stringify({ ...child, parentId: groupId, x: child.x - minX, y: child.y - minY })
          );
        }
        if (sharedParent && live[sharedParent]) {
          const p = live[sharedParent];
          p.childrenIds = [...p.childrenIds.filter((c) => !sel.includes(c)), groupId];
          nodesMap.set(p.id, JSON.stringify(p));
        }
      });
      set({ selectedIds: [groupId] });
    },

    ungroupSelected: () => {
      const sel = get().selectedIds;
      if (sel.length !== 1) return;
      const grp = get().nodesById[sel[0]];
      if (!grp || (grp.type !== 'group' && grp.type !== 'frame')) return;
      const kids = grp.childrenIds;
      transact((doc, nodesMap) => {
        const live = readNodes(doc);
        for (const cid of kids) {
          const c = live[cid];
          if (!c) continue;
          nodesMap.set(
            cid,
            JSON.stringify({ ...c, parentId: grp.parentId, x: c.x + grp.x, y: c.y + grp.y })
          );
        }
        if (grp.parentId && live[grp.parentId]) {
          const p = live[grp.parentId];
          p.childrenIds = [...p.childrenIds.filter((c) => c !== grp.id), ...kids];
          nodesMap.set(p.id, JSON.stringify(p));
        }
        nodesMap.delete(grp.id);
      });
      set({ selectedIds: kids });
    },

    reorderNodeZ: (id, dir) => {
      const node = get().nodesById[id];
      if (!node || !node.parentId) return;
      transact((doc, nodesMap) => {
        const live = readNodes(doc);
        const parent = live[node.parentId!];
        if (!parent) return;
        const arr = [...parent.childrenIds];
        const idx = arr.indexOf(id);
        if (idx === -1) return;
        arr.splice(idx, 1);
        if (dir === 'front') arr.push(id);
        else if (dir === 'back') arr.unshift(id);
        else if (dir === 'forward') arr.splice(Math.min(arr.length, idx + 1), 0, id);
        else arr.splice(Math.max(0, idx - 1), 0, id);
        parent.childrenIds = arr;
        nodesMap.set(parent.id, JSON.stringify(parent));
      });
    },

    alignSelected: (mode) => {
      const all = get().nodesById;
      const nodes = get().selectedIds.map((id) => all[id]).filter(Boolean);
      const updates = alignNodes(nodes, mode);
      get().updateNodes(updates.map((u) => ({ id: u.id, patch: { x: u.x, y: u.y } })));
    },

    distributeSelected: (axis) => {
      const all = get().nodesById;
      const nodes = get().selectedIds.map((id) => all[id]).filter(Boolean);
      const updates = distributeNodes(nodes, axis);
      get().updateNodes(updates.map((u) => ({ id: u.id, patch: { x: u.x, y: u.y } })));
    },

    tidySelected: (gap = 16) => {
      const all = get().nodesById;
      const nodes = get().selectedIds.map((id) => all[id]).filter(Boolean);
      const updates = computeSmartTidyPositions(nodes, gap);
      get().updateNodes(updates.map((u) => ({ id: u.id, patch: { x: u.x, y: u.y } })));
    },

    toggleAutoLayoutOnSelected: () => {
      const all = get().nodesById;
      const sel = get().selectedIds;
      if (sel.length !== 1) return;
      const node = all[sel[0]];
      if (!node || !['frame', 'component'].includes(node.type)) return;
      const enable = !node.autoLayout.enabled;
      get().updateNodes([
        {
          id: node.id,
          patch: {
            autoLayout: {
              ...node.autoLayout,
              enabled: enable,
              direction: enable
                ? node.autoLayout.direction === 'none'
                  ? 'vertical'
                  : node.autoLayout.direction
                : 'none'
            }
          }
        }
      ]);
    },

    // Components
    createComponentFromSelected: () => {
      const sel = get().selectedIds;
      if (sel.length !== 1) return;
      const node = get().nodesById[sel[0]];
      if (!node || node.type === 'component') return;
      const compId = makeId('cmp');
      get().updateNodes([
        {
          id: node.id,
          patch: {
            type: 'component',
            componentMeta: {
              componentId: compId,
              name: node.name,
              variantProps: { State: 'Default' },
              properties: [
                {
                  id: makeId('prop'),
                  name: 'Label',
                  kind: 'text',
                  defaultValue: node.text || node.name
                }
              ]
            }
          }
        }
      ]);
    },

    insertInstance: (mainComponentId, x = 120, y = 120) => {
      const all = get().nodesById;
      const pageId = get().activePageId;
      const main = Object.values(all).find(
        (n) => n.type === 'component' && (n.id === mainComponentId || n.componentMeta?.componentId === mainComponentId)
      );
      if (!main || !pageId) return;
      const instId = makeId('nd');
      const created: DesignNode[] = [];
      const cloneChildren = (srcId: string, newParentId: string): string[] => {
        const src = all[srcId];
        if (!src) return [];
        return src.childrenIds
          .filter((cid) => Boolean(all[cid]))
          .map((cid) => {
            const c = all[cid];
            const newCid = makeId('nd');
            const grandKids = cloneChildren(cid, newCid);
            created.push({ ...c, id: newCid, parentId: newParentId, childrenIds: grandKids, pageId });
            return newCid;
          });
      };
      const childIds = cloneChildren(main.id, instId);
      const inst: DesignNode = {
        ...main,
        id: instId,
        pageId,
        parentId: null,
        childrenIds: childIds,
        type: 'instance',
        name: `${main.name}`,
        x,
        y,
        mainComponentId: main.id,
        componentMeta: undefined,
        instanceOverrides: {}
      };
      get().insertNodes([inst, ...created]);
      set({ selectedIds: [instId] });
    },

    detachInstance: (instanceId) => {
      const node = get().nodesById[instanceId];
      if (!node || node.type !== 'instance') return;
      get().updateNodes([{ id: instanceId, patch: { type: 'frame', mainComponentId: undefined } }]);
    },

    resetInstanceOverrides: (instanceId) => {
      const node = get().nodesById[instanceId];
      if (!node || node.type !== 'instance' || !node.mainComponentId) return;
      const main = get().nodesById[node.mainComponentId];
      if (!main) return;
      get().updateNodes([
        {
          id: instanceId,
          patch: {
            fill: main.fill,
            stroke: main.stroke,
            cornerRadius: main.cornerRadius,
            width: main.width,
            height: main.height,
            text: main.text,
            instanceOverrides: {}
          }
        }
      ]);
    },

    insertSharedComponent: (comp) => {
      const pageId = get().activePageId;
      if (!pageId) return;
      const idMap = new Map<string, string>();
      const newRootId = makeId('nd');
      idMap.set(comp.rootNode.id, newRootId);
      for (const d of comp.descendants) idMap.set(d.id, makeId('nd'));

      const root: DesignNode = {
        ...comp.rootNode,
        id: newRootId,
        pageId,
        parentId: null,
        x: 120,
        y: 120,
        type: 'instance',
        mainComponentId: comp.componentId,
        childrenIds: comp.rootNode.childrenIds.map((c) => idMap.get(c) ?? c)
      };
      const kids: DesignNode[] = comp.descendants.map((d) => ({
        ...d,
        id: idMap.get(d.id)!,
        pageId,
        parentId: d.parentId ? idMap.get(d.parentId) ?? newRootId : newRootId,
        childrenIds: d.childrenIds.map((c) => idMap.get(c) ?? c)
      }));
      get().insertNodes([root, ...kids]);
    },

    // Variables & Styles
    addVariableMode: (name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const id = makeId('mode');
      transact((doc) => {
        const modes = readJsonArray<VariableMode>(doc, 'variableModes');
        const nextModes = [...modes, { id, name: trimmed }];
        writeJsonArray(doc, 'variableModes', nextModes);
        const vars = readJsonArray<DesignVariable>(doc, 'variables');
        const fallbackModeId = modes[0]?.id;
        const nextVars = vars.map((v) => ({
          ...v,
          valuesByMode: {
            ...v.valuesByMode,
            [id]: fallbackModeId ? v.valuesByMode[fallbackModeId] ?? '' : ''
          }
        }));
        writeJsonArray(doc, 'variables', nextVars);
      });
    },

    renameVariableMode: (modeId, name) => {
      transact((doc) => {
        const modes = readJsonArray<VariableMode>(doc, 'variableModes').map((m) =>
          m.id === modeId ? { ...m, name: name.trim() || m.name } : m
        );
        writeJsonArray(doc, 'variableModes', modes);
      });
    },

    addVariable: (input) => {
      transact((doc) => {
        const vars = readJsonArray<DesignVariable>(doc, 'variables');
        writeJsonArray(doc, 'variables', [...vars, { ...input, id: makeId('var') }]);
      });
    },

    updateVariable: (id, patch) => {
      transact((doc) => {
        const vars = readJsonArray<DesignVariable>(doc, 'variables').map((v) =>
          v.id === id ? { ...v, ...patch } : v
        );
        writeJsonArray(doc, 'variables', vars);
      });
    },

    deleteVariable: (id) => {
      transact((doc) => {
        const vars = readJsonArray<DesignVariable>(doc, 'variables').filter((v) => v.id !== id);
        writeJsonArray(doc, 'variables', vars);
      });
    },

    exportTokensDocument: () => ({
      $schema: 'https://tr.designtokens.org/format/',
      modes: get().modes,
      variables: get().variables
    }),

    importTokensDocument: (docInput) => {
      transact((doc) => {
        writeJsonArray(doc, 'variableModes', docInput.modes);
        writeJsonArray(
          doc,
          'variables',
          docInput.variables.map((v) => ({ ...v, id: v.id ?? makeId('var') }))
        );
      });
    },

    addColorStyle: (style) => {
      transact((doc) => {
        const curr = readJsonArray<ColorStyle>(doc, 'colorStyles');
        writeJsonArray(doc, 'colorStyles', [...curr, { ...style, id: makeId('cs') }]);
      });
    },

    deleteColorStyle: (id) => {
      transact((doc) => {
        writeJsonArray(
          doc,
          'colorStyles',
          readJsonArray<ColorStyle>(doc, 'colorStyles').filter((s) => s.id !== id)
        );
      });
    },

    addTextStyle: (style) => {
      transact((doc) => {
        const curr = readJsonArray<TextStyle>(doc, 'textStyles');
        writeJsonArray(doc, 'textStyles', [...curr, { ...style, id: makeId('ts') }]);
      });
    },

    deleteTextStyle: (id) => {
      transact((doc) => {
        writeJsonArray(
          doc,
          'textStyles',
          readJsonArray<TextStyle>(doc, 'textStyles').filter((s) => s.id !== id)
        );
      });
    },

    // Cross-file Shared Libraries
    refreshLibraries: async () => {
      const wsId = get().workspaceId;
      if (!wsId) return;
      const libs = await getDraftloomAPI().listSharedLibraries(wsId);
      set({ sharedLibraries: libs });
    },

    publishCurrentFileAsLibrary: async (name) => {
      const { workspaceId, fileId, nodesById, colorStyles, textStyles, variables, modes } = get();
      if (!workspaceId || !fileId) return;
      const collectDesc = (rootId: string): DesignNode[] => {
        const out: DesignNode[] = [];
        const stack = [...(nodesById[rootId]?.childrenIds ?? [])];
        while (stack.length > 0) {
          const cid = stack.pop()!;
          const c = nodesById[cid];
          if (!c) continue;
          out.push(c);
          stack.push(...c.childrenIds);
        }
        return out;
      };
      const components = Object.values(nodesById)
        .filter((n) => n.type === 'component')
        .map((n) => ({
          componentId: n.componentMeta?.componentId ?? n.id,
          name: n.name,
          rootNode: n,
          descendants: collectDesc(n.id)
        }));

      await getDraftloomAPI().publishSharedLibrary({
        workspaceId,
        sourceFileId: fileId,
        name,
        payload: { components, colorStyles, textStyles, variables, modes }
      });
      await get().refreshLibraries();
    },

    removeLibrary: async (libraryId) => {
      await getDraftloomAPI().removeSharedLibrary(libraryId);
      await get().refreshLibraries();
    },

    importLibraryTokens: (library) => {
      transact((doc) => {
        const existingModes = readJsonArray<VariableMode>(doc, 'variableModes');
        const modeMap = new Map(existingModes.map((m) => [m.id, m]));
        for (const m of library.modes) if (!modeMap.has(m.id)) modeMap.set(m.id, m);
        writeJsonArray(doc, 'variableModes', Array.from(modeMap.values()));

        const existingVars = readJsonArray<DesignVariable>(doc, 'variables');
        const names = new Set(existingVars.map((v) => `${v.collection}/${v.name}`));
        const addedVars = library.variables.filter((v) => !names.has(`${v.collection}/${v.name}`));
        writeJsonArray(doc, 'variables', [...existingVars, ...addedVars]);

        const existingCS = readJsonArray<ColorStyle>(doc, 'colorStyles');
        const csNames = new Set(existingCS.map((s) => s.name));
        writeJsonArray(doc, 'colorStyles', [...existingCS, ...library.colorStyles.filter((s) => !csNames.has(s.name))]);

        const existingTS = readJsonArray<TextStyle>(doc, 'textStyles');
        const tsNames = new Set(existingTS.map((s) => s.name));
        writeJsonArray(doc, 'textStyles', [...existingTS, ...library.textStyles.filter((s) => !tsNames.has(s.name))]);
      });
    }
  };
});
