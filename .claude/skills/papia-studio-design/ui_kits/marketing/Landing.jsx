// Marketing — Landing.jsx — six-product family + logo ideation
const { useState: useStateM } = React;

/* ============================================================
   PRODUCT MARK SYSTEM
   - 32×32 viewBox, rx=7 rounded square (matches existing tokens)
   - Brand blue tile, gold accent, white linework
   - Each mark uses ONE memorable shape so it reads at 16px
   ============================================================ */

function Mark({ kind, size = 32, inverted = false }) {
  const tile = inverted ? "#fff" : "var(--primary)";
  const stroke = inverted ? "var(--primary)" : "#fff";
  const accent = "#E5A83B";

  if (kind === "skrebe")
    return (
      // Locked direction: pencil-tip K
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="7" fill={tile} />
        <path
          d="M10 6V26"
          stroke={stroke}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M11 16 L22 7"
          stroke={stroke}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M11 16 L20 25"
          stroke={stroke}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M22 7 L25 4 L26 7 L23 8 Z" fill={accent} />
      </svg>
    );

  if (kind === "papia")
    return (
      // Sonu — Papia Studio umbrella mark, also used as the Papia ASR product chip.
      // Speech bubble + waveform + chevron + gold cursor block.
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="7" fill={tile} />
        <path
          d="M7 7 H25 a1.5 1.5 0 0 1 1.5 1.5 V18.5 a1.5 1.5 0 0 1 -1.5 1.5 H13 L9 24 V20 H7 a1.5 1.5 0 0 1 -1.5 -1.5 V8.5 A1.5 1.5 0 0 1 7 7 Z"
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
          opacity="0.95"
        />
        <g stroke={stroke} strokeWidth="1.2" strokeLinecap="round">
          <line x1="9" y1="13.5" x2="9" y2="13.5" />
          <line x1="11" y1="11.5" x2="11" y2="15.5" />
          <line x1="13" y1="10" x2="13" y2="17" />
          <line x1="15" y1="11" x2="15" y2="16" />
        </g>
        <path
          d="M17.5 11 L20.5 13.5 L17.5 16"
          stroke={stroke}
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="22" y="11" width="1.8" height="5.5" rx="0.5" fill={accent} />
      </svg>
    );

  if (kind === "dictionary")
    return (
      // Open book with a gold ribbon — list of words
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="7" fill={tile} />
        <path
          d="M7 9 a2 2 0 0 1 2-2 h5 v17 h-5 a2 2 0 0 1-2-2 Z"
          fill={stroke}
          opacity="0.9"
        />
        <path
          d="M25 9 a2 2 0 0 0-2-2 h-5 v17 h5 a2 2 0 0 0 2-2 Z"
          fill={stroke}
          opacity="0.9"
        />
        <line
          x1="10"
          y1="11"
          x2="13"
          y2="11"
          stroke={tile}
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line
          x1="10"
          y1="14"
          x2="13"
          y2="14"
          stroke={tile}
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line
          x1="19"
          y1="11"
          x2="22"
          y2="11"
          stroke={tile}
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line
          x1="19"
          y1="14"
          x2="22"
          y2="14"
          stroke={tile}
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path d="M16 7 v18 l-1.5-2 h3 L16 25" fill={accent} />
      </svg>
    );

  if (kind === "cli")
    return (
      // Terminal prompt: ›_ with gold caret
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="7" fill={tile} />
        <path
          d="M9 11 L14 16 L9 21"
          stroke={stroke}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <rect x="16" y="20" width="8" height="2.5" rx="1" fill={accent} />
      </svg>
    );

  if (kind === "vscode")
    return (
      // < > brackets bracketing a gold dot (squiggle target)
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="7" fill={tile} />
        <path
          d="M11 9 L7 16 L11 23"
          stroke={stroke}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M21 9 L25 16 L21 23"
          stroke={stroke}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="16" cy="16" r="2.2" fill={accent} />
      </svg>
    );

  if (kind === "cspell")
    return (
      // Checkmark with a tiny squiggle underneath — proofread
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="7" fill={tile} />
        <path
          d="M8 14 L13 19 L24 8"
          stroke={stroke}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M9 23 q1.5-1.5 3 0 t3 0 t3 0 t3 0"
          stroke={accent}
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );

  return null;
}

