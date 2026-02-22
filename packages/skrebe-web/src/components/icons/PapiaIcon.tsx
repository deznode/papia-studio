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
      {/* 10 island dots in batuko circle (r=9 from center) */}
      <circle cx="16" cy="7" r="1.5" fill="#E5A83B" />
      <circle cx="21.3" cy="8.7" r="1.5" fill="#E5A83B" />
      <circle cx="24.6" cy="13.2" r="1.5" fill="#E5A83B" />
      <circle cx="24.6" cy="18.8" r="1.5" fill="#E5A83B" />
      <circle cx="21.3" cy="23.3" r="1.5" fill="#E5A83B" />
      <circle cx="16" cy="25" r="1.5" fill="#E5A83B" />
      <circle cx="10.7" cy="23.3" r="1.5" fill="#E5A83B" />
      <circle cx="7.4" cy="18.8" r="1.5" fill="#E5A83B" />
      <circle cx="7.4" cy="13.2" r="1.5" fill="#E5A83B" />
      <circle cx="10.7" cy="8.7" r="1.5" fill="#E5A83B" />
      {/* Voice from center — kantadera */}
      <circle cx="13.5" cy="16" r="1.5" fill="white" />
      {/* Sound arcs radiating outward */}
      <path
        d="M16 14.5a2 2 0 0 1 0 3"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M17.5 13a3.5 3.5 0 0 1 0 6"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
