"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { nanoid } from "nanoid";
import type {
  DictEntry,
  GlossaryEntry,
  GlossaryPolicy,
} from "@papia/text-core";
import { Modal } from "@/components/ui/Modal";
import { GlobalGlossaryService } from "@/lib/storage/global-glossary";

/**
 * Per-policy CSS-var token name. Mirrors `PolicyChip.POLICY_TOKEN` so the
 * segmented control's active tint matches the chip the user will see in
 * `EntryDetail` after save.
 */
const POLICY_VAR: Record<GlossaryPolicy, string> = {
  must: "--success",
  should: "--warning",
  avoid: "--destructive",
};

const POLICIES: GlossaryPolicy[] = ["must", "should", "avoid"];

interface CreateGlossaryPolicyModalProps {
  open: boolean;
  onClose: () => void;
  /**
   * Dictionary entry the composer was launched from. Used for the eyebrow
   * label (headword · dialect). The modal NEVER reads prefill data from
   * the entry directly — callers must compute and pass the post-correction
   * `effective*` values explicitly (Risk 2 from spec 049).
   */
  entry: DictEntry | null;
  /** Post-correction English gloss → prefills `source`. */
  effectiveEnglish: string;
  /** Post-correction headword → prefills `targets[0]`. */
  effectiveHeadword: string;
  /** Optional example sentence from the dictionary entry → prefills `context`. */
  prefillContext?: string;
  /** Optional editor note (typically `correction.notes`) → prefills `notes`. */
  prefillNotes?: string;
  /**
   * Live global glossary snapshot for the case-insensitive duplicate guard
   * (FR-004 — banner under the source field with click-through). Caller
   * must keep this reactive via `useLiveQuery` so the warning fires within
   * one tick of any external glossary write.
   */
  existingGlossary: GlossaryEntry[];
  /**
   * Called after a successful save. Receives the created entry so the
   * parent can close the modal + show a transient confirmation if desired.
   * The modal itself calls `onClose` first, so handlers shouldn't repeat it.
   */
  onCreated?: (created: GlossaryEntry) => void;
}

/**
 * FR-004 composer — "Create glossary policy" modal launched from a
 * dictionary entry. 560px on the spec-047 Modal shell.
 *
 * Pre-fill rules (per spec 049 FR-004):
 * - `source = effectiveEnglish` (the post-correction gloss)
 * - `targets = [effectiveHeadword]` (the post-correction headword, mono chip)
 * - `policy = 'should'` (default)
 * - `context = entry.examples[0]?.kr` (if present)
 * - `notes = entry.notes` (if present)
 *
 * Duplicate guard: case-insensitive `source` lookup against
 * `existingGlossary`. When a hit exists, a warning banner appears under the
 * source field with click-through to `/glossary?selectedId={existing.id}`
 * (the link 404s until W6 ships the route — verified via Playwright in W7).
 *
 * Keys: ⌘⏎ submits, Esc closes (Modal shell). Required fields: non-empty
 * trimmed `source`, at least one `target`, `policy` always set.
 */
