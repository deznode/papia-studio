/**
 * PresetDetail — expanded view for a single catalog preset (spec-043 T-13, FR-003).
 *
 * Bottom sheet on mobile, side panel on desktop (Drawer right). ESC dismisses;
 * focus returns to the trigger on close. Lazy-fetches the preset's
 * `glossary.json` from `entry.glossaryUrl` and renders the first 10 entries
 * as a preview table — full validation happens at install time (T-14), so
 * the preview is best-effort JSON parsing with a size cap.
 *
 * Install / Update / Uninstall actions land in Wave 3 (T-14 / T-15) — for
 * now the primary action button is a labelled placeholder that reflects
 * install state but emits an "Install flow coming soon" toast on click.
 */

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink, X } from "lucide-react";
import {
  MAX_GLOSSARY_BYTES,
  MAX_MANIFEST_BYTES,
  type IndexEntry,
  type InstalledPreset,
  type PresetGlossaryFile,
  type PresetManifest,
  type PresetDialect,
} from "@papia/text-core";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { cn } from "@/lib/utils";
import { InstallButton } from "./InstallButton";

interface PresetDetailProps {
  open: boolean;
  entry: IndexEntry | null;
  installed?: InstalledPreset;
  onClose: () => void;
  isMobile: boolean;
}

interface GlossaryPreviewState {
  status: "idle" | "loading" | "ready" | "error";
  entries: PresetGlossaryFile["entries"];
  error: string | null;
}

interface ManifestState {
  status: "idle" | "loading" | "ready" | "error";
  manifest: PresetManifest | null;
}

const PREVIEW_LIMIT = 10;

function formatDialect(d: PresetDialect): string {
  return d
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

/**
 * Lightweight glossary fetch for the preview pane. NOT a substitute for the
 * full validation pipeline in installFlow (Wave 3 T-14): this fn applies the
 * size cap and a coarse shape check, but does not run Zod against the full
 * schema — the goal is "show 10 entries to help the user decide", not
 * "install this preset".
 */
async function fetchGlossaryPreview(
  url: string,
  signal: AbortSignal
): Promise<PresetGlossaryFile> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  const text = await res.text();
  if (text.length > MAX_GLOSSARY_BYTES) {
    throw new Error(
      `glossary payload ${text.length} bytes exceeds limit ${MAX_GLOSSARY_BYTES}`
    );
  }
  const parsed = JSON.parse(text) as PresetGlossaryFile;
  if (!parsed || !Array.isArray(parsed.entries)) {
    throw new Error("glossary payload is not in the expected shape");
  }
  return parsed;
}

/**
 * Lightweight manifest fetch for the detail header (sources list, maintainers).
 * Same disclaimer as `fetchGlossaryPreview` — full Zod validation lives in
 * Wave 3's installFlow. Manifest failure is non-fatal: the detail still
 * renders everything available from the IndexEntry.
 */
async function fetchManifestPreview(
  url: string,
  signal: AbortSignal
): Promise<PresetManifest> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  const text = await res.text();
  if (text.length > MAX_MANIFEST_BYTES) {
    throw new Error(
      `manifest payload ${text.length} bytes exceeds limit ${MAX_MANIFEST_BYTES}`
    );
  }
  const parsed = JSON.parse(text) as PresetManifest;
  if (!parsed || typeof parsed.id !== "string") {
    throw new Error("manifest payload is not in the expected shape");
  }
  return parsed;
}

