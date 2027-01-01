import { useState } from 'react';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Component,
  Copy,
  Download,
  LayoutGrid,
  PanelRightClose,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Unlink
} from 'lucide-react';
import { PrototypeTab } from './PrototypeTab';
import { AccessibilityPanel } from './AccessibilityPanel';
import { runAccessibilityAudit } from '@/engine/accessibility';
import { useEditorStore } from '@/store/editorStore';
import { useToastStore } from '@/store/toastStore';
import { generateHandoffSpec } from '@/engine/handoff';
import type {
  AutoLayoutDirection,
  DropShadowEffect,
  HorizontalConstraint,
  VerticalConstraint
} from '@/types/editor';

export function RightInspector({
  onExportNode
}: {
  onExportNode: (nodeId: string | null, scale: 1 | 2 | 3, format: 'png' | 'svg' | 'pdf') => void;
}) {
  const rightTab = useEditorStore((s) => s.rightTab);
  const setRightTab = useEditorStore((s) => s.setRightTab);
  const rightPanelWidth = useEditorStore((s) => s.rightPanelWidth);
  const setRightPanelWidth = useEditorStore((s) => s.setRightPanelWidth);
  const setRightPanelOpen = useEditorStore((s) => s.setRightPanelOpen);

  const selectedIds = useEditorStore((s) => s.selectedIds);
  const nodesById = useEditorStore((s) => s.nodesById);
  const variables = useEditorStore((s) => s.variables);
  const pages = useEditorStore((s) => s.pages);
  const activePageId = useEditorStore((s) => s.activePageId);
  const modes = useEditorStore((s) => s.modes);

  const updateNodes = useEditorStore((s) => s.updateNodes);
  const alignSelected = useEditorStore((s) => s.alignSelected);
  const distributeSelected = useEditorStore((s) => s.distributeSelected);
  const tidySelected = useEditorStore((s) => s.tidySelected);
  const toggleAutoLayoutOnSelected = useEditorStore((s) => s.toggleAutoLayoutOnSelected);
  const createComponentFromSelected = useEditorStore((s) => s.createComponentFromSelected);
  const detachInstance = useEditorStore((s) => s.detachInstance);
  const resetInstanceOverrides = useEditorStore((s) => s.resetInstanceOverrides);
  const resetNodeOverride = useEditorStore((s) => s.resetNodeOverride);
  const reorderNodeZ = useEditorStore((s) => s.reorderNodeZ);
  const addColorStyle = useEditorStore((s) => s.addColorStyle);
  const addTextStyle = useEditorStore((s) => s.addTextStyle);
  const toast = useToastStore((s) => s.push);

  const activePage = pages.find((p) => p.id === activePageId);
  const activeModeId = activePage?.tokenModeId ?? modes[0]?.id ?? 'light';
  const selectedNodes = selectedIds.map((id) => nodesById[id]).filter(Boolean);
  const first = selectedNodes[0] ?? null;
  const [a11yChecked, setA11yChecked] = useState(false);
  const a11yIssues =
    a11yChecked && activePageId
      ? runAccessibilityAudit(nodesById, activePageId, activePage?.backgroundColor ?? '#FFFFFF')
      : [];

  const isMixed = <K extends keyof NonNullable<typeof first>>(key: K) =>
    selectedNodes.length > 1 && selectedNodes.some((n) => n[key] !== first[key]);

  const patchAll = (patch: Partial<NonNullable<typeof first>>) => {
    updateNodes(selectedIds.map((id) => ({ id, patch })));
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = rightPanelWidth;
    const onMove = (ev: MouseEvent) => setRightPanelWidth(startW + (startX - ev.clientX));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const addShadowEffect = () => {
    if (!first) return;
    const effect: DropShadowEffect = {
      id: `fx_${Date.now()}`,
      type: 'drop-shadow',
      x: 0,
      y: 8,
      blur: 24,
      color: 'rgba(15, 23, 42, 0.14)',
      visible: true
    };
    patchAll({ effects: [...(first.effects ?? []), effect] });
  };

  const isOverridden = (prop: string) => Boolean(first?.sourceNodeId && first.overrides?.includes(prop));

  return (
    <aside
      style={{ width: rightPanelWidth }}
      className="relative flex shrink-0 flex-col border-l border-[var(--dl-border)] bg-[var(--dl-bg-sidebar)]"
    >
      {/* Resize handle */}
      <div
        onMouseDown={handleResizeStart}
        className="absolute bottom-0 left-0 top-0 z-20 w-1 cursor-col-resize hover:bg-[var(--dl-accent)]/50"
        title="Drag to resize inspector"
      />

      {/* Tabs: Design / Proto / Code / A11y + Collapse */}
      <div className="flex h-[36px] shrink-0 items-center gap-0.5 border-b border-[var(--dl-border)] px-1">
        <button
          type="button"
          onClick={() => setRightTab('design')}
          className={`dl-r dl-t-xs flex h-7 flex-1 items-center justify-center gap-1 font-medium ${
            rightTab === 'design'
              ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
              : 'text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
          title="Design properties"
        >
          <Sliders className="h-3 w-3" strokeWidth={1.5} /> Design
        </button>
        <button
          type="button"
          onClick={() => setRightTab('prototype')}
          className={`dl-r dl-t-xs flex h-7 flex-1 items-center justify-center gap-1 font-medium ${
            rightTab === 'prototype'
              ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
              : 'text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
          title="Prototyping"
        >
          <Play className="h-3 w-3" strokeWidth={1.5} /> Proto
        </button>
        <button
          type="button"
          onClick={() => setRightTab('inspect')}
          className={`dl-r dl-t-xs flex h-7 flex-1 items-center justify-center gap-1 font-medium ${
            rightTab === 'inspect'
              ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]'
              : 'text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
          title="Inspect CSS & Tokens"
        >
          <Code2 className="h-3 w-3" strokeWidth={1.5} /> Code
        </button>
        <button
          type="button"
          onClick={() => setRightTab('accessibility')}
          className={`dl-r dl-t-xs flex h-7 flex-1 items-center justify-center gap-1 font-medium ${
            rightTab === 'accessibility'
              ? 'bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]'
              : 'text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]'
          }`}
          title="Accessibility tools"
        >
          <ShieldCheck className="h-3 w-3" strokeWidth={1.5} /> A11y
        </button>
        <button
          type="button"
          onClick={() => setRightPanelOpen(false)}
          className="dl-r flex h-7 w-6 shrink-0 items-center justify-center text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          title="Collapse inspector"
        >
          <PanelRightClose className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {rightTab === 'accessibility' ? (
          <AccessibilityPanel />
        ) : rightTab === 'prototype' ? (
          <div className="p-3">
            <PrototypeTab />
          </div>
        ) : !first ? (
          <div className="space-y-3 p-3">
            <div className="dl-t-sm text-[var(--dl-text-muted)]">
              Select a layer to edit position, size, layout, style, and interactions.
            </div>
            <div className="space-y-2 border-t border-[var(--dl-border)] pt-3">
              <div className="dl-t-xs font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
                Export page
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['png', 'svg', 'pdf'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onExportNode(null, fmt === 'png' ? 2 : 1, fmt)}
                    className="dl-r dl-t-xs flex h-7 items-center justify-center gap-1 bg-[var(--dl-bg-input)] font-medium uppercase text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
                  >
                    <Download className="h-3 w-3" strokeWidth={1.75} />
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : rightTab === 'inspect' ? (
          (() => {
            const spec = generateHandoffSpec(first, variables, activeModeId);
            return (
              <div className="space-y-3 p-3">
                <div>
                  <div className="dl-t-base font-medium text-[var(--dl-text)]">{first.name}</div>
                  <div className="dl-t-xs text-[var(--dl-text-muted)]">
                    {Math.round(first.width)} × {Math.round(first.height)} px • {Math.round(first.x)},{' '}
                    {Math.round(first.y)}
                  </div>
                </div>

                {spec.tokenSummary.length > 0 && (
                  <div className="space-y-1 border-t border-[var(--dl-border)] pt-2.5">
                    <div className="dl-t-xs font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
                      Bound tokens ({modes.find((m) => m.id === activeModeId)?.name ?? activeModeId})
                    </div>
                    {spec.tokenSummary.map((t) => (
                      <div key={t.prop} className="dl-r-sm dl-t-xs flex h-7 items-center justify-between bg-[var(--dl-bg-surface)] px-2">
                        <span className="truncate text-[var(--dl-text)]">{t.tokenName}</span>
                        <span className="font-mono text-[var(--dl-text-muted)]">{t.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5 border-t border-[var(--dl-border)] pt-2.5">
                  <div className="flex items-center justify-between">
                    <span className="dl-t-xs font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
                      CSS
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(spec.css);
                        toast({ tone: 'success', message: 'Copied CSS' });
                      }}
                      className="dl-t-xs flex items-center gap-1 text-[var(--dl-accent)] hover:underline"
                    >
                      <Copy className="h-3 w-3" strokeWidth={1.75} /> Copy
                    </button>
                  </div>
                  <pre className="dl-r dl-t-xs overflow-x-auto bg-[var(--dl-bg-input)] p-2 font-mono text-[var(--dl-text)]">
                    {spec.css}
                  </pre>
                </div>

                <div className="space-y-1.5 border-t border-[var(--dl-border)] pt-2.5">
                  <div className="flex items-center justify-between">
                    <span className="dl-t-xs font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
                      Tailwind
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(spec.tailwind);
                        toast({ tone: 'success', message: 'Copied Tailwind classes' });
                      }}
                      className="dl-t-xs flex items-center gap-1 text-[var(--dl-accent)] hover:underline"
                    >
                      <Copy className="h-3 w-3" strokeWidth={1.75} /> Copy
                    </button>
                  </div>
                  <pre className="dl-r dl-t-xs overflow-x-auto whitespace-pre-wrap break-all bg-[var(--dl-bg-input)] p-2 font-mono text-[var(--dl-text)]">
                    {spec.tailwind}
                  </pre>
                </div>

                {/* Offline Accessibility Audit */}
                <div className="space-y-2 border-t border-[var(--dl-border)] pt-2.5">
                  <div className="flex items-center justify-between">
                    <span className="dl-t-xs font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
                      Accessibility
                    </span>
                    <button
                      type="button"
                      onClick={() => setA11yChecked(true)}
                      className="dl-t-xs flex items-center gap-1 text-[var(--dl-accent)] hover:underline"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} /> Check page
                    </button>
                  </div>
                  {a11yChecked &&
                    (a11yIssues.length === 0 ? (
                      <div className="dl-r-sm dl-t-xs flex items-center gap-1.5 bg-emerald-500/10 px-2.5 py-2 text-[var(--dl-success)]">
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} /> No contrast or touch-target issues.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {a11yIssues.map((iss) => (
                          <div key={iss.id} className="dl-r-sm dl-t-xs space-y-1 bg-amber-500/10 p-2">
                            <div className="flex items-center gap-1.5 font-medium text-amber-500">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                              <span className="truncate">{iss.nodeName}</span>
                            </div>
                            <div className="text-[var(--dl-text-secondary)]">{iss.message}</div>
                            {iss.suggestedFix && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateNodes([{ id: iss.nodeId, patch: { fill: iss.suggestedFix } }], false)
                                }
                                className="text-[var(--dl-accent)] underline"
                              >
                                Apply fix ({iss.suggestedFix})
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                </div>
              </div>
            );
          })()
        ) : (
          <div className="divide-y divide-[var(--dl-border)]">
            {/* Header & Selection Name */}
            <div className="space-y-2 p-3">
              {selectedNodes.length === 1 && first.sourceNodeId && (
                <div className="dl-r flex h-7 items-center justify-between bg-[var(--dl-bg-surface)] px-2">
                  <span className="dl-t-xs text-[var(--dl-text-secondary)]">
                    Linked to Desktop
                    {(first.overrides?.length ?? 0) > 0 && ` • ${first.overrides!.length} overridden`}
                  </span>
                  {(first.overrides?.length ?? 0) > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        resetNodeOverride(first.id);
                        toast({ tone: 'info', message: 'Reset overrides to Desktop' });
                      }}
                      className="dl-t-xs text-[var(--dl-accent)] hover:underline"
                    >
                      Reset
                    </button>
                  ) : (
                    <span className="dl-t-xs text-[var(--dl-success)]">Synced</span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <input
                  value={selectedNodes.length > 1 ? `${selectedNodes.length} layers` : first.name}
                  disabled={selectedNodes.length > 1}
                  onChange={(e) => patchAll({ name: e.target.value })}
                  className="dl-r-sm dl-t-sm h-7 min-w-0 flex-1 bg-[var(--dl-bg-input)] px-2 font-medium text-[var(--dl-text)] focus:outline-none disabled:opacity-70"
                />
                {selectedNodes.length === 1 && (
                  <button
                    type="button"
                    onClick={() => reorderNodeZ(first.id, 'front')}
                    className="dl-r-sm dl-t-xs h-7 shrink-0 bg-[var(--dl-bg-input)] px-2 text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
                    title="Bring to front"
                  >
                    Front
                  </button>
                )}
              </div>

              {selectedNodes.length >= 2 && (
                <div className="space-y-1">
                  <div className="grid grid-cols-6 gap-1">
                    {(['left', 'center-h', 'right', 'top', 'center-v', 'bottom'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => alignSelected(m)}
                        className="dl-r-sm dl-t-xs h-7 bg-[var(--dl-bg-input)] font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
                        title={`Align ${m}`}
                      >
                        {m === 'left' ? 'L' : m === 'center-h' ? 'CH' : m === 'right' ? 'R' : m === 'top' ? 'T' : m === 'center-v' ? 'CV' : 'B'}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    {selectedNodes.length >= 3 && (
                      <>
                        <button type="button" onClick={() => distributeSelected('horizontal')} className="dl-r-sm dl-t-xs h-7 flex-1 bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]">
                          Dist H
                        </button>
                        <button type="button" onClick={() => distributeSelected('vertical')} className="dl-r-sm dl-t-xs h-7 flex-1 bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]">
                          Dist V
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => tidySelected(16)} className="dl-r-sm dl-t-xs h-7 flex-1 bg-[var(--dl-accent-soft)] font-medium text-[var(--dl-accent)]">
                      Tidy Up
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Position & Size (paired scrubbable inputs) */}
            <InspectorSection title="Position & Size" defaultOpen>
              <div className="grid grid-cols-2 gap-1.5">
                <ScrubField label="X" overridden={isOverridden('x')} value={isMixed('x') ? 'Mixed' : Math.round(first.x)} onChange={(v) => patchAll({ x: v })} />
                <ScrubField label="Y" overridden={isOverridden('y')} value={isMixed('y') ? 'Mixed' : Math.round(first.y)} onChange={(v) => patchAll({ y: v })} />
                <ScrubField label="W" overridden={isOverridden('width')} value={isMixed('width') ? 'Mixed' : Math.round(first.width)} min={2} onChange={(v) => patchAll({ width: Math.max(2, v) })} />
                <ScrubField label="H" overridden={isOverridden('height')} value={isMixed('height') ? 'Mixed' : Math.round(first.height)} min={2} onChange={(v) => patchAll({ height: Math.max(2, v) })} />
                <ScrubField label="R" overridden={isOverridden('cornerRadius')} value={isMixed('cornerRadius') ? 'Mixed' : first.cornerRadius} min={0} onChange={(v) => patchAll({ cornerRadius: Math.max(0, v) })} />
                <ScrubField label="°" value={isMixed('rotation') ? 'Mixed' : Math.round(first.rotation)} onChange={(v) => patchAll({ rotation: v })} />
                <ScrubField label="%" overridden={isOverridden('opacity')} value={isMixed('opacity') ? 'Mixed' : Math.round(first.opacity * 100)} min={0} max={100} onChange={(v) => patchAll({ opacity: Math.min(1, Math.max(0, v / 100)) })} />
                {(first.type === 'frame' || first.type === 'component') ? (
                  <label className="dl-r-sm dl-t-xs flex h-7 cursor-pointer items-center justify-between bg-[var(--dl-bg-input)] px-2 text-[var(--dl-text-secondary)]">
                    <span>Clip</span>
                    <input type="checkbox" checked={Boolean(first.clipContent)} onChange={(e) => patchAll({ clipContent: e.target.checked })} />
                  </label>
                ) : (
                  <div />
                )}
              </div>
            </InspectorSection>

            {/* Layout */}
            {selectedNodes.length === 1 && (first.type === 'frame' || first.type === 'component') && (
              <InspectorSection
                title="Layout"
                defaultOpen={first.autoLayout.enabled || first.layoutGrids.length > 0}
                action={
                  <button
                    type="button"
                    onClick={toggleAutoLayoutOnSelected}
                    className="dl-t-xs text-[var(--dl-accent)] hover:underline"
                  >
                    {first.autoLayout.enabled ? 'Remove' : '+ Auto'}
                  </button>
                }
              >
                {first.autoLayout.enabled && (
                  <div className="space-y-1.5">
                    <div className="flex gap-1">
                      {(['horizontal', 'vertical', 'wrap'] as AutoLayoutDirection[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => patchAll({ autoLayout: { ...first.autoLayout, direction: d } })}
                          className={`dl-r-sm dl-t-xs h-7 flex-1 capitalize ${
                            first.autoLayout.direction === d
                              ? 'bg-[var(--dl-accent)] text-[var(--dl-accent-text)]'
                              : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
                          }`}
                        >
                          {d === 'horizontal' ? 'Row' : d === 'vertical' ? 'Col' : 'Wrap'}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <ScrubField label="Gap" value={first.autoLayout.gap} min={0} onChange={(v) => patchAll({ autoLayout: { ...first.autoLayout, gap: Math.max(0, v) } })} />
                      <ScrubField
                        label="Pad"
                        value={first.autoLayout.paddingTop}
                        min={0}
                        onChange={(v) => {
                          const p = Math.max(0, v);
                          patchAll({
                            autoLayout: { ...first.autoLayout, paddingTop: p, paddingRight: p, paddingBottom: p, paddingLeft: p }
                          });
                        }}
                      />
                    </div>
                  </div>
                )}
                <div className="flex h-7 items-center justify-between">
                  <span className="dl-t-xs text-[var(--dl-text-secondary)]">Column grid</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        first.layoutGrids.length > 0
                          ? []
                          : [
                              {
                                id: `lg_${Date.now()}`,
                                kind: 'columns' as const,
                                count: first.width < 600 ? 4 : 12,
                                size: 0,
                                gutter: 16,
                                margin: 16,
                                color: 'rgba(239,68,68,0.1)',
                                visible: true
                              }
                            ];
                      patchAll({ layoutGrids: next });
                    }}
                    className="dl-t-xs flex items-center gap-1 text-[var(--dl-accent)] hover:underline"
                  >
                    <LayoutGrid className="h-3 w-3" strokeWidth={1.75} />
                    {first.layoutGrids.length > 0 ? 'Remove' : 'Add'}
                  </button>
                </div>
                <label className="dl-t-xs flex h-7 cursor-pointer items-center justify-between text-[var(--dl-text-secondary)]">
                  <span>Ready for dev</span>
                  <input type="checkbox" checked={Boolean(first.isReadyForDev)} onChange={(e) => patchAll({ isReadyForDev: e.target.checked })} />
                </label>
              </InspectorSection>
            )}

            {/* Constraints */}
            {selectedNodes.length === 1 && first.parentId && (
              <InspectorSection title="Constraints" defaultOpen>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={first.constraints.horizontal}
                    onChange={(e) => patchAll({ constraints: { ...first.constraints, horizontal: e.target.value as HorizontalConstraint } })}
                    className="dl-r-sm dl-t-xs h-7 bg-[var(--dl-bg-input)] px-2 text-[var(--dl-text)]"
                  >
                    <option value="left">H: Left</option>
                    <option value="right">H: Right</option>
                    <option value="left-right">H: L & R</option>
                    <option value="center">H: Center</option>
                    <option value="scale">H: Scale</option>
                  </select>
                  <select
                    value={first.constraints.vertical}
                    onChange={(e) => patchAll({ constraints: { ...first.constraints, vertical: e.target.value as VerticalConstraint } })}
                    className="dl-r-sm dl-t-xs h-7 bg-[var(--dl-bg-input)] px-2 text-[var(--dl-text)]"
                  >
                    <option value="top">V: Top</option>
                    <option value="bottom">V: Bottom</option>
                    <option value="top-bottom">V: T & B</option>
                    <option value="center">V: Center</option>
                    <option value="scale">V: Scale</option>
                  </select>
                </div>
              </InspectorSection>
            )}

            {/* Fill */}
            <InspectorSection
              title="Fill"
              dot={isOverridden('fill')}
              defaultOpen
              action={
                <button
                  type="button"
                  onClick={() => {
                    addColorStyle({ name: first.name, color: first.fill, opacity: first.fillOpacity });
                    toast({ tone: 'success', message: 'Saved color style' });
                  }}
                  className="text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
                  title="Save as Color Style"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              }
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(first.fill) ? first.fill : '#3B82F6'}
                  onChange={(e) => patchAll({ fill: e.target.value })}
                  className="h-7 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  value={isMixed('fill') ? 'Mixed' : first.fill}
                  onChange={(e) => patchAll({ fill: e.target.value })}
                  className="dl-r-sm dl-t-xs h-7 min-w-0 flex-1 bg-[var(--dl-bg-input)] px-2 font-mono text-[var(--dl-text)]"
                />
              </div>
              {variables.filter((v) => v.type === 'color').length > 0 && (
                <select
                  value={first.tokenBindings.fill ?? ''}
                  onChange={(e) => patchAll({ tokenBindings: { ...first.tokenBindings, fill: e.target.value || undefined } })}
                  className="dl-r-sm dl-t-xs h-7 w-full bg-[var(--dl-bg-input)] px-2 text-[var(--dl-text)]"
                >
                  <option value="">Bind variable…</option>
                  {variables.filter((v) => v.type === 'color').map((v) => (
                    <option key={v.id} value={v.id}>{v.collection}/{v.name}</option>
                  ))}
                </select>
              )}
            </InspectorSection>

            {/* Stroke, Dash & Arrowheads */}
            <InspectorSection title="Stroke" defaultOpen={first.strokeWidth > 0 || first.type === 'line' || first.type === 'arrow'}>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(first.stroke) ? first.stroke : '#0F172A'}
                  onChange={(e) => patchAll({ stroke: e.target.value, strokeWidth: Math.max(1, first.strokeWidth) })}
                  className="h-7 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  value={first.stroke}
                  onChange={(e) => patchAll({ stroke: e.target.value })}
                  className="dl-r-sm dl-t-xs h-7 min-w-0 flex-1 bg-[var(--dl-bg-input)] px-2 font-mono text-[var(--dl-text)]"
                />
                <ScrubField label="W" value={first.strokeWidth} min={0} max={40} onChange={(v) => patchAll({ strokeWidth: Math.max(0, v) })} compact />
              </div>
              <div className="flex gap-1">
                {(['solid', 'dashed', 'dotted'] as const).map((dash) => (
                  <button
                    key={dash}
                    type="button"
                    onClick={() => patchAll({ strokeDash: dash })}
                    className={`dl-r-sm dl-t-xs h-7 flex-1 capitalize ${
                      (first.strokeDash ?? 'solid') === dash
                        ? 'bg-[var(--dl-accent)] text-[var(--dl-accent-text)]'
                        : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
                    }`}
                  >
                    {dash}
                  </button>
                ))}
              </div>
              {(first.type === 'line' || first.type === 'arrow') && (
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => patchAll({ arrowStart: !first.arrowStart })}
                    className={`dl-r-sm dl-t-xs h-7 flex-1 ${
                      first.arrowStart ? 'bg-[var(--dl-accent)] text-[var(--dl-accent-text)]' : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)]'
                    }`}
                  >
                    ← Start
                  </button>
                  <button
                    type="button"
                    onClick={() => patchAll({ arrowEnd: !(first.arrowEnd ?? first.type === 'arrow') })}
                    className={`dl-r-sm dl-t-xs h-7 flex-1 ${
                      (first.arrowEnd ?? first.type === 'arrow') ? 'bg-[var(--dl-accent)] text-[var(--dl-accent-text)]' : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)]'
                    }`}
                  >
                    End →
                  </button>
                </div>
              )}
              {first.type === 'polygon' && (
                <ScrubField label="Sides" value={first.polygonSides ?? 6} min={3} max={24} onChange={(v) => patchAll({ polygonSides: Math.min(24, Math.max(3, Math.round(v))) })} />
              )}
            </InspectorSection>

            {/* Effects */}
            <InspectorSection
              title="Effects"
              defaultOpen={(first.effects ?? []).length > 0}
              action={
                <button type="button" onClick={addShadowEffect} className="dl-t-xs flex items-center gap-1 text-[var(--dl-accent)] hover:underline">
                  <Sparkles className="h-3 w-3" strokeWidth={1.75} /> Add
                </button>
              }
            >
              {(first.effects ?? []).length === 0 ? (
                <div className="dl-t-xs text-[var(--dl-text-muted)]">No shadows applied.</div>
              ) : (
                <div className="space-y-1.5">
                  {first.effects.map((fx) => (
                    <div key={fx.id} className="dl-r space-y-1.5 bg-[var(--dl-bg-surface)] p-2">
                      <div className="dl-t-xs flex items-center justify-between text-[var(--dl-text)]">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={fx.visible}
                            onChange={(e) => patchAll({ effects: first.effects.map((x) => (x.id === fx.id ? { ...x, visible: e.target.checked } : x)) })}
                          />
                          Drop shadow
                        </label>
                        <button type="button" onClick={() => patchAll({ effects: first.effects.filter((x) => x.id !== fx.id) })} className="text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]">
                          <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <ScrubField label="X" value={fx.x} onChange={(v) => patchAll({ effects: first.effects.map((x) => (x.id === fx.id ? { ...x, x: v } : x)) })} />
                        <ScrubField label="Y" value={fx.y} onChange={(v) => patchAll({ effects: first.effects.map((x) => (x.id === fx.id ? { ...x, y: v } : x)) })} />
                        <ScrubField label="B" value={fx.blur} min={0} onChange={(v) => patchAll({ effects: first.effects.map((x) => (x.id === fx.id ? { ...x, blur: Math.max(0, v) } : x)) })} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </InspectorSection>

            {/* Typography */}
            {first.type === 'text' && (
              <InspectorSection
                title="Typography"
                dot={isOverridden('text') || isOverridden('fontSize')}
                defaultOpen
                action={
                  <button
                    type="button"
                    onClick={() => {
                      addTextStyle({
                        name: first.name,
                        fontFamily: first.fontFamily,
                        fontSize: first.fontSize,
                        fontWeight: first.fontWeight,
                        lineHeight: first.lineHeight,
                        letterSpacing: first.letterSpacing
                      });
                      toast({ tone: 'success', message: 'Saved text style' });
                    }}
                    className="text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
                    title="Save as Text Style"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                }
              >
                <textarea
                  rows={2}
                  value={first.text}
                  onChange={(e) => patchAll({ text: e.target.value })}
                  className="dl-r-sm dl-t-xs w-full bg-[var(--dl-bg-input)] px-2 py-1.5 text-[var(--dl-text)] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <ScrubField label="Size" overridden={isOverridden('fontSize')} value={first.fontSize} min={8} max={180} onChange={(v) => patchAll({ fontSize: Math.max(8, v) })} />
                  <select
                    value={first.fontWeight}
                    onChange={(e) => patchAll({ fontWeight: Number(e.target.value) })}
                    className="dl-r-sm dl-t-xs h-7 bg-[var(--dl-bg-input)] px-2 text-[var(--dl-text)]"
                  >
                    <option value={400}>Regular</option>
                    <option value={500}>Medium</option>
                    <option value={600}>Semibold</option>
                    <option value={700}>Bold</option>
                  </select>
                  <ScrubField label="LH" value={first.lineHeight} step={0.05} min={0.8} max={4} onChange={(v) => patchAll({ lineHeight: Math.max(0.8, Math.round(v * 100) / 100) })} />
                  <ScrubField label="LS" value={first.letterSpacing} step={0.1} onChange={(v) => patchAll({ letterSpacing: Math.round(v * 10) / 10 })} />
                </div>
                <div className="flex gap-1">
                  {(['left', 'center', 'right'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => patchAll({ textAlign: a })}
                      className={`dl-r-sm flex h-7 flex-1 items-center justify-center ${
                        first.textAlign === a ? 'bg-[var(--dl-accent)] text-[var(--dl-accent-text)]' : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
                      }`}
                    >
                      {a === 'left' ? <AlignLeft className="h-3.5 w-3.5" strokeWidth={1.75} /> : a === 'center' ? <AlignCenter className="h-3.5 w-3.5" strokeWidth={1.75} /> : <AlignRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    </button>
                  ))}
                </div>
              </InspectorSection>
            )}

            {/* Interactions */}
            <InspectorSection
              title={`Interactions (${first.interactions?.length ?? 0})`}
              defaultOpen={(first.interactions?.length ?? 0) > 0}
              action={
                <button type="button" onClick={() => setRightTab('prototype')} className="dl-t-xs text-[var(--dl-accent)] hover:underline">
                  {(first.interactions?.length ?? 0) > 0 ? 'Edit' : '+ Add'}
                </button>
              }
            >
              {(first.interactions?.length ?? 0) === 0 ? (
                <div className="dl-t-xs text-[var(--dl-text-muted)]">Add click, hover, or delay triggers in Proto.</div>
              ) : (
                <div className="space-y-1">
                  {first.interactions?.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => setRightTab('prototype')}
                      className="dl-r-sm dl-t-xs flex h-7 w-full items-center justify-between bg-[var(--dl-bg-surface)] px-2 text-left text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
                    >
                      <span className="capitalize">{it.trigger}</span>
                      <span className="text-[var(--dl-text-muted)]">{it.action.kind}</span>
                    </button>
                  ))}
                </div>
              )}
            </InspectorSection>

            {/* Component */}
            {selectedNodes.length === 1 && (
              <InspectorSection title="Component" defaultOpen={first.type === 'instance' || first.type === 'component'}>
                {first.type === 'instance' ? (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => resetInstanceOverrides(first.id)} className="dl-r-sm dl-t-xs flex h-7 flex-1 items-center justify-center gap-1 bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]">
                      <RotateCcw className="h-3 w-3" strokeWidth={1.75} /> Reset
                    </button>
                    <button type="button" onClick={() => detachInstance(first.id)} className="dl-r-sm dl-t-xs flex h-7 flex-1 items-center justify-center gap-1 bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]">
                      <Unlink className="h-3 w-3" strokeWidth={1.75} /> Detach
                    </button>
                  </div>
                ) : first.type === 'component' ? (
                  <div className="dl-t-xs text-[var(--dl-text-secondary)]">
                    Main component • {first.componentMeta?.variantProps?.State ?? 'Default'}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={createComponentFromSelected}
                    className="dl-r dl-t-xs flex h-7 w-full items-center justify-center gap-1.5 bg-[var(--dl-bg-input)] font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
                  >
                    <Component className="h-3.5 w-3.5 text-purple-400" strokeWidth={1.75} />
                    Create component
                  </button>
                )}
              </InspectorSection>
            )}

            {/* Export */}
            <InspectorSection title="Export" defaultOpen={false}>
              <div className="grid grid-cols-3 gap-1">
                {([1, 2, 3] as const).map((scale) => (
                  <button key={scale} type="button" onClick={() => onExportNode(first.id, scale, 'png')} className="dl-r dl-t-xs h-7 bg-[var(--dl-bg-input)] font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]">
                    PNG {scale}x
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button type="button" onClick={() => onExportNode(first.id, 1, 'svg')} className="dl-r dl-t-xs h-7 bg-[var(--dl-bg-input)] font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]">
                  SVG
                </button>
                <button type="button" onClick={() => onExportNode(first.id, 1, 'pdf')} className="dl-r dl-t-xs h-7 bg-[var(--dl-bg-input)] font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]">
                  PDF
                </button>
              </div>
            </InspectorSection>
          </div>
        )}
      </div>
    </aside>
  );
}

function InspectorSection({
  title,
  dot,
  defaultOpen = true,
  action,
  children
}: {
  title: string;
  dot?: boolean;
  defaultOpen?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="px-3 py-2">
      <div className="flex h-7 items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="dl-t-xs flex min-w-0 flex-1 items-center gap-1 text-left font-medium uppercase tracking-wider text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
        >
          {open ? (
            <ChevronDown className="h-3 w-3 shrink-0" strokeWidth={1.75} />
          ) : (
            <ChevronRight className="h-3 w-3 shrink-0" strokeWidth={1.75} />
          )}
          <span className="truncate">{title}</span>
          {dot && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />}
        </button>
        {action}
      </div>
      {open && <div className="space-y-1.5 pb-1 pt-1">{children}</div>}
    </section>
  );
}

/**
 * Compact scrubbable number field: drag horizontally on the label (Shift = 10x, Alt = 0.1x).
 */
function ScrubField({
  label,
  value,
  step = 1,
  min,
  max,
  overridden,
  compact,
  onChange
}: {
  label: string;
  value: number | string;
  step?: number;
  min?: number;
  max?: number;
  overridden?: boolean;
  compact?: boolean;
  onChange: (num: number) => void;
}) {
  const handleScrubStart = (e: React.MouseEvent) => {
    const startVal = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(startVal)) return;
    e.preventDefault();
    const startX = e.clientX;
    const onMove = (ev: MouseEvent) => {
      const mult = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
      const raw = startVal + (ev.clientX - startX) * step * mult;
      const rounded = step < 1 ? Math.round(raw * 100) / 100 : Math.round(raw);
      const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, rounded));
      onChange(clamped);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'ew-resize';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <label
      className={`dl-r-sm flex h-7 items-center gap-1.5 bg-[var(--dl-bg-input)] px-2 ${
        compact ? 'w-14 shrink-0' : ''
      } ${overridden ? 'ring-1 ring-amber-500/50' : ''}`}
      title={overridden ? `${label} (overridden on this breakpoint) — drag label to scrub` : 'Drag label horizontally to scrub'}
    >
      <span
        onMouseDown={handleScrubStart}
        className="dl-t-xs shrink-0 cursor-ew-resize select-none whitespace-nowrap font-medium text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
      >
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) onChange(parsed);
        }}
        className="dl-t-xs w-full min-w-0 bg-transparent text-[var(--dl-text)] focus:outline-none"
      />
    </label>
  );
}