export function CreateGlossaryPolicyModal({
  open,
  onClose,
  entry,
  effectiveEnglish,
  effectiveHeadword,
  prefillContext = "",
  prefillNotes = "",
  existingGlossary,
  onCreated,
}: CreateGlossaryPolicyModalProps) {
  const titleId = useId();
  const sourceInputId = useId();
  const targetsInputId = useId();
  const contextInputId = useId();
  const notesInputId = useId();

  const [source, setSource] = useState(effectiveEnglish);
  const [targets, setTargets] = useState<string[]>(
    effectiveHeadword ? [effectiveHeadword] : []
  );
  const [chipDraft, setChipDraft] = useState("");
  const [policy, setPolicy] = useState<GlossaryPolicy>("should");
  const [context, setContext] = useState(prefillContext);
  const [notes, setNotes] = useState(prefillNotes);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset every time the modal re-opens (or the entry identity changes
  // while open) so reopening on a different row never leaks prior prefill.
  useEffect(() => {
    if (!open) return;
    setSource(effectiveEnglish);
    setTargets(effectiveHeadword ? [effectiveHeadword] : []);
    setChipDraft("");
    setPolicy("should");
    setContext(prefillContext);
    setNotes(prefillNotes);
    setError(null);
    setSubmitting(false);
  }, [open, effectiveEnglish, effectiveHeadword, prefillContext, prefillNotes]);

  // Case-insensitive duplicate guard. Memoize so the banner doesn't blink
  // while typing into unrelated fields. Both sides trim — bundle-imported
  // glossary rows persist their source verbatim, so a stored " hello "
  // would otherwise never match a typed "hello" and silently allow a dupe.
  const duplicate = useMemo<GlossaryEntry | null>(() => {
    const key = source.trim().toLowerCase();
    if (key === "") return null;
    return (
      existingGlossary.find((g) => g.source.trim().toLowerCase() === key) ??
      null
    );
  }, [source, existingGlossary]);

  const trimmedSource = source.trim();
  const isValid =
    trimmedSource.length > 0 && targets.length > 0 && Boolean(policy);
  const submitEnabled = isValid && !submitting;

  const commitChip = useCallback(() => {
    const next = chipDraft.trim();
    if (next === "") return;
    setTargets((prev) => (prev.includes(next) ? prev : [...prev, next]));
    setChipDraft("");
  }, [chipDraft]);

  const removeTarget = useCallback((target: string) => {
    setTargets((prev) => prev.filter((t) => t !== target));
  }, []);

  const handleChipKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter" || event.key === ",") {
        event.preventDefault();
        commitChip();
        return;
      }
      // Backspace at empty input pops the last chip — standard chip-input UX.
      if (event.key === "Backspace" && chipDraft === "" && targets.length > 0) {
        event.preventDefault();
        setTargets((prev) => prev.slice(0, -1));
      }
    },
    [chipDraft, commitChip, targets.length]
  );

  const handleSubmit = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      if (!submitEnabled) return;
      setSubmitting(true);
      setError(null);
      try {
        const created: GlossaryEntry = {
          id: nanoid(),
          source: trimmedSource,
          targets,
          policy,
          context: context.trim() || undefined,
          notes: notes.trim() || undefined,
        };
        await GlobalGlossaryService.create(created);
        onClose();
        onCreated?.(created);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save");
      } finally {
        setSubmitting(false);
      }
    },
    [
      submitEnabled,
      trimmedSource,
      targets,
      policy,
      context,
      notes,
      onClose,
      onCreated,
    ]
  );

  // ⌘⏎ submits from anywhere inside the form (the segmented control
  // buttons don't trigger form submit, and chip-input Enter is intercepted
  // for chip commit). Modal handles Esc itself.
  const handleFormKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLFormElement>) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void handleSubmit();
      }
    },
    [handleSubmit]
  );

  if (!entry && !open) return null;

  const eyebrowLabel = entry
    ? `From '${effectiveHeadword || entry.headword}' · ${entry.dialects[0] ?? "common"}`
    : "Create glossary policy";

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className="w-[560px] max-w-[92vw] overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_20px_50px_oklch(0_0_0/0.25)]"
    >
      <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown}>
        <header className="flex items-start justify-between gap-3 border-b border-border px-[22px] py-[18px]">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden
              className="grid h-[30px] w-[30px] place-items-center rounded-[7px] bg-primary-muted text-primary"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z" />
                <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20" />
              </svg>
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
                {eyebrowLabel}
              </p>
              <h2
                id={titleId}
                className="mt-1 text-[18px] font-bold tracking-[-0.01em] text-foreground"
              >
                Create glossary policy
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-7 w-7 place-items-center rounded-md border border-border text-foreground-muted hover:text-foreground"
          >
            <svg
              className="h-3 w-3"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden
            >
              <path
                d="M3 3l6 6M9 3l-6 6"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="px-[22px] py-5">
          {/* Source */}
          <label
            htmlFor={sourceInputId}
            className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
          >
            English source <span className="text-destructive">*</span>
          </label>
          <input
            id={sourceInputId}
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            aria-required
            autoFocus
            className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
          />
          {duplicate ? (
            <div
              role="alert"
              className="mt-2 flex items-start gap-2.5 rounded-r-md border-l-[3px] border-warning bg-[oklch(from_var(--warning)_l_c_h/0.1)] px-3 py-2"
            >
              <svg
                className="mt-px h-3.5 w-3.5 shrink-0 text-warning"
                viewBox="0 0 14 14"
                fill="none"
                aria-hidden
              >
                <path
                  d="M7 1l6 11H1L7 1z"
                  stroke="currentColor"
                  strokeWidth={1.4}
                  strokeLinejoin="round"
                />
                <path
                  d="M7 5.5v3"
                  stroke="currentColor"
                  strokeWidth={1.4}
                  strokeLinecap="round"
                />
                <circle cx="7" cy="10.25" r="0.7" fill="currentColor" />
              </svg>
              <p className="flex-1 text-[12.5px] leading-[1.5] text-foreground-muted">
                A glossary entry for{" "}
                <strong className="font-semibold text-foreground">
                  &lsquo;{duplicate.source}&rsquo;
                </strong>{" "}
                already exists. Saving creates a duplicate —{" "}
                <a
                  href={`/glossary?selectedId=${encodeURIComponent(duplicate.id)}`}
                  className="font-semibold text-primary hover:text-primary-hover"
                >
                  edit the existing entry
                </a>{" "}
                instead.
              </p>
            </div>
          ) : null}

          {/* Targets */}
          <div className="mt-4">
            <label
              htmlFor={targetsInputId}
              className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
            >
              Kriolu targets <span className="text-destructive">*</span>
            </label>
            <div className="flex flex-wrap items-center gap-1.5 rounded-[5px] border border-border bg-background px-2 py-1.5">
              {targets.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-primary-muted py-0.5 pr-1.5 pl-2.5 font-mono text-[13px] font-semibold text-primary"
                >
                  {t}
                  <button
                    type="button"
                    onClick={() => removeTarget(t)}
                    aria-label={`Remove target ${t}`}
                    className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[2px] opacity-70 hover:opacity-100"
                  >
                    <svg
                      className="h-2.5 w-2.5"
                      viewBox="0 0 12 12"
                      fill="none"
                      aria-hidden
                    >
                      <path
                        d="M3 3l6 6M9 3l-6 6"
                        stroke="currentColor"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                </span>
              ))}
              <input
                id={targetsInputId}
                type="text"
                value={chipDraft}
                onChange={(e) => setChipDraft(e.target.value)}
                onKeyDown={handleChipKeyDown}
                onBlur={commitChip}
                placeholder={
                  targets.length === 0 ? "Add target…" : "Add another…"
                }
                className="min-w-[80px] flex-1 border-0 bg-transparent font-mono text-[13px] text-foreground outline-none"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-foreground-faint">
              Pre-filled from the dictionary headword. ALUPEC-exact.
            </p>
          </div>

          {/* Policy */}
          <div className="mt-4">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase">
              Policy <span className="text-destructive">*</span>
            </label>
            <div
              role="group"
              aria-label="Policy"
              className="inline-flex gap-0.5 rounded-[7px] border border-border bg-background p-0.5"
            >
              {POLICIES.map((p) => {
                const active = policy === p;
                const token = POLICY_VAR[p];
                const activeStyle: CSSProperties = active
                  ? {
                      background: `oklch(from var(${token}) l c h / 0.12)`,
                      color: `var(${token})`,
                    }
                  : {};
                const dotStyle: CSSProperties = active
                  ? { background: `var(${token})` }
                  : {};
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPolicy(p)}
                    style={activeStyle}
                    className={`inline-flex items-center gap-1.5 rounded-[5px] px-3.5 py-1 text-[12.5px] font-semibold capitalize transition-colors ${
                      active
                        ? ""
                        : "text-foreground-muted hover:text-foreground"
                    }`}
                  >
                    <span
                      aria-hidden
                      style={dotStyle}
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? "" : "bg-foreground-faint"
                      }`}
                    />
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Context + Notes */}
          <div className="mt-4 grid grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor={contextInputId}
                className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
              >
                Context (optional)
              </label>
              <input
                id={contextInputId}
                type="text"
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="Example usage…"
                className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor={notesInputId}
                className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
              >
                Notes (optional)
              </label>
              <input
                id={notesInputId}
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Editor note…"
                className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              />
            </div>
          </div>

          {/* Info card */}
          <p className="mt-4 rounded-r-md border-l-[2px] border-primary bg-[oklch(from_var(--primary)_l_c_h/0.05)] px-3 py-2 text-[12.5px] leading-[1.5] text-foreground-muted">
            Saves to the{" "}
            <strong className="font-semibold text-foreground">
              global glossary
            </strong>{" "}
            — the editor and linter pick it up immediately. The dictionary entry
            is unchanged.
          </p>

          {error ? (
            <p className="mt-3 text-[12.5px] text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-border bg-background-secondary px-[22px] py-3.5">
          <span className="text-[11.5px] text-foreground-faint">
            <kbd className="rounded border border-border bg-background-tertiary px-1 py-px font-mono text-[10px] text-foreground-muted">
              ⌘ ⏎
            </kbd>{" "}
            to save
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border bg-transparent px-3 py-1.5 text-[12.5px] font-medium text-foreground-muted hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!submitEnabled}
              className="rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Creating…" : "Create policy"}
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  );
}
