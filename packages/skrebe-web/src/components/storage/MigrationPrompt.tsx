"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Spinner } from "@/components/ui/Spinner";
import type { IndexedDBStorageAdapter } from "@/lib/storage/idb-adapter";
import type { StorageAdapter } from "@/lib/storage/adapter";

interface MigrationPromptProps {
  /** Adapter for the IDB-backed bundles to migrate. Concrete class — needs `setArchived`. */
  idbAdapter: IndexedDBStorageAdapter;
  /** Filesystem adapter for the picked directory (already constructed). */
  fsAdapter: StorageAdapter;
  /**
   * Number of bundles eligible for migration. Surfaced in the prompt
   * copy ("We found N bundles..."). Computed by the caller via
   * `idbAdapter.list()` so the dialog never shows for an empty IDB.
   */
  bundleCount: number;
  /**
   * Called when the user finishes interacting with the prompt.
   *
   * - `dismiss` — set the 30-day `papia.migrationDismissed` reminder.
   * - `success` — the FS adapter is functional (the user opted into FS
   *   mode without migrating, OR migration ran past the
   *   `fsAdapter.list()` threshold). When `false` the caller MUST stay in
   *   IDB mode: it indicates the FS adapter rejected even an enumeration,
   *   typically a permission failure, and switching to FS would trap the
   *   user in an unrecoverable broken state.
   *
   * The mode switch to `"fs"` is the caller's responsibility — this
   * component only handles migration mechanics.
   */
  onClose: (opts: { dismiss: boolean; success: boolean }) => void;
}

interface FailedBundle {
  id: string;
  error: string;
}

interface MigrationOutcome {
  total: number;
  succeeded: number;
  skipped: number;
  failed: FailedBundle[];
}

type Phase = "prompt" | "running" | "complete" | "aborted";

/**
 * IDB → Filesystem migration dialog (FR-6 / AC-6.1..AC-6.5).
 *
 * Flow:
 * 1. Asks the user to confirm migration (Yes / No / dismiss).
 * 2. On Yes, walks IDB bundles and writes each as `<id>.md` (+ optional
 *    `<id>.papia.json` per FR-5) into the picked directory.
 * 3. Skips bundles whose `<id>.md` already exists in the target dir
 *    (idempotent — AC-6.2).
 * 4. On per-bundle failure, leaves the IDB record untouched (AC-6.5);
 *    after the run, the user can retry only the failed bundles.
 * 5. On success, flips `archived: true` on the IDB record so it stays as
 *    a backup but is hidden from default list views (AC-6.3).
 */
