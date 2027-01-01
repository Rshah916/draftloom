interface DraftloomLogoProps {
  size?: number;
  className?: string;
}

/**
 * Original Draftloom brand mark: interwoven orthogonal drafting threads inside a rounded frame.
 */
export function DraftloomLogo({ size = 20, className = '' }: DraftloomLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="7" fill="url(#dl_logo_bg)" />
      <rect x="6" y="6" width="16" height="16" rx="3" stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="1.4" />
      <path d="M6 12.2H22" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M12.2 6V22" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M16.2 12.2V22" stroke="#93C5FD" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M6 16.4H22" stroke="#93C5FD" strokeWidth="2.1" strokeLinecap="round" />
      <rect x="10.9" y="10.9" width="2.6" height="2.6" rx="0.6" fill="#FFFFFF" />
      <defs>
        <linearGradient id="dl_logo_bg" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B82F6" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
    </svg>
  );
}