export function PresetDetail({
  open,
  entry,
  installed,
  onClose,
  isMobile,
}: PresetDetailProps): ReactNode {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const [preview, setPreview] = useState<GlossaryPreviewState>({
    status: "idle",
    entries: [],
    error: null,
  });
  const [manifest, setManifest] = useState<ManifestState>({
    status: "idle",
    manifest: null,
  });

  useBodyScrollLock(open);

  // Lazy-fetch manifest + glossary preview on open. Both are independent so
  // we kick them off in parallel — manifest powers the sources list, glossary
  // powers the entry preview table.
  useEffect(() => {
    if (!open || !entry) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset to idle when the sheet closes; the effect's job is to sync fetch state to open/entry
      setPreview({ status: "idle", entries: [], error: null });
      setManifest({ status: "idle", manifest: null });
      return;
    }
    const controller = new AbortController();
    setPreview({ status: "loading", entries: [], error: null });
    setManifest({ status: "loading", manifest: null });

    void (async () => {
      try {
        const file = await fetchGlossaryPreview(
          entry.glossaryUrl,
          controller.signal
        );
        setPreview({
          status: "ready",
          entries: file.entries.slice(0, PREVIEW_LIMIT),
          error: null,
        });
      } catch (e) {
        if (controller.signal.aborted) return;
        setPreview({
          status: "error",
          entries: [],
          error:
            e instanceof Error ? e.message : "Couldn't load glossary preview",
        });
      }
    })();

    void (async () => {
      try {
        const m = await fetchManifestPreview(
          entry.manifestUrl,
          controller.signal
        );
        if (controller.signal.aborted) return;
        setManifest({ status: "ready", manifest: m });
      } catch {
        if (controller.signal.aborted) return;
        // Manifest failure is non-fatal — we still have IndexEntry data.
        setManifest({ status: "error", manifest: null });
      }
    })();

    return () => controller.abort();
  }, [open, entry]);

  // ESC + focus management.
  useEffect(() => {
    if (!open) return;
    previousActiveElementRef.current =
      typeof document !== "undefined"
        ? (document.activeElement as HTMLElement | null)
        : null;
    // Defer focus to next tick so the dialog has mounted.
    requestAnimationFrame(() => closeButtonRef.current?.focus());

    const handler = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      previousActiveElementRef.current?.focus?.();
    };
  }, [open, onClose]);

  // Browser back-button closes the sheet on mobile (treat opening as a
  // history entry so back is a natural dismissal gesture).
  useEffect(() => {
    if (!open || !isMobile) return;
    window.history.pushState({ presetDetail: true }, "");
    const handler = (): void => onClose();
    window.addEventListener("popstate", handler);
    return () => window.removeEventListener("popstate", handler);
  }, [open, isMobile, onClose]);

  if (!open || !entry) return null;

  const containerClass = cn(
    "fixed z-50 flex flex-col bg-background shadow-xl",
    isMobile
      ? "right-0 bottom-0 left-0 max-h-[90vh] rounded-t-xl border-t border-border"
      : "top-0 right-0 bottom-0 w-full max-w-md border-l border-border"
  );

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="preset-detail-title"
        className={containerClass}
      >
        {/* Drag handle (mobile only) */}
        {isMobile && (
          <div
            className="flex items-center justify-center py-2"
            aria-hidden="true"
          >
            <div className="h-1 w-10 rounded-full bg-foreground-faint/40" />
          </div>
        )}

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2
              id="preset-detail-title"
              className="text-base font-semibold text-foreground"
            >
              {entry.name}
            </h2>
            {entry.nameKriolu && (
              <p className="text-xs text-foreground-muted">
                {entry.nameKriolu}
              </p>
            )}
          </div>
          <Button
            ref={closeButtonRef}
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close detail"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
          {/* Description */}
          <section>
            <p className="text-sm text-foreground">{entry.description}</p>
          </section>

          {/* Meta strip */}
          <section className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{entry.domain}</Badge>
            {entry.dialects.map((d) => (
              <Badge key={d} variant="secondary" className="font-normal">
                {formatDialect(d)}
              </Badge>
            ))}
            {entry.alupecValidated && <Badge variant="success">ALUPEC ✓</Badge>}
            {entry.featured && <Badge variant="default">Recommended</Badge>}
          </section>

          {/* Metadata table */}
          <section className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 text-[12px]">
            <span className="text-foreground-faint">Version</span>
            <span className="font-mono">{entry.latestVersion}</span>
            <span className="text-foreground-faint">Updated</span>
            <span>{entry.updatedAt}</span>
            <span className="text-foreground-faint">Entries</span>
            <span>{entry.entryCount.toLocaleString()}</span>
            {entry.minSkrebeVersion && (
              <>
                <span className="text-foreground-faint">Min Skrebe</span>
                <span className="font-mono">{entry.minSkrebeVersion}</span>
              </>
            )}
          </section>

          {/* Authors */}
          {entry.authors.length > 0 && (
            <section>
              <h3 className="mb-1 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                Authors
              </h3>
              <ul className="space-y-0.5 text-xs">
                {entry.authors.map((author) => {
                  // The manifest schema accepts `^@?[a-zA-Z0-9-]+$` so handles
                  // may arrive as `@deznode` or bare `deznode`. Normalize to
                  // the bare form here so both display (`@${handle}`) and URL
                  // (`github.com/${handle}`) render correctly.
                  const handle = author.github?.replace(/^@/, "");
                  return (
                    <li key={`${author.name}-${handle ?? ""}`}>
                      {handle ? (
                        <a
                          href={`https://github.com/${handle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          {author.name}{" "}
                          <span className="text-foreground-muted">
                            (@{handle})
                          </span>
                        </a>
                      ) : (
                        <span>{author.name}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Sources (from manifest — best-effort fetch) */}
          {manifest.status === "loading" && (
            <section>
              <h3 className="mb-1 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                Sources
              </h3>
              <div className="flex items-center gap-2 text-xs text-foreground-muted">
                <Spinner className="h-3.5 w-3.5" /> Loading manifest…
              </div>
            </section>
          )}
          {manifest.status === "ready" &&
            manifest.manifest!.sources.length > 0 && (
              <section>
                <h3 className="mb-1 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                  Sources
                </h3>
                <ul className="list-disc space-y-0.5 pl-5 text-xs text-foreground">
                  {manifest.manifest!.sources.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </section>
            )}

          {/* Tags */}
          {entry.tags.length > 0 && (
            <section>
              <h3 className="mb-1 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                Tags
              </h3>
              <div className="flex flex-wrap gap-1">
                {entry.tags.map((t) => (
                  <Badge key={t} variant="outline" className="text-[10px]">
                    {t}
                  </Badge>
                ))}
              </div>
            </section>
          )}

          {/* GitHub link */}
          <section>
            <a
              href={entry.manifestUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              View source on GitHub
              <ExternalLink className="h-3 w-3" />
            </a>
          </section>

          {/* Glossary preview */}
          <section>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
              Preview ({PREVIEW_LIMIT} of {entry.entryCount.toLocaleString()})
            </h3>
            {preview.status === "loading" && (
              <div className="flex items-center gap-2 text-xs text-foreground-muted">
                <Spinner className="h-3.5 w-3.5" /> Loading preview…
              </div>
            )}
            {preview.status === "error" && (
              <p className="text-xs text-destructive">
                Couldn&apos;t load preview: {preview.error}
              </p>
            )}
            {preview.status === "ready" && preview.entries.length === 0 && (
              <p className="text-xs text-foreground-muted">
                Glossary is empty.
              </p>
            )}
            {preview.status === "ready" && preview.entries.length > 0 && (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="py-1 text-left font-medium text-foreground-faint">
                      Source
                    </th>
                    <th className="py-1 text-left font-medium text-foreground-faint">
                      Target
                    </th>
                    <th className="py-1 text-left font-medium text-foreground-faint">
                      Policy
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {preview.entries.map((e, idx) => {
                    const preferredTarget =
                      e.targets.find((t) => t.preferred)?.term ??
                      e.targets[0]?.term ??
                      "—";
                    return (
                      <tr
                        key={e.id ?? `${e.source}-${idx}`}
                        className="border-b border-border/50 last:border-b-0"
                      >
                        <td className="py-1 pr-2 text-foreground">
                          {e.source}
                        </td>
                        <td className="py-1 pr-2 text-foreground">
                          {preferredTarget}
                        </td>
                        <td className="py-1 text-foreground-muted">
                          {e.policy}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>

        {/* Sticky action bar */}
        <div className="border-t border-border bg-background px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <InstallButton
            entry={entry}
            installed={installed}
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
}