const PRODUCTS = [
  {
    kind: "skrebe",
    name: "Skrebe",
    tag: "Markdown editor with English → Kriolu translation, ALUPEC quality checks, and a shared glossary.",
    audiences: ["Translators", "Diaspora"],
    cta: "Open Skrebe",
  },
  {
    kind: "papia",
    name: "Papia ASR",
    tag: "Offline speech recognition for Cape Verdean Kriolu.",
    audiences: ["Researchers", "CV Community"],
    cta: "Try Papia ASR",
  },
  {
    kind: "dictionary",
    name: "Dictionary",
    tag: "Browse and search the Kriolu wordlist used across Papia Studio tools.",
    audiences: ["Everyone"],
    cta: "Open dictionary",
  },
  {
    kind: "cli",
    name: "papia CLI",
    tag: "Lint and validate ALUPEC orthography from the terminal.",
    audiences: ["Developers"],
    cta: "npm i -g @papia/text-cli",
  },
  {
    kind: "vscode",
    name: "VS Code extension",
    tag: "ALUPEC linting and quick-fixes inline in your editor.",
    audiences: ["Developers"],
    cta: "Install on Marketplace",
  },
  {
    kind: "cspell",
    name: "cspell-kea",
    tag: "CSpell dictionary for Cape Verdean Kriolu — drop into any spell-check pipeline.",
    audiences: ["Developers"],
    cta: "npm i -D @papia/cspell-kea",
  },
];

