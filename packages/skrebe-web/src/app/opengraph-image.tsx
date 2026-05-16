import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Papia Studio — tools for Cape Verdean Kriolu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const FLAG_BLUE = "#2B4ACB";
const FLAG_GOLD = "#E5C24B";
const FLAG_RED = "#C0392B";
const ACCENT_GOLD = "#E5A83B";
const FOREGROUND = "#0d0f12";
const MUTED = "#6c6c70";

export default function OpengraphImage() {
  const wordmarkWidth = 760;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 40,
        background: "#ffffff",
        fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 32,
        }}
      >
        {/* Sonu D — solid chip variant, 140×140 (scaled from 64 viewBox in SonuMark.tsx) */}
        <svg width={140} height={140} viewBox="0 0 64 64" fill="none">
          <rect x="2" y="2" width="60" height="60" rx="13" fill={FLAG_BLUE} />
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
          <rect
            x="43"
            y="22"
            width="3.6"
            height="10"
            rx="0.8"
            fill={ACCENT_GOLD}
          />
        </svg>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 14,
          }}
        >
          <div
            style={{
              fontSize: 96,
              letterSpacing: "-0.04em",
              lineHeight: 0.95,
              display: "flex",
              gap: 24,
            }}
          >
            <span style={{ fontWeight: 800, color: FOREGROUND }}>Papia</span>
            <span style={{ fontWeight: 500, color: MUTED }}>Studio</span>
          </div>
          {/* Flag bar — 4:1:1 ratio, width-matched to wordmark, height ~8% of font-size */}
          <div
            style={{
              display: "flex",
              width: wordmarkWidth,
              height: 12,
              borderRadius: 1,
            }}
          >
            <div style={{ flex: 4, background: FLAG_BLUE, display: "flex" }} />
            <div style={{ flex: 1, background: FLAG_GOLD, display: "flex" }} />
            <div style={{ flex: 1, background: FLAG_RED, display: "flex" }} />
          </div>
        </div>
      </div>
      <span
        style={{
          fontSize: 36,
          color: MUTED,
          letterSpacing: "-0.01em",
        }}
      >
        Bu ta papia. Nu ta skrebe.
      </span>
    </div>,
    size
  );
}
