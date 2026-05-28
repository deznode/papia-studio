// Skrebe — Header.jsx
const { useState } = React;

function SkrebeIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="7" fill="var(--primary, #2B4ACB)" />
      <path d="M10 6V26" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M11 16 L22 7"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M11 16 L20 25"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M22 7 L25 4 L26 7 L23 8 Z" fill="#E5A83B" />
    </svg>
  );
}

function Header({ active = "drafts" }) {
  return (
    <header style={skrebeHeader.root}>
      <div style={skrebeHeader.inner}>
        <a href="#" style={skrebeHeader.brand}>
          <SkrebeIcon size={28} />
          <span style={skrebeHeader.brandText}>Skrebe</span>
          <span style={skrebeHeader.brandTagline}>
            — Kriolu é nos. Nu skrebe.
          </span>
        </a>
        <nav style={skrebeHeader.nav}>
          <a
            style={{
              ...skrebeHeader.link,
              ...(active === "drafts" ? skrebeHeader.linkActive : {}),
            }}
          >
            My drafts
          </a>
          <a
            style={{
              ...skrebeHeader.link,
              ...(active === "words" ? skrebeHeader.linkActive : {}),
            }}
          >
            Word list
          </a>
          <a
            style={{
              ...skrebeHeader.link,
              ...(active === "papia" ? skrebeHeader.linkActive : {}),
            }}
          >
            Papia
          </a>
        </nav>
        <div style={skrebeHeader.right}>
          <button style={skrebeHeader.kbd} title="⌘K">
            ⌘ K
          </button>
          <div style={skrebeHeader.avatar}>NV</div>
        </div>
      </div>
    </header>
  );
}

const skrebeHeader = {
  root: {
    position: "sticky",
    top: 0,
    zIndex: 30,
    height: 56,
    borderBottom: "1px solid var(--border)",
    background: "oklch(from var(--background) l c h / 0.85)",
    backdropFilter: "blur(8px)",
  },
  inner: {
    maxWidth: 1120,
    margin: "0 auto",
    padding: "0 24px",
    height: "100%",
    display: "flex",
    alignItems: "center",
    gap: 24,
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    textDecoration: "none",
  },
  brandText: {
    fontSize: 16,
    fontWeight: 700,
    color: "var(--foreground)",
    letterSpacing: "-0.01em",
  },
  brandTagline: {
    fontSize: 13,
    color: "var(--foreground-faint)",
    fontStyle: "italic",
  },
  nav: { display: "flex", gap: 4, marginLeft: 16 },
  link: {
    fontSize: 14,
    color: "var(--foreground-muted)",
    fontWeight: 500,
    padding: "6px 10px",
    borderRadius: 6,
    cursor: "pointer",
    textDecoration: "none",
  },
  linkActive: {
    background: "var(--background-tertiary)",
    color: "var(--foreground)",
  },
  right: { marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 },
  kbd: {
    border: "1px solid var(--border)",
    background: "var(--background)",
    fontSize: 11,
    fontFamily: "var(--font-mono)",
    padding: "4px 8px",
    borderRadius: 5,
    color: "var(--foreground-muted)",
    cursor: "pointer",
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: "50%",
    background: "var(--primary-muted)",
    color: "var(--primary)",
    fontSize: 11,
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
};

Object.assign(window, { Header, SkrebeIcon });
