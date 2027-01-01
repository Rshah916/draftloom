import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bug,
  Cloud,
  RotateCcw,
  Sparkles,
  X
} from 'lucide-react';
import { useEditorStore } from '@/store/editorStore';
import { useToastStore } from '@/store/toastStore';
import {
  DEVICE_PRESETS,
  type DevicePresetId,
  type PrototypeAction,
  type PrototypeInteraction,
  type PrototypeTransition
} from '@/types/prototype';
import type { DesignNode } from '@/types/editor';
import {
  applyVariableMutation,
  computeSmartAnimateNodes,
  evaluateCondition
} from '@/engine/smartAnimate';
import { resolveNodeFill, resolveNodeRadius, resolveNodeText } from '@/engine/svgExport';

interface RuntimeVariantOverride {
  fill?: string;
  text?: string;
  variantName?: string;
}

export function PrototypePlayer() {
  const nodesById = useEditorStore((s) => s.nodesById);
  const pages = useEditorStore((s) => s.pages);
  const activePageId = useEditorStore((s) => s.activePageId);
  const variables = useEditorStore((s) => s.variables);
  const modes = useEditorStore((s) => s.modes);
  const flowStartFrameId = useEditorStore((s) => s.flowStartFrameId);
  const devicePreset = useEditorStore((s) => s.devicePreset);
  const setDevicePreset = useEditorStore((s) => s.setDevicePreset);
  const setPresenting = useEditorStore((s) => s.setPresenting);
  const toast = useToastStore((s) => s.push);

  const activePage = pages.find((p) => p.id === activePageId);
  const activeModeId = activePage?.tokenModeId ?? modes[0]?.id ?? 'light';

  const frames = useMemo(
    () =>
      Object.values(nodesById).filter(
        (n) => n.pageId === activePageId && (n.type === 'frame' || n.type === 'component')
      ),
    [nodesById, activePageId]
  );

  const startId = useMemo(() => {
    if (flowStartFrameId && frames.some((f) => f.id === flowStartFrameId)) return flowStartFrameId;
    return frames[0]?.id ?? null;
  }, [flowStartFrameId, frames]);

  const [currentFrameId, setCurrentFrameId] = useState<string | null>(startId);
  const [history, setHistory] = useState<string[]>([]);
  const [overlayFrameId, setOverlayFrameId] = useState<string | null>(null);
  const [runtimeVars, setRuntimeVars] = useState<Record<string, string | number | boolean>>({});
  const [variantOverrides, setVariantOverrides] = useState<Record<string, RuntimeVariantOverride>>({});
  const [showHotspots, setShowHotspots] = useState(false);
  const [flashHotspots, setFlashHotspots] = useState(false);
  const [showDebugger, setShowDebugger] = useState(false);
  const [eventLog, setEventLog] = useState<string[]>([]);

  // Active Smart Animate / transition state
  const [transitionState, setTransitionState] = useState<{
    fromFrameId: string;
    toFrameId: string;
    transition: PrototypeTransition;
    progress: number;
  } | null>(null);
  const rafRef = useRef<number | null>(null);

  const initRuntimeVars = useCallback(() => {
    const map: Record<string, string | number | boolean> = {};
    for (const v of variables) {
      map[v.id] = v.valuesByMode[activeModeId] ?? '';
    }
    return map;
  }, [variables, activeModeId]);

  useEffect(() => {
    setRuntimeVars(initRuntimeVars());
    setCurrentFrameId(startId);
    setHistory([]);
    setOverlayFrameId(null);
    setVariantOverrides({});
    setEventLog(['Session started']);
  }, [startId, initRuntimeVars]);

  // Cancel RAF on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const logEvent = (msg: string) => {
    setEventLog((prev) => [`${new Date().toLocaleTimeString()} — ${msg}`, ...prev.slice(0, 29)]);
  };

  const runTransition = useCallback((fromId: string, toId: string, transition: PrototypeTransition) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (transition.type === 'instant' || fromId === toId) {
      setTransitionState(null);
      setCurrentFrameId(toId);
      return;
    }
    const startTs = performance.now();
    const duration = Math.max(50, transition.durationMs || 320);
    setTransitionState({ fromFrameId: fromId, toFrameId: toId, transition, progress: 0 });
    const step = (now: number) => {
      const p = Math.min(1, (now - startTs) / duration);
      setTransitionState({ fromFrameId: fromId, toFrameId: toId, transition, progress: p });
      if (p < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setTransitionState(null);
        setCurrentFrameId(toId);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  const executeAction = useCallback(
    (sourceNodeId: string, action: PrototypeAction) => {
      if (action.kind === 'navigate') {
        if (!action.targetFrameId || !nodesById[action.targetFrameId]) return;
        const fromId = currentFrameId ?? action.targetFrameId;
        setHistory((h) => [...h, fromId]);
        setOverlayFrameId(null);
        logEvent(`Navigate → ${nodesById[action.targetFrameId].name} (${action.transition.type})`);
        runTransition(fromId, action.targetFrameId, action.transition);
      } else if (action.kind === 'overlay') {
        if (!action.targetFrameId || !nodesById[action.targetFrameId]) return;
        setOverlayFrameId(action.targetFrameId);
        logEvent(`Open overlay → ${nodesById[action.targetFrameId].name}`);
      } else if (action.kind === 'close_overlay') {
        setOverlayFrameId(null);
        logEvent('Close overlay');
      } else if (action.kind === 'back') {
        setHistory((prev) => {
          if (prev.length === 0) return prev;
          const target = prev[prev.length - 1];
          if (currentFrameId) {
            runTransition(currentFrameId, target, action.transition);
          } else {
            setCurrentFrameId(target);
          }
          logEvent(`Back → ${nodesById[target]?.name ?? 'frame'}`);
          return prev.slice(0, -1);
        });
      } else if (action.kind === 'set_variable') {
        const vDef = variables.find((v) => v.id === action.mutation.variableId);
        setRuntimeVars((prev) => {
          const nextVal = applyVariableMutation(prev[action.mutation.variableId], action.mutation);
          logEvent(`Var ${vDef?.name ?? action.mutation.variableId} = ${String(nextVal)}`);
          return { ...prev, [action.mutation.variableId]: nextVal };
        });
      } else if (action.kind === 'swap_variant') {
        const targetId = action.targetNodeId || sourceNodeId;
        setVariantOverrides((prev) => ({
          ...prev,
          [targetId]: {
            fill: action.fillOverride,
            text: action.textOverride,
            variantName: action.variantName
          }
        }));
        logEvent(`Swap variant → ${action.variantName}`);
      } else if (action.kind === 'conditional') {
        const actual = runtimeVars[action.variableId];
        const passed = evaluateCondition(actual, action.op, action.compareValue);
        const targetId = passed ? action.thenTargetFrameId : action.elseTargetFrameId;
        logEvent(`If (${String(actual)} ${action.op} ${String(action.compareValue)}) → ${passed ? 'THEN' : 'ELSE'}`);
        if (targetId && nodesById[targetId] && currentFrameId) {
          setHistory((h) => [...h, currentFrameId]);
          runTransition(currentFrameId, targetId, action.transition);
        }
      }
    },
    [currentFrameId, nodesById, runtimeVars, runTransition, variables]
  );

  // Fire `delay` triggers on current frame
  useEffect(() => {
    if (!currentFrameId || transitionState) return;
    const frame = nodesById[currentFrameId];
    if (!frame) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const checkDelay = (node: DesignNode) => {
      for (const inter of node.interactions ?? []) {
        if (inter.trigger === 'delay') {
          const t = setTimeout(() => executeAction(node.id, inter.action), inter.delayMs ?? 1200);
          timers.push(t);
        }
      }
      for (const cid of node.childrenIds) {
        if (nodesById[cid]) checkDelay(nodesById[cid]);
      }
    };
    checkDelay(frame);
    return () => timers.forEach(clearTimeout);
  }, [currentFrameId, nodesById, executeAction, transitionState]);

  // Keyboard shortcuts: Esc exit, R restart, H toggle hotspots
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresenting(false);
      else if (e.key.toLowerCase() === 'r') {
        setRuntimeVars(initRuntimeVars());
        setCurrentFrameId(startId);
        setHistory([]);
        setOverlayFrameId(null);
        setVariantOverrides({});
        logEvent('Restarted flow');
      } else if (e.key.toLowerCase() === 'h') {
        setShowHotspots((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initRuntimeVars, setPresenting, startId]);

  const currentFrame = currentFrameId ? nodesById[currentFrameId] : null;
  const preset = DEVICE_PRESETS.find((p) => p.id === devicePreset) ?? DEVICE_PRESETS[0];

  const getDynamicValue = (node: DesignNode) => {
    const vOv = variantOverrides[node.id];
    const fill =
      vOv?.fill ??
      (node.tokenBindings.fill && runtimeVars[node.tokenBindings.fill] !== undefined
        ? String(runtimeVars[node.tokenBindings.fill])
        : resolveNodeFill(node, variables, activeModeId));
    const text =
      vOv?.text ??
      (node.tokenBindings.text && runtimeVars[node.tokenBindings.text] !== undefined
        ? String(runtimeVars[node.tokenBindings.text])
        : resolveNodeText(node, variables, activeModeId));
    const visible =
      node.tokenBindings.visible && runtimeVars[node.tokenBindings.visible] !== undefined
        ? Boolean(runtimeVars[node.tokenBindings.visible])
        : node.visible;
    const radius = resolveNodeRadius(node, variables, activeModeId);
    return { fill, text, visible, radius };
  };

  const renderDomNode = (
    node: DesignNode,
    override?: { x: number; y: number; width: number; height: number; opacity: number; fill: string; cornerRadius: number; rotation: number; fontSize: number }
  ): React.ReactNode => {
    const dyn = getDynamicValue(node);
    if (!dyn.visible) return null;
    const interactions: PrototypeInteraction[] = node.interactions ?? [];
    const clickable = interactions.some((i) => i.trigger === 'click');
    const hoverable = interactions.some((i) => i.trigger === 'hover');

    const x = override?.x ?? node.x;
    const y = override?.y ?? node.y;
    const w = override?.width ?? node.width;
    const h = override?.height ?? node.height;
    const opacity = override?.opacity ?? node.opacity;
    const fill = override?.fill ?? dyn.fill;
    const radius = override?.cornerRadius ?? dyn.radius;
    const rotation = override?.rotation ?? node.rotation;
    const fontSize = override?.fontSize ?? node.fontSize;

    const style: React.CSSProperties = {
      position: 'absolute',
      left: x,
      top: y,
      width: w,
      height: h,
      opacity,
      transform: rotation ? `rotate(${rotation}deg)` : undefined,
      cursor: clickable ? 'pointer' : undefined,
      outline:
        (showHotspots || flashHotspots) && (clickable || hoverable)
          ? '2px solid rgba(59,130,246,0.85)'
          : undefined,
      backgroundColor: node.type === 'text' || node.type === 'image' || node.type === 'group' ? undefined : fill,
      borderRadius: node.type === 'ellipse' ? '9999px' : `${radius}px`,
      border:
        node.stroke && node.stroke !== 'transparent' && node.strokeWidth > 0
          ? `${node.strokeWidth}px solid ${node.stroke}`
          : undefined,
      overflow: node.clipContent ? 'hidden' : undefined
    };

    const handleClick = (e: React.MouseEvent) => {
      if (!clickable) return;
      e.stopPropagation();
      for (const inter of interactions) {
        if (inter.trigger === 'click') executeAction(node.id, inter.action);
      }
    };

    const handleEnter = () => {
      if (!hoverable) return;
      for (const inter of interactions) {
        if (inter.trigger === 'hover') executeAction(node.id, inter.action);
      }
    };

    if (node.type === 'text') {
      return (
        <div
          key={node.id}
          onClick={handleClick}
          onMouseEnter={handleEnter}
          style={{
            ...style,
            color: fill,
            fontFamily: node.fontFamily,
            fontSize,
            fontWeight: node.fontWeight,
            lineHeight: node.lineHeight,
            textAlign: node.textAlign,
            whiteSpace: 'pre-wrap'
          }}
        >
          {dyn.text}
        </div>
      );
    }

    if (node.type === 'image' && node.imageSrc) {
      return (
        <img
          key={node.id}
          src={node.imageSrc}
          alt={node.name}
          onClick={handleClick}
          onMouseEnter={handleEnter}
          style={{ ...style, objectFit: 'cover' }}
          draggable={false}
        />
      );
    }

    return (
      <div key={node.id} onClick={handleClick} onMouseEnter={handleEnter} style={style}>
        {node.childrenIds
          .map((cid) => nodesById[cid])
          .filter((c): c is DesignNode => Boolean(c))
          .map((child) => renderDomNode(child))}
      </div>
    );
  };

  // Compute active viewport content (Smart Animate / Slide / Fade / Static)
  const renderFrameViewport = (frame: DesignNode) => {
    const fw = frame.width;
    const fh = frame.height;
    const frameBg = getDynamicValue(frame).fill || '#FFFFFF';

    if (transitionState) {
      const fromF = nodesById[transitionState.fromFrameId];
      const toF = nodesById[transitionState.toFrameId];
      const p = transitionState.progress;
      const tType = transitionState.transition.type;

      if (fromF && toF && tType === 'smart-animate') {
        const fromKids = fromF.childrenIds.map((id) => nodesById[id]).filter(Boolean);
        const toKids = toF.childrenIds.map((id) => nodesById[id]).filter(Boolean);
        const interpolated = computeSmartAnimateNodes(
          fromKids,
          toKids,
          p,
          transitionState.transition.easing
        );
        return (
          <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: frameBg }}>
            {interpolated.map((item) => (
              <div key={item.key}>{renderDomNode(item.node, item)}</div>
            ))}
          </div>
        );
      }

      if (fromF && toF && tType === 'fade') {
        return (
          <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: frameBg }}>
            <div className="absolute inset-0" style={{ opacity: 1 - p }}>
              {fromF.childrenIds.map((id) => nodesById[id] && renderDomNode(nodesById[id]))}
            </div>
            <div className="absolute inset-0" style={{ opacity: p }}>
              {toF.childrenIds.map((id) => nodesById[id] && renderDomNode(nodesById[id]))}
            </div>
          </div>
        );
      }

      if (fromF && toF && tType.startsWith('slide-')) {
        const dx = tType === 'slide-left' ? -100 : tType === 'slide-right' ? 100 : 0;
        const dy = tType === 'slide-up' ? -100 : tType === 'slide-down' ? 100 : 0;
        return (
          <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: frameBg }}>
            <div
              className="absolute inset-0"
              style={{ transform: `translate(${dx * p}%, ${dy * p}%)` }}
            >
              {fromF.childrenIds.map((id) => nodesById[id] && renderDomNode(nodesById[id]))}
            </div>
            <div
              className="absolute inset-0"
              style={{ transform: `translate(${-dx * (1 - p)}%, ${-dy * (1 - p)}%)` }}
            >
              {toF.childrenIds.map((id) => nodesById[id] && renderDomNode(nodesById[id]))}
            </div>
          </div>
        );
      }
    }

    return (
      <div
        className="relative overflow-hidden"
        style={{ width: fw, height: fh, backgroundColor: frameBg }}
        onClick={() => {
          setFlashHotspots(true);
          setTimeout(() => setFlashHotspots(false), 600);
        }}
      >
        {frame.childrenIds.map((cid) => nodesById[cid] && renderDomNode(nodesById[cid]))}
      </div>
    );
  };

  // Scale device cleanly inside the window
  const bezelW = preset.id === 'fit' ? currentFrame?.width ?? 800 : preset.width;
  const bezelH = preset.id === 'fit' ? currentFrame?.height ?? 600 : preset.height;
  const maxAvailW = typeof window !== 'undefined' ? window.innerWidth - (showDebugger ? 380 : 120) : 960;
  const maxAvailH = typeof window !== 'undefined' ? window.innerHeight - 130 : 720;
  const fitScale = Math.min(1, maxAvailW / (bezelW + preset.bezelPadding * 2), maxAvailH / (bezelH + preset.bezelPadding * 2));

  return (
    <div className="fixed inset-0 z-[95] flex flex-col bg-[#0b0d12] text-slate-100">
      {/* Minimal Presentation Top Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-[#12151c] px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={() => executeAction('', { kind: 'back', transition: { type: 'fade', durationMs: 200, easing: 'ease-out' } })}
            className="dl-r flex h-8 w-8 items-center justify-center hover:bg-white/10 disabled:opacity-35"
            title="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRuntimeVars(initRuntimeVars());
              setCurrentFrameId(startId);
              setHistory([]);
              setOverlayFrameId(null);
              setVariantOverrides({});
              logEvent('Restarted flow');
            }}
            className="dl-r dl-t-xs flex h-8 items-center gap-1.5 px-2.5 hover:bg-white/10"
            title="Restart flow (R)"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restart
          </button>
          <span className="dl-t-sm ml-2 font-medium text-white/90">
            {currentFrame?.name ?? 'Prototype'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={devicePreset}
            onChange={(e) => setDevicePreset(e.target.value as DevicePresetId)}
            className="dl-r dl-t-xs bg-white/10 px-2.5 py-1.5 text-white focus:outline-none"
          >
            {DEVICE_PRESETS.map((p) => (
              <option key={p.id} value={p.id} className="bg-slate-900">
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            className={`dl-r dl-t-xs flex h-8 items-center gap-1.5 px-2.5 ${showHotspots ? 'bg-blue-600 text-white' : 'hover:bg-white/10'}`}
            title="Toggle hotspots (H)"
          >
            <Sparkles className="h-3.5 w-3.5" /> Hotspots
          </button>

          <button
            type="button"
            onClick={() => setShowDebugger((v) => !v)}
            className={`dl-r dl-t-xs flex h-8 items-center gap-1.5 px-2.5 ${showDebugger ? 'bg-blue-600 text-white' : 'hover:bg-white/10'}`}
            title="Variable debugger"
          >
            <Bug className="h-3.5 w-3.5" /> Vars
          </button>

          <button
            type="button"
            onClick={() =>
              toast({
                tone: 'info',
                message: 'Share links require optional cloud upload (Supabase free tier — Phase 7).'
              })
            }
            className="dl-r dl-t-xs flex h-8 items-center gap-1.5 bg-white/10 px-2.5 hover:bg-white/15"
            title="Requires cloud upload (Phase 7)"
          >
            <Cloud className="h-3.5 w-3.5" /> Share
          </button>

          <button
            type="button"
            onClick={() => setPresenting(false)}
            className="dl-r flex h-8 w-8 items-center justify-center hover:bg-white/10"
            title="Exit presentation (Esc)"
            aria-label="Exit presentation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stage + Optional Variable Debugger */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex flex-1 items-center justify-center overflow-hidden p-6">
          {!currentFrame ? (
            <div className="dl-t-sm text-white/70">Add at least one Frame to present this prototype.</div>
          ) : (
            <div
              style={{
                transform: `scale(${Math.max(0.25, fitScale)})`,
                transformOrigin: 'center center',
                padding: preset.bezelPadding,
                borderRadius: preset.bezelRadius,
                backgroundColor: preset.id === 'fit' ? 'transparent' : '#1b1f29',
                boxShadow:
                  preset.id === 'fit'
                    ? '0 24px 60px rgba(0,0,0,0.45)'
                    : '0 0 0 2px rgba(255,255,255,0.12), 0 32px 80px rgba(0,0,0,0.6)'
              }}
            >
              <div
                className="relative overflow-hidden"
                style={{
                  width: bezelW,
                  height: bezelH,
                  borderRadius: preset.id === 'fit' ? 8 : Math.max(8, preset.bezelRadius - 12)
                }}
              >
                {renderFrameViewport(currentFrame)}

                {/* Modal Overlay Frame */}
                {overlayFrameId && nodesById[overlayFrameId] && (
                  <div
                    className="absolute inset-0 flex items-center justify-center bg-black/45"
                    onClick={() => setOverlayFrameId(null)}
                  >
                    <div
                      className="overflow-hidden rounded-xl shadow-2xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {renderFrameViewport(nodesById[overlayFrameId])}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {showDebugger && (
          <aside className="w-72 shrink-0 overflow-y-auto border-l border-white/10 bg-[#12151c] p-4 space-y-4">
            <div>
              <div className="dl-t-xs mb-2 font-semibold uppercase tracking-wide text-slate-400">
                Prototype variables
              </div>
              {variables.length === 0 ? (
                <div className="dl-t-xs text-slate-500">No variables defined in this file yet.</div>
              ) : (
                <div className="space-y-1.5">
                  {variables.map((v) => (
                    <div key={v.id} className="dl-r-sm dl-t-xs flex items-center justify-between bg-white/5 px-2.5 py-1.5">
                      <span className="truncate text-slate-200">{v.name}</span>
                      <span className="font-mono text-blue-300">
                        {String(runtimeVars[v.id] ?? '')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="dl-t-xs mb-2 font-semibold uppercase tracking-wide text-slate-400">
                Action log
              </div>
              <div className="space-y-1 font-mono text-[11px] text-slate-400">
                {eventLog.map((line, i) => (
                  <div key={i} className="truncate">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
