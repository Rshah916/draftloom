import { X } from 'lucide-react';
import { useEditorStore } from '@/store/editorStore';

const SHORTCUTS = [
  ['I', 'Open / close Insert (+) menu'],
  ['V / H', 'Select / Hand pan tool'],
  ['Space + Drag', 'Temporary pan'],
  ['F / S', 'Frame / Section tool'],
  ['R / O', 'Rectangle / Ellipse tool'],
  ['L / A / P', 'Line / Arrow / Pen tool'],
  ['T', 'Text tool (double-click to edit)'],
  ['Alt + Hover', 'Measure distance to sibling/parent'],
  ['Arrows / Shift+Arrows', 'Nudge 1px / 8px (configurable)'],
  ['Shift + A', 'Toggle Auto Layout'],
  ['Ctrl/Cmd + G / Shift+G', 'Group / Ungroup'],
  ['Ctrl/Cmd + Alt + K', 'Create Component'],
  ['Ctrl/Cmd + D', 'Duplicate selection'],
  ['Ctrl/Cmd + Z / Shift+Z', 'Undo / Redo (Yjs)'],
  ['Ctrl/Cmd + Wheel', 'Zoom canvas'],
  ['Shift + 0 / Shift + 1', 'Zoom 100% / Fit page'],
  ['Delete / Backspace', 'Delete selection'],
  ['Ctrl/Cmd + K', 'Global command search']
];

export function ShortcutsModal() {
  const open = useEditorStore((s) => s.showShortcutsModal);
  const setOpen = useEditorStore((s) => s.setShowShortcutsModal);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="dl-menu-shadow dl-r-lg w-full max-w-md bg-[var(--dl-bg-elevated)] p-6 text-[var(--dl-text)]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="dl-t-base font-semibold">Keyboard shortcuts</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="dl-r-sm p-1 text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-96 space-y-2 overflow-y-auto">
          {SHORTCUTS.map(([keys, desc]) => (
            <div key={keys} className="dl-t-xs flex items-center justify-between gap-4 py-1">
              <span className="text-[var(--dl-text-secondary)]">{desc}</span>
              <kbd className="dl-r-sm shrink-0 bg-[var(--dl-bg-input)] px-2 py-0.5 font-mono text-[var(--dl-text)]">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
