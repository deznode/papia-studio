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
        {/* Skrebe pencil-tip K — the Papia Studio umbrella mark. 140×140 render of the canonical 32-viewBox SVG (assets/skrebe-icon.svg). */}
        <svg width={140} height={140} viewBox="0 0 32 32" fill="none">
          <rect width="32" height="32" rx="7" fill={FLAG_BLUE} />
          <path
            d="M10 6V26"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M11 16L22 7"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M11 16L20 25"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M22 7L25 4L26 7L23 8Z" fill={ACCENT_GOLD} />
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
