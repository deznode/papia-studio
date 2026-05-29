"use client";

import { nanoid } from "nanoid";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Modal } from "@/components/ui/Modal";
import {
  parseCollectionCSV,
  parseCollectionJSON,
  type CollectionEntryInput,
  type SkipReason,
} from "@/lib/dictionary/dictionary-io";
import { db, type CollectionEntry } from "@/lib/storage/db";

/**
 * Optional pre-selected import target. When set, parsed rows land in the
 * named collection. When omitted, the dialog creates a new `db.collections`
 * row using the parsed JSON's `name` field (if present) or the filename
 * (sans extension) as a fallback. Powers both the empty-state "Import
 * file" CTA (target = current empty collection) and the sidebar header
 * Import affordance (target undefined → create new).
 */
export interface ImportTarget {
  id: string;
  name: string;
}

interface ParseResult {
  /** Detected name for new-collection mode (JSON top-level `name` or filename slug). */
  detectedName: string;
  valid: CollectionEntryInput[];
  skipped: SkipReason[];
  source: { filename: string; sizeBytes: number; format: "csv" | "json" };
}

interface ImportCollectionDialogProps {
  open: boolean;
  onClose: () => void;
  target?: ImportTarget;
  /**
   * Notify the workbench that the import landed so it can switch
   * `activeProvider` to the destination collection. Called AFTER the
   * Dexie write succeeds, before the dialog closes.
   */
  onImported?: (collectionId: string, importedCount: number) => void;
}

const MAX_PREVIEW_ROWS = 5;
const MAX_SKIP_REASONS = 5;

export function ImportCollectionDialog({
  open,
  onClose,
  target,
  onImported,
}: ImportCollectionDialogProps) {
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [phase, setPhase] = useState<
    "idle" | "parsing" | "preview" | "writing"
  >("idle");
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset on each open. Avoids re-presenting a stale preview from a prior
  // session when the user reopens the dialog. Mirrors the same pattern as
  // NewCollectionModal's reset effect; key-based re-mount would kill the
  // hidden file input's ref between opens.
  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- intentional reset-on-open; key-based remount would orphan fileInputRef. */
    setPhase("idle");
    setParseResult(null);
    setError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open]);

  const handlePickFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      // Reset value AFTER capturing the file ref so jsdom (which is
      // stricter about file-input mutations) doesn't trip the handler
      // before we read it. Safe to swallow — value="" on file inputs is
      // a no-op in browsers and may throw under older jsdom builds.
      try {
        event.target.value = "";
      } catch {
        // ignore — picking the same file twice during dev requires a
        // close + reopen on this code path, acceptable for v1.
      }
      setPhase("parsing");
      setError(null);
      const filename = file.name;
      const isJSON = filename.toLowerCase().endsWith(".json");
      const isCSV = filename.toLowerCase().endsWith(".csv");
      if (!isJSON && !isCSV) {
        setError("Unsupported file — expected .csv or .json");
        setPhase("idle");
        return;
      }
      try {
        const text = await file.text();
        if (isJSON) {
          const { name, valid, skipped } = parseCollectionJSON(text);
          setParseResult({
            detectedName: name ?? stripExtension(filename),
            valid,
            skipped,
            source: { filename, sizeBytes: file.size, format: "json" },
          });
        } else {
          const { valid, skipped } = parseCollectionCSV(text);
          setParseResult({
            detectedName: stripExtension(filename),
            valid,
            skipped,
            source: { filename, sizeBytes: file.size, format: "csv" },
          });
        }
        setPhase("preview");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not parse file");
        setPhase("idle");
      }
    },
    []
  );

  const previewRows = useMemo(
    () => parseResult?.valid.slice(0, MAX_PREVIEW_ROWS) ?? [],
    [parseResult]
  );
  const skipReasons = useMemo(
    () => parseResult?.skipped.slice(0, MAX_SKIP_REASONS) ?? [],
    [parseResult]
  );

  const handleConfirm = useCallback(async () => {
    if (!parseResult || parseResult.valid.length === 0) return;
    setPhase("writing");
    setError(null);
    try {
      const now = Date.now();
      const rowsToWrite: CollectionEntry[] = [];

      let landingCollectionId: string;
      let landingName: string;

      await db.transaction(
        "rw",
        db.collections,
        db.collectionEntries,
        async () => {
          if (target) {
            landingCollectionId = target.id;
            landingName = target.name;
          } else {
            landingCollectionId = nanoid();
            landingName = parseResult.detectedName || "Imported collection";
            await db.collections.add({
              id: landingCollectionId,
              name: landingName,
              createdAt: now,
              updatedAt: now,
            });
          }
          for (const input of parseResult.valid) {
            rowsToWrite.push({
              id: nanoid(),
              collectionId: landingCollectionId,
              word: input.word,
              ...(input.english !== undefined
                ? { english: input.english }
                : {}),
              ...(input.pos !== undefined ? { pos: input.pos } : {}),
              ...(input.dialect !== undefined
                ? { dialect: input.dialect }
                : {}),
              ...(input.example !== undefined
                ? { example: input.example }
                : {}),
              ...(input.notes !== undefined ? { notes: input.notes } : {}),
              flags: ["needs-review"],
              createdAt: now,
            });
          }
          await db.collectionEntries.bulkAdd(rowsToWrite);
        }
      );
      onImported?.(landingCollectionId!, parseResult.valid.length);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
      setPhase("preview");
    }
  }, [parseResult, target, onImported, onClose]);

  const headerLabel = target
    ? `Import into ${target.name}`
    : "Import collection";

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className="w-[560px] max-w-[92vw] overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_20px_50px_oklch(0_0_0/0.25)]"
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
            {headerLabel}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-7 w-7 place-items-center rounded-md border border-border text-foreground-muted hover:text-foreground"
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
          accept=".csv,.json"
          onChange={handleFileChange}
          aria-hidden
          className="hidden"
        />

        {phase === "idle" || phase === "parsing" ? (
          <IdleStage
            phase={phase}
            target={target}
            onPickFile={handlePickFile}
          />
        ) : null}

        {phase === "preview" && parseResult ? (
          <PreviewStage
            result={parseResult}
            previewRows={previewRows}
            skipReasons={skipReasons}
            target={target}
            onChooseDifferent={handlePickFile}
          />
        ) : null}

        {phase === "writing" ? (
          <p className="text-[13px] text-foreground-muted">Writing…</p>
        ) : null}

        {error ? (
          <p className="mt-3 text-[12.5px] text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-border bg-background-secondary px-[22px] py-3.5">
        <span className="text-[11.5px] text-foreground-faint">
          Words land in <strong>Needs review</strong>.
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
            type="button"
            onClick={handleConfirm}
            disabled={
              phase !== "preview" ||
              !parseResult ||
              parseResult.valid.length === 0
            }
            className="rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === "writing"
              ? "Importing…"
              : parseResult
                ? `Import ${parseResult.valid.length} ${
                    parseResult.valid.length === 1 ? "word" : "words"
                  }`
                : "Import"}
          </button>
        </div>
      </footer>
    </Modal>
  );
}

