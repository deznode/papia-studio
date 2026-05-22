interface MarketplaceIconProps {
  className?: string;
}

export function MarketplaceIcon({ className }: MarketplaceIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* 2x2 catalog grid — three available presets + one installed */}
      <rect
        x="7"
        y="7"
        width="8"
        height="8"
        rx="1.5"
        fill="white"
        opacity="0.9"
      />
      <rect
        x="17"
        y="7"
        width="8"
        height="8"
        rx="1.5"
        fill="white"
        opacity="0.9"
      />
      <rect
        x="7"
        y="17"
        width="8"
        height="8"
        rx="1.5"
        fill="white"
        opacity="0.9"
      />
      <rect x="17" y="17" width="8" height="8" rx="1.5" fill="#E5A83B" />
      {/* Check mark on the installed tile */}
      <path
        d="M19.5 21 L20.8 22.3 L23.5 19.6"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
