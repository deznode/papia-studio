"use client";

import {
  useCallback,
  useEffect,
  useId,
  useState,
  type ChangeEvent,
} from "react";
import { LANGUAGE, type GlossaryEntry } from "@papia/text-core";
import { PolicyChip } from "@/components/ui/PolicyChip";
import { XRefBadge } from "@/components/ui/XRefBadge";
import type { CollectionHit } from "@/lib/dictionary/cross-ref";
import { GlobalGlossaryService } from "@/lib/storage/global-glossary";
import { cn } from "@/lib/utils";

interface GlossaryDetailProps {
  entry: GlossaryEntry;
  hits: readonly CollectionHit[];
  /**
   * Click-through for a single dictionary hit. Parent owns the writable-
   * collection preference + URL construction.
   */
  onOpenHit: (hit: CollectionHit) => void;
}

/**
 * Spec 049 W6 / T-27 — detail pane for `/glossary` editor.
 *
 * Source headline + `PolicyChip lg` → mono ALUPEC targets. When the
 * cross-ref index returns hits for this entry's `targets`, an "In
 * dictionary" card lists each unique hit collection (colored dot + name
 * + "Open entry →"); the footnote names the `?selectedId=…` URL
 * contract. Click-through delegates resolution to the parent via
 * `onOpenHit` so the writable-collection preference (FR-003 AC) stays
 * outside this presentational component.
 *
 * Context + Notes are editable; save delegates to
 * `GlobalGlossaryService.update()` (no targets / policy edit on this
 * surface — those flow through `CreateGlossaryPolicyModal` in
 * new-from-scratch mode, T-28).
 */
export function GlossaryDetail({
  entry,
  hits,
  onOpenHit,
}: GlossaryDetailProps) {
  const contextInputId = useId();
  const notesInputId = useId();

  const [context, setContext] = useState(entry.context ?? "");
  const [notes, setNotes] = useState(entry.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset draft fields whenever a different entry is SELECTED so editing
  // entry A then clicking entry B doesn't leak A's pending edits. We
  // intentionally exclude `entry.context`/`entry.notes` from the deps —
  // a Dexie re-emit (e.g. from a multi-tab save) would otherwise clobber
  // the in-progress draft mid-keystroke. After save, `dirty` will already
  // be false; if the live-query value diverges from the local draft the
  // user can use Cancel to take the new value explicitly.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the draft when a different entry is selected; keyed on `entry.id` so it fires once per selection, not per re-emit
    setContext(entry.context ?? "");
    setNotes(entry.notes ?? "");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: see comment above.
  }, [entry.id]);

  const dirty =
    (entry.context ?? "") !== context || (entry.notes ?? "") !== notes;

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      await GlobalGlossaryService.update(entry.id, {
        context: context.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }, [entry.id, context, notes]);

  const handleCancel = useCallback(() => {
    setContext(entry.context ?? "");
    setNotes(entry.notes ?? "");
    setError(null);
  }, [entry.context, entry.notes]);

  // Dedupe hits by collectionId so a collection with 2 matching headwords
  // shows up once. Order is stable (first-occurrence wins) so the parent's
  // writable preference can rely on the order it provided.
  const uniqueHits: CollectionHit[] = [];
  const seenCollections = new Set<string>();
  for (const hit of hits) {
    if (seenCollections.has(hit.collectionId)) continue;
    seenCollections.add(hit.collectionId);
    uniqueHits.push(hit);
  }

  return (
    <div className="p-7" data-testid={`glossary-detail-${entry.id}`}>
      <p className="text-[10px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
        Glossary policy
      </p>
      <h2 className="mt-2 text-[30px] leading-[1.1] font-bold tracking-[-0.02em] text-foreground">
        {entry.source}
      </h2>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <PolicyChip policy={entry.policy} size="lg" />
        <svg
          className="h-4 w-4 text-foreground-faint"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden
        >
          <path
            d="M3 8h10M9 4l4 4-4 4"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div className="flex flex-wrap gap-1.5">
          {entry.targets.map((target) => (
            <span
              key={target}
              lang={LANGUAGE.KRIOLU}
              className="rounded-[5px] border border-border bg-background-secondary px-2.5 py-0.5 font-mono text-[15px] font-semibold text-foreground"
            >
              {target}
            </span>
          ))}
        </div>
      </div>

      {uniqueHits.length > 0 ? (
        <section
          aria-labelledby={`in-dict-${entry.id}`}
          className="mt-6 rounded-lg border border-border bg-background-secondary px-4 py-3.5"
        >
          <div className="flex items-center gap-2">
            <XRefBadge variant="d" title="In dictionary" />
            <span
              id={`in-dict-${entry.id}`}
              className="text-[11px] font-bold tracking-[0.14em] text-foreground-faint uppercase"
            >
              In dictionary
            </span>
          </div>
          <ul className="mt-2.5 flex flex-col gap-1.5">
            {uniqueHits.map((hit) => (
              <li key={`${hit.collectionId}:${hit.entryUid}`}>
                <button
                  type="button"
                  onClick={() => onOpenHit(hit)}
                  className="flex w-full items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-left text-[13px] hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                  />
                  <span className="font-semibold text-foreground">
                    {hit.collectionName}
                  </span>
                  <span className="ml-auto inline-flex items-center gap-1 text-[11.5px] font-semibold text-primary">
                    Open entry
                    <svg
                      className="h-3 w-3"
                      viewBox="0 0 12 12"
                      fill="none"
                      aria-hidden
                    >
                      <path
                        d="M3 6h6M7 3l3 3-3 3"
                        stroke="currentColor"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-foreground-faint">
            Click-through opens the dictionary at{" "}
            <span className="font-mono">?selectedId=…</span>
          </p>
        </section>
      ) : null}

      <section aria-labelledby={`edit-${entry.id}`} className="mt-6">
        <div className="mb-3.5 flex items-center gap-2.5">
          <p
            id={`edit-${entry.id}`}
            className="text-[10px] font-bold tracking-[0.18em] text-foreground-faint uppercase"
          >
            Edit policy
          </p>
          <span aria-hidden className="h-px flex-1 bg-border" />
        </div>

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
          onChange={(event: ChangeEvent<HTMLInputElement>) =>
            setContext(event.target.value)
          }
          placeholder="Example usage…"
          className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
        />

        <label
          htmlFor={notesInputId}
          className="mt-3 mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
        >
          Notes (optional)
        </label>
        <textarea
          id={notesInputId}
          rows={2}
          value={notes}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
            setNotes(event.target.value)
          }
          placeholder="Editor note…"
          className="min-h-12 w-full resize-y rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
        />

        {error ? (
          <p role="alert" className="mt-2 text-[12.5px] text-destructive">
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || saving}
            className={cn(
              "rounded-md bg-primary px-3.5 py-2 text-[13.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover",
              "disabled:cursor-not-allowed disabled:opacity-50"
            )}
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={!dirty || saving}
            className="rounded-md border border-border bg-transparent px-3.5 py-2 text-[13.5px] font-medium text-foreground-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </section>
    </div>
  );
}
