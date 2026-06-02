/**
 * ProofreadToolbar — `[Proofread ▾]` menu + Register select + Skip-style
 * checkbox above the monolingual editor (T-14).
 *
 * Visual contract: `.claude-design/skrebe-proofread/design_handoff_proofread_mode/proofread.css`
 * `.pf-toolbar` + `.menu-*` rules + screenshot `01-editor-monolingual.png`.
 *
 * **Per-run only**: register and skipStyle are not persisted to Dexie or
 * localStorage — the parent holds them in `useState` and re-passes them
 * into the proofread request on each run (FR-005). This is intentional;
 * the spec wants the curator to pick the register fresh each time so
 * "formal" doesn't accidentally stick across documents.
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
    <div
      className="flex items-center gap-2 border-b border-border bg-card px-3.5 py-2"
      role="toolbar"
      aria-label="Proofread toolbar"
    >
      <div ref={menuRef} className="relative">
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-md border border-transparent bg-primary px-3 py-1.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          onClick={() => setMenuOpen((open) => !open)}
          disabled={isBusy}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
        >
          {isBusy ? "Proofreading…" : "Proofread"}
          <span aria-hidden="true">▾</span>
        </button>
        {menuOpen && (
          <div
            role="menu"
            className="absolute top-full left-0 z-30 mt-1 w-64 rounded-lg border border-border bg-popover p-1 shadow-lg"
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
          </div>
        )}
      </div>

      <label
        htmlFor="proofread-register"
        className="ml-1 text-[10px] font-bold tracking-[0.1em] text-foreground-faint uppercase"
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

      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-foreground-muted">
        <input
          type="checkbox"
          className="rounded border-border accent-primary"
          checked={skipStyle}
          onChange={(event) => onSkipStyleChange(event.target.checked)}
          disabled={isBusy}
        />
        Skip style rewrites
      </label>

      <span
        className="ml-auto text-[10px] font-bold tracking-[0.1em] text-foreground-faint uppercase"
        aria-hidden="true"
      >
        ✦ Hover a paragraph to quick polish
      </span>
    </div>
  );
}