function IdleStage({
  phase,
  target,
  onPickFile,
}: {
  phase: "idle" | "parsing";
  target?: ImportTarget;
  onPickFile: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <p className="max-w-[360px] text-[13.5px] leading-[1.5] text-foreground-muted">
        {target
          ? `Pick a .csv or .json file. Validated rows are added to "${target.name}" with flags: needs-review.`
          : "Pick a .csv or .json file. A new collection is created from the file's name."}
      </p>
      <button
        type="button"
        onClick={onPickFile}
        disabled={phase === "parsing"}
        className="rounded-md bg-primary px-4 py-2 text-[13.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
      >
        {phase === "parsing" ? "Reading…" : "Choose file"}
      </button>
    </div>
  );
}

function PreviewStage({
  result,
  previewRows,
  skipReasons,
  target,
  onChooseDifferent,
}: {
  result: ParseResult;
  previewRows: CollectionEntryInput[];
  skipReasons: SkipReason[];
  target?: ImportTarget;
  onChooseDifferent: () => void;
}) {
  const importedCount = result.valid.length;
  const skippedCount = result.skipped.length;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-[6px] border border-border bg-background-secondary px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-semibold text-foreground">
            {result.source.filename}
          </p>
          <p className="text-[11px] text-foreground-faint">
            {result.source.format.toUpperCase()} ·{" "}
            {formatBytes(result.source.sizeBytes)}
            {target ? null : ` · → "${result.detectedName}"`}
          </p>
        </div>
        <button
          type="button"
          onClick={onChooseDifferent}
          className="rounded-md border border-border bg-background px-2.5 py-1.5 text-[11.5px] font-medium text-foreground-muted hover:text-foreground"
        >
          Choose different
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <SummaryStat
          label="Imported"
          value={importedCount}
          tone={importedCount > 0 ? "primary" : "muted"}
        />
        <SummaryStat
          label="Skipped"
          value={skippedCount}
          tone={skippedCount > 0 ? "warning" : "muted"}
        />
      </div>

      {previewRows.length > 0 ? (
        <div>
          <p className="mb-1.5 text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
            Preview · first {previewRows.length}{" "}
            {previewRows.length === 1 ? "row" : "rows"}
          </p>
          <ul className="divide-y divide-border rounded-[6px] border border-border">
            {previewRows.map((row, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-3 px-3 py-1.5"
              >
                <span className="truncate text-[12.5px] font-medium text-foreground">
                  {row.word}
                </span>
                <span className="ml-auto truncate text-[12.5px] text-foreground-muted">
                  {row.english}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {skipReasons.length > 0 ? (
        <div>
          <p className="mb-1.5 text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
            First {skipReasons.length} skipped
          </p>
          <ul className="divide-y divide-border rounded-[6px] border border-border bg-background-secondary">
            {skipReasons.map((s, i) => (
              <li
                key={i}
                className="px-3 py-1.5 text-[12px] text-foreground-muted"
              >
                <span className="font-mono text-foreground-faint">
                  line {s.line}
                </span>
                <span className="ml-2">{s.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function SummaryStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "primary" | "warning" | "muted";
}) {
  const toneClass =
    tone === "primary"
      ? "border-primary/30 bg-[oklch(from_var(--primary)_l_c_h/0.06)] text-primary"
      : tone === "warning"
        ? "border-warning/30 bg-[oklch(from_var(--warning)_l_c_h/0.08)] text-warning"
        : "border-border bg-background-secondary text-foreground-muted";
  return (
    <div className={`rounded-[6px] border px-3 py-2 ${toneClass}`}>
      <p className="text-[10.5px] font-bold tracking-[0.05em] uppercase opacity-80">
        {label}
      </p>
      <p className="mt-0.5 text-[20px] leading-none font-bold">{value}</p>
    </div>
  );
}

function stripExtension(filename: string): string {
  return filename.replace(/\.(csv|json)$/i, "");
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 102.4) / 10} KB`;
  return `${Math.round(bytes / 1024 / 102.4) / 10} MB`;
}
