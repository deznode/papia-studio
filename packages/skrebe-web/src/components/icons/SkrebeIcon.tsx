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
      {/* K vertical bar — upper segment */}
      <path
        d="M10 7V13"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* K vertical bar — lower segment */}
      <path
        d="M10 19V25"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* K upper arm */}
      <path
        d="M13 15L22 7"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* K lower arm */}
      <path
        d="M13 17L22 25"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Diamond — panu di terra motif at junction */}
      <path d="M10 13L13 16L10 19L7 16Z" fill="#E5A83B" />
    </svg>
  );
}
