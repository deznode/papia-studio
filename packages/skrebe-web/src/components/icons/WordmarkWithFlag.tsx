type WordmarkWithFlagProps = {
  word: string;
  /** Optional preceding bold word. With accent="Papia" and word="Studio" you get "Papia Studio". */
  accent?: string;
  /** Wordmark font-size in px. Flag-bar height auto-derives at 8% of this. */
  size?: number;
  subtitle?: string;
  className?: string;
};

export function WordmarkWithFlag({
  word,
  accent,
  size = 64,
  subtitle,
  className,
}: WordmarkWithFlagProps) {
  const barHeight = Math.max(3, Math.round(size * 0.08));

  return (
    <div
      className={className}
      style={{
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: size * 0.18,
        fontFamily: "var(--font-sans)",
      }}
    >
      <div
        style={{
          fontSize: size,
          lineHeight: 0.95,
          letterSpacing: "-0.04em",
          color: "var(--foreground)",
          fontWeight: 800,
        }}
      >
        {accent ? (
          <>
            <span style={{ fontWeight: 800 }}>{accent}</span>{" "}
            <span style={{ fontWeight: 500, color: "var(--foreground-muted)" }}>
              {word}
            </span>
          </>
        ) : (
          word
        )}
      </div>
      <div
        aria-hidden
        style={{
          width: "100%",
          display: "flex",
          height: barHeight,
          borderRadius: 1,
          overflow: "hidden",
        }}
      >
        <div style={{ flex: 4, background: "var(--flag-blue, #2B4ACB)" }} />
        <div style={{ flex: 1, background: "var(--flag-gold, #E5C24B)" }} />
        <div style={{ flex: 1, background: "var(--flag-red, #C0392B)" }} />
      </div>
      {subtitle && (
        <div
          style={{
            fontSize: size * 0.22,
            color: "var(--foreground-muted)",
            marginTop: size * 0.06,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
}
