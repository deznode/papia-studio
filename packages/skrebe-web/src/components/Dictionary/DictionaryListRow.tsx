"use client";

import { useEffect, useRef, useState } from "react";
import { LANGUAGE, type DictEntry, type GlossaryEntry } from "@papia/text-core";
import { useDictionaryLabels } from "@/hooks/useDictionaryLabels";
import { XRefBadge } from "@/components/ui/XRefBadge";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";

interface DictionaryListRowProps {
  entry: DictEntry;
  selected: boolean;
  checked: boolean;
  hasFlag: boolean;
  /** When true (any row checked anywhere in the list), the checkbox stays visible. */
  bulkMode: boolean;
  onSelect: () => void;
  onToggleCheck: () => void;
  /**
   * Pre-computed glossary match for this row (spec 049 T-09 / FR-001).
   * Derived in `DictionaryList` from `useCrossRefIndex()` + the row's
   * post-correction `effectiveEnglish` (Risk 2). Null/undefined → no G badge.
   */
  glossaryMatch?: GlossaryEntry | null;
  /**
   * FR-004 row kebab action (spec 049 T-18). When defined, the row exposes a
   * 3-dot button on hover with a single "Create glossary policy" menu item.
   * The handler is invoked with no arguments — the parent already knows
   * which entry the row represents (it owns the per-row callback closure).
   * Disabled-with-tooltip when `entry`'s post-correction English gloss is
   * empty; the parent decides emptiness via `hasEffectiveEnglish`.
   */
  onCreateGlossaryPolicy?: () => void;
  /**
   * Per-row "does this entry have an English gloss?" flag (post-correction).
   * Drives the kebab item's disabled-with-tooltip state. Defaults to true
   * when omitted so older callers without the spec-049 wiring keep working.
   */
  hasEffectiveEnglish?: boolean;
}

/**
 * Single row in the dictionary workbench list pane.
 *
 * Layout: [checkbox] [word] [pos italic] [flag dot if flagged] [english →] [kebab]
 *
 * Checkbox visibility: hidden by default, fades in on row hover (100ms)
 * OR stays visible when the row is checked OR when `bulkMode` is on
 * (i.e. any row in the list is checked). Toggling the checkbox does NOT
 * change `selectedId` — the inputs are separate click targets.
 *
 * Kebab (spec 049 T-18 / FR-004): mirrors the checkbox visibility rules
 * (opacity-0 → 100 on hover). Renders ONLY when `onCreateGlossaryPolicy`
 * is wired; the menu has a single item, disabled with a tooltip when the
 * row's effective English is empty.
 *
 * Selected row: `bg-primary-muted` + 3px primary left strip (inset shadow).
 * Checked (and not selected) row: 5% primary tint.
 */
export function DictionaryListRow({
  entry,
  selected,
  checked,
  hasFlag,
  bulkMode,
  onSelect,
  onToggleCheck,
  glossaryMatch,
  onCreateGlossaryPolicy,
  hasEffectiveEnglish = true,
}: DictionaryListRowProps) {
  const definition = entry.definitions[0];
  const dictLabels = useDictionaryLabels();
  const posLabel = entry.pos ? dictLabels.posAbbr(entry.pos) : null;
  const rowRef = useRef<HTMLDivElement>(null);
  const kebabRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    // Keep the selected row in view when selection advances via ↑/↓
    // (FR-016). `block: 'nearest'` avoids gratuitous jumps for rows that
    // are already on-screen.
    if (selected && rowRef.current) {
      rowRef.current.scrollIntoView({ block: "nearest" });
    }
  }, [selected]);

  useOnClickOutside(kebabRef, () => setMenuOpen(false), menuOpen);

  const rowTint = selected
    ? "bg-primary-muted shadow-[inset_3px_0_0_0_var(--primary)]"
    : checked
      ? "bg-[oklch(from_var(--primary)_l_c_h/0.05)]"
      : "hover:bg-background-secondary";

  const checkboxVisibility =
    bulkMode || checked
      ? "opacity-100"
      : "opacity-0 group-hover/row:opacity-100 focus:opacity-100";

  const kebabVisibility =
    menuOpen || selected
      ? "opacity-100"
      : "opacity-0 group-hover/row:opacity-100 focus-within:opacity-100";

  return (
    <div
      ref={rowRef}
      className={`group/row flex w-full items-center border-b border-border transition-colors ${rowTint}`}
    >
      <span className="flex shrink-0 items-center pr-1 pl-[14px]">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggleCheck}
          aria-label={`Select ${entry.headword}`}
          className={`h-3.5 w-3.5 rounded-[3px] border-[1.5px] border-border-muted accent-primary transition-opacity duration-100 ${checkboxVisibility}`}
        />
      </span>
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className="flex min-w-0 flex-1 items-center gap-2.5 py-[11px] pr-1 pl-1 text-left"
      >
        <span
          lang={LANGUAGE.KRIOLU}
          className={`truncate text-[14px] font-semibold tracking-[-0.005em] ${
            selected ? "text-primary" : "text-foreground"
          }`}
        >
          {entry.headword}
        </span>
        {posLabel ? (
          // Spec 065 FR-005: `--foreground-faint` clears 4.5:1 on the base
          // surfaces but not on the selected row's `bg-primary-muted` tint
          // (measured 4.06:1 in light). Step up to muted when selected — the
          // same move the definition gloss below already makes.
          <span
            className={`text-[11px] italic ${
              selected ? "text-foreground-muted" : "text-foreground-faint"
            }`}
          >
            {posLabel}
          </span>
        ) : null}
        {glossaryMatch ? (
          <XRefBadge
            variant="g"
            title={`Glossary: ${glossaryMatch.policy.toUpperCase()} → ${glossaryMatch.targets.join(
              ", "
            )}`}
          />
        ) : null}
        {hasFlag ? (
          <span
            className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-warning"
            aria-label="Flagged"
          />
        ) : null}
        {definition ? (
          <span
            className={`ml-auto max-w-[55%] truncate text-[12.5px] ${
              selected ? "text-foreground" : "text-foreground-muted"
            }`}
          >
            {definition.gloss}
          </span>
        ) : null}
      </button>
      {onCreateGlossaryPolicy ? (
        <div
          ref={kebabRef}
          className={`relative flex shrink-0 items-center pr-3 pl-1 transition-opacity duration-100 ${kebabVisibility}`}
        >
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={`Actions for ${entry.headword}`}
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((open) => !open);
            }}
            className="grid h-6 w-6 place-items-center rounded-[5px] border border-transparent text-foreground-muted hover:border-border hover:text-foreground"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden
            >
              <circle cx="2.5" cy="6" r="1" fill="currentColor" />
              <circle cx="6" cy="6" r="1" fill="currentColor" />
              <circle cx="9.5" cy="6" r="1" fill="currentColor" />
            </svg>
          </button>
          {menuOpen ? (
            <div
              role="menu"
              aria-label="Entry actions"
              className="absolute top-[28px] right-1 z-20 w-[228px] rounded-lg border border-border bg-popover p-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                disabled={!hasEffectiveEnglish}
                title={
                  hasEffectiveEnglish ? undefined : "Add an English gloss first"
                }
                onClick={() => {
                  if (!hasEffectiveEnglish) return;
                  setMenuOpen(false);
                  onCreateGlossaryPolicy();
                }}
                className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground hover:bg-background-secondary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z" />
                  <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20" />
                </svg>
                Create glossary policy
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
