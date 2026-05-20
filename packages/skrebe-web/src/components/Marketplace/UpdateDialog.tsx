/**
 * UpdateDialog — confirmation modal for updating an installed preset
 * (spec-043 T-19, FR-006).
 *
 * Flow:
 *   1. On open, fetch the latest manifest + glossary via
 *      `fetchAndValidatePreset()` (the persist-less prefix of the install
 *      pipeline). Same throw contract as `installPreset` — typed errors
 *      surface as inline diagnostics, not toasts, so the dialog stays open
 *      and the user can retry.
 *   2. Compute a diff against the currently-installed entries:
 *      `added` / `removed` / `preferredTargetChanged`. Match by
 *      `source.toLowerCase()` per spec; "preferred target" is `targets[0]`.
 *   3. On confirm, run `installPreset(catalogEntry)` — re-fetches and
 *      writes via the InstalledPresetService upsert (atomic id-keyed
 *      replace). User per-bundle entries live in a different Dexie
 *      table and are untouched.
 *   4. On failure of the confirm-time install: existing install is
 *      untouched (the upsert is the last step), surface a toast, keep
 *      dialog open for retry.
 *
 * Mobile (`isMobile=true`): renders as a full-height sheet anchored to the
 *   bottom safe-area; action buttons pinned to the bottom.
 * Desktop: renders as a centered modal.
 *
 * NOTE on "fetch twice": we deliberately re-fetch inside `installPreset`
 * on confirm rather than threading the preview payload through to the
 * persist call. The two-fetch cost is bounded by the existing size caps
 * (~5 MB combined worst case) and the second fetch closes the
 * preview-vs-confirm consistency window (catalog might publish a newer
 * version between preview and confirm). If this ever shows up in
 * performance tracing, swap in a `persistFetchedPayload(payload)` helper
 * — for now, simplicity wins.
 */

"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import {
  CatalogParseError,
  CatalogPayloadError,
  CatalogUnavailableError,
  PresetValidationError,
  type GlossaryEntry,
  type IndexEntry,
  type InstalledPreset,
} from "@papia/text-core";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { cn } from "@/lib/utils";
import {
  fetchAndValidatePreset,
  installPreset,
  PresetVersionMismatchError,
} from "@/services/installFlow";

interface UpdateDialogProps {
  installed: InstalledPreset;
  catalogEntry: IndexEntry;
  onClose: () => void;
  /** `true` → full-height bottom sheet; `false` → centered modal. */
  isMobile: boolean;
}

interface DiffSummary {
  added: number;
  removed: number;
  preferredTargetChanged: number;
}

type PreviewState =
  | { status: "loading" }
  | { status: "ready"; diff: DiffSummary }
  | { status: "error"; message: string };

function describeError(err: unknown, presetName: string): string {
  if (err instanceof PresetVersionMismatchError) {
    return `Update Skrebe to install ${presetName} (needs v${err.required})`;
  }
  if (err instanceof PresetValidationError) {
    return `${presetName} failed validation. The preset author may need to fix the manifest.`;
  }
  if (err instanceof CatalogUnavailableError) {
    return `Couldn't reach the catalog to update ${presetName}.`;
  }
  if (err instanceof CatalogPayloadError) {
    return `Preset payload looks malformed. Try again later.`;
  }
  if (err instanceof CatalogParseError) {
    return `Preset payload couldn't be parsed.`;
  }
  return `Couldn't update ${presetName}. Try again.`;
}

/**
 * Compute the user-facing diff between the currently-installed entries
 * and the entries about to replace them. All matches are case-insensitive
 * on `source` (per spec hint). `preferredTargetChanged` is counted when
 * `targets[0]` differs for a shared source.
 *
 * Exported for direct testing — keeps the dialog test focused on render
 * behaviour rather than diff arithmetic.
 */
export function computeDiff(
  oldEntries: ReadonlyArray<GlossaryEntry>,
  newEntries: ReadonlyArray<GlossaryEntry>
): DiffSummary {
  const oldBySource = new Map<string, GlossaryEntry>();
  for (const e of oldEntries) oldBySource.set(e.source.toLowerCase(), e);

  const newBySource = new Map<string, GlossaryEntry>();
  for (const e of newEntries) newBySource.set(e.source.toLowerCase(), e);

  let added = 0;
  let preferredTargetChanged = 0;
  for (const [source, newEntry] of newBySource) {
    const oldEntry = oldBySource.get(source);
    if (!oldEntry) {
      added += 1;
      continue;
    }
    const oldPreferred = oldEntry.targets[0];
    const newPreferred = newEntry.targets[0];
    if (oldPreferred !== newPreferred) preferredTargetChanged += 1;
  }

  let removed = 0;
  for (const source of oldBySource.keys()) {
    if (!newBySource.has(source)) removed += 1;
  }

  return { added, removed, preferredTargetChanged };
}

