"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { GlossaryEntry } from "@papia/text-core";
import { Modal } from "@/components/ui/Modal";
import {
  formatBundleError,
  isValidGlossaryEntryRow,
  parsePresetBundle,
  type PapiaPresetBundle,
} from "@/lib/preset/preset-bundle-io";

/**
 * Preview-before-commit modal for the joint `.papia-preset.json` bundle
 * (spec-049 FR-008). The Dexie write happens in `onCommit` (T-23) — this
 * component only validates the envelope, parses it, computes the
 * skip-on-source merge preview against the current `existingGlossary`
 * snapshot, and surfaces a single "Import bundle" action.
 *
 * **No DB writes happen here.** That guarantee (FR-008 AC + Risk 4)
 * lives in `parsePresetBundle` (envelope-level) and `onCommit` (row-level
 * + atomic transaction).
 */
export interface ImportBundlePreviewModalProps {
  open: boolean;
  onClose: () => void;
  /**
   * Live snapshot of `db.globalGlossary`. Drives the duplicate-skip count
   * shown in the preview (case-insensitive + whitespace-trimmed `source`).
   * Subscribers should pass the workbench's existing `useLiveQuery` result.
   */
  existingGlossary: GlossaryEntry[];
  /**
   * Commit handler. Receives the parsed bundle and the precomputed set of
   * lowercase+trimmed source strings that already exist locally (so the
   * caller's transaction doesn't have to recompute the skip rule). Should
   * write inside a single `db.transaction('rw', ...)` and may throw to
   * surface an error back in the preview phase.
   *
   * Returns the landing collection id (so this modal can forward it to
   * `onImported`) plus the glossary add/skip counts.
   */
  onCommit: (
    bundle: PapiaPresetBundle,
    existingSources: Set<string>
  ) => Promise<{
    landingCollectionId: string;
    glossaryAdded: number;
    glossarySkipped: number;
  }>;
  /**
   * Optional callback fired after a successful commit. Receives the
   * landing collection id so the workbench can switch `activeProvider`.
   */
  onImported?: (collectionId: string) => void;
}

type Phase = "idle" | "parsing" | "preview" | "writing";

/**
 * Lowercase + trim a glossary `source` for case-insensitive duplicate
 * detection (spec-049 FR-008 AC).
 */
function normaliseSource(s: string): string {
  return s.trim().toLowerCase();
}

