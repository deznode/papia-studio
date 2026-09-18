"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Lightbulb } from "lucide-react";
import type { CSSProperties } from "react";
import type { WordAlternative } from "@papia/text-core";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { capitalizeLead, hasLeadingCapital } from "@/lib/editor/alternatives";

export interface AlternativesPopoverProps {
  /** The queried caret word, in its original casing (drives header chip + case preview). */
  word: string;
  alternatives: WordAlternative[];
  anchor: { top: number; left: number } | null;
  onInsert: (alt: WordAlternative) => void;
  onClose: () => void;
}

const PF = "var(--primary-foreground)";

/** Right-aligned pill text: dialect rows show the bucket name, not "dialect". */
/**
 * The pill names what kind of alternative a row is. `kind` and `dialect` are
 * identifiers from the knowledge graph, so each is looked up rather than
 * printed — a raw `synonym` or `common` would be English on a `/kea` page.
 */
function pillText(alt: WordAlternative, t: (key: string) => string): string {
  if (alt.kind === "dialect" && alt.dialect) {
    return t(`dialects.${alt.dialect}`);
  }
  return t(`kinds.${alt.kind}`);
}

const BASE_PILL: CSSProperties = {
  marginLeft: "auto",
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.02em",
  textTransform: "lowercase",
  borderRadius: 999,
  padding: "2px 8px",
};

/** Per-kind pill colors (handoff); selected → translucent-white on primary. */
function pillStyle(alt: WordAlternative, selected: boolean): CSSProperties {
  const base = BASE_PILL;
  if (selected)
    return { ...base, color: PF, background: "oklch(1 0 0 / 0.22)" };
  if (alt.kind === "canonical")
    return {
      ...base,
      color: "var(--primary)",
      background: "var(--primary-muted)",
    };
  if (alt.kind === "synonym")
    return {
      ...base,
      color: "var(--foreground-muted)",
      background: "var(--background-tertiary)",
    };
  // dialect — gold derived from --accent (both color + tint flip per theme,
  // mirroring the canonical pill's own `var(--primary)` on `--primary-muted`).
  return {
    ...base,
    color: "var(--accent)",
    background: "oklch(from var(--accent) l c h / 0.18)",
  };
}

export function AlternativesPopover({
  word,
  alternatives,
  anchor,
  onInsert,
  onClose,
}: AlternativesPopoverProps) {
  const t = useTranslations("alternatives");
  const [selected, setSelected] = useState(0);
  // Reset the highlight when the queried word changes. Render-time reset (store
  // the previous prop) is React's recommended alternative to a setState effect.
  const [seenWord, setSeenWord] = useState(word);
  if (word !== seenWord) {
    setSeenWord(word);
    setSelected(0);
  }
  const ref = useRef<HTMLDivElement>(null);

  const empty = alternatives.length === 0;
  const wasCapitalized = hasLeadingCapital(word);

  // Focus the container so it receives key events immediately on open.
  useEffect(() => {
    if (anchor) ref.current?.focus();
  }, [anchor]);

  // Close on outside pointer-down (the handoff's "close on blur / outside click").
  useOnClickOutside(ref, onClose, anchor !== null);

  if (!anchor) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelected((i) => Math.min(i + 1, alternatives.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelected((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && !empty) {
      e.preventDefault();
      const chosen = alternatives[selected];
      if (chosen) onInsert(chosen);
    }
  };

  const footHint = empty ? t("footHintEmpty") : t("footHint");
  const selectedAlt = alternatives[selected];
  const preview =
    wasCapitalized && !empty && selectedAlt
      ? { from: word, to: capitalizeLead(selectedAlt.word) }
      : null;

  return (
    // Container owns focus + keydown (handoff §Container). Tokens --popover /
    // --border exist at :root; rounded-lg (=8px) + font-mono/-sans come from the
    // Tailwind theme.
    <div
      ref={ref}
      role="listbox"
      aria-label={t("ariaLabel", { word })}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="fixed z-50 rounded-lg font-sans outline-none"
      style={{
        top: anchor.top + 6,
        left: anchor.left,
        width: 288,
        background: "var(--popover)",
        border: "1px solid var(--border)",
        boxShadow: "0 10px 15px oklch(0 0 0 / 0.1)",
        color: "var(--foreground)",
      }}
    >
      {/* Header — lightbulb + ALTERNATIVES eyebrow + query-word mono chip */}
      <div
        className="flex items-center gap-2"
        style={{
          padding: "9px 12px 8px",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <Lightbulb
          size={14}
          strokeWidth={1.9}
          aria-hidden
          style={{ color: "var(--primary)", flexShrink: 0 }}
        />
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            color: "var(--foreground-faint)",
          }}
        >
          {t("title")}
        </span>
        <span
          className="font-mono"
          style={{
            marginLeft: "auto",
            fontSize: 12.5,
            fontWeight: 600,
            color: "var(--foreground)",
            background: "var(--background-tertiary)",
            borderRadius: 5,
            padding: "1px 7px",
          }}
        >
          {word}
        </span>
      </div>

      {/* Body */}
      {empty ? (
        <div style={{ padding: "20px 16px 22px", textAlign: "center" }}>
          <div
            style={{
              fontSize: 13.5,
              fontWeight: 600,
              color: "var(--foreground-muted)",
            }}
          >
            {t("emptyTitle")}
          </div>
          <div
            style={{
              fontSize: 12,
              lineHeight: 1.5,
              marginTop: 5,
              color: "var(--foreground-faint)",
            }}
          >
            {t("emptyBody")}
          </div>
        </div>
      ) : (
        <div style={{ padding: "5px 0" }}>
          {alternatives.map((alt, i) => {
            const isSel = i === selected;
            return (
              <div
                key={`${alt.kind}:${alt.word}`}
                role="option"
                aria-selected={isSel}
                onMouseEnter={() => setSelected(i)}
                onClick={() => onInsert(alt)}
                className="flex items-center"
                style={{
                  gap: 8,
                  padding: "8px 12px",
                  margin: "0 6px",
                  borderRadius: 7,
                  minHeight: 20,
                  cursor: "pointer",
                  background: isSel ? "var(--primary)" : undefined,
                }}
              >
                <span
                  className="font-mono"
                  style={{
                    fontSize: 13.5,
                    fontWeight: 600,
                    letterSpacing: "-0.01em",
                    color: isSel ? PF : "var(--foreground)",
                  }}
                >
                  {wasCapitalized ? capitalizeLead(alt.word) : alt.word}
                </span>
                <span style={pillStyle(alt, isSel)}>{pillText(alt, t)}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer — REQUIRED keyboard hint (+ case-preservation micro-preview) */}
      <div
        className="flex items-center"
        style={{
          gap: 10,
          padding: "7px 12px",
          borderTop: "1px solid var(--border)",
          background: "var(--background-secondary)",
        }}
      >
        <span
          className="font-mono"
          style={{ fontSize: 10.5, color: "var(--foreground-faint)" }}
        >
          {footHint}
        </span>
        {preview && (
          <span
            style={{
              marginLeft: "auto",
              fontSize: 10.5,
              color: "var(--foreground-faint)",
            }}
          >
            {t("keeps")}{" "}
            <span
              className="font-mono"
              style={{ color: "var(--foreground-muted)" }}
            >
              {preview.from}
            </span>
            →
            <span className="font-mono" style={{ color: "var(--primary)" }}>
              {preview.to}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
