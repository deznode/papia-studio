import type { ReactNode } from "react";

/**
 * Panu di Terra — diamond/rhombus textile background pattern
 * inspired by traditional Cabo Verdean weaving.
 *
 * Invisible when --panu-stroke and --panu-dot are `transparent` (Classic theme).
 * Brand themes define these tokens with subtle opacities.
 */
export function PanuDiTerra(): ReactNode {
  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id="panu-di-terra"
            width="60"
            height="60"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 30 L30 0 L60 30 L30 60 Z"
              fill="none"
              stroke="var(--panu-stroke, transparent)"
              strokeWidth="0.4"
            />
            <circle
              cx="30"
              cy="30"
              r="1.2"
              fill="var(--panu-dot, transparent)"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#panu-di-terra)" />
      </svg>
    </div>
  );
}
