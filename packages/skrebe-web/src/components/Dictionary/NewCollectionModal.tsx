"use client";

import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";

/**
 * Maximum length for a collection name. Picked to fit the sidebar `NavRow`
 * truncation at typical widths while keeping room for the count pill.
 */
const NAME_MAX_LENGTH = 60;

export interface CollectionFormSubmission {
  /** Trimmed name; guaranteed non-empty + within `NAME_MAX_LENGTH`. */
  name: string;
}

export type NewCollectionModalMode = "create" | "rename";

interface NewCollectionModalProps {
  open: boolean;
  onClose: () => void;
  /** Distinguishes the create vs rename copy + CTA. */
  mode?: NewCollectionModalMode;
  /** Pre-populates the Name field (used by rename). */
  initialName?: string;
  onSubmit: (submission: CollectionFormSubmission) => Promise<void> | void;
}

/**
 * Small modal — 420px on the spec-047 Modal shell. Single autofocused Name
 * field, Save / Cancel. Powers both `+ New collection` (mode="create") and
 * the sidebar kebab `Rename` action (mode="rename", `initialName` prefilled).
 *
 * Submit is gated on a non-empty trimmed name; `⌘⏎` triggers submit via
 * the form's native Enter handling (single input + button[type=submit]).
 */
export function NewCollectionModal({
  open,
  onClose,
  mode = "create",
  initialName = "",
  onSubmit,
}: NewCollectionModalProps) {
  const titleId = useId();
  const inputId = useId();
  const [name, setName] = useState(initialName);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initialName);
    setError(null);
  }, [open, initialName]);

  const isCreate = mode === "create";
  const trimmed = name.trim();
  const dirty = trimmed !== initialName.trim();
  const isValid = trimmed.length > 0 && trimmed.length <= NAME_MAX_LENGTH;
  // For rename, also gate on `dirty` so hitting Save with no edits is a no-op.
  const submitEnabled = isCreate ? isValid : isValid && dirty;

  const handleSubmit = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      if (!submitEnabled || submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        await onSubmit({ name: trimmed });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save");
      } finally {
        setSubmitting(false);
      }
    },
    [submitEnabled, submitting, onSubmit, trimmed]
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className="w-[420px] max-w-[92vw] overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_20px_50px_oklch(0_0_0/0.25)]"
    >
      <form onSubmit={handleSubmit}>
        <header className="flex items-start justify-between gap-3 border-b border-border px-[22px] py-[18px]">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
              My collections
            </p>
            <h2
              id={titleId}
              className="mt-1 text-[18px] font-bold tracking-[-0.01em] text-foreground"
            >
              {isCreate ? "New collection" : "Rename collection"}
            </h2>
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
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
          >
            Name <span className="text-destructive">*</span>
          </label>
          <input
            id={inputId}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX_LENGTH}
            placeholder="e.g. Santiago slang"
            autoFocus
            aria-required
            className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
          />
          <p className="mt-3.5 text-[12.5px] leading-[1.5] text-foreground-muted">
            {isCreate
              ? "A new, empty collection you own. Add words, import a file, or move entries into it from other collections."
              : "Rename this collection. Existing entries and corrections are unaffected."}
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
            to {isCreate ? "create" : "save"}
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
              disabled={!submitEnabled || submitting}
              className="rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? isCreate
                  ? "Creating…"
                  : "Saving…"
                : isCreate
                  ? "Create collection"
                  : "Save"}
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  );
}
