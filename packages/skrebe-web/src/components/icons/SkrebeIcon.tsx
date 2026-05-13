interface SkrebeIconProps {
  className?: string;
}

export function SkrebeIcon({ className }: SkrebeIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* K vertical bar — solid */}
      <path d="M10 6V26" stroke="white" strokeWidth="3" strokeLinecap="round" />
      {/* K upper arm */}
      <path
        d="M11 16L22 7"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* K lower arm */}
      <path
        d="M11 16L20 25"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Pencil-tip diamond at the upper-arm tip */}
      <path d="M22 7L25 4L26 7L23 8Z" fill="#E5A83B" />
    </svg>
  );
}
