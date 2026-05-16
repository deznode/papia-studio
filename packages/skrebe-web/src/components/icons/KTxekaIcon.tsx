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
      {/* K vertical bar */}
      <path
        d="M7 6V22"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* K upper arm */}
      <path
        d="M8 14L17 6"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* K lower arm */}
      <path
        d="M8 14L16 22"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Gold diamond at K junction — Skrebe family signature */}
      <path d="M17 6L19 4L20 6L18 7Z" fill="#E5A83B" />
      {/* Gold checkmark — "verified" gesture */}
      <path
        d="M19 19L22 22L28 16"
        stroke="#E5A83B"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
