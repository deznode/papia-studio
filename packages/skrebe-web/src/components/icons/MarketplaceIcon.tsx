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
      {/* Striped awning — gold center stripe nods to the CV flag bar */}
      <path d="M5 11 L16 6 L27 11 L27 14 L5 14 Z" fill="white" />
      <rect x="9" y="11" width="3" height="3" fill="#E5A83B" />
      <rect x="15" y="11" width="3" height="3" fill="#2B4ACB" opacity="0.25" />
      <rect x="21" y="11" width="3" height="3" fill="#2B4ACB" opacity="0.45" />
      {/* Storefront facade + doorway */}
      <rect
        x="8"
        y="15"
        width="16"
        height="11"
        rx="1.5"
        fill="white"
        opacity="0.85"
      />
      <rect x="14" y="19" width="4" height="7" fill="#2B4ACB" />
    </svg>
  );
}
