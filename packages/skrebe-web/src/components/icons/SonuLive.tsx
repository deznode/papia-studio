import type { SVGProps } from "react";

type SonuLiveProps = SVGProps<SVGSVGElement> & {
  size?: number;
  /** Pause the animation without resetting state. */
  paused?: boolean;
  /** Override the gold cursor block. Defaults to var(--accent). */
  accent?: string;
};

export function SonuLive({
  size = 64,
  paused = false,
  accent = "var(--accent, #E5A83B)",
  ...rest
}: SonuLiveProps) {
  const playState = paused ? "paused" : "running";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...rest}
    >
      <style>{`
        .sonu-bar { transform-origin: center; transform-box: fill-box; }
        @keyframes sonu-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.15; } }
        @keyframes sonu-bob-1 { 0%, 100% { transform: scaleY(0.4); } 50% { transform: scaleY(1); } }
        @keyframes sonu-bob-2 { 0%, 100% { transform: scaleY(0.7); } 50% { transform: scaleY(1.1); } }
        @keyframes sonu-bob-3 { 0%, 100% { transform: scaleY(1); }   50% { transform: scaleY(0.45); } }
        @keyframes sonu-bob-4 { 0%, 100% { transform: scaleY(0.6); } 50% { transform: scaleY(0.9); } }
        @keyframes sonu-bob-5 { 0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(0.7); } }
        @media (prefers-reduced-motion: reduce) {
          .sonu-bar, .sonu-cursor { animation: none; }
        }
      `}</style>
      <path
        d="M14 10 H54 a4 4 0 0 1 4 4 V40 a4 4 0 0 1 -4 4 H28 L18 54 V44 H14 a4 4 0 0 1 -4 -4 V14 a4 4 0 0 1 4 -4 Z"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <line
          className="sonu-bar"
          style={{
            animation: "sonu-bob-1 1.20s ease-in-out infinite",
            animationPlayState: playState,
          }}
          x1="18"
          y1="18"
          x2="18"
          y2="36"
        />
        <line
          className="sonu-bar"
          style={{
            animation: "sonu-bob-2 1.35s ease-in-out infinite",
            animationPlayState: playState,
          }}
          x1="22"
          y1="18"
          x2="22"
          y2="36"
        />
        <line
          className="sonu-bar"
          style={{
            animation: "sonu-bob-3 1.50s ease-in-out infinite",
            animationPlayState: playState,
          }}
          x1="26"
          y1="18"
          x2="26"
          y2="36"
        />
        <line
          className="sonu-bar"
          style={{
            animation: "sonu-bob-4 1.65s ease-in-out infinite",
            animationPlayState: playState,
          }}
          x1="30"
          y1="18"
          x2="30"
          y2="36"
        />
        <line
          className="sonu-bar"
          style={{
            animation: "sonu-bob-5 1.80s ease-in-out infinite",
            animationPlayState: playState,
          }}
          x1="34"
          y1="18"
          x2="34"
          y2="36"
        />
      </g>
      <path
        d="M40 22 L46 27 L40 32"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        className="sonu-cursor"
        style={{
          animation: "sonu-blink 1.1s steps(1, end) infinite",
          animationPlayState: playState,
        }}
        x="48"
        y="22"
        width="4"
        height="11"
        rx="1"
        fill={accent}
      />
    </svg>
  );
}
