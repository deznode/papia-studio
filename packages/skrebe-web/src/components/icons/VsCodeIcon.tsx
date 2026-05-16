interface VsCodeIconProps {
  className?: string;
}

export function VsCodeIcon({ className }: VsCodeIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* Left bracket */}
      <path
        d="M11 9 L7 16 L11 23"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Right bracket */}
      <path
        d="M21 9 L25 16 L21 23"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Gold quick-fix lightning bolt */}
      <path
        d="M17 9 L13 17 L16 17 L14 23"
        stroke="#E5A83B"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
