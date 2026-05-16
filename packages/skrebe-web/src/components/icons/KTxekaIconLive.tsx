import { useId } from "react";
import type { SVGProps } from "react";

type KTxekaIconLiveProps = SVGProps<SVGSVGElement> & {
  size?: number;
  /** Pause animations. Defaults to false. */
  paused?: boolean;
};

export function KTxekaIconLive({
  size = 32,
  paused = false,
  ...rest
}: KTxekaIconLiveProps) {
  const uid = useId().replace(/[:]/g, "");

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      role="img"
      aria-label="Checking Kriolu"
      {...rest}
    >
      <style>{`
        @keyframes kt-draw-${uid} {
          0%, 20%   { stroke-dashoffset: 14; opacity: 0; }
          30%       { opacity: 1; }
          60%, 90%  { stroke-dashoffset: 0; opacity: 1; }
          100%      { stroke-dashoffset: 0; opacity: 1; }
        }
        @keyframes kt-squiggle-${uid} {
          0%, 25%   { stroke: #C0392B; opacity: 1; }
          50%       { stroke: #C0392B; opacity: 1; }
          70%       { stroke: #E5A83B; opacity: 0.5; }
          90%, 100% { stroke: #E5A83B; opacity: 0; }
        }
        @keyframes kt-pulse-${uid} {
          0%, 100% { transform: scale(1); }
          50%      { transform: scale(1.12); }
        }
        .kt-check-${uid} {
          stroke-dasharray: 14;
          animation: kt-draw-${uid} 2.4s ease-in-out infinite;
        }
        .kt-sq-${uid} {
          animation: kt-squiggle-${uid} 2.4s ease-in-out infinite;
        }
        .kt-d-${uid} {
          transform-origin: 18.5px 5.5px;
          transform-box: fill-box;
          animation: kt-pulse-${uid} 2.4s ease-in-out infinite;
        }
        ${
          paused
            ? `
          .kt-check-${uid}, .kt-sq-${uid}, .kt-d-${uid} {
            animation-play-state: paused;
          }
        `
            : ""
        }
        @media (prefers-reduced-motion: reduce) {
          .kt-check-${uid}, .kt-sq-${uid}, .kt-d-${uid} {
            animation: none;
            stroke-dashoffset: 0;
            opacity: 1;
            transform: none;
            stroke: #E5A83B;
          }
        }
      `}</style>
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      <path
        d="M7 6V22"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M8 14L17 6"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M8 14L16 22"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <g className={`kt-d-${uid}`}>
        <path d="M17 6L19 4L20 6L18 7Z" fill="#E5A83B" />
      </g>
      <g className={`kt-sq-${uid}`}>
        <path
          d="M6 26 Q8.3 24.8 10.7 26 T15.3 26 T20 26"
          stroke="#C0392B"
          strokeWidth="1.3"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <path
        className={`kt-check-${uid}`}
        d="M19 19L22 22L28 16"
        stroke="#E5A83B"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
