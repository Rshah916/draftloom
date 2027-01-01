import { useEffect, useRef } from 'react';

export interface EditorMenuAction {
  label?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  divider?: boolean;
  onClick?: () => void;
}

export function EditorContextMenu({
  x,
  y,
  items,
  onClose
}: {
  x: number;
  y: number;
  items: EditorMenuAction[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const clampedX = Math.min(x, Math.max(8, window.innerWidth - 224));
  const clampedY = Math.min(y, Math.max(8, window.innerHeight - 360));

  return (
    <div
      ref={ref}
      style={{ left: clampedX, top: clampedY }}
      className="dl-menu-shadow dl-r-lg fixed z-[110] min-w-[208px] border border-[var(--dl-border)] bg-[var(--dl-bg-elevated)] p-1.5"
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, i) =>
        item.divider ? (
          <div key={`div-${i}`} className="my-1 h-px bg-[var(--dl-border)]" />
        ) : (
          <button
            key={item.label ?? i}
            type="button"
            disabled={item.disabled}
            onClick={() => {
              item.onClick?.();
              onClose();
            }}
            className={`dl-r dl-t-xs flex w-full items-center justify-between gap-4 px-2.5 py-1.5 text-left transition-colors disabled:opacity-40 ${
              item.danger
                ? 'text-[var(--dl-danger)] hover:bg-[var(--dl-danger-soft)]'
                : 'text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]'
            }`}
          >
            <span>{item.label}</span>
            {item.shortcut && (
              <span className="font-mono text-[10px] text-[var(--dl-text-muted)]">{item.shortcut}</span>
            )}
          </button>
        )
      )}
    </div>
  );
}
