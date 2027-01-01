import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  ShieldCheck,
  Type
} from 'lucide-react';
import {
  COLOR_BLINDNESS_MODES,
  computeFocusOrder,
  countTextOverflowWarnings,
  evaluateContrastPair,
  resolveNodeBackgroundHex,
  runAccessibilityAudit,
  simulateColorBlindnessHex
} from '@/engine/accessibility';
import { useEditorStore } from '@/store/editorStore';

export function AccessibilityPanel() {
  const nodesById = useEditorStore((s) => s.nodesById);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const setSelectedIds = useEditorStore((s) => s.setSelectedIds);
  const pages = useEditorStore((s) => s.pages);
  const activePageId = useEditorStore((s) => s.activePageId);
  const updateNodes = useEditorStore((s) => s.updateNodes);

  const colorBlindnessMode = useEditorStore((s) => s.colorBlindnessMode);
  const setColorBlindnessMode = useEditorStore((s) => s.setColorBlindnessMode);
  const textScalePreview = useEditorStore((s) => s.textScalePreview);
  const setTextScalePreview = useEditorStore((s) => s.setTextScalePreview);
  const showFocusOrder = useEditorStore((s) => s.showFocusOrder);
  const setShowFocusOrder = useEditorStore((s) => s.setShowFocusOrder);
  const customFocusOrder = useEditorStore((s) => s.customFocusOrder);
  const setCustomFocusOrder = useEditorStore((s) => s.setCustomFocusOrder);

  const activePage = pages.find((p) => p.id === activePageId);
  const selectedNode = selectedIds.length === 1 ? nodesById[selectedIds[0]] : null;

  const [fgHex, setFgHex] = useState('#1D1D1F');
  const [bgHex, setBgHex] = useState('#FFFFFF');
  const [auditRun, setAuditRun] = useState(true);

  useEffect(() => {
    if (!selectedNode) return;
    if (/^#[0-9a-f]{6}$/i.test(selectedNode.fill)) {
      setFgHex(selectedNode.fill.toUpperCase());
    }
    setBgHex(resolveNodeBackgroundHex(selectedNode, nodesById, '#FFFFFF').toUpperCase());
  }, [selectedNode, nodesById]);

  const evalResult = useMemo(
    () =>
      /^#[0-9a-f]{6}$/i.test(fgHex) && /^#[0-9a-f]{6}$/i.test(bgHex)
        ? evaluateContrastPair(fgHex, bgHex)
        : null,
    [fgHex, bgHex]
  );

  const issues = useMemo(
    () =>
      auditRun && activePageId
        ? runAccessibilityAudit(nodesById, activePageId, activePage?.backgroundColor ?? '#FFFFFF')
        : [],
    [auditRun, activePageId, nodesById, activePage?.backgroundColor]
  );

  const overflowIds = useMemo(
    () => (activePageId ? countTextOverflowWarnings(nodesById, activePageId, textScalePreview) : []),
    [activePageId, nodesById, textScalePreview]
  );

  const focusItems = useMemo(
    () => (activePageId ? computeFocusOrder(nodesById, activePageId, customFocusOrder) : []),
    [activePageId, nodesById, customFocusOrder]
  );

  const moveFocus = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= focusItems.length) return;
    const ids = focusItems.map((it) => it.nodeId);
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    setCustomFocusOrder(ids);
  };

  const simFg = simulateColorBlindnessHex(fgHex, colorBlindnessMode);
  const simBg = simulateColorBlindnessHex(bgHex, colorBlindnessMode);

  return (
    <div className="divide-y divide-[var(--dl-border)]">
      {/* 1. Contrast Checker */}
      <section className="space-y-2 p-3">
        <div className="flex items-center justify-between">
          <span className="dl-t-xs font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
            Contrast Checker
          </span>
          <button
            type="button"
            onClick={() => setAuditRun(true)}
            className="dl-t-xs flex items-center gap-1 text-[var(--dl-accent)] hover:underline"
          >
            <ShieldCheck className="h-3 w-3" strokeWidth={1.5} /> Scan
          </button>
        </div>

        {/* Live swatch preview */}
        <div
          className="dl-r flex h-12 items-center justify-between border border-[var(--dl-border)] px-3"
          style={{ backgroundColor: simBg, color: simFg }}
        >
          <span className="dl-t-base font-medium">Aa Sample</span>
          {evalResult && (
            <span className="dl-t-sm font-mono font-medium">
              {evalResult.ratio.toFixed(2)}:1
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <label className="dl-r-sm flex h-7 items-center gap-1.5 bg-[var(--dl-bg-input)] px-1.5">
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(fgHex) ? fgHex : '#1D1D1F'}
              onChange={(e) => setFgHex(e.target.value.toUpperCase())}
              className="h-4 w-4 shrink-0 cursor-pointer border-0 bg-transparent p-0"
              aria-label="Foreground color"
            />
            <input
              value={fgHex}
              onChange={(e) => setFgHex(e.target.value.toUpperCase())}
              className="dl-t-xs w-full min-w-0 bg-transparent font-mono text-[var(--dl-text)] focus:outline-none"
              aria-label="Foreground hex"
            />
          </label>
          <label className="dl-r-sm flex h-7 items-center gap-1.5 bg-[var(--dl-bg-input)] px-1.5">
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(bgHex) ? bgHex : '#FFFFFF'}
              onChange={(e) => setBgHex(e.target.value.toUpperCase())}
              className="h-4 w-4 shrink-0 cursor-pointer border-0 bg-transparent p-0"
              aria-label="Background color"
            />
            <input
              value={bgHex}
              onChange={(e) => setBgHex(e.target.value.toUpperCase())}
              className="dl-t-xs w-full min-w-0 bg-transparent font-mono text-[var(--dl-text)] focus:outline-none"
              aria-label="Background hex"
            />
          </label>
        </div>

        {evalResult && (
          <div className="grid grid-cols-4 gap-1">
            {[
              { label: 'AA', pass: evalResult.aaNormal },
              { label: 'AA Lg', pass: evalResult.aaLarge },
              { label: 'AAA', pass: evalResult.aaaNormal },
              { label: 'AAA Lg', pass: evalResult.aaaLarge }
            ].map((b) => (
              <div
                key={b.label}
                className={`dl-r-sm dl-t-xs flex h-6 items-center justify-center font-medium ${
                  b.pass
                    ? 'bg-emerald-500/12 text-[var(--dl-success)]'
                    : 'bg-[var(--dl-danger-soft)] text-[var(--dl-danger)]'
                }`}
              >
                {b.label}
              </div>
            ))}
          </div>
        )}

        {/* Page Audit Issues */}
        <div className="space-y-1 pt-1">
          {issues.length === 0 ? (
            <div className="dl-r-sm dl-t-xs flex items-center gap-1.5 bg-emerald-500/10 px-2 py-1.5 text-[var(--dl-success)]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              All visible layers pass AA &amp; 44px checks.
            </div>
          ) : (
            <div className="max-h-36 space-y-1 overflow-y-auto">
              {issues.map((iss) => (
                <div
                  key={iss.id}
                  onClick={() => setSelectedIds([iss.nodeId])}
                  className="dl-r-sm dl-t-xs cursor-pointer space-y-1 bg-[var(--dl-bg-input)] p-2 hover:bg-[var(--dl-bg-hover)]"
                >
                  <div className="flex items-center gap-1.5 font-medium text-[var(--dl-warn)]">
                    <AlertTriangle className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{iss.nodeName}</span>
                  </div>
                  <div className="text-[var(--dl-text-secondary)]">{iss.message}</div>
                  {iss.suggestedFix && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateNodes([{ id: iss.nodeId, patch: { fill: iss.suggestedFix } }], false);
                      }}
                      className="text-[var(--dl-accent)] hover:underline"
                    >
                      Apply fix ({iss.suggestedFix})
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. Color Blindness Preview */}
      <section className="space-y-2 p-3">
        <div className="flex items-center justify-between">
          <span className="dl-t-xs flex items-center gap-1 font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
            <Eye className="h-3 w-3" strokeWidth={1.5} /> Color Blindness
          </span>
          {colorBlindnessMode !== 'normal' && (
            <button
              type="button"
              onClick={() => setColorBlindnessMode('normal')}
              className="dl-t-xs text-[var(--dl-accent)] hover:underline"
            >
              Reset
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-1">
          {COLOR_BLINDNESS_MODES.map((m) => {
            const active = colorBlindnessMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setColorBlindnessMode(m.id)}
                className={`dl-r-sm dl-t-xs flex h-7 items-center justify-between px-2.5 text-left ${
                  active
                    ? 'bg-[var(--dl-accent-soft)] font-medium text-[var(--dl-accent)]'
                    : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
                }`}
                title={m.description}
              >
                <span>{m.label}</span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-[var(--dl-accent)]" />}
              </button>
            );
          })}
        </div>
        <p className="dl-t-xs text-[var(--dl-text-muted)]">
          Live offline canvas filter — never changes your saved colors.
        </p>
      </section>

      {/* 3. Text Scaling Preview */}
      <section className="space-y-2 p-3">
        <div className="flex items-center justify-between">
          <span className="dl-t-xs flex items-center gap-1 font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
            <Type className="h-3 w-3" strokeWidth={1.5} /> Text Scaling
          </span>
          <span className="dl-t-xs font-mono text-[var(--dl-text-secondary)]">
            {Math.round(textScalePreview * 100)}%
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {([1, 1.25, 1.5, 2] as const).map((scale) => (
            <button
              key={scale}
              type="button"
              onClick={() => setTextScalePreview(scale)}
              className={`dl-r-sm dl-t-xs h-7 font-medium ${
                textScalePreview === scale
                  ? 'bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]'
                  : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
              }`}
            >
              {Math.round(scale * 100)}%
            </button>
          ))}
        </div>
        {textScalePreview > 1 && (
          <div
            className={`dl-r-sm dl-t-xs px-2 py-1.5 ${
              overflowIds.length > 0
                ? 'bg-[var(--dl-danger-soft)] text-[var(--dl-danger)]'
                : 'bg-emerald-500/10 text-[var(--dl-success)]'
            }`}
          >
            {overflowIds.length > 0
              ? `${overflowIds.length} text layer(s) may clip/overflow at ${Math.round(textScalePreview * 100)}%`
              : `No text clipping detected at ${Math.round(textScalePreview * 100)}%`}
          </div>
        )}
      </section>

      {/* 4. Focus Order */}
      <section className="space-y-2 p-3">
        <div className="flex items-center justify-between">
          <span className="dl-t-xs font-medium uppercase tracking-wider text-[var(--dl-text-muted)]">
            Focus Order ({focusItems.length})
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={showFocusOrder}
            onClick={() => setShowFocusOrder(!showFocusOrder)}
            className={`relative h-5 w-9 rounded-full transition-colors ${
              showFocusOrder ? 'bg-[var(--dl-accent)]' : 'bg-[var(--dl-bg-input)]'
            }`}
            title="Toggle numbered focus order badges on canvas"
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                showFocusOrder ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        {focusItems.length === 0 ? (
          <div className="dl-t-xs text-[var(--dl-text-muted)]">
            Add buttons, links, interactions, or headings to inspect Tab focus order.
          </div>
        ) : (
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {focusItems.map((item, idx) => (
              <div
                key={item.nodeId}
                onClick={() => setSelectedIds([item.nodeId])}
                className={`dl-r-sm dl-t-xs flex h-7 cursor-pointer items-center gap-1.5 px-1.5 ${
                  selectedIds.includes(item.nodeId)
                    ? 'bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]'
                    : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
                }`}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--dl-accent)] text-[10px] font-medium text-[var(--dl-accent-text)]">
                  {item.order}
                </span>
                <span className="flex-1 truncate">{item.name}</span>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveFocus(idx, -1);
                  }}
                  className="p-0.5 opacity-60 hover:opacity-100 disabled:opacity-20"
                  title="Move earlier"
                >
                  <ArrowUp className="h-3 w-3" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  disabled={idx === focusItems.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveFocus(idx, 1);
                  }}
                  className="p-0.5 opacity-60 hover:opacity-100 disabled:opacity-20"
                  title="Move later"
                >
                  <ArrowDown className="h-3 w-3" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