export function UpdateDialog({
  installed,
  catalogEntry,
  onClose,
  isMobile,
}: UpdateDialogProps): ReactNode {
  const titleId = "update-dialog-title";
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  const [preview, setPreview] = useState<PreviewState>({ status: "loading" });
  const [confirming, setConfirming] = useState(false);

  useBodyScrollLock(true);

  // Fetch the new payload once on mount so we can show the diff before
  // confirm. Aborted on unmount (close).
  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- diff preview owns its own fetch; the effect's job is to keep state synced to `catalogEntry`
    setPreview({ status: "loading" });

    void (async () => {
      try {
        const payload = await fetchAndValidatePreset(catalogEntry);
        if (controller.signal.aborted) return;
        const diff = computeDiff(installed.entries, payload.entries);
        setPreview({ status: "ready", diff });
      } catch (err) {
        if (controller.signal.aborted) return;
        setPreview({
          status: "error",
          message: describeError(err, catalogEntry.name),
        });
      }
    })();

    return () => controller.abort();
  }, [catalogEntry, installed.entries]);

  // ESC + focus management.
  useEffect(() => {
    previousActiveElementRef.current =
      typeof document !== "undefined"
        ? (document.activeElement as HTMLElement | null)
        : null;
    requestAnimationFrame(() => closeButtonRef.current?.focus());

    const handler = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && !confirming) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      previousActiveElementRef.current?.focus?.();
    };
  }, [onClose, confirming]);

  const handleConfirm = useCallback((): void => {
    if (confirming) return;
    setConfirming(true);
    installPreset(catalogEntry)
      .then((record) => {
        toast.success(
          `Updated ${record.manifest.name} to v${record.installedVersion}`
        );
        onClose();
      })
      .catch((err: unknown) => {
        // Existing install is untouched — the upsert is the last step in
        // installPreset and the failure happened before it.
        toast.error(describeError(err, catalogEntry.name));
        setConfirming(false);
      });
  }, [confirming, catalogEntry, onClose]);

  const diffRows = useMemo(() => {
    if (preview.status !== "ready") return null;
    const { added, removed, preferredTargetChanged } = preview.diff;
    return [
      { label: "Entries added", value: added },
      { label: "Entries removed", value: removed },
      { label: "Preferred translation changed", value: preferredTargetChanged },
    ];
  }, [preview]);

  const containerClass = cn(
    "fixed z-50 flex flex-col bg-background shadow-xl",
    isMobile
      ? "right-0 bottom-0 left-0 h-[100dvh] rounded-t-xl border-t border-border"
      : "top-1/2 left-1/2 w-[28rem] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-border"
  );

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={confirming ? undefined : onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={containerClass}
      >
        {/* Header */}
        <div className="border-b border-border px-4 py-3">
          <h2 id={titleId} className="text-sm font-semibold text-foreground">
            Update {installed.manifest.name}?
          </h2>
          <p className="mt-1 text-xs text-foreground-muted">
            <span className="font-mono">v{installed.installedVersion}</span>
            <span className="mx-1.5 text-foreground-faint">→</span>
            <span className="font-mono">v{catalogEntry.latestVersion}</span>
          </p>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 text-sm">
          {preview.status === "loading" && (
            <div
              className="flex items-center gap-2 text-xs text-foreground-muted"
              data-testid="update-preview-loading"
            >
              <Spinner className="h-3.5 w-3.5" /> Computing changes…
            </div>
          )}

          {preview.status === "error" && (
            <div className="space-y-2">
              <p className="text-xs text-destructive">{preview.message}</p>
              <p className="text-[11px] text-foreground-muted">
                Your existing installation is unchanged.
              </p>
            </div>
          )}

          {preview.status === "ready" && (
            <>
              <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-foreground-muted uppercase">
                Changes
              </h3>
              <dl className="grid grid-cols-[1fr_max-content] gap-x-3 gap-y-1.5 text-xs">
                {diffRows!.map((row) => (
                  <div key={row.label} className="contents">
                    <dt className="text-foreground">{row.label}</dt>
                    <dd className="font-mono text-foreground-muted tabular-nums">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-[11px] text-foreground-muted">
                Your personal glossary entries are preserved.
              </p>
            </>
          )}
        </div>

        {/* Action bar — pinned to bottom safe-area on mobile. */}
        <div className="flex items-center justify-end gap-2 border-t border-border bg-background px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <Button
            ref={closeButtonRef}
            variant="ghost"
            onClick={onClose}
            disabled={confirming}
            className="min-h-11"
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleConfirm}
            disabled={preview.status !== "ready" || confirming}
            aria-busy={confirming}
            className="min-h-11"
          >
            {confirming && <Spinner className="mr-2 h-4 w-4" />}
            {confirming
              ? "Updating…"
              : `Update to v${catalogEntry.latestVersion}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
