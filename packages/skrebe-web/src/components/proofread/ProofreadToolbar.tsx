/**
 * ProofreadToolbar — collapsed `[Proofread ▾]` dropdown trigger.
 *
 * **W1 refactor (post-spec-050):** the original two-band layout (separate
 * `Header` + `ProofreadToolbar`) has been merged into a single consolidated
 * header. This component now renders ONLY the dropdown trigger — Register
 * and Skip-style controls live inside the menu under a `RUN OPTIONS`
 * section, and the right-aligned `✦ Hover…` hint is gone (the gutter ✦
 * is self-revealing). The trigger is intended to be slotted into
 * `Header`'s desktop right cluster via the `proofreadAction` slot.
 *
 * **Per-run only:** Register and skipStyle are not persisted — the parent
 * holds them in `useState` and re-passes them into the proofread request
 * on each run (FR-005). This is intentional; the spec wants the curator
 * to pick the register fresh each time so "formal" doesn't accidentally
 * stick across documents.
 */

"use client";

import { useRef, useState } from "react";

import { useOnClickOutside } from "@/hooks/useOnClickOutside";

export type ProofreadRegister = "neutral" | "formal" | "informal";

export interface ProofreadToolbarProps {
  register: ProofreadRegister;
  skipStyle: boolean;
  /** When true, button is in a loading state and the menu is disabled. */
  isBusy?: boolean;
  onRunWholeDoc: () => void;
  onRunSelection: () => void;
  onRegisterChange: (register: ProofreadRegister) => void;
  onSkipStyleChange: (skipStyle: boolean) => void;
}

export function ProofreadToolbar({
  register,
  skipStyle,
  isBusy = false,
  onRunWholeDoc,
  onRunSelection,
  onRegisterChange,
  onSkipStyleChange,
}: ProofreadToolbarProps): React.ReactElement {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useOnClickOutside(menuRef, () => setMenuOpen(false), menuOpen);

  function pick(action: "whole" | "selection") {
    setMenuOpen(false);
    if (action === "whole") onRunWholeDoc();
    else onRunSelection();
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        className="inline-flex h-7 items-center gap-1 rounded-md border border-transparent bg-primary px-3 text-[11px] font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        onClick={() => setMenuOpen((open) => !open)}
        disabled={isBusy}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        title="AI-assisted proofread suggestions"
      >
        {isBusy ? "Proofreading…" : "Proofread"}
        <span aria-hidden="true">▾</span>
      </button>
      {menuOpen && (
        <div
          role="menu"
          className="absolute top-full right-0 z-30 mt-1 w-72 rounded-lg border border-border bg-popover p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            className="w-full rounded-md px-2.5 py-2 text-left hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
            onClick={() => pick("whole")}
          >
            <div className="text-[13px] font-semibold text-foreground">
              Whole document
            </div>
            <div className="text-[11px] text-foreground-muted">
              Review every paragraph in the right rail
            </div>
          </button>
          <button
            type="button"
            role="menuitem"
            className="w-full rounded-md px-2.5 py-2 text-left hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
            onClick={() => pick("selection")}
          >
            <div className="text-[13px] font-semibold text-foreground">
              Selection
            </div>
            <div className="text-[11px] text-foreground-muted">
              Just the paragraph with your cursor
            </div>
          </button>

          <div className="my-1 border-t border-border" />

          <div className="px-2.5 pt-2 pb-1 text-[10px] font-bold tracking-[0.1em] text-foreground-faint uppercase">
            Run options
          </div>

          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
            <label
              htmlFor="proofread-register"
              className="text-[12px] text-foreground-muted"
            >
              Register
            </label>
            <select
              id="proofread-register"
              className="rounded-md border border-border bg-background px-2 py-1 text-[12px] text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
              value={register}
              onChange={(event) =>
                onRegisterChange(event.target.value as ProofreadRegister)
              }
              disabled={isBusy}
            >
              <option value="neutral">Neutral</option>
              <option value="formal">Formal</option>
              <option value="informal">Informal</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-[12px] text-foreground-muted">
            <span>Skip style rewrites</span>
            <input
              type="checkbox"
              className="rounded border-border accent-primary"
              checked={skipStyle}
              onChange={(event) => onSkipStyleChange(event.target.checked)}
              disabled={isBusy}
            />
          </label>
        </div>
      )}
    </div>
  );
}
