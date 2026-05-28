interface KTxekaIconProps {
  className?: string;
}

export function KTxekaIcon({ className }: KTxekaIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      <path d="M10 6V26" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M11 16L20 7"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M11 16L18 23"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M20 23L22.5 25.5L26 22"
        stroke="#E5A83B"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
