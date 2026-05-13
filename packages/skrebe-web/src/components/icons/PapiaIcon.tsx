interface PapiaIconProps {
  className?: string;
}

export function PapiaIcon({ className }: PapiaIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      <g stroke="white" strokeWidth="2.4" strokeLinecap="round">
        <line x1="6" y1="16" x2="6" y2="16" />
        <line x1="9" y1="13" x2="9" y2="19" />
        <line x1="12" y1="9" x2="12" y2="23" />
        <line x1="15" y1="11" x2="15" y2="21" />
        <line x1="18" y1="7" x2="18" y2="25" />
        <line x1="21" y1="11" x2="21" y2="21" />
        <line x1="24" y1="14" x2="24" y2="18" />
        <line x1="27" y1="16" x2="27" y2="16" />
      </g>
      <circle cx="18" cy="7" r="1.6" fill="#E5A83B" />
    </svg>
  );
}