function Landing() {
  return (
    <div style={ms.root}>
      <header style={ms.header}>
        <div style={ms.brand}>
          <div style={ms.brandTile}>
            <Mark kind="papia" size={22} />
          </div>
          <span style={ms.brandText}>Papia Studio</span>
        </div>
        <div style={ms.right}>
          <a style={ms.iconLink} title="GitHub">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 .3a12 12 0 00-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.9 1.3 1.9 1.3 1.1 1.9 2.9 1.3 3.6 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.3-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 016 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.7.2 2.9.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0012 .3z" />
            </svg>
          </a>
          <button style={ms.cta}>Open Skrebe</button>
        </div>
      </header>

      <section style={ms.hero}>
        <h1 style={ms.h1}>Bu ta papia. Nu ta skrebe.</h1>
        <p style={ms.lead}>
          Tools for Cape Verdean Kriolu — speech, writing, and code.
        </p>
        <button style={ms.heroCta}>Open Skrebe</button>
      </section>

      <section style={ms.gridWrap}>
        <div style={ms.grid}>
          {PRODUCTS.map((p) => (
            <article key={p.kind} style={ms.card}>
              <div style={ms.cardTop}>
                <Mark kind={p.kind} size={36} />
                <h3 style={ms.cardName}>{p.name}</h3>
              </div>
              <p style={ms.cardTag}>{p.tag}</p>
              <div style={ms.audWrap}>
                {p.audiences.map((a) => (
                  <span key={a} style={ms.aud}>
                    {a}
                  </span>
                ))}
              </div>
              <div style={ms.cardBottom}>
                {p.cta.startsWith("npm") ? (
                  <code style={ms.codeChip}>{p.cta}</code>
                ) : (
                  <button style={ms.cardBtn}>{p.cta}</button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section style={ms.lockups}>
        <div style={ms.eyebrow}>WORDMARK LOCKUPS</div>
        <div style={ms.lockupRow}>
          {PRODUCTS.map((p) => (
            <div key={p.kind} style={ms.lockupCell}>
              <Mark kind={p.kind} size={28} />
              <span style={ms.lockupName}>{p.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section style={ms.markGallery}>
        <div style={ms.eyebrow}>MARK FAMILY · LIGHT · DARK · 16PX TEST</div>
        <div style={ms.markRow}>
          {PRODUCTS.map((p) => (
            <div key={p.kind} style={ms.markCell}>
              <div style={ms.markPair}>
                <div style={ms.markBox}>
                  <Mark kind={p.kind} size={36} />
                </div>
                <div
                  style={{
                    ...ms.markBox,
                    background: "#0d0f12",
                    borderColor: "#0d0f12",
                  }}
                >
                  <Mark kind={p.kind} size={36} />
                </div>
              </div>
              <div style={ms.markName}>{p.name}</div>
              <div style={ms.markTiny}>
                <Mark kind={p.kind} size={16} /> 16px
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CV flag bar */}
      <div style={ms.flagBar}>
        <div style={{ flex: 4, background: "oklch(0.55 0.2 260)" }} />
        <div style={{ flex: 1, background: "oklch(0.85 0.15 90)" }} />
        <div style={{ flex: 1, background: "oklch(0.55 0.2 25)" }} />
      </div>
    </div>
  );
}

const ms = {
  root: {
    minHeight: "100vh",
    background: "var(--background)",
    color: "var(--foreground)",
    position: "relative",
  },

  header: {
    height: 64,
    padding: "0 32px",
    display: "flex",
    alignItems: "center",
    borderBottom: "1px solid var(--border)",
    background: "oklch(from var(--background) l c h / 0.85)",
    backdropFilter: "blur(8px)",
    position: "sticky",
    top: 0,
    zIndex: 30,
  },
  brand: { display: "flex", alignItems: "center", gap: 10 },
  brandTile: {
    width: 30,
    height: 30,
    borderRadius: 7,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: { fontSize: 16, fontWeight: 700, letterSpacing: "-0.01em" },
  right: { marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" },
  iconLink: {
    color: "var(--foreground-muted)",
    display: "flex",
    cursor: "pointer",
  },
  cta: {
    background: "var(--primary)",
    color: "#fff",
    border: 0,
    padding: "8px 16px",
    borderRadius: 6,
    fontWeight: 600,
    fontSize: 14,
    cursor: "pointer",
  },

  hero: {
    maxWidth: 880,
    margin: "0 auto",
    padding: "120px 32px 80px",
    textAlign: "center",
  },
  h1: {
    fontSize: 64,
    fontWeight: 700,
    letterSpacing: "-0.035em",
    margin: "0 0 18px",
    lineHeight: 1.1,
  },
  lead: {
    fontSize: 18,
    color: "var(--foreground-muted)",
    margin: "0 auto 36px",
    maxWidth: 560,
    lineHeight: 1.5,
  },
  heroCta: {
    background: "var(--primary)",
    color: "#fff",
    border: 0,
    padding: "12px 24px",
    borderRadius: 6,
    fontWeight: 600,
    fontSize: 15,
    cursor: "pointer",
  },

  gridWrap: { padding: "0 32px 80px" },
  grid: {
    maxWidth: 1200,
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 18,
  },
  card: {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: 24,
    boxShadow: "var(--shadow-sm)",
    display: "flex",
    flexDirection: "column",
    gap: 14,
    minHeight: 240,
  },
  cardTop: { display: "flex", alignItems: "center", gap: 12 },
  cardName: {
    fontSize: 18,
    fontWeight: 700,
    letterSpacing: "-0.01em",
    margin: 0,
  },
  cardTag: {
    fontSize: 14,
    color: "var(--foreground-muted)",
    lineHeight: 1.5,
    margin: 0,
    flex: 1,
  },
  audWrap: { display: "flex", gap: 6, flexWrap: "wrap" },
  aud: {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--foreground-muted)",
    background: "var(--background-tertiary)",
    borderRadius: 5,
    padding: "3px 8px",
  },
  cardBottom: { paddingTop: 4 },
  cardBtn: {
    background: "var(--background)",
    color: "var(--foreground)",
    border: "1px solid var(--border)",
    padding: "7px 12px",
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  codeChip: {
    fontFamily: "var(--font-mono)",
    fontSize: 12,
    background: "oklch(from var(--primary) l c h / 0.06)",
    color: "var(--foreground)",
    borderRadius: 5,
    padding: "6px 10px",
    display: "inline-block",
  },

  lockups: {
    maxWidth: 1200,
    margin: "0 auto",
    padding: "40px 32px 0",
    borderTop: "1px solid var(--border)",
  },
  lockupRow: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 18,
    marginBottom: 8,
  },
  lockupCell: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "14px 18px",
    border: "1px solid var(--border)",
    borderRadius: 10,
    background: "var(--background-secondary)",
  },
  lockupName: {
    fontSize: 16,
    fontWeight: 700,
    letterSpacing: "-0.01em",
    color: "var(--foreground)",
  },

  markGallery: {
    maxWidth: 1200,
    margin: "0 auto",
    padding: "40px 32px 80px",
    borderTop: "1px solid var(--border)",
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: 700,
    color: "var(--foreground-faint)",
    textTransform: "uppercase",
    letterSpacing: "0.22em",
    marginBottom: 24,
  },
  markRow: { display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 14 },
  markCell: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    alignItems: "center",
    padding: 12,
    border: "1px solid var(--border)",
    borderRadius: 10,
    background: "var(--background-secondary)",
  },
  markPair: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 6,
    width: "100%",
  },
  markBox: {
    height: 56,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 8,
  },
  markName: { fontSize: 12, fontWeight: 700 },
  markTiny: {
    fontSize: 10,
    color: "var(--foreground-faint)",
    display: "flex",
    alignItems: "center",
    gap: 4,
    fontFamily: "var(--font-mono)",
  },

  flagBar: { height: 6, display: "flex" },
};

ReactDOM.createRoot(document.getElementById("root")).render(<Landing />);
