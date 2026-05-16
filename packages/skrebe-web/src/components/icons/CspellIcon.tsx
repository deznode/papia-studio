interface CspellIconProps {
  className?: string;
}

export function CspellIcon({ className }: CspellIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      <text
        x="6"
        y="20"
        fontFamily="Inter, system-ui, sans-serif"
        fontSize="11"
        fontWeight="800"
        fill="white"
      >
        Abc
      </text>
      <path
        d="M21 22 L24 25 L28 19"
        stroke="#E5A83B"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
