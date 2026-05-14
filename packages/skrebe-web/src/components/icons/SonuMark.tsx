import type { SVGProps } from "react";

type SonuMarkProps = SVGProps<SVGSVGElement> & {
  size?: number;
  /** 'outline' = Sonu A (hero / marketing) · 'solid' = Sonu D (chip / favicon) */
  variant?: "outline" | "solid";
  /** Override the gold cursor block. Defaults to var(--accent). */
  accent?: string;
};

export function SonuMark({
  size = 32,
  variant = "solid",
  accent = "var(--accent, #E5A83B)",
  ...rest
}: SonuMarkProps) {
  if (variant === "solid") {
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
        <rect x="2" y="2" width="60" height="60" rx="13" fill="#2B4ACB" />
        <path
          d="M14 14 H50 a3 3 0 0 1 3 3 V37 a3 3 0 0 1 -3 3 H26 L18 48 V40 H14 a3 3 0 0 1 -3 -3 V17 a3 3 0 0 1 3 -3 Z"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinejoin="round"
          opacity="0.95"
        />
        <g stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round">
          <line x1="17" y1="27" x2="17" y2="27" />
          <line x1="20.6" y1="23" x2="20.6" y2="31" />
          <line x1="24.2" y1="20" x2="24.2" y2="34" />
          <line x1="27.8" y1="22" x2="27.8" y2="32" />
        </g>
        <path
          d="M34 22 L40 27 L34 32"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="43" y="22" width="3.6" height="10" rx="0.8" fill={accent} />
      </svg>
    );
  }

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
      <path
        d="M14 10 H54 a4 4 0 0 1 4 4 V40 a4 4 0 0 1 -4 4 H28 L18 54 V44 H14 a4 4 0 0 1 -4 -4 V14 a4 4 0 0 1 4 -4 Z"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <line x1="18" y1="27" x2="18" y2="27" />
        <line x1="22" y1="23" x2="22" y2="31" />
        <line x1="26" y1="18" x2="26" y2="36" />
        <line x1="30" y1="22" x2="30" y2="32" />
        <line x1="34" y1="25" x2="34" y2="29" />
      </g>
      <path
        d="M40 22 L46 27 L40 32"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="48" y="22" width="4" height="11" rx="1" fill={accent} />
    </svg>
  );
}
