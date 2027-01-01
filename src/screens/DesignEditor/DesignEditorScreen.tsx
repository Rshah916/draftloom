import { useCallback, useEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import { Download, Code2, Globe, Loader2, PanelLeft, PanelRight, RotateCcw, Trash2, X } from 'lucide-react';
import { CanvasStage } from './CanvasStage';
import { LeftRail } from './LeftRail';
import { RightInspector } from './RightInspector';
import { FloatingZoomBar } from './FloatingZoomBar';
import { ShortcutsModal } from './ShortcutsModal';
import { PrototypePlayer } from '../PrototypePlayer/PrototypePlayer';
import { useEditorStore } from '@/store/editorStore';
import { useEditorBarStore } from '@/store/editorBarStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useUiStore } from '@/store/uiStore';
import { useToastStore } from '@/store/toastStore';
import { getDraftloomAPI } from '@/lib/api';
import { parseSvgToEditableNodes } from '@/engine/svgImport';
import { buildPdfHtmlFromSvgs, serializeNodesToSvg } from '@/engine/svgExport';
import { generateReactTailwindCode } from '@/engine/codegen/reactTailwind';
import { buildStaticSiteFiles } from '@/engine/codegen/staticSite';
import { getSelectionBounds } from '@/engine/geometry';
import { formatDateTime } from '@/lib/format';

export function DesignEditorScreen({
  fileId,
  defaultRightTab = 'design'
}: {
  fileId: string;
  defaultRightTab?: 'design' | 'prototype' | 'inspect';
}) {
  const stageRef = useRef<Konva.Stage | null>(null);

  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const files = useWorkspaceStore((s) => s.files);
  const refreshWorkspaceData = useWorkspaceStore((s) => s.refreshWorkspaceData);
  const file = files.find((f) => f.id === fileId);

  const settings = useUiStore((s) => s.settings);
  const toast = useToastStore((s) => s.push);
  const setBarActions = useEditorBarStore((s) => s.setActions);

  const loading = useEditorStore((s) => s.loading);
  const leftPanelOpen = useEditorStore((s) => s.leftPanelOpen);
  const setLeftPanelOpen = useEditorStore((s) => s.setLeftPanelOpen);
  const rightPanelOpen = useEditorStore((s) => s.rightPanelOpen);
  const setRightPanelOpen = useEditorStore((s) => s.setRightPanelOpen);
  const isPresenting = useEditorStore((s) => s.isPresenting);
  const setRightTab = useEditorStore((s) => s.setRightTab);
  const loadFile = useEditorStore((s) => s.loadFile);
  const unloadFile = useEditorStore((s) => s.unloadFile);
  const saveNow = useEditorStore((s) => s.saveNow);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<
    Array<{ id: string; label: string; note: string; snapshotKind: string; byteSize: number; createdAt: string }>
  >([]);
  const [snapLabel, setSnapLabel] = useState('');

  const handleFitView = useCallback(() => {
    const st = useEditorStore.getState();
    const pageNodes = Object.values(st.nodesById).filter((n) => n.pageId === st.activePageId && n.visible);
    const bounds = getSelectionBounds(pageNodes, st.nodesById);
    if (!bounds) {
      st.setViewport(1, 80, 80);
      return;
    }
    const stage = stageRef.current;
    const vw = stage?.width() ?? 900;
    const vh = stage?.height() ?? 600;
    const padLeft = 64;
    const padRight = 64;
    const padTop = 76;    // Clears 32px top-left/right glass panel buttons + breakpoint header labels
    const padBottom = 96; // Clears 56px floating dark toolbar (16px from bottom)
    const availW = Math.max(120, vw - padLeft - padRight);
    const availH = Math.max(120, vh - padTop - padBottom);
    const z = Math.min(2, Math.max(0.15, Math.min(availW / bounds.width, availH / bounds.height)));
    st.setViewport(
      z,
      padLeft + (availW - bounds.width * z) / 2 - bounds.x * z,
      padTop + (availH - bounds.height * z) / 2 - bounds.y * z
    );
  }, []);

  const openHistory = async () => {
    setHistoryOpen(true);
    setSnapshots(await getDraftloomAPI().listSnapshots(fileId));
  };

  const handleExportReact = async () => {
    const st = useEditorStore.getState();
    const page = st.pages.find((p) => p.id === st.activePageId);
    if (!page) return;
    const modeId = page.tokenModeId ?? st.modes[0]?.id ?? 'light';
    const roots =
      st.selectedIds.length > 0
        ? st.selectedIds.map((id) => st.nodesById[id]).filter(Boolean)
        : Object.values(st.nodesById).filter((n) => n.pageId === page.id && n.parentId === null);
    const code = generateReactTailwindCode(roots, st.nodesById, st.variables, modeId, file?.title ?? 'DraftloomScreen');
    const res = await getDraftloomAPI().saveExportText({
      defaultName: `${(file?.title ?? 'Screen').replace(/[^a-z0-9-_]/gi, '_')}.tsx`,
      content: code,
      extension: 'tsx',
      filterName: 'React TypeScript (TSX)'
    });
    if (!res.canceled) toast({ tone: 'success', message: 'Exported React + Tailwind code' });
  };

  const handleExportStaticSite = async () => {
    const st = useEditorStore.getState();
    const page = st.pages.find((p) => p.id === st.activePageId);
    if (!page) return;
    const modeId = page.tokenModeId ?? st.modes[0]?.id ?? 'light';
    const roots = Object.values(st.nodesById).filter((n) => n.pageId === page.id && n.parentId === null);
    const { html } = buildStaticSiteFiles(roots, st.nodesById, st.variables, modeId, {
      siteTitle: file?.title ?? 'Draftloom Site',
      metaDescription: file?.description ?? '',
      enableScrollAnimations: true,
      breakpoints: [1440, 768, 390],
      redirects: []
    });
    const res = await getDraftloomAPI().saveExportText({
      defaultName: `${(file?.title ?? 'site').replace(/[^a-z0-9-_]/gi, '_')}.html`,
      content: html,
      extension: 'html',
      filterName: 'Static HTML Website'
    });
    if (!res.canceled) toast({ tone: 'success', message: 'Exported clean static HTML site (host free anywhere!)' });
  };

  // Load document & auto-fit Desktop / Tablet / Phone side by side
  useEffect(() => {
    if (!activeWorkspace) return;
    setRightTab(defaultRightTab);
    loadFile(activeWorkspace.id, fileId, {
      seedBreakpointsIfEmpty: file?.type !== 'prototype'
    })
      .then(() => {
        setTimeout(() => handleFitView(), 80);
      })
      .catch((err) => {
        toast({ tone: 'error', message: err instanceof Error ? err.message : 'Failed to load file' });
      });
    return () => {
      unloadFile();
      refreshWorkspaceData().catch(() => {});
    };
  }, [activeWorkspace, fileId, file?.type, defaultRightTab, setRightTab, loadFile, unloadFile, refreshWorkspaceData, handleFitView, toast]);

  // Global Figma/Framer-style Pro shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') useEditorStore.getState().setAltPressed(true);
      const target = e.target as HTMLElement | null;
      const inInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;
      if (inInput) return;

      const st = useEditorStore.getState();
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();

      if (mod && k === 's') {
        e.preventDefault();
        st.saveNow().then(() => {
          refreshWorkspaceData();
          toast({ tone: 'success', message: 'Saved' });
        });
        return;
      }
      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if (mod && k === 'd') {
        e.preventDefault();
        st.duplicateSelected();
        return;
      }
      if (mod && k === 'g') {
        e.preventDefault();
        if (e.shiftKey) st.ungroupSelected();
        else st.groupSelected();
        return;
      }
      if (mod && e.altKey && k === 'k') {
        e.preventDefault();
        st.createComponentFromSelected();
        return;
      }
      if (mod && k === 'a') {
        e.preventDefault();
        const ids = Object.values(st.nodesById)
          .filter((n) => n.pageId === st.activePageId && n.parentId === null && !n.locked)
          .map((n) => n.id);
        st.setSelectedIds(ids);
        return;
      }

      if (e.shiftKey && k === 'a') {
        e.preventDefault();
        st.toggleAutoLayoutOnSelected();
        return;
      }
      if (e.shiftKey && k === '0') {
        e.preventDefault();
        st.setViewport(1, st.panX, st.panY);
        return;
      }
      if (e.shiftKey && k === '1') {
        e.preventDefault();
        handleFitView();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (st.selectedIds.length > 0) {
          e.preventDefault();
          st.deleteSelected();
        }
        return;
      }

      // Nudge with arrow keys
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && st.selectedIds.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? settings.nudgeLarge : settings.nudgeSmall;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        st.updateNodes(
          st.selectedIds.map((id) => {
            const n = st.nodesById[id];
            return { id, patch: { x: (n?.x ?? 0) + dx, y: (n?.y ?? 0) + dy } };
          })
        );
        return;
      }

      if (mod || e.altKey) return;
      const toolMap: Record<string, Parameters<typeof st.setTool>[0]> = {
        v: 'select',
        h: 'hand',
        f: 'frame',
        s: 'section',
        r: 'rect',
        o: 'ellipse',
        l: 'line',
        a: 'arrow',
        p: 'pen',
        t: 'text',
        c: 'comment'
      };
      if (toolMap[k]) {
        st.setTool(toolMap[k]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') useEditorStore.getState().setAltPressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [settings.nudgeLarge, settings.nudgeSmall, handleFitView, refreshWorkspaceData, toast]);

  const handleImportMedia = async () => {
    if (!activeWorkspace) return;
    const st = useEditorStore.getState();
    if (!st.activePageId) return;
    try {
      const res = await getDraftloomAPI().importMediaAsset(activeWorkspace.id, fileId);
      if (res.canceled) return;
      if (res.kind === 'svg' && res.svgText) {
        const parsed = parseSvgToEditableNodes(
          res.svgText,
          st.activePageId,
          120,
          120,
          null,
          () => `nd_${crypto.randomUUID()}`
        );
        if (parsed.length > 0) {
          st.insertNodes(parsed);
          toast({ tone: 'success', message: `Imported ${parsed.length} editable SVG layer(s)` });
        } else if (res.assetUrl) {
          st.createNode({
            type: 'image',
            pageId: st.activePageId,
            name: res.name ?? 'SVG',
            imageSrc: res.assetUrl,
            width: 240,
            height: 240
          });
          toast({ tone: 'success', message: `Imported "${res.name}" as SVG layer` });
        }
      } else if (res.assetUrl) {
        st.createNode({
          type: 'image',
          pageId: st.activePageId,
          name: res.name ?? 'Image',
          imageSrc: res.assetUrl,
          width: 320,
          height: 220
        });
        toast({ tone: 'success', message: `Imported "${res.name}"` });
      }
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Import failed' });
    }
  };

  const handleExport = async (nodeId: string | null, scale: 1 | 2 | 3, format: 'png' | 'svg' | 'pdf') => {
    const st = useEditorStore.getState();
    const activePage = st.pages.find((p) => p.id === st.activePageId);
    if (!activePage) return;
    const modeId = activePage.tokenModeId ?? st.modes[0]?.id ?? 'light';
    const baseName = (nodeId ? st.nodesById[nodeId]?.name : file?.title ?? 'design') || 'export';
    const safeName = baseName.replace(/[^a-z0-9-_]/gi, '_');

    try {
      if (format === 'svg') {
        const roots =
          nodeId && st.nodesById[nodeId]
            ? [st.nodesById[nodeId]]
            : Object.values(st.nodesById).filter((n) => n.pageId === activePage.id && n.parentId === null);
        const svg = serializeNodesToSvg(
          roots,
          st.nodesById,
          st.variables,
          modeId,
          nodeId ? undefined : activePage.backgroundColor
        );
        const res = await getDraftloomAPI().saveExportText({
          defaultName: `${safeName}.svg`,
          content: svg,
          extension: 'svg',
          filterName: 'SVG Vector'
        });
        if (!res.canceled) toast({ tone: 'success', message: 'Exported SVG' });
        return;
      }

      if (format === 'pdf') {
        const pageSvgs =
          nodeId && st.nodesById[nodeId]
            ? [{ page: activePage, svg: serializeNodesToSvg([st.nodesById[nodeId]], st.nodesById, st.variables, modeId) }]
            : st.pages.map((p) => ({
                page: p,
                svg: serializeNodesToSvg(
                  Object.values(st.nodesById).filter((n) => n.pageId === p.id && n.parentId === null),
                  st.nodesById,
                  st.variables,
                  p.tokenModeId ?? modeId,
                  p.backgroundColor
                )
              }));
        const html = buildPdfHtmlFromSvgs(file?.title ?? 'Draftloom Export', pageSvgs);
        const res = await getDraftloomAPI().exportPdfFromHtml({
          defaultName: `${safeName}.pdf`,
          html,
          landscape: true
        });
        if (!res.canceled) toast({ tone: 'success', message: 'Exported PDF' });
        return;
      }

      const stage = stageRef.current;
      if (!stage) return;
      let dataUrl: string;
      if (nodeId && st.nodesById[nodeId]) {
        const kn = stage.findOne(`#${nodeId}`);
        dataUrl = kn
          ? kn.toDataURL({ mimeType: 'image/png', pixelRatio: scale })
          : stage.toDataURL({ mimeType: 'image/png', pixelRatio: scale });
      } else {
        dataUrl = stage.toDataURL({ mimeType: 'image/png', pixelRatio: scale });
      }
      const res = await getDraftloomAPI().saveExportDataUrl({
        defaultName: `${safeName}@${scale}x.png`,
        dataUrl,
        extension: 'png'
      });
      if (!res.canceled) toast({ tone: 'success', message: `Exported PNG (${scale}x)` });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Export failed' });
    }
  };

  // Keep single 48px TopTabBar wired to this editor's actions without re-registering every render
  const actionRefs = useRef({
    handleImportMedia,
    handleFitView,
    handleExport,
    handleExportReact,
    handleExportStaticSite,
    openHistory,
    saveNow
  });
  actionRefs.current = {
    handleImportMedia,
    handleFitView,
    handleExport,
    handleExportReact,
    handleExportStaticSite,
    openHistory,
    saveNow
  };

  useEffect(() => {
    setBarActions({
      fileId,
      onImportMedia: () => actionRefs.current.handleImportMedia(),
      onFitView: () => actionRefs.current.handleFitView(),
      onExport: (nodeId, scale, fmt) => actionRefs.current.handleExport(nodeId, scale, fmt),
      onExportReact: () => actionRefs.current.handleExportReact(),
      onExportStaticSite: () => actionRefs.current.handleExportStaticSite(),
      onOpenHistory: () => actionRefs.current.openHistory(),
      onSaveNow: () =>
        actionRefs.current.saveNow().then(() => {
          refreshWorkspaceData();
          toast({ tone: 'success', message: 'Saved' });
        }),
      onOpenShare: () => setShareOpen(true)
    });
    return () => setBarActions(null);
  }, [fileId, setBarActions, refreshWorkspaceData, toast]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--dl-bg-app)] text-[var(--dl-text-muted)]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        <span className="dl-t-sm">Loading canvas…</span>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--dl-bg-app)]">
      {/* 3-pane Resizable & Collapsible Studio (single 48px header lives in TopTabBar) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {leftPanelOpen && (
          <LeftRail
            fileTitle={file?.title ?? 'design'}
            onImportMedia={handleImportMedia}
            onExportNode={handleExport}
          />
        )}

        <div className="relative min-w-0 flex-1 overflow-hidden">
          <CanvasStage
            onStageReady={(s) => (stageRef.current = s)}
            onFitView={handleFitView}
            onExportNode={handleExport}
          />

          {/* 32px glass icon buttons when panels are hidden — kept clear of frame labels */}
          {!leftPanelOpen && (
            <button
              type="button"
              onClick={() => setLeftPanelOpen(true)}
              className="dl-glass absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-[10px] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
              title="Show left panel"
              aria-label="Show left panel"
            >
              <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.5} />
            </button>
          )}
          {!rightPanelOpen && (
            <button
              type="button"
              onClick={() => setRightPanelOpen(true)}
              className="dl-glass absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-[10px] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
              title="Show inspector"
              aria-label="Show inspector"
            >
              <PanelRight className="h-[18px] w-[18px]" strokeWidth={1.5} />
            </button>
          )}

          {/* Single floating centered glass toolbar, 16px from bottom */}
          <div className="pointer-events-none absolute bottom-4 left-0 right-0 flex justify-center px-4">
            <FloatingZoomBar onFitView={handleFitView} onImportMedia={handleImportMedia} />
          </div>
        </div>

        {rightPanelOpen && <RightInspector onExportNode={handleExport} />}
      </div>

      <ShortcutsModal />
      {isPresenting && <PrototypePlayer />}

      {shareOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setShareOpen(false)}
        >
          <div className="dl-menu-shadow dl-r-lg w-full max-w-md space-y-4 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-5 text-[var(--dl-text)]">
            <div className="flex items-center justify-between">
              <h2 className="dl-t-base font-semibold">Share & Export</h2>
              <button type="button" onClick={() => setShareOpen(false)} className="text-[var(--dl-text-muted)]">
                <X className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </button>
            </div>
            <div className="dl-r dl-t-xs bg-[var(--dl-bg-surface)] p-3 leading-relaxed text-[var(--dl-text-secondary)]">
              <strong className="text-[var(--dl-text)]">Cloud share links need internet</strong> (optional Supabase free tier — not connected yet). Everything works 100% locally with zero limits:
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { setShareOpen(false); handleExport(null, 2, 'png'); }}
                className="dl-r dl-t-xs flex items-center justify-center gap-1.5 bg-[var(--dl-bg-input)] py-2.5 font-medium hover:bg-[var(--dl-bg-hover)]"
              >
                <Download className="h-[18px] w-[18px]" strokeWidth={1.5} /> PNG (2x)
              </button>
              <button
                type="button"
                onClick={() => { setShareOpen(false); handleExport(null, 1, 'pdf'); }}
                className="dl-r dl-t-xs flex items-center justify-center gap-1.5 bg-[var(--dl-bg-input)] py-2.5 font-medium hover:bg-[var(--dl-bg-hover)]"
              >
                <Download className="h-[18px] w-[18px]" strokeWidth={1.5} /> PDF Deck
              </button>
              <button
                type="button"
                onClick={() => { setShareOpen(false); handleExportReact(); }}
                className="dl-r dl-t-xs flex items-center justify-center gap-1.5 bg-[var(--dl-bg-input)] py-2.5 font-medium hover:bg-[var(--dl-bg-hover)]"
              >
                <Code2 className="h-[18px] w-[18px]" strokeWidth={1.5} /> React + Tailwind
              </button>
              <button
                type="button"
                onClick={() => { setShareOpen(false); handleExportStaticSite(); }}
                className="dl-r dl-t-xs flex items-center justify-center gap-1.5 bg-[var(--dl-accent)] py-2.5 font-medium text-[var(--dl-accent-text)]"
              >
                <Globe className="h-[18px] w-[18px]" strokeWidth={1.5} /> Static HTML Site
              </button>
            </div>
          </div>
        </div>
      )}

      {historyOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setHistoryOpen(false)}
        >
          <div className="dl-menu-shadow dl-r-lg w-full max-w-md space-y-4 border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-5 text-[var(--dl-text)]">
            <div className="flex items-center justify-between">
              <h2 className="dl-t-base font-semibold">Version history (unlimited)</h2>
              <button type="button" onClick={() => setHistoryOpen(false)} className="text-[var(--dl-text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                value={snapLabel}
                onChange={(e) => setSnapLabel(e.target.value)}
                placeholder="Name this version (e.g. v1 Review)…"
                className="dl-r-sm dl-t-xs flex-1 bg-[var(--dl-bg-input)] px-2.5 py-2 text-[var(--dl-text)] focus:outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  await saveNow();
                  await getDraftloomAPI().createNamedSnapshot(fileId, snapLabel.trim() || 'Named checkpoint');
                  setSnapLabel('');
                  setSnapshots(await getDraftloomAPI().listSnapshots(fileId));
                  toast({ tone: 'success', message: 'Saved named version' });
                }}
                className="dl-r-sm dl-t-xs bg-[var(--dl-accent)] px-3 py-2 font-medium text-[var(--dl-accent-text)]"
              >
                Save version
              </button>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {snapshots.length === 0 ? (
                <div className="dl-t-xs py-6 text-center text-[var(--dl-text-muted)]">
                  No saved versions yet. Name and save checkpoints freely.
                </div>
              ) : (
                snapshots.map((s) => (
                  <div key={s.id} className="dl-r flex items-center justify-between gap-2 bg-[var(--dl-bg-surface)] px-3 py-2">
                    <div className="min-w-0">
                      <div className="dl-t-xs truncate font-semibold text-[var(--dl-text)]">{s.label}</div>
                      <div className="dl-t-xs text-[var(--dl-text-muted)]">
                        {formatDateTime(s.createdAt)} • {s.snapshotKind}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await getDraftloomAPI().restoreSnapshot(fileId, s.id);
                          if (activeWorkspace) await loadFile(activeWorkspace.id, fileId);
                          setSnapshots(await getDraftloomAPI().listSnapshots(fileId));
                          toast({ tone: 'success', message: `Restored "${s.label}" (auto-backed up previous state)` });
                        }}
                        className="dl-r-sm dl-t-xs flex items-center gap-1 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-accent)]"
                      >
                        <RotateCcw className="h-3 w-3" /> Restore
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await getDraftloomAPI().deleteSnapshot(s.id);
                          setSnapshots((prev) => prev.filter((x) => x.id !== s.id));
                        }}
                        className="p-1 text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