export function MigrationPrompt({
  idbAdapter,
  fsAdapter,
  bundleCount,
  onClose,
}: MigrationPromptProps): ReactNode {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>("prompt");
  const [progress, setProgress] = useState({ done: 0, total: bundleCount });
  const [outcome, setOutcome] = useState<MigrationOutcome | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (phase === "prompt") cancelRef.current?.focus();
  }, [phase]);

  const runMigration = async (idsToMigrate?: readonly string[]) => {
    setPhase("running");
    setErrorMessage(null);

    let existingIds: Set<string>;
    try {
      existingIds = new Set(await fsAdapter.list());
    } catch (err) {
      setPhase("aborted");
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to read target directory"
      );
      return;
    }

    let allIds: string[];
    try {
      allIds = idsToMigrate
        ? [...idsToMigrate]
        : await idbAdapter.list({ includeArchived: false });
    } catch (err) {
      setPhase("aborted");
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to read IDB bundles"
      );
      return;
    }

    setProgress({ done: 0, total: allIds.length });

    const failed: FailedBundle[] = [];
    let succeeded = 0;
    let skipped = 0;

    for (const id of allIds) {
      try {
        if (existingIds.has(id)) {
          skipped += 1;
        } else {
          const bundle = await idbAdapter.load(id);
          if (!bundle) {
            failed.push({ id, error: "Bundle vanished from IDB" });
          } else {
            await fsAdapter.save(bundle);
            await idbAdapter.setArchived(id, true);
            succeeded += 1;
          }
        }
      } catch (err) {
        failed.push({
          id,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
      setProgress((p) => ({ ...p, done: p.done + 1 }));
    }

    const result: MigrationOutcome = {
      total: allIds.length,
      succeeded,
      skipped,
      failed,
    };
    setOutcome(result);
    setPhase("complete");
  };

  const handleYes = () => {
    void runMigration();
  };

  const handleRetry = () => {
    if (!outcome) return;
    void runMigration(outcome.failed.map((f) => f.id));
  };

  const handleNo = () => {
    // User explicitly opted into the picked folder via the
    // "No, just open the folder" path — FS mode is desired even though
    // no migration ran, so success=true.
    onClose({ dismiss: true, success: true });
  };

  const handleCompleteFinish = () => {
    // CompleteBody — migration ran past `fsAdapter.list()`, so the FS
    // adapter is functional. Per-bundle failures live in `outcome.failed`
    // and don't block FS mode activation.
    onClose({ dismiss: false, success: true });
  };

  const handleAbortedClose = () => {
    // AbortedBody — migration never started because the FS adapter
    // failed to even enumerate the directory (typically permission
    // revoked). Switching to FS mode here would trap the user with no
    // recovery path; stay in IDB.
    onClose({ dismiss: false, success: false });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={phase === "prompt" ? handleNo : undefined}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-[28rem] max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl"
      >
        <h3 id={titleId} className="text-sm font-bold text-foreground">
          Move bundles to this folder?
        </h3>

        {phase === "prompt" && (
          <PromptBody
            bundleCount={bundleCount}
            onYes={handleYes}
            onNo={handleNo}
            cancelRef={cancelRef}
          />
        )}

        {phase === "running" && (
          <RunningBody done={progress.done} total={progress.total} />
        )}

        {phase === "aborted" && (
          <AbortedBody message={errorMessage} onClose={handleAbortedClose} />
        )}

        {phase === "complete" && outcome && (
          <CompleteBody
            outcome={outcome}
            onFinish={handleCompleteFinish}
            onRetry={outcome.failed.length > 0 ? handleRetry : undefined}
          />
        )}
      </div>
    </div>
  );
}

function PromptBody({
  bundleCount,
  onYes,
  onNo,
  cancelRef,
}: {
  bundleCount: number;
  onYes: () => void;
  onNo: () => void;
  cancelRef: React.RefObject<HTMLButtonElement | null>;
}): ReactNode {
  return (
    <>
      <p className="mt-3 text-[12px] leading-relaxed text-foreground-muted">
        We found <strong>{bundleCount}</strong>{" "}
        {bundleCount === 1 ? "bundle" : "bundles"} in browser storage. Write
        them as files into this folder? Your existing bundles stay in browser
        storage as a backup.
      </p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          ref={cancelRef}
          onClick={onNo}
          className="rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
        >
          No, just open the folder
        </button>
        <button
          onClick={onYes}
          className="rounded-md bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
        >
          Yes, migrate {bundleCount}
        </button>
      </div>
    </>
  );
}

function RunningBody({
  done,
  total,
}: {
  done: number;
  total: number;
}): ReactNode {
  const pct = total === 0 ? 100 : Math.round((done / total) * 100);
  return (
    <>
      <p className="mt-3 text-[12px] leading-relaxed text-foreground-muted">
        Migrating bundles… {done} of {total}.
      </p>
      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-background-tertiary">
        <div
          className="h-full bg-primary transition-all"
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
        />
      </div>
      <div className="mt-5 flex items-center justify-end gap-2 text-[11px] text-foreground-faint">
        <Spinner className="h-3 w-3" />
        Working…
      </div>
    </>
  );
}

function AbortedBody({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}): ReactNode {
  return (
    <>
      <p className="mt-3 text-[12px] leading-relaxed text-destructive">
        Migration aborted. {message ?? "Unknown error."}
      </p>
      <p className="mt-2 text-[12px] leading-relaxed text-foreground-muted">
        Your browser-storage bundles are untouched.
      </p>
      <div className="mt-5 flex items-center justify-end">
        <button
          onClick={onClose}
          className="rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
        >
          Close
        </button>
      </div>
    </>
  );
}

function CompleteBody({
  outcome,
  onFinish,
  onRetry,
}: {
  outcome: MigrationOutcome;
  onFinish: () => void;
  onRetry?: () => void;
}): ReactNode {
  const failures = outcome.failed.length;
  return (
    <>
      <p className="mt-3 text-[12px] leading-relaxed text-foreground-muted">
        {failures === 0 ? (
          <>
            Migrated <strong>{outcome.succeeded}</strong>{" "}
            {outcome.succeeded === 1 ? "bundle" : "bundles"}
            {outcome.skipped > 0 ? (
              <> ({outcome.skipped} already existed and were skipped)</>
            ) : null}
            .
          </>
        ) : (
          <>
            Migrated <strong>{outcome.succeeded}</strong> of{" "}
            <strong>{outcome.total}</strong> bundles.
            {outcome.skipped > 0 ? (
              <> {outcome.skipped} skipped (already on disk).</>
            ) : null}{" "}
            <span className="text-destructive">{failures} failed.</span> Your
            browser-storage copies remain intact.
          </>
        )}
      </p>

      {failures > 0 && (
        <ul className="mt-3 max-h-32 overflow-y-auto rounded border border-border bg-background-secondary p-2 text-[11px] text-foreground-muted">
          {outcome.failed.map((f) => (
            <li key={f.id} className="truncate">
              <span className="font-mono">{f.id}</span> — {f.error}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex items-center justify-end gap-2">
        {onRetry && (
          <button
            onClick={onRetry}
            className="rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
          >
            Retry failed
          </button>
        )}
        <button
          onClick={onFinish}
          className="rounded-md bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
        >
          Done
        </button>
      </div>
    </>
  );
}
