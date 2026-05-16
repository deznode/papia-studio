interface DictionaryIconProps {
  className?: string;
}

export function DictionaryIcon({ className }: DictionaryIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* Left page */}
      <path
        d="M7 9 a2 2 0 0 1 2-2 h5 v17 h-5 a2 2 0 0 1-2-2 Z"
        fill="white"
        opacity="0.9"
      />
      {/* Right page */}
      <path
        d="M25 9 a2 2 0 0 0-2-2 h-5 v17 h5 a2 2 0 0 0 2-2 Z"
        fill="white"
        opacity="0.9"
      />
      {/* Wordlist rules on each page */}
      <line
        x1="10"
        y1="11"
        x2="13"
        y2="11"
        stroke="#2B4ACB"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <line
        x1="10"
        y1="14"
        x2="13"
        y2="14"
        stroke="#2B4ACB"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <line
        x1="19"
        y1="11"
        x2="22"
        y2="11"
        stroke="#2B4ACB"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <line
        x1="19"
        y1="14"
        x2="22"
        y2="14"
        stroke="#2B4ACB"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Gold ribbon down the gutter */}
      <path d="M16 7 v18 l-1.5-2 h3 L16 25" fill="#E5A83B" />
    </svg>
  );
}
