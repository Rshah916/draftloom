import { Play, Plus, Trash2, Zap } from 'lucide-react';
import { useEditorStore } from '@/store/editorStore';
import {
  DEFAULT_TRANSITION,
  DEVICE_PRESETS,
  type DevicePresetId,
  type PrototypeAction,
  type PrototypeConditionOp,
  type PrototypeEasing,
  type PrototypeInteraction,
  type PrototypeTransitionType,
  type PrototypeTriggerType,
  type VariableMutationOp
} from '@/types/prototype';

function makeInterId(): string {
  return `int_${Math.random().toString(36).slice(2, 10)}`;
}

export function PrototypeTab() {
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const nodesById = useEditorStore((s) => s.nodesById);
  const activePageId = useEditorStore((s) => s.activePageId);
  const variables = useEditorStore((s) => s.variables);
  const flowStartFrameId = useEditorStore((s) => s.flowStartFrameId);
  const devicePreset = useEditorStore((s) => s.devicePreset);

  const setFlowStartFrameId = useEditorStore((s) => s.setFlowStartFrameId);
  const setDevicePreset = useEditorStore((s) => s.setDevicePreset);
  const setPresenting = useEditorStore((s) => s.setPresenting);
  const addInteraction = useEditorStore((s) => s.addInteraction);
  const updateInteraction = useEditorStore((s) => s.updateInteraction);
  const removeInteraction = useEditorStore((s) => s.removeInteraction);

  const frames = Object.values(nodesById).filter(
    (n) => n.pageId === activePageId && (n.type === 'frame' || n.type === 'component')
  );
  const selected = selectedIds.length === 1 ? nodesById[selectedIds[0]] : null;
  const interactions = selected?.interactions ?? [];

  const handleAdd = () => {
    if (!selected) return;
    const otherFrame = frames.find((f) => f.id !== selected.id && f.id !== selected.parentId) ?? frames[0];
    const newInter: PrototypeInteraction = {
      id: makeInterId(),
      trigger: 'click',
      action: otherFrame
        ? { kind: 'navigate', targetFrameId: otherFrame.id, transition: { ...DEFAULT_TRANSITION } }
        : { kind: 'back', transition: { ...DEFAULT_TRANSITION } }
    };
    addInteraction(selected.id, newInter);
  };

  const replaceActionKind = (inter: PrototypeInteraction, kind: PrototypeAction['kind']) => {
    if (!selected) return;
    const otherFrame = frames.find((f) => f.id !== selected.id && f.id !== selected.parentId) ?? frames[0];
    const firstVar = variables[0]?.id ?? '';
    let action: PrototypeAction;
    switch (kind) {
      case 'overlay':
        action = { kind: 'overlay', targetFrameId: otherFrame?.id ?? '', transition: { ...DEFAULT_TRANSITION, type: 'fade' }, backdropClose: true };
        break;
      case 'back':
        action = { kind: 'back', transition: { ...DEFAULT_TRANSITION } };
        break;
      case 'close_overlay':
        action = { kind: 'close_overlay' };
        break;
      case 'set_variable':
        action = { kind: 'set_variable', mutation: { variableId: firstVar, op: 'increment', value: 1 } };
        break;
      case 'swap_variant':
        action = { kind: 'swap_variant', targetNodeId: selected.id, variantName: 'Hover', fillOverride: '#1D4ED8' };
        break;
      case 'conditional':
        action = {
          kind: 'conditional',
          variableId: firstVar,
          op: 'gt',
          compareValue: 0,
          thenTargetFrameId: otherFrame?.id ?? '',
          elseTargetFrameId: '',
          transition: { ...DEFAULT_TRANSITION }
        };
        break;
      case 'navigate':
      default:
        action = { kind: 'navigate', targetFrameId: otherFrame?.id ?? '', transition: { ...DEFAULT_TRANSITION } };
    }
    updateInteraction(selected.id, inter.id, { ...inter, action });
  };

  return (
    <div className="space-y-4">
      {/* Present CTA & Device Preset */}
      <section className="space-y-2">
        <button
          type="button"
          disabled={frames.length === 0}
          onClick={() => {
            if (!flowStartFrameId && frames[0]) {
              setFlowStartFrameId(frames[0].id);
            }
            setPresenting(true);
          }}
          className="dl-r dl-t-xs flex h-9 w-full items-center justify-center gap-2 bg-[var(--dl-accent)] font-semibold text-[var(--dl-accent-text)] transition-colors hover:bg-[var(--dl-accent-hover)] disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Present prototype
        </button>

        <label className="block space-y-1">
          <span className="dl-t-xs text-[var(--dl-text-muted)]">Device frame</span>
          <select
            value={devicePreset}
            onChange={(e) => setDevicePreset(e.target.value as DevicePresetId)}
            className={selectCls}
          >
            {DEVICE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="dl-t-xs text-[var(--dl-text-muted)]">Flow starting frame</span>
          <select
            value={flowStartFrameId ?? ''}
            onChange={(e) => setFlowStartFrameId(e.target.value || null)}
            className={selectCls}
          >
            <option value="">First frame on page</option>
            {frames.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* Selected Node Interactions */}
      <section className="space-y-2 border-t border-[var(--dl-border)] pt-3">
        <div className="flex items-center justify-between">
          <span className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
            Interactions
          </span>
          {selected && (
            <button
              type="button"
              onClick={handleAdd}
              className="dl-r-sm dl-t-xs flex items-center gap-1 bg-[var(--dl-bg-input)] px-2 py-1 font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          )}
        </div>

        {!selected ? (
          <p className="dl-t-xs text-[var(--dl-text-muted)]">
            Select a button, frame, or component to link triggers, transitions, variables, or conditions.
          </p>
        ) : interactions.length === 0 ? (
          <p className="dl-t-xs text-[var(--dl-text-muted)]">
            No interactions on &ldquo;{selected.name}&rdquo; yet.
          </p>
        ) : (
          <div className="space-y-3">
            {interactions.map((inter) => (
              <div key={inter.id} className="dl-r space-y-2 bg-[var(--dl-bg-surface)] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[var(--dl-accent)]">
                    <Zap className="h-3 w-3" />
                    <select
                      value={inter.trigger}
                      onChange={(e) =>
                        updateInteraction(selected.id, inter.id, {
                          ...inter,
                          trigger: e.target.value as PrototypeTriggerType,
                          delayMs: e.target.value === 'delay' ? inter.delayMs ?? 1200 : inter.delayMs
                        })
                      }
                      className="dl-r-sm dl-t-xs bg-[var(--dl-bg-input)] px-1.5 py-0.5 text-[var(--dl-text)]"
                    >
                      <option value="click">On click</option>
                      <option value="hover">While hovering / enter</option>
                      <option value="delay">After delay</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeInteraction(selected.id, inter.id)}
                    className="text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]"
                    title="Remove interaction"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {inter.trigger === 'delay' && (
                  <label className="dl-t-xs flex items-center justify-between gap-2 text-[var(--dl-text-muted)]">
                    <span>Delay (ms)</span>
                    <input
                      type="number"
                      min={100}
                      max={15000}
                      step={100}
                      value={inter.delayMs ?? 1200}
                      onChange={(e) =>
                        updateInteraction(selected.id, inter.id, {
                          ...inter,
                          delayMs: Math.max(100, Number(e.target.value) || 1000)
                        })
                      }
                      className="dl-r-sm w-20 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)]"
                    />
                  </label>
                )}

                <select
                  value={inter.action.kind}
                  onChange={(e) => replaceActionKind(inter, e.target.value as PrototypeAction['kind'])}
                  className={selectCls}
                >
                  <option value="navigate">Navigate to frame</option>
                  <option value="overlay">Open overlay</option>
                  <option value="back">Back</option>
                  <option value="close_overlay">Close overlay</option>
                  <option value="set_variable">Set variable</option>
                  <option value="swap_variant">Swap interactive variant</option>
                  <option value="conditional">Conditional (if/else)</option>
                </select>

                {(inter.action.kind === 'navigate' || inter.action.kind === 'overlay') && (
                  <select
                    value={inter.action.targetFrameId}
                    onChange={(e) => {
                      if (inter.action.kind !== 'navigate' && inter.action.kind !== 'overlay') return;
                      updateInteraction(selected.id, inter.id, {
                        ...inter,
                        action: { ...inter.action, targetFrameId: e.target.value }
                      });
                    }}
                    className={selectCls}
                  >
                    <option value="">Choose target frame…</option>
                    {frames.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                )}

                {inter.action.kind === 'set_variable' && (
                  <div className="space-y-1.5">
                    <select
                      value={inter.action.mutation.variableId}
                      onChange={(e) => {
                        if (inter.action.kind !== 'set_variable') return;
                        updateInteraction(selected.id, inter.id, {
                          ...inter,
                          action: {
                            kind: 'set_variable',
                            mutation: { ...inter.action.mutation, variableId: e.target.value }
                          }
                        });
                      }}
                      className={selectCls}
                    >
                      <option value="">Select variable…</option>
                      {variables.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.collection}/{v.name} ({v.type})
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-1.5">
                      <select
                        value={inter.action.mutation.op}
                        onChange={(e) => {
                          if (inter.action.kind !== 'set_variable') return;
                          updateInteraction(selected.id, inter.id, {
                            ...inter,
                            action: {
                              kind: 'set_variable',
                              mutation: { ...inter.action.mutation, op: e.target.value as VariableMutationOp }
                            }
                          });
                        }}
                        className={`${selectCls} flex-1`}
                      >
                        <option value="set">Set =</option>
                        <option value="increment">Add +</option>
                        <option value="decrement">Sub −</option>
                        <option value="toggle">Toggle</option>
                      </select>
                      {inter.action.mutation.op !== 'toggle' && (
                        <input
                          value={String(inter.action.mutation.value ?? '')}
                          onChange={(e) => {
                            if (inter.action.kind !== 'set_variable') return;
                            const raw = e.target.value;
                            const parsed = raw === 'true' ? true : raw === 'false' ? false : raw;
                            updateInteraction(selected.id, inter.id, {
                              ...inter,
                              action: {
                                kind: 'set_variable',
                                mutation: { ...inter.action.mutation, value: parsed }
                              }
                            });
                          }}
                          placeholder="Value"
                          className="dl-r-sm dl-t-xs w-20 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)]"
                        />
                      )}
                    </div>
                  </div>
                )}

                {inter.action.kind === 'swap_variant' && (
                  <div className="space-y-1.5">
                    <input
                      value={inter.action.variantName}
                      onChange={(e) => {
                        if (inter.action.kind !== 'swap_variant') return;
                        updateInteraction(selected.id, inter.id, {
                          ...inter,
                          action: { ...inter.action, variantName: e.target.value }
                        });
                      }}
                      placeholder="Variant state (e.g. Pressed)"
                      className="dl-r-sm dl-t-xs w-full bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)]"
                    />
                    <div className="flex items-center gap-2">
                      <span className="dl-t-xs text-[var(--dl-text-muted)]">Fill</span>
                      <input
                        type="color"
                        value={inter.action.fillOverride ?? selected.fill}
                        onChange={(e) => {
                          if (inter.action.kind !== 'swap_variant') return;
                          updateInteraction(selected.id, inter.id, {
                            ...inter,
                            action: { ...inter.action, fillOverride: e.target.value }
                          });
                        }}
                        className="h-5 w-5 border-0 bg-transparent p-0"
                      />
                      <input
                        value={inter.action.textOverride ?? ''}
                        onChange={(e) => {
                          if (inter.action.kind !== 'swap_variant') return;
                          updateInteraction(selected.id, inter.id, {
                            ...inter,
                            action: { ...inter.action, textOverride: e.target.value }
                          });
                        }}
                        placeholder="Optional text"
                        className="dl-r-sm dl-t-xs min-w-0 flex-1 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)]"
                      />
                    </div>
                  </div>
                )}

                {inter.action.kind === 'conditional' && (
                  <div className="space-y-1.5">
                    <select
                      value={inter.action.variableId}
                      onChange={(e) => {
                        if (inter.action.kind !== 'conditional') return;
                        updateInteraction(selected.id, inter.id, {
                          ...inter,
                          action: { ...inter.action, variableId: e.target.value }
                        });
                      }}
                      className={selectCls}
                    >
                      <option value="">If variable…</option>
                      {variables.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.collection}/{v.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-1.5">
                      <select
                        value={inter.action.op}
                        onChange={(e) => {
                          if (inter.action.kind !== 'conditional') return;
                          updateInteraction(selected.id, inter.id, {
                            ...inter,
                            action: { ...inter.action, op: e.target.value as PrototypeConditionOp }
                          });
                        }}
                        className={`${selectCls} w-20`}
                      >
                        <option value="eq">=</option>
                        <option value="neq">≠</option>
                        <option value="gt">&gt;</option>
                        <option value="lt">&lt;</option>
                        <option value="gte">≥</option>
                        <option value="lte">≤</option>
                      </select>
                      <input
                        value={String(inter.action.compareValue)}
                        onChange={(e) => {
                          if (inter.action.kind !== 'conditional') return;
                          updateInteraction(selected.id, inter.id, {
                            ...inter,
                            action: { ...inter.action, compareValue: e.target.value }
                          });
                        }}
                        placeholder="Value"
                        className="dl-r-sm dl-t-xs min-w-0 flex-1 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)]"
                      />
                    </div>
                    <select
                      value={inter.action.thenTargetFrameId}
                      onChange={(e) => {
                        if (inter.action.kind !== 'conditional') return;
                        updateInteraction(selected.id, inter.id, {
                          ...inter,
                          action: { ...inter.action, thenTargetFrameId: e.target.value }
                        });
                      }}
                      className={selectCls}
                    >
                      <option value="">Then go to frame…</option>
                      {frames.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={inter.action.elseTargetFrameId ?? ''}
                      onChange={(e) => {
                        if (inter.action.kind !== 'conditional') return;
                        updateInteraction(selected.id, inter.id, {
                          ...inter,
                          action: { ...inter.action, elseTargetFrameId: e.target.value || undefined }
                        });
                      }}
                      className={selectCls}
                    >
                      <option value="">Else (optional)…</option>
                      {frames.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Transition editor */}
                {'transition' in inter.action && (
                  <div className="space-y-1.5 border-t border-[var(--dl-border)] pt-2">
                    <select
                      value={inter.action.transition.type}
                      onChange={(e) => {
                        if (!('transition' in inter.action)) return;
                        updateInteraction(selected.id, inter.id, {
                          ...inter,
                          action: {
                            ...inter.action,
                            transition: {
                              ...inter.action.transition,
                              type: e.target.value as PrototypeTransitionType
                            }
                          }
                        });
                      }}
                      className={selectCls}
                    >
                      <option value="instant">Instant</option>
                      <option value="fade">Fade (Dissolve)</option>
                      <option value="slide-left">Slide Left</option>
                      <option value="slide-right">Slide Right</option>
                      <option value="slide-up">Slide Up</option>
                      <option value="slide-down">Slide Down</option>
                      <option value="smart-animate">Smart Animate</option>
                    </select>
                    {inter.action.transition.type !== 'instant' && (
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          min={50}
                          max={2000}
                          step={50}
                          value={inter.action.transition.durationMs}
                          onChange={(e) => {
                            if (!('transition' in inter.action)) return;
                            updateInteraction(selected.id, inter.id, {
                              ...inter,
                              action: {
                                ...inter.action,
                                transition: {
                                  ...inter.action.transition,
                                  durationMs: Math.max(50, Number(e.target.value) || 300)
                                }
                              }
                            });
                          }}
                          className="dl-r-sm dl-t-xs w-20 bg-[var(--dl-bg-input)] px-2 py-1 text-[var(--dl-text)]"
                          title="Duration in ms"
                        />
                        <select
                          value={inter.action.transition.easing}
                          onChange={(e) => {
                            if (!('transition' in inter.action)) return;
                            updateInteraction(selected.id, inter.id, {
                              ...inter,
                              action: {
                                ...inter.action,
                                transition: {
                                  ...inter.action.transition,
                                  easing: e.target.value as PrototypeEasing
                                }
                              }
                            });
                          }}
                          className={`${selectCls} flex-1`}
                        >
                          <option value="ease-out">Ease out</option>
                          <option value="ease-in-out">Ease in-out</option>
                          <option value="spring">Spring</option>
                          <option value="linear">Linear</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const selectCls =
  'dl-r-sm dl-t-xs w-full bg-[var(--dl-bg-input)] px-2 py-1.5 text-[var(--dl-text)] focus:outline-none focus:ring-1 focus:ring-[var(--dl-accent)]';
