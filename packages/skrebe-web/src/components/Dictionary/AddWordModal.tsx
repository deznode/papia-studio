"use client";

import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import type { Dialect, PartOfSpeech } from "@papia/text-core";
import { Modal } from "@/components/ui/Modal";
import { DIALECT_OPTIONS, POS_OPTIONS } from "@/lib/dictionary-constants";

export interface AddWordCollectionOption {
  id: string;
  name: string;
}

export interface AddWordSubmission {
  word: string;
  english: string;
  pos: PartOfSpeech | "";
  dialect: Dialect;
  example?: string;
  /**
   * Spec 048 / T-23: the collection the new entry lands in. Always set
   * because the parent provides at least the default collection in
   * `collections` and `defaultCollectionId`.
   */
  destinationCollectionId: string;
}

export interface AddWordModalHandle {
  /** Programmatically trigger submit (for `⌘⏎` from outside the modal). */
  submit(): void;
}

interface AddWordModalProps {
  open: boolean;
  onClose: () => void;
  /**
   * Writable user collections offered in the destination picker (spec 048
   * FR-008). Bundled providers (PC) are never targets here — they're a
   * read-only seam.
   */
  collections: AddWordCollectionOption[];
  /**
   * Picker default. Workbench passes the active provider if it's a user
   * collection, else the default collection id.
   */
  defaultCollectionId: string;
  /** Optional initial value for the Word field (e.g. from a no-results CTA). */
  initialWord?: string;
  onSubmit: (data: AddWordSubmission) => Promise<void> | void;
}

/**
 * Add-word modal — opens from the toolbar `+ Add word` button, the
 * no-results CTA, or visiting `/dictionary/new`. Built on the `<Modal>`
 * shell (spec-047 T-01).
 *
 * Spec 048 / T-23: the first form control is a destination-collection
 * picker. The eyebrow tracks the chosen collection's name so the user
 * sees where the entry is about to land. `handleAddWordSubmit` writes
 * to `db.collectionEntries` keyed on `destinationCollectionId` and
 * switches `activeProvider` to surface the new row.
 */
