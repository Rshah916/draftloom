import { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ChevronDown,
  ChevronRight,
  Component,
  Download,
  Eye,
  EyeOff,
  File,
  Frame,
  Image as ImageIcon,
  Layers,
  Lock,
  PanelLeftClose,
  Plus,
  Share2,
  Trash2,
  Unlock,
  Upload
} from 'lucide-react';
import { useEditorStore } from '@/store/editorStore';
import { useToastStore } from '@/store/toastStore';
import { getDraftloomAPI } from '@/lib/api';
import { EditorContextMenu, type EditorMenuAction } from './EditorContextMenu';
import type { DesignNode, VariableType } from '@/types/editor';

interface FlatLayerRow {
  node: DesignNode;
  depth: number;
  hasChildren: boolean;
}

export function LeftRail({
  fileTitle,
  onImportMedia,
  onExportNode
}: {
  fileTitle: string;
  onImportMedia: () => void;
  onExportNode: (nodeId: string | null, scale: 1 | 2 | 3, format: 'png' | 'svg' | 'pdf') => void;
}) {
  const leftTab = useEditorStore((s) => s.leftTab);
  const setLeftTab = useEditorStore((s) => s.setLeftTab);
  const leftPanelWidth = useEditorStore((s) => s.leftPanelWidth);
  const setLeftPanelWidth = useEditorStore((s) => s.setLeftPanelWidth);
  const setLeftPanelOpen = useEditorStore((s) => s.setLeftPanelOpen);

  const pages = useEditorStore((s) => s.pages);
  const activePageId = useEditorStore((s) => s.activePageId);
  const nodesById = useEditorStore((s) => s.nodesById);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const modes = useEditorStore((s) => s.modes);
  const variables = useEditorStore((s) => s.variables);
  const colorStyles = useEditorStore((s) => s.colorStyles);
  const textStyles = useEditorStore((s) => s.textStyles);
  const sharedLibraries = useEditorStore((s) => s.sharedLibraries);

  const addPage = useEditorStore((s) => s.addPage);
  const renamePage = useEditorStore((s) => s.renamePage);
  const deletePage = useEditorStore((s) => s.deletePage);
  const setActivePage = useEditorStore((s) => s.setActivePage);
  const updatePageProps = useEditorStore((s) => s.updatePageProps);
  const toggleSelection = useEditorStore((s) => s.toggleSelection);
  const setSelectedIds = useEditorStore((s) => s.setSelectedIds);
  const updateNodes = useEditorStore((s) => s.updateNodes);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const createComponentFromSelected = useEditorStore((s) => s.createComponentFromSelected);
  const resetNodeOverride = useEditorStore((s) => s.resetNodeOverride);
  const reorderNodeZ = useEditorStore((s) => s.reorderNodeZ);
  const insertInstance = useEditorStore((s) => s.insertInstance);
  const insertSharedComponent = useEditorStore((s) => s.insertSharedComponent);
  const publishCurrentFileAsLibrary = useEditorStore((s) => s.publishCurrentFileAsLibrary);
  const importLibraryTokens = useEditorStore((s) => s.importLibraryTokens);
  const addVariableMode = useEditorStore((s) => s.addVariableMode);
  const addVariable = useEditorStore((s) => s.addVariable);
  const updateVariable = useEditorStore((s) => s.updateVariable);
  const deleteVariable = useEditorStore((s) => s.deleteVariable);
  const exportTokensDocument = useEditorStore((s) => s.exportTokensDocument);
  const importTokensDocument = useEditorStore((s) => s.importTokensDocument);
  const addColorStyle = useEditorStore((s) => s.addColorStyle);
  const deleteColorStyle = useEditorStore((s) => s.deleteColorStyle);
  const deleteTextStyle = useEditorStore((s) => s.deleteTextStyle);
  const toast = useToastStore((s) => s.push);

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [varsOpen, setVarsOpen] = useState(false);
  const [newModeName, setNewModeName] = useState('');
  const [newVarName, setNewVarName] = useState('');
  const [newVarType, setNewVarType] = useState<VariableType>('color');
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [layerMenu, setLayerMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);
  const scrollParentRef = useRef<HTMLDivElement>(null);

  const activePage = pages.find((p) => p.id === activePageId);

  // Flatten layer hierarchy for virtualization (silky smooth at 1,000+ layers!)
  const flatRows = useMemo<FlatLayerRow[]>(() => {
    if (!activePageId) return [];
    const rows: FlatLayerRow[] = [];
    const roots = Object.values(nodesById)
      .filter((n) => n.pageId === activePageId && n.parentId === null)
      .sort((a, b) => {
        const order = { desktop: 0, tablet: 1, phone: 2 };
        const oa = a.breakpointRole ? order[a.breakpointRole] : 9;
        const ob = b.breakpointRole ? order[b.breakpointRole] : 9;
        return oa !== ob ? oa - ob : 0;
      });

    const walk = (node: DesignNode, depth: number) => {
      const children = node.childrenIds
        .map((cid) => nodesById[cid])
        .filter((c): c is DesignNode => Boolean(c));
      rows.push({ node, depth, hasChildren: children.length > 0 });
      if (!collapsedIds.has(node.id)) {
        for (const c of children) walk(c, depth + 1);
      }
    };
    for (const r of roots) walk(r, 0);
    return rows;
  }, [nodesById, activePageId, collapsedIds]);

  const virtualizer = useVirtualizer({
    count: flatRows.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 28,
    overscan: 14
  });

  const localComponents = useMemo(
    () => Object.values(nodesById).filter((n) => n.type === 'component'),
    [nodesById]
  );

  const imageAssets = useMemo(
    () => Object.values(nodesById).filter((n) => n.type === 'image'),
    [nodesById]
  );

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = leftPanelWidth;
    const onMove = (ev: MouseEvent) => setLeftPanelWidth(startW + (ev.clientX - startX));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleExportTokens = async () => {
    const doc = exportTokensDocument();
    const res = await getDraftloomAPI().saveExportText({
      defaultName: `${fileTitle.replace(/[^a-z0-9-_]/gi, '_')}-tokens.json`,
      content: JSON.stringify(doc, null, 2),
      extension: 'json',
      filterName: 'Design Tokens JSON'
    });
    if (!res.canceled) toast({ tone: 'success', message: 'Exported design tokens JSON' });
  };

  const handleImportTokens = async () => {
    try {
      const res = await getDraftloomAPI().importTokensJson();
      if (!res.canceled && res.doc) {
        importTokensDocument(res.doc);
        toast({ tone: 'success', message: `Imported ${res.doc.variables.length} variables` });
      }
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Invalid tokens JSON' });
    }
  };

  const buildLayerMenuItems = (nodeId: string): EditorMenuAction[] => {
    const node = nodesById[nodeId];
    if (!node) return [];
    const items: EditorMenuAction[] = [
      { label: 'Duplicate', shortcut: 'Ctrl+D', onClick: duplicateSelected },
      { label: 'Bring to front', onClick: () => reorderNodeZ(nodeId, 'front') },
      { label: 'Send to back', onClick: () => reorderNodeZ(nodeId, 'back') },
      { divider: true },
      { label: 'Create component', shortcut: 'Ctrl+Alt+K', onClick: createComponentFromSelected },
      { label: 'Export PNG (2x)', onClick: () => onExportNode(nodeId, 2, 'png') }
    ];
    if (node.sourceNodeId && (node.overrides?.length ?? 0) > 0) {
      items.push({
        label: 'Reset breakpoint overrides',
        onClick: () => {
          resetNodeOverride(nodeId);
          toast({ tone: 'info', message: 'Reset overrides to match Desktop' });
        }
      });
    }
    items.push(
      { divider: true },
      {
        label: node.locked ? 'Unlock layer' : 'Lock layer',
        onClick: () => updateNodes([{ id: nodeId, patch: { locked: !node.locked } }], false)
      },
      {
        label: node.visible ? 'Hide layer' : 'Show layer',
        onClick: () => updateNodes([{ id: nodeId, patch: { visible: !node.visible } }], false)
      },
      { label: 'Delete', shortcut: 'Del', danger: true, onClick: deleteSelected }
    );
    return items;
  };

  return (
    <aside
      style={{ width: leftPanelWidth }}
      className="relative flex shrink-0 flex-col border-r border-[var(--dl-border)] bg-[var(--dl-bg-sidebar)]"
    >
      {/* Left Rail Tabs: Pages | Layers | Assets */}
      <div className="flex h-[36px] shrink-0 items-center gap-0.5 border-b border-[var(--dl-border)] px-1.5">
        {(
          [
            { id: 'pages', label: 'Pages', icon: <File className="h-3.5 w-3.5" strokeWidth={1.75} /> },
            { id: 'layers', label: 'Layers', icon: <Layers className="h-3.5 w-3.5" strokeWidth={1.75} /> },
            { id: 'assets', label: 'Assets', icon: <Component className="h-3.5 w-3.5" strokeWidth={1.75} /> }
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setLeftTab(tab.id)}
            className={`dl-r dl-t-sm flex h-7 flex-1 items-center justify-center gap-1 font-medium ${
              leftTab === tab.id
                ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
                : 'text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setLeftPanelOpen(false)}
          className="dl-r ml-0.5 flex h-7 w-6 shrink-0 items-center justify-center text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          title="Collapse left panel"
        >
          <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {/* PAGES TAB */}
      {leftTab === 'pages' && (
        <div className="flex-1 space-y-4 overflow-y-auto p-3">
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
                Pages ({pages.length})
              </span>
              <button
                type="button"
                onClick={() => addPage()}
                className="dl-r-sm dl-t-xs flex items-center gap-1 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
            </div>
            <div className="space-y-1">
              {pages.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setActivePage(p.id)}
                  onDoubleClick={() => setEditingPageId(p.id)}
                  className={`dl-r dl-t-xs group flex h-8 cursor-pointer items-center justify-between px-2.5 transition-colors ${
                    p.id === activePageId
                      ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
                      : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)]'
                  }`}
                >
                  {editingPageId === p.id ? (
                    <input
                      autoFocus
                      defaultValue={p.name}
                      onBlur={(e) => {
                        if (e.target.value.trim()) renamePage(p.id, e.target.value.trim());
                        setEditingPageId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const val = (e.target as HTMLInputElement).value.trim();
                          if (val) renamePage(p.id, val);
                          setEditingPageId(null);
                        }
                        if (e.key === 'Escape') setEditingPageId(null);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full bg-[var(--dl-bg-input)] px-1 text-[var(--dl-text)] focus:outline-none"
                    />
                  ) : (
                    <span className="truncate">{p.name}</span>
                  )}
                  {pages.length > 1 && editingPageId !== p.id && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deletePage(p.id);
                      }}
                      className="hidden text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)] group-hover:block"
                      title="Delete page"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {activePage && (
            <section className="space-y-2 border-t border-[var(--dl-border)] pt-3">
              <div className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
                Page Settings
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="dl-t-xs text-[var(--dl-text-secondary)]">Canvas</span>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="color"
                    value={activePage.backgroundColor}
                    onChange={(e) => updatePageProps(activePage.id, { backgroundColor: e.target.value })}
                    className="h-5 w-5 rounded border-0 bg-transparent p-0"
                  />
                  <span className="dl-t-xs font-mono text-[var(--dl-text)]">
                    {activePage.backgroundColor.toUpperCase()}
                  </span>
                </label>
              </div>
              <div className="space-y-1">
                <span className="dl-t-xs text-[var(--dl-text-secondary)]">Variable mode</span>
                <select
                  value={activePage.tokenModeId ?? modes[0]?.id ?? 'light'}
                  onChange={(e) => updatePageProps(activePage.id, { tokenModeId: e.target.value })}
                  className="dl-r dl-t-xs w-full bg-[var(--dl-bg-input)] px-2 py-1.5 text-[var(--dl-text)]"
                >
                  {modes.map((m) => (
                    <option key={m.id} value={m.id}>
                      Mode: {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </section>
          )}
        </div>
      )}

      {/* LAYERS TAB */}
      {leftTab === 'layers' && (
        <div ref={scrollParentRef} className="flex-1 overflow-y-auto p-1.5">
          {flatRows.length === 0 ? (
            <div className="dl-t-xs px-3 py-8 text-center text-[var(--dl-text-muted)]">
              No layers on this page yet.
            </div>
          ) : (
            <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
              {virtualizer.getVirtualItems().map((vRow) => {
                const { node, depth, hasChildren } = flatRows[vRow.index];
                const isSel = selectedIds.includes(node.id);
                const collapsed = collapsedIds.has(node.id);
                const hasOverrides = Boolean(node.sourceNodeId && (node.overrides?.length ?? 0) > 0);
                return (
                  <div
                    key={node.id}
                    onClick={(e) => toggleSelection(node.id, e.shiftKey)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (!selectedIds.includes(node.id)) setSelectedIds([node.id]);
                      setLayerMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
                    }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: vRow.size,
                      transform: `translateY(${vRow.start}px)`,
                      paddingLeft: `${6 + depth * 12}px`
                    }}
                    className={`dl-r-sm dl-t-sm group flex cursor-pointer items-center gap-1 pr-1 ${
                      isSel
                        ? 'bg-[var(--dl-bg-active)] font-medium text-[var(--dl-text)]'
                        : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)]'
                    } ${!node.visible ? 'opacity-50' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCollapsedIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(node.id)) next.delete(node.id);
                          else next.add(node.id);
                          return next;
                        });
                      }}
                      className={`h-4 w-4 shrink-0 ${hasChildren ? 'opacity-70' : 'pointer-events-none opacity-0'}`}
                    >
                      {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {node.type === 'component' ? (
                      <Component className="h-3 w-3 shrink-0 text-purple-500" />
                    ) : (
                      <Frame className="h-3 w-3 shrink-0 opacity-70" />
                    )}
                    <span className="flex-1 truncate">{node.name}</span>
                    {node.breakpointRole && (
                      <span className="rounded bg-[var(--dl-accent-soft)] px-1 text-[9px] font-semibold uppercase text-[var(--dl-accent)]">
                        {node.breakpointRole[0]}
                      </span>
                    )}
                    {!node.breakpointRole && hasOverrides && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                        title={`Overridden: ${node.overrides?.join(', ')}`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateNodes([{ id: node.id, patch: { locked: !node.locked } }], false);
                      }}
                      className={`p-0.5 ${node.locked ? 'opacity-100' : 'opacity-0 group-hover:opacity-70'}`}
                      title={node.locked ? 'Unlock' : 'Lock'}
                    >
                      {node.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateNodes([{ id: node.id, patch: { visible: !node.visible } }], false);
                      }}
                      className={`p-0.5 ${!node.visible ? 'opacity-100' : 'opacity-0 group-hover:opacity-70'}`}
                      title={node.visible ? 'Hide' : 'Show'}
                    >
                      {node.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ASSETS TAB (Components, Colors, Text styles, Images, Variables) */}
      {leftTab === 'assets' && (
        <div className="flex-1 space-y-4 overflow-y-auto p-3">
          <button
            type="button"
            onClick={async () => {
              await publishCurrentFileAsLibrary(fileTitle);
              toast({ tone: 'success', message: `Published "${fileTitle}" to workspace library` });
            }}
            className="dl-r dl-t-xs flex w-full items-center justify-center gap-1.5 bg-[var(--dl-accent-soft)] py-2 font-medium text-[var(--dl-accent)] hover:opacity-90"
          >
            <Share2 className="h-3.5 w-3.5" />
            Publish shared library
          </button>

          {/* Components */}
          <section className="space-y-1.5">
            <div className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
              Components ({localComponents.length})
            </div>
            {localComponents.length === 0 ? (
              <p className="dl-t-xs text-[var(--dl-text-muted)]">
                Select any frame and press Ctrl+Alt+K to create a component.
              </p>
            ) : (
              <div className="space-y-1">
                {localComponents.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => insertInstance(c.id)}
                    className="dl-r dl-t-xs flex w-full items-center gap-2 bg-[var(--dl-bg-surface)] px-2.5 py-2 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
                  >
                    <Component className="h-3.5 w-3.5 shrink-0 text-purple-500" />
                    <span className="truncate">{c.name}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Colors */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
                Colors ({colorStyles.length})
              </span>
              <button
                type="button"
                onClick={() => addColorStyle({ name: `Color ${colorStyles.length + 1}`, color: '#2563EB', opacity: 1 })}
                className="text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
                title="Add color style"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            {colorStyles.length === 0 ? (
              <p className="dl-t-xs text-[var(--dl-text-muted)]">Save fills from the right panel to reuse here.</p>
            ) : (
              <div className="space-y-1">
                {colorStyles.map((cs) => (
                  <div key={cs.id} className="dl-r-sm dl-t-xs flex items-center gap-2 bg-[var(--dl-bg-surface)] px-2 py-1.5">
                    <span className="h-4 w-4 rounded" style={{ backgroundColor: cs.color }} />
                    <span className="flex-1 truncate text-[var(--dl-text)]">{cs.name}</span>
                    <button
                      type="button"
                      onClick={() => deleteColorStyle(cs.id)}
                      className="text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Text styles */}
          <section className="space-y-1.5">
            <div className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
              Text styles ({textStyles.length})
            </div>
            {textStyles.length === 0 ? (
              <p className="dl-t-xs text-[var(--dl-text-muted)]">Save typography presets from selected text layers.</p>
            ) : (
              <div className="space-y-1">
                {textStyles.map((ts) => (
                  <div key={ts.id} className="dl-r-sm dl-t-xs flex items-center justify-between bg-[var(--dl-bg-surface)] px-2 py-1.5">
                    <span className="truncate text-[var(--dl-text)]">
                      {ts.name} ({ts.fontSize}px / {ts.fontWeight})
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteTextStyle(ts.id)}
                      className="text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Images */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
                Images ({imageAssets.length})
              </span>
              <button
                type="button"
                onClick={onImportMedia}
                className="dl-t-xs flex items-center gap-1 text-[var(--dl-accent)] hover:underline"
              >
                <Plus className="h-3 w-3" /> Import
              </button>
            </div>
            {imageAssets.length === 0 ? (
              <p className="dl-t-xs text-[var(--dl-text-muted)]">Import PNG, JPG, WebP, or sanitized SVG assets.</p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {imageAssets.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedIds([img.id])}
                    className="dl-r dl-t-xs flex flex-col items-center gap-1 overflow-hidden bg-[var(--dl-bg-surface)] p-1.5 hover:bg-[var(--dl-bg-hover)]"
                  >
                    {img.imageSrc ? (
                      <img src={img.imageSrc} alt={img.name} className="h-12 w-full rounded object-cover" />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-[var(--dl-text-muted)]" />
                    )}
                    <span className="w-full truncate text-center text-[var(--dl-text-secondary)]">{img.name}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Collapsible Design Variables / Tokens */}
          <section className="space-y-2 border-t border-[var(--dl-border)] pt-3">
            <button
              type="button"
              onClick={() => setVarsOpen((v) => !v)}
              className="dl-t-xs flex w-full items-center justify-between font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]"
            >
              <span>Variables & Tokens ({variables.length})</span>
              {varsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
            {varsOpen && (
              <div className="space-y-2 pt-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={handleImportTokens}
                    className="dl-r dl-t-xs flex flex-1 items-center justify-center gap-1 bg-[var(--dl-bg-input)] py-1.5 text-[var(--dl-text)]"
                  >
                    <Upload className="h-3 w-3" /> Import
                  </button>
                  <button
                    type="button"
                    onClick={handleExportTokens}
                    className="dl-r dl-t-xs flex flex-1 items-center justify-center gap-1 bg-[var(--dl-bg-input)] py-1.5 text-[var(--dl-text)]"
                  >
                    <Download className="h-3 w-3" /> Export
                  </button>
                </div>
                <div className="flex gap-1">
                  <input
                    value={newModeName}
                    onChange={(e) => setNewModeName(e.target.value)}
                    placeholder="New mode…"
                    className="dl-r-sm dl-t-xs min-w-0 flex-1 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newModeName.trim()) return;
                      addVariableMode(newModeName);
                      setNewModeName('');
                    }}
                    className="dl-r-sm dl-t-xs bg-[var(--dl-accent)] px-2 py-1 text-[var(--dl-accent-text)]"
                  >
                    Add
                  </button>
                </div>
                <div className="flex gap-1">
                  <input
                    value={newVarName}
                    onChange={(e) => setNewVarName(e.target.value)}
                    placeholder="token name…"
                    className="dl-r-sm dl-t-xs min-w-0 flex-1 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)]"
                  />
                  <select
                    value={newVarType}
                    onChange={(e) => setNewVarType(e.target.value as VariableType)}
                    className="dl-r-sm dl-t-xs bg-[var(--dl-bg-input)] px-1 text-[var(--dl-text)]"
                  >
                    <option value="color">Color</option>
                    <option value="number">Num</option>
                    <option value="string">Str</option>
                    <option value="boolean">Bool</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!newVarName.trim()) return;
                    const vals: Record<string, string | number | boolean> = {};
                    modes.forEach((m, i) => {
                      vals[m.id] = newVarType === 'color' ? (i === 1 ? '#1E293B' : '#2563EB') : newVarType === 'number' ? 8 : true;
                    });
                    addVariable({ collection: 'Tokens', name: newVarName.trim(), type: newVarType, valuesByMode: vals });
                    setNewVarName('');
                  }}
                  className="dl-r-sm dl-t-xs w-full bg-[var(--dl-bg-surface)] py-1 font-medium text-[var(--dl-accent)]"
                >
                  + Add variable
                </button>
                {variables.map((v) => (
                  <div key={v.id} className="dl-r space-y-1 bg-[var(--dl-bg-surface)] p-2">
                    <div className="dl-t-xs flex items-center justify-between font-medium text-[var(--dl-text)]">
                      <span className="truncate">{v.name}</span>
                      <button type="button" onClick={() => deleteVariable(v.id)} className="text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    {modes.map((m) => (
                      <div key={m.id} className="dl-t-xs flex items-center gap-1">
                        <span className="w-10 truncate text-[var(--dl-text-muted)]">{m.name}</span>
                        {v.type === 'color' && (
                          <input
                            type="color"
                            value={String(v.valuesByMode[m.id] ?? '#2563EB')}
                            onChange={(e) => updateVariable(v.id, { valuesByMode: { ...v.valuesByMode, [m.id]: e.target.value } })}
                            className="h-4 w-4 border-0 bg-transparent p-0"
                          />
                        )}
                        <input
                          value={String(v.valuesByMode[m.id] ?? '')}
                          onChange={(e) =>
                            updateVariable(v.id, {
                              valuesByMode: {
                                ...v.valuesByMode,
                                [m.id]: v.type === 'number' ? Number(e.target.value) || 0 : e.target.value
                              }
                            })
                          }
                          className="dl-r-sm min-w-0 flex-1 bg-[var(--dl-bg-input)] px-1.5 py-0.5 text-[var(--dl-text)]"
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Shared workspace libraries */}
          {sharedLibraries.length > 0 && (
            <section className="space-y-1.5 border-t border-[var(--dl-border)] pt-3">
              <div className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
                Shared libraries ({sharedLibraries.length})
              </div>
              {sharedLibraries.map((lib) => (
                <div key={lib.id} className="dl-r space-y-1.5 bg-[var(--dl-bg-surface)] p-2">
                  <div className="dl-t-xs flex items-center justify-between font-semibold text-[var(--dl-text)]">
                    <span className="truncate">{lib.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        importLibraryTokens(lib);
                        toast({ tone: 'success', message: `Pulled tokens from "${lib.name}"` });
                      }}
                      className="text-[var(--dl-accent)] hover:underline"
                    >
                      Pull
                    </button>
                  </div>
                  {lib.components.map((c) => (
                    <button
                      key={c.componentId}
                      type="button"
                      onClick={() => insertSharedComponent(c)}
                      className="dl-r-sm dl-t-xs flex w-full items-center gap-1.5 bg-[var(--dl-bg-input)] px-2 py-1 text-left text-[var(--dl-text)]"
                    >
                      <Component className="h-3 w-3 text-purple-500" />
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                </div>
              ))}
            </section>
          )}
        </div>
      )}

      {/* Resize drag handle */}
      <div
        onMouseDown={handleResizeStart}
        className="absolute bottom-0 right-0 top-0 z-20 w-1 cursor-col-resize hover:bg-[var(--dl-accent)]/60"
        title="Drag to resize left panel"
      />

      {layerMenu && (
        <EditorContextMenu
          x={layerMenu.x}
          y={layerMenu.y}
          items={buildLayerMenuItems(layerMenu.nodeId)}
          onClose={() => setLayerMenu(null)}
        />
      )}
    </aside>
  );
}
