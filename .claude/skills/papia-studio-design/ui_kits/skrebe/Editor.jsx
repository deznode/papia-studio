// Skrebe — Editor.jsx
const { useState: useStateE } = React;

function Editor({ draft, onBack }) {
  const [text, setText] = useStateE(draft?.body || "");
  const [tab, setTab] = useStateE("kriolu"); // english | kriolu | preview
  const [lints, setLints] = useStateE([
    {
      word: "tcheka",
      kind: "error",
      note: '"tcheka" isn\'t ALUPEC. Try "txeka" or "verifiká".',
    },
    {
      word: "creole",
      kind: "avoid",
      note: 'Use "Kriolu" or "Kabuverdianu" instead.',
    },
  ]);

  return (
    <div style={editorS.wrap}>
      <div style={editorS.top}>
        <button onClick={onBack} style={editorS.back}>
          ← All drafts
        </button>
        <input
          defaultValue={draft?.title || "Untitled"}
          style={editorS.title}
        />
        <div style={editorS.savedPill}>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          >
            <path
              d="M5 13l4 4L19 7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Saved locally
        </div>
        <button style={editorS.share}>Save & share</button>
      </div>

      <div style={editorS.tabs}>
        {[
          ["english", "English"],
          ["kriolu", "Kriolu (ALUPEC)"],
          ["preview", "Preview"],
        ].map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            style={{
              ...editorS.tab,
              ...(tab === k ? editorS.tabActive : {}),
            }}
          >
            {l}
          </button>
        ))}
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <button style={editorS.ghost}>Try another version</button>
          <button style={editorS.secondary}>Check my Kriolu</button>
        </div>
      </div>

      <div style={editorS.body}>
        <div style={editorS.editor}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Bu ta papia. Nu ta skrebe…"
            style={editorS.textarea}
          />
        </div>
        <aside style={editorS.aside}>
          <div style={editorS.asideEyebrow}>Lint · 2 issues</div>
          {lints.map((l, i) => (
            <div key={i} style={editorS.lintRow}>
              <span
                style={{
                  ...editorS.lintTag,
                  ...(l.kind === "error" ? editorS.lintErr : editorS.lintAvoid),
                }}
              >
                {l.kind === "error" ? "Error" : "Avoid"}
              </span>
              <div>
                <div
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 13,
                    color: "var(--foreground)",
                  }}
                >
                  {l.word}
                </div>
                <div
                  style={{
                    fontSize: 13,
                    color: "var(--foreground-muted)",
                    marginTop: 2,
                  }}
                >
                  {l.note}
                </div>
              </div>
            </div>
          ))}
          <div style={{ ...editorS.asideEyebrow, marginTop: 24 }}>Glossary</div>
          <div style={editorS.glossRow}>
            <span style={editorS.policyMust}>Must</span>
            <span style={editorS.glossWord}>Kriolu</span>
          </div>
          <div style={editorS.glossRow}>
            <span style={editorS.policyShould}>Should</span>
            <span style={editorS.glossWord}>skola</span>
          </div>
          <div style={editorS.glossRow}>
            <span style={editorS.policyAvoid}>Avoid</span>
            <span style={editorS.glossWord}>creole</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

const editorS = {
  wrap: { maxWidth: 1120, margin: "0 auto", padding: "24px" },
  top: { display: "flex", alignItems: "center", gap: 12, marginBottom: 16 },
  back: {
    background: "transparent",
    border: 0,
    color: "var(--foreground-muted)",
    fontSize: 13,
    cursor: "pointer",
    fontWeight: 500,
  },
  title: {
    flex: 1,
    border: 0,
    fontSize: 20,
    fontWeight: 700,
    letterSpacing: "-0.01em",
    background: "transparent",
    outline: "none",
    color: "var(--foreground)",
  },
  savedPill: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    fontSize: 12,
    color: "var(--success)",
    fontWeight: 600,
  },
  share: {
    background: "var(--primary)",
    color: "#fff",
    border: 0,
    padding: "8px 14px",
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },

  tabs: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    borderBottom: "1px solid var(--border)",
    marginBottom: 0,
  },
  tab: {
    background: "transparent",
    border: 0,
    padding: "10px 14px",
    fontSize: 13,
    fontWeight: 500,
    color: "var(--foreground-muted)",
    cursor: "pointer",
    borderBottom: "2px solid transparent",
    marginBottom: -1,
  },
  tabActive: {
    color: "var(--foreground)",
    borderBottomColor: "var(--primary)",
  },
  ghost: {
    background: "transparent",
    border: 0,
    color: "var(--foreground-muted)",
    padding: "6px 10px",
    fontSize: 13,
    fontWeight: 500,
    cursor: "pointer",
    borderRadius: 5,
  },
  secondary: {
    background: "var(--background)",
    border: "1px solid var(--border)",
    color: "var(--foreground)",
    padding: "6px 12px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    borderRadius: 5,
  },

  body: {
    display: "grid",
    gridTemplateColumns: "1fr 320px",
    gap: 24,
    marginTop: 24,
  },
  editor: {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    minHeight: 420,
    padding: 28,
  },
  textarea: {
    width: "100%",
    minHeight: 380,
    border: 0,
    outline: "none",
    resize: "none",
    background: "transparent",
    fontFamily: "var(--font-sans)",
    fontSize: 16,
    lineHeight: 1.6,
    color: "var(--foreground)",
  },

  aside: {
    background: "var(--background-secondary)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: 18,
  },
  asideEyebrow: {
    fontSize: 10,
    fontWeight: 700,
    color: "var(--foreground-faint)",
    textTransform: "uppercase",
    letterSpacing: "0.18em",
    marginBottom: 10,
  },
  lintRow: {
    display: "flex",
    gap: 10,
    padding: "10px 0",
    borderBottom: "1px solid var(--border)",
  },
  lintTag: {
    fontSize: 9,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    padding: "2px 5px",
    borderRadius: 3,
    height: "fit-content",
    flexShrink: 0,
  },
  lintErr: {
    background: "oklch(from var(--destructive) l c h / 0.12)",
    color: "var(--destructive)",
  },
  lintAvoid: {
    background: "oklch(from var(--warning) l c h / 0.14)",
    color: "oklch(0.45 0.15 68)",
  },

  glossRow: { display: "flex", gap: 8, alignItems: "center", padding: "6px 0" },
  glossWord: {
    fontFamily: "var(--font-mono)",
    fontSize: 13,
    color: "var(--foreground)",
  },
  policyMust: {
    fontSize: 9,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    padding: "2px 5px",
    borderRadius: 3,
    background: "oklch(from var(--primary) l c h / 0.12)",
    color: "var(--primary)",
  },
  policyShould: {
    fontSize: 9,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    padding: "2px 5px",
    borderRadius: 3,
    background: "oklch(from var(--warning) l c h / 0.14)",
    color: "oklch(0.45 0.15 68)",
  },
  policyAvoid: {
    fontSize: 9,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    padding: "2px 5px",
    borderRadius: 3,
    background: "oklch(from var(--destructive) l c h / 0.12)",
    color: "var(--destructive)",
  },
};

Object.assign(window, { Editor });
