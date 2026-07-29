// Papia ASR — App.jsx
function PapiaApp() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--background)",
        color: "var(--foreground)",
      }}
    >
      <header
        style={{
          height: 56,
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          padding: "0 24px",
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "oklch(from var(--background) l c h / 0.85)",
          backdropFilter: "blur(8px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <PapiaIcon size={28} />
          <span
            style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.01em" }}
          >
            Papia
          </span>
          <span
            style={{
              fontSize: 13,
              color: "var(--foreground-faint)",
              fontStyle: "italic",
            }}
          >
            — Bu ta papia. Nu ta skrebe.
          </span>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
          <a
            style={{
              fontSize: 14,
              color: "var(--foreground)",
              fontWeight: 500,
              padding: "6px 10px",
              borderRadius: 6,
              background: "var(--background-tertiary)",
            }}
          >
            Record
          </a>
          <a
            style={{
              fontSize: 14,
              color: "var(--foreground-muted)",
              fontWeight: 500,
              padding: "6px 10px",
              borderRadius: 6,
            }}
          >
            History
          </a>
          <a
            style={{
              fontSize: 14,
              color: "var(--foreground-muted)",
              fontWeight: 500,
              padding: "6px 10px",
              borderRadius: 6,
            }}
          >
            Skrebe
          </a>
        </div>
      </header>
      <RecordingInterface />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<PapiaApp />);
