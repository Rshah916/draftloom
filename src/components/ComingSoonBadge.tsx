interface ComingSoonBadgeProps {
  label?: string;
  compact?: boolean;
}

export function ComingSoonBadge({ label = 'Coming soon', compact = false }: ComingSoonBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-bg-input)] font-medium text-[var(--dl-text-muted)] ${
        compact ? 'px-1.5 py-0.5 text-[10px] leading-none' : 'px-2 py-0.5 text-[11px] leading-tight'
      }`}
    >
      {label}
    </span>
  );
}
