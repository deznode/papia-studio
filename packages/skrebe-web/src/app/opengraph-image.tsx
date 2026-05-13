import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Papia Studio — tools for Cape Verdean Kriolu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 32,
        background: "#ffffff",
        fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 28,
        }}
      >
        {/* Skrebe pencil-tip K tile, 128×128 */}
        <svg width={128} height={128} viewBox="0 0 32 32" fill="none">
          <rect width="32" height="32" rx="7" fill="#2B4ACB" />
          <path
            d="M10 6V26"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M11 16L22 7"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M11 16L20 25"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M22 7L25 4L26 7L23 8Z" fill="#E5A83B" />
        </svg>
        <span
          style={{
            fontSize: 96,
            fontWeight: 700,
            letterSpacing: "-0.035em",
            color: "#0d0f12",
          }}
        >
          Papia Studio
        </span>
      </div>
      <span
        style={{
          fontSize: 36,
          color: "#6c6c70",
          letterSpacing: "-0.01em",
        }}
      >
        Bu ta papia. Nu ta skrebe.
      </span>
    </div>,
    size
  );
}
