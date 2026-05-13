interface CliIconProps {
  className?: string;
}

export function CliIcon({ className }: CliIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* ›  prompt chevron */}
      <path
        d="M9 11 L14 16 L9 21"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Gold caret / cursor bar */}
      <rect x="16" y="20" width="8" height="2.5" rx="1" fill="#E5A83B" />
    </svg>
  );
}
