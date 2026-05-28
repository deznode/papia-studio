// Papia ASR — RecordingInterface.jsx
const { useState: usePR, useEffect: usePE } = React;

function PapiaIcon({ size = 28 }) {
  // Sonu — Papia ASR's product mark. Speech bubble holding a waveform,
  // a chevron, and a gold cursor. "Speech becomes text, in one tile."
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="7" fill="var(--primary, #2B4ACB)" />
      <path
        d="M7 7 H25 a1.5 1.5 0 0 1 1.5 1.5 V18.5 a1.5 1.5 0 0 1 -1.5 1.5 H13 L9 24 V20 H7 a1.5 1.5 0 0 1 -1.5 -1.5 V8.5 A1.5 1.5 0 0 1 7 7 Z"
        stroke="white"
        strokeWidth="1.4"
        strokeLinejoin="round"
        opacity="0.95"
      />
      <g stroke="white" strokeWidth="1.2" strokeLinecap="round">
        <line x1="9" y1="13.5" x2="9" y2="13.5" />
        <line x1="11" y1="11.5" x2="11" y2="15.5" />
        <line x1="13" y1="10" x2="13" y2="17" />
        <line x1="15" y1="11" x2="15" y2="16" />
      </g>
      <path
        d="M17.5 11 L20.5 13.5 L17.5 16"
        stroke="white"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="22" y="11" width="1.8" height="5.5" rx="0.5" fill="#E5A83B" />
    </svg>
  );
}

function RecordingInterface() {
  const [state, setState] = usePR("idle"); // idle | recording | transcribing | done
  const [seconds, setSeconds] = usePR(0);
  const [transcript, setTranscript] = usePR("");

  usePE(() => {
    let t;
    if (state === "recording")
      t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [state]);

  usePE(() => {
    const onKey = (e) => {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (state === "idle") start();
        else if (state === "recording") stop();
      }
      if (e.code === "Escape") reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function start() {
    setState("recording");
    setSeconds(0);
    setTranscript("");
  }
  function stop() {
    setState("transcribing");
    setTimeout(() => {
      setTranscript(
        "Bu ta papia, nu ta skrebe. Kriolu é nos. Hoji nu sta na ilha di Santiagu, ku nos amigus, ta konta storia di nos terra."
      );
      setState("done");
    }, 1400);
  }
  function reset() {
    setState("idle");
    setSeconds(0);
    setTranscript("");
  }

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div style={pr.wrap}>
      <div style={pr.eyebrow}>PAPIA ASR · OFFLINE</div>
      <h1 style={pr.title}>Bu ta papia. Nu ta skrebe.</h1>
      <p style={pr.sub}>
        Speak Kriolu. Papia turns it into text — locally, on your machine.
      </p>

      <div style={pr.stage}>
        <button
          onClick={
            state === "recording" ? stop : state === "idle" ? start : reset
          }
          disabled={state === "transcribing"}
          style={{
            ...pr.recordBtn,
            background:
              state === "recording" ? "var(--destructive)" : "var(--primary)",
            boxShadow:
              state === "recording"
                ? "0 0 0 0 oklch(0.577 0.245 27 / 0.5)"
                : "0 8px 24px oklch(0.546 0.245 264 / 0.25)",
            animation:
              state === "recording" ? "recordingPulse 1.6s infinite" : "none",
          }}
        >
          {state === "idle" && (
            <svg width="34" height="34" viewBox="0 0 24 24" fill="white">
              <rect x="9" y="3" width="6" height="12" rx="3" />
              <path
                d="M5 11a7 7 0 0 0 14 0M12 18v3"
                stroke="white"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
          )}
          {state === "recording" && (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
              <rect x="5" y="5" width="14" height="14" rx="2" />
            </svg>
          )}
          {state === "transcribing" && (
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2"
            >
              <path d="M12 2v4M12 18v4M22 12h-4M6 12H2" strokeLinecap="round">
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 12 12"
                  to="360 12 12"
                  dur="1s"
                  repeatCount="indefinite"
                />
              </path>
            </svg>
          )}
          {state === "done" && (
            <svg
              width="30"
              height="30"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
            >
              <path
                d="M5 13l4 4L19 7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>

        <div style={pr.timer}>
          {state === "recording"
            ? mmss
            : state === "transcribing"
              ? "Transcribing…"
              : state === "done"
                ? "Done"
                : "Ready"}
        </div>
        <div style={pr.hint}>
          {state === "idle" &&
            "Press Space or Enter to start recording • Esc to cancel"}
          {state === "recording" && "Press Space or Enter to stop"}
          {state === "done" && "Press Esc to record again"}
        </div>
      </div>

      {transcript && (
        <div style={pr.transcript}>
          <div style={pr.eyebrow}>TRANSCRIPT · KRIOLU</div>
          <p style={pr.transcriptText}>{transcript}</p>
          <div style={pr.actions}>
            <button style={pr.ghost}>Suggest a fix</button>
            <button style={pr.secondary}>Copy</button>
            <button style={pr.primary}>Open in Skrebe</button>
          </div>
        </div>
      )}

      <style>{`@keyframes recordingPulse { 0% { box-shadow: 0 0 0 0 oklch(0.577 0.245 27 / 0.5);} 70% { box-shadow: 0 0 0 22px oklch(0.577 0.245 27 / 0);} 100% { box-shadow: 0 0 0 0 oklch(0.577 0.245 27 / 0);} }`}</style>
    </div>
  );
}

const pr = {
  wrap: {
    maxWidth: 720,
    margin: "0 auto",
    padding: "60px 24px",
    textAlign: "center",
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: 700,
    color: "var(--foreground-faint)",
    textTransform: "uppercase",
    letterSpacing: "0.2em",
    marginBottom: 16,
  },
  title: {
    fontSize: 42,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    margin: "0 0 12px",
    color: "var(--foreground)",
  },
  sub: {
    fontSize: 16,
    color: "var(--foreground-muted)",
    margin: "0 0 60px",
    lineHeight: 1.5,
  },
  stage: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 18,
    padding: "24px 0",
  },
  recordBtn: {
    width: 96,
    height: 96,
    borderRadius: "50%",
    border: 0,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "background 200ms",
  },
  timer: {
    fontFamily: "var(--font-mono)",
    fontSize: 24,
    fontWeight: 600,
    color: "var(--foreground)",
    minHeight: 32,
  },
  hint: { fontSize: 13, color: "var(--foreground-faint)" },
  transcript: {
    marginTop: 60,
    padding: 28,
    background: "var(--background-secondary)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    textAlign: "left",
  },
  transcriptText: {
    fontSize: 18,
    lineHeight: 1.6,
    color: "var(--foreground)",
    margin: "12px 0 20px",
    fontFamily: "var(--font-mono)",
  },
  actions: { display: "flex", gap: 8, justifyContent: "flex-end" },
  ghost: {
    background: "transparent",
    border: 0,
    color: "var(--foreground-muted)",
    padding: "8px 12px",
    fontSize: 13,
    fontWeight: 500,
    cursor: "pointer",
    borderRadius: 5,
  },
  secondary: {
    background: "var(--background)",
    border: "1px solid var(--border)",
    color: "var(--foreground)",
    padding: "8px 14px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    borderRadius: 5,
  },
  primary: {
    background: "var(--primary)",
    color: "#fff",
    border: 0,
    padding: "8px 14px",
    borderRadius: 5,
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
};

Object.assign(window, { RecordingInterface, PapiaIcon });