export const AddWordModal = forwardRef<AddWordModalHandle, AddWordModalProps>(
  function AddWordModal(
    {
      open,
      onClose,
      collections,
      defaultCollectionId,
      initialWord = "",
      onSubmit,
    },
    ref
  ) {
    const titleId = useId();
    const [destinationCollectionId, setDestinationCollectionId] =
      useState(defaultCollectionId);
    const [word, setWord] = useState(initialWord);
    const [english, setEnglish] = useState("");
    const [pos, setPos] = useState<PartOfSpeech | "">("");
    const [dialect, setDialect] = useState<Dialect>("common");
    const [example, setExample] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Reset form state whenever the modal (re-)opens; also re-sync the
    // destination default + prefill.
    useEffect(() => {
      if (!open) return;
      setDestinationCollectionId(defaultCollectionId);
      setWord(initialWord);
      setEnglish("");
      setPos("");
      setDialect("common");
      setExample("");
      setError(null);
    }, [open, initialWord, defaultCollectionId]);

    // Eyebrow tracks the selected destination's name. Falling back to a
    // bare id keeps the modal robust if a collection is removed mid-edit
    // (unlikely but defensible).
    const destinationName = useMemo(() => {
      const match = collections.find((c) => c.id === destinationCollectionId);
      return match?.name ?? destinationCollectionId;
    }, [collections, destinationCollectionId]);

    // `destinationCollectionId` must resolve to an actual writable collection —
    // otherwise the controlled `<select>` displays the first option as a
    // visual fallback while React state holds the unmatched id, and submit
    // would write an orphan entry. Guard catches stale ids seeded from
    // callers that haven't migrated past legacy fallback ids.
    const destinationIsKnown = collections.some(
      (c) => c.id === destinationCollectionId
    );
    const isValid =
      word.trim().length > 0 && english.trim().length > 0 && destinationIsKnown;

    const handleSubmit = async (event?: FormEvent) => {
      event?.preventDefault();
      if (!isValid || submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        await onSubmit({
          word: word.trim(),
          english: english.trim(),
          pos,
          dialect,
          example: example.trim() || undefined,
          destinationCollectionId,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save");
      } finally {
        setSubmitting(false);
      }
    };

    useImperativeHandle(ref, () => ({
      submit: () => {
        void handleSubmit();
      },
    }));

    const collectionSelectId = useId();

    return (
      <Modal
        open={open}
        onClose={onClose}
        labelledBy={titleId}
        className="w-[560px] max-w-[92vw] overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_20px_50px_oklch(0_0_0/0.25)]"
      >
        <form onSubmit={handleSubmit}>
          {/* Header */}
          <header className="flex items-start justify-between gap-3 border-b border-border px-[22px] py-[18px]">
            <div>
              <p className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
                New entry · {destinationName}
              </p>
              <h2
                id={titleId}
                className="mt-1 text-[18px] font-bold text-foreground"
              >
                Add a word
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

          {/* Body */}
          <div className="space-y-4 px-[22px] py-5">
            <Field label="Add to" required htmlFor={collectionSelectId}>
              <select
                id={collectionSelectId}
                value={destinationCollectionId}
                onChange={(e) => setDestinationCollectionId(e.target.value)}
                className="w-full rounded-[5px] border border-border bg-background px-2 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-[14px]">
              <Field label="Word (ALUPEC)" required>
                <input
                  type="text"
                  value={word}
                  onChange={(e) => setWord(e.target.value)}
                  placeholder="e.g. kumida"
                  autoFocus
                  className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
                />
              </Field>
              <Field label="English gloss" required>
                <input
                  type="text"
                  value={english}
                  onChange={(e) => setEnglish(e.target.value)}
                  placeholder="e.g. food"
                  className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
                />
              </Field>
              <Field label="Part of speech">
                <select
                  value={pos}
                  onChange={(e) => setPos(e.target.value as PartOfSpeech | "")}
                  className="w-full rounded-[5px] border border-border bg-background px-2 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
                >
                  <option value="">— Choose —</option>
                  {POS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Dialect">
                <select
                  value={dialect}
                  onChange={(e) => setDialect(e.target.value as Dialect)}
                  className="w-full rounded-[5px] border border-border bg-background px-2 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
                >
                  {DIALECT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Example sentence (optional)">
              <input
                type="text"
                value={example}
                onChange={(e) => setExample(e.target.value)}
                placeholder="e.g. N ta gosta di kumida."
                className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              />
            </Field>

            <div className="rounded-[5px] border-l-2 border-primary bg-[oklch(from_var(--primary)_l_c_h/0.05)] px-3 py-2.5">
              <p className="text-[12.5px] text-foreground-muted">
                New words land in{" "}
                <strong className="text-foreground">Needs review</strong> by
                default — another editor will confirm the spelling and gloss.
              </p>
            </div>

            {error ? (
              <p className="text-[12.5px] text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>

          {/* Footer */}
          <footer className="flex items-center justify-between gap-3 border-t border-border bg-background-secondary px-[22px] py-3.5">
            <span className="text-[11.5px] text-foreground-muted">
              <kbd className="rounded border border-border bg-background px-1 py-px font-mono text-[10px] text-foreground-faint">
                ⌘ ⏎
              </kbd>{" "}
              to save
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-[12.5px] font-medium text-foreground-muted hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isValid || submitting}
                className="rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Saving…" : "Add word"}
              </button>
            </div>
          </footer>
        </form>
      </Modal>
    );
  }
);

function Field({
  label,
  required,
  htmlFor,
  children,
}: {
  label: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  const inner = (
    <>
      <span className="mb-[5px] block text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
        {label}
        {required ? (
          <span aria-hidden className="ml-0.5 text-destructive">
            *
          </span>
        ) : null}
      </span>
      {children}
    </>
  );
  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className="block">
        {inner}
      </label>
    );
  }
  return <label className="block">{inner}</label>;
}