export function ImportBundlePreviewModal({
  open,
  onClose,
  existingGlossary,
  onCommit,
  onImported,
}: ImportBundlePreviewModalProps) {
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [bundle, setBundle] = useState<PapiaPresetBundle | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset on each open — mirror ImportCollectionDialog's pattern so a
  // reopen never resurrects a stale preview.
  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- intentional reset-on-open. */
    setPhase("idle");
    setBundle(null);
    setError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open]);

  const existingSources = useMemo(() => {
    const set = new Set<string>();
    for (const e of existingGlossary) {
      set.add(normaliseSource(e.source));
    }
    return set;
  }, [existingGlossary]);

  const stats = useMemo(() => {
    if (!bundle) return null;
    let added = 0;
    let skipped = 0;
    // Track sources seen *within this bundle* so intra-bundle duplicates
    // are counted as skipped — matches `commitPresetBundle`'s `seen` set
    // (preset-bundle-import.ts:97-128). Without this seed the preview
    // promises more "Will add" rows than the import actually writes.
    const seen = new Set<string>(existingSources);
    for (const entry of bundle.glossary) {
      if (!isValidGlossaryEntryRow(entry)) continue;
      const norm = normaliseSource(entry.source);
      if (seen.has(norm)) {
        skipped++;
      } else {
        added++;
        seen.add(norm);
      }
    }
    return {
      collectionName: bundle.collection.name ?? "Imported bundle",
      collectionEntries: bundle.collection.words.length,
      glossaryAdded: added,
      glossarySkipped: skipped,
    };
  }, [bundle, existingSources]);

  const handlePickFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        event.target.value = "";
      } catch {
        // ignore — same accommodation as ImportCollectionDialog.
      }
      setPhase("parsing");
      setError(null);
      try {
        const text = await file.text();
        const result = parsePresetBundle(text);
        if (!result.ok) {
          setError(formatBundleError(result.error));
          setPhase("idle");
          setBundle(null);
          return;
        }
        setBundle(result.value);
        setPhase("preview");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not read file");
        setPhase("idle");
      }
    },
    []
  );

  const handleConfirm = useCallback(async () => {
    if (!bundle) return;
    setPhase("writing");
    setError(null);
    try {
      const result = await onCommit(bundle, existingSources);
      // Forward the landing collection ID — the prop docstring promises an
      // id so the workbench can `setActiveProvider`; the earlier code
      // passed the bundle's display NAME, which never matched a provider.
      onImported?.(result.landingCollectionId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
      setPhase("preview");
    }
  }, [bundle, existingSources, onCommit, onImported, onClose]);

  // Block close attempts (Escape, click-outside, header X, Cancel button)
  // while the Dexie write is in flight — otherwise the in-flight promise
  // keeps running, lands the bundle, and the workbench teleports into the
  // imported collection even though the user just "cancelled".
  const handleAttemptClose = useCallback(() => {
    if (phase === "writing") return;
    onClose();
  }, [phase, onClose]);

  return (
    <Modal
      open={open}
      onClose={handleAttemptClose}
      labelledBy={titleId}
      className="w-[480px] max-w-[92vw] overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_20px_50px_oklch(0_0_0/0.25)]"
    >
      <header className="flex items-start justify-between gap-3 border-b border-border px-[22px] py-[18px]">
        <div>
          <p className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
            My collections
          </p>
          <h2
            id={titleId}
            className="mt-1 text-[18px] font-bold tracking-[-0.01em] text-foreground"
          >
            Import preset bundle
          </h2>
        </div>
        <button
          type="button"
          onClick={handleAttemptClose}
          disabled={phase === "writing"}
          aria-label="Close"
          className="grid h-7 w-7 place-items-center rounded-md border border-border text-foreground-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" aria-hidden>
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
        <input
          ref={fileInputRef}
          type="file"
          accept=".papia-preset.json,.json"
          onChange={handleFileChange}
          aria-hidden
          className="hidden"
        />

        {(phase === "idle" || phase === "parsing") && (
          <IdleStage phase={phase} onPickFile={handlePickFile} />
        )}

        {phase === "preview" && bundle && stats && (
          <PreviewStage stats={stats} />
        )}

        {phase === "writing" && (
          <p className="text-[13px] text-foreground-muted">Writing…</p>
        )}

        {error ? (
          <p className="mt-3 text-[12.5px] text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-border bg-background-secondary px-[22px] py-3.5">
        <span
          className="flex items-center gap-1.5 text-[11px] text-foreground-faint"
          aria-live="polite"
        >
          {bundle ? (
            <>
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-success"
                aria-hidden
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span>Envelope verified · version&nbsp;{bundle.version}</span>
            </>
          ) : (
            <span>Pick a .papia-preset.json file</span>
          )}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAttemptClose}
            disabled={phase === "writing"}
            className="rounded-md border border-border bg-transparent px-3 py-1.5 text-[12.5px] font-medium text-foreground-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={phase !== "preview" || !bundle}
            className="rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === "writing" ? "Importing…" : "Import bundle"}
          </button>
        </div>
      </footer>
    </Modal>
  );
}

function IdleStage({
  phase,
  onPickFile,
}: {
  phase: "idle" | "parsing";
  onPickFile: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <p className="max-w-[360px] text-[13.5px] leading-[1.5] text-foreground-muted">
        Pick a <code className="font-mono text-[12px]">.papia-preset.json</code>{" "}
        file. We&apos;ll preview the dictionary entries and glossary policies
        before anything writes to disk.
      </p>
      <button
        type="button"
        onClick={onPickFile}
        disabled={phase === "parsing"}
        className="rounded-md bg-primary px-3.5 py-1.5 text-[12.5px] font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        {phase === "parsing" ? "Reading…" : "Choose bundle file"}
      </button>
    </div>
  );
}

interface BundleStats {
  collectionName: string;
  collectionEntries: number;
  glossaryAdded: number;
  glossarySkipped: number;
}

function PreviewStage({ stats }: { stats: BundleStats }) {
  return (
    <div className="flex flex-col gap-3">
      {/* Dictionary side */}
      <section
        className="rounded-md border border-success/35 bg-success/10 px-3.5 py-3"
        aria-label="Dictionary side of the bundle"
      >
        <p className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
          Dictionary
        </p>
        <p className="mt-1 text-[13.5px] leading-[1.45] text-foreground">
          Will create collection{" "}
          <strong className="font-semibold">
            &ldquo;{stats.collectionName}&rdquo;
          </strong>{" "}
          with{" "}
          <strong className="font-semibold">{stats.collectionEntries}</strong>{" "}
          {stats.collectionEntries === 1 ? "entry" : "entries"}
          {" · "}
          <span className="text-foreground-muted">
            all flagged <strong>Needs review</strong>
          </span>
        </p>
      </section>

      {/* Glossary side */}
      <section
        className="rounded-md border border-border bg-background-secondary px-3.5 py-3"
        aria-label="Glossary side of the bundle"
      >
        <p className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
          Glossary policies
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-[6px] border border-border bg-background px-3 py-2">
            <p className="font-mono text-[18px] leading-none font-semibold text-foreground">
              {stats.glossaryAdded}
            </p>
            <p className="mt-1 text-[10.5px] tracking-[0.05em] text-foreground-faint uppercase">
              Will add
            </p>
          </div>
          <div className="rounded-[6px] border border-border bg-background px-3 py-2">
            <p className="font-mono text-[18px] leading-none font-semibold text-foreground-muted">
              {stats.glossarySkipped}
            </p>
            <p className="mt-1 text-[10.5px] tracking-[0.05em] text-foreground-faint uppercase">
              Already exist · skipped
            </p>
          </div>
        </div>
      </section>

      {/* Info card */}
      <p className="rounded-md border border-border-muted bg-background px-3 py-2 text-[11.5px] leading-[1.45] text-foreground-muted">
        Glossary merge skips entries whose English source already exists on this
        device (case-insensitive). Collection + glossary commit together — if
        either fails, nothing is written.
      </p>
    </div>
  );
}
