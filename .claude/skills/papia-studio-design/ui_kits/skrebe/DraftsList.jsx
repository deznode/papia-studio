// Skrebe — DraftsList.jsx
const { useState: useStateDL } = React;

function DraftCard({ title, body, date, chars, onOpen }) {
  const [hover, setHover] = useStateDL(false);
  return (
    <div
      onClick={onOpen}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: hover ? "var(--background-secondary)" : "var(--card)",
        border: `1px solid ${hover ? "oklch(from var(--primary) l c h / 0.3)" : "var(--border)"}`,
        borderRadius: 12,
        padding: 24,
        cursor: "pointer",
        boxShadow: hover ? "var(--shadow-md)" : "var(--shadow-sm)",
        transition: "all 150ms ease",
      }}
    >
      <div
        style={{
          fontSize: 16,
          fontWeight: 600,
          color: "var(--foreground)",
          letterSpacing: "-0.01em",
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontSize: 14,
          color: "var(--foreground-muted)",
          marginTop: 8,
          lineHeight: 1.5,
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {body}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: 18,
        }}
      >
        <span
          style={{
            fontSize: 12,
            color: "var(--foreground-faint)",
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            gap: 5,
          }}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" strokeLinecap="round" />
          </svg>
          {date}
        </span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: "var(--foreground-faint)",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            border: "1px solid var(--border)",
            borderRadius: 4,
            padding: "2px 6px",
            background: "var(--background)",
          }}
        >
          {chars} chars
        </span>
      </div>
    </div>
  );
}

function DraftsList({ drafts, onOpen, onCreate }) {
  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "40px 24px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          marginBottom: 8,
        }}
      >
        <h1
          style={{
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            margin: 0,
            color: "var(--foreground)",
          }}
        >
          My drafts
        </h1>
        <button
          onClick={onCreate}
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
            border: 0,
            padding: "10px 18px",
            borderRadius: 6,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
          Make a draft
        </button>
      </div>
      <p
        style={{
          fontSize: 14,
          color: "var(--foreground-muted)",
          margin: "0 0 28px 0",
        }}
      >
        Translate from English, then polish the Kriolu in a friendly editor.
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
          gap: 16,
        }}
      >
        {drafts.map((d, i) => (
          <DraftCard key={i} {...d} onOpen={() => onOpen(i)} />
        ))}
      </div>
    </div>
  );
}

Object.assign(window, { DraftCard, DraftsList });
