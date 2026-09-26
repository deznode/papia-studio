"use client";

import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import type { GlossaryEntry } from "@papia/text-core";

import { AppHeader } from "@/components/AppHeader";
import { GlossaryEntryModal } from "@/components/Dictionary/GlossaryEntryModal";
import { GlossaryListRow } from "./GlossaryListRow";
import { GlossaryDetail } from "./GlossaryDetail";

import { db } from "@/lib/storage/db";
import { exportGlossaryJSON } from "@/lib/storage/glossary-io";
import { cn, downloadBlob } from "@/lib/utils";
import {
  dictHitsForTargets,
  type CollectionHit,
} from "@/lib/dictionary/cross-ref";
import { useCrossRefIndex } from "@/hooks/useCrossRefIndex";

/**
 * Spec 049 W6 — `/glossary` route surface.
 *
 * Two-pane editor (list + detail) for the device-local `globalGlossary`
 * (ADR-0014 normative store). Reactive via Dexie live-queries; nothing
 * persisted beyond `globalGlossary` itself.
 *
 * URL contract:
 * - `?selectedId={GlossaryEntry.id}` selects an entry on mount. The W4
 *   composer's duplicate-banner uses this contract to deep-link to the
 *   existing policy. EntryDetail's "Open in glossary" inlay (W2) does the
 *   same — until W6 (this file) lands, the link 404s.
 *
 * Cross-reference UI:
 * - Each row's D badge + the detail pane's "In dictionary" card derive
 *   from `useCrossRefIndex()` (W2). Click-through navigates to
 *   `/dictionary?selectedId=…` with a preference for the first writable
 *   collection hit (FR-003 AC).
 */
export function GlossaryEditor() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSelectedId = searchParams?.get("selectedId") ?? null;

  // Live glossary snapshot — drives the list, the toolbar count, and the
  // duplicate-guard inside the New-policy modal. `undefined` during the
  // first emit; subsequent re-renders inherit the previous ref when the
  // table is empty (memo to keep `entries` stable for downstream deps).
  const glossarySnapshot = useLiveQuery<GlossaryEntry[]>(
    () => db.globalGlossary.toArray(),
    []
  );
  const entries = useMemo(() => glossarySnapshot ?? [], [glossarySnapshot]);

  // Cross-ref index for the D badge (per row) + "In dictionary" card
  // (detail pane). Same hook the dictionary surfaces use — the contract
  // is "derive at render time, never persist" (ADR-0021).
  const crossRefIndex = useCrossRefIndex();

  // Live collection metadata for the "prefer first writable collection"
  // rule on D-badge click-through. We only need a writable-id set, so
  // memoize that derivation to avoid recomputing per row.
  const collectionsSnapshot = useLiveQuery(() => db.collections.toArray(), []);
  const writableCollectionIds = useMemo(
    () => new Set((collectionsSnapshot ?? []).map((c) => c.id)),
    [collectionsSnapshot]
  );

  // Sort is stable (alphabetical by source case-insensitive) so the URL
  // parameter resolves the same row across reloads.
  const sortedEntries = useMemo(
    () =>
      [...entries].sort((a, b) =>
        a.source.localeCompare(b.source, undefined, { sensitivity: "base" })
      ),
    [entries]
  );

  // Selection resolution avoids a setState-in-effect by treating the URL
  // as the source of truth and only short-circuiting it when the user has
  // overridden their selection during this session. `override` is the
  // last user-clicked id; an explicit `null` is never meaningful, so a
  // simple optional state works.
  //
  // Fallback when neither URL nor override matches a live entry: first row
  // (artboard behavior — pane is never empty as long as ≥1 entry exists).
  const [override, setOverride] = useState<string | null>(null);

  // Mobile single-pane navigation. Below `md:` the list and detail panes
  // never co-exist (the desktop two-pane grid would overflow a phone), so
  // we show one at a time: list → tap a row → detail (with a back bar) →
  // back → list. Selecting a row flips this true; the back bar flips it
  // false. At `md:` and up the `max-md:hidden` toggles are inert, so this
  // flag has no effect on the desktop two-pane layout.
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const handleMobileBack = useCallback(() => setMobileShowDetail(false), []);
  const effectiveSelectedId = useMemo<string | null>(() => {
    const candidate = override ?? urlSelectedId;
    if (candidate && sortedEntries.some((e) => e.id === candidate)) {
      return candidate;
    }
    return sortedEntries[0]?.id ?? null;
  }, [override, urlSelectedId, sortedEntries]);

  const selectedEntry = useMemo(
    () =>
      effectiveSelectedId
        ? (sortedEntries.find((e) => e.id === effectiveSelectedId) ?? null)
        : null,
    [effectiveSelectedId, sortedEntries]
  );

  const handleSelect = useCallback(
    (id: string) => {
      setOverride(id);
      setMobileShowDetail(true);
      // Don't push history entries on selection — the URL stays in sync
      // for sharing but the back button doesn't get polluted with every
      // list click. `replace` matches the dictionary route's pattern.
      const next = new URLSearchParams(searchParams?.toString() ?? "");
      next.set("selectedId", id);
      router.replace(`/glossary?${next.toString()}`);
    },
    [router, searchParams]
  );

  /**
   * Click-through resolver for the D badge (FR-003 AC):
   *   "On multi-hit, prefer first writable collection; multi-hits exposed
   *    in the tooltip."
   *
   * We're handed one specific hit by the row/detail pane (the first hit
   * the cross-ref returned). We re-resolve here so the rule is enforced
   * in one place and the row/detail panes stay presentational.
   *
   * The nav URL carries `?source=<collectionId>` so the workbench's URL
   * parser switches active provider to the target collection on mount —
   * without it the user lands on /dictionary with the right `selectedId`
   * but the wrong active provider, so the highlighted entry is invisible
   * until they manually click the matching collection in the sidebar.
   */
  const handleOpenHit = useCallback(
    (entryHits: readonly CollectionHit[]) => {
      if (entryHits.length === 0) return;
      const writable = entryHits.find((h) =>
        writableCollectionIds.has(h.collectionId)
      );
      const target = writable ?? entryHits[0];
      if (!target) return;
      const source = encodeURIComponent(target.collectionId);
      const selectedId = encodeURIComponent(target.entryUid);
      router.push(`/dictionary?source=${source}&selectedId=${selectedId}`);
    },
    [router, writableCollectionIds]
  );

  // T-28: New-policy modal. The composer is the same `CreateGlossaryPolicyModal`
  // used from the dictionary side (FR-004), but opened in
  // "new-from-scratch" mode — `entry={null}` + empty prefill values.
  const [newPolicyOpen, setNewPolicyOpen] = useState(false);
  const handleOpenNewPolicy = useCallback(() => setNewPolicyOpen(true), []);
  const handleCloseNewPolicy = useCallback(() => setNewPolicyOpen(false), []);

  const handleExport = useCallback(() => {
    if (entries.length === 0) return;
    const json = exportGlossaryJSON(entries);
    const today = new Date().toISOString().slice(0, 10);
    const blob = new Blob([json], { type: "application/json" });
    downloadBlob(blob, `global-glossary-${today}.json`);
  }, [entries]);

  // Pre-resolve per-row hits once per render of the list so the row
  // component stays a pure presentational primitive (no hook reach-in).
  const hitsByEntryId = useMemo(() => {
    const map = new Map<string, CollectionHit[]>();
    if (!crossRefIndex) return map;
    for (const entry of sortedEntries) {
      map.set(entry.id, dictHitsForTargets(crossRefIndex, entry.targets));
    }
    return map;
  }, [crossRefIndex, sortedEntries]);

  return (
    <div className="flex h-screen flex-col bg-background">
      <AppHeader />

      {/* Toolbar — matches gx-glossary artboard:
          left: "Global glossary" pill (book icon + mono count) + caption
          right: ghost Export + primary "New policy" */}
      <div className="flex h-11 items-center border-b border-border bg-background px-5">
        <div className="flex items-center gap-2 text-[13px]">
          <span className="inline-flex items-center gap-2 rounded-[5px] bg-background-tertiary px-2.5 py-0.5 text-[12.5px] font-semibold text-foreground">
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z" />
              <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20" />
            </svg>
            Global glossary
            <span
              data-testid="glossary-count"
              className="font-mono text-[11px] font-medium opacity-60"
            >
              {entries.length}
            </span>
          </span>
          <span className="hidden text-[12px] text-foreground-faint md:inline">
            Normative rules · shared across all documents
          </span>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExport}
            disabled={entries.length === 0}
            title={
              entries.length === 0
                ? "Add a policy first"
                : "Export glossary as JSON"
            }
            className="inline-flex items-center gap-1.5 rounded-[5px] border border-border bg-background px-3 py-1.5 text-[12.5px] font-medium text-foreground-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              className="h-3 w-3"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M6 2v6M3 5l3 3 3-3M2 10h8" />
            </svg>
            Export
          </button>
          <button
            type="button"
            onClick={handleOpenNewPolicy}
            className="inline-flex items-center gap-1.5 rounded-[5px] border border-transparent bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <svg
              className="h-3 w-3"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 2v8M2 6h8" />
            </svg>
            New policy
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[1fr_420px]">
        <section
          aria-label="Glossary entries"
          className={cn(
            "min-h-0 flex-1 overflow-auto border-border md:border-r",
            mobileShowDetail && "max-md:hidden"
          )}
        >
          <div className="sticky top-0 z-[1] hidden grid-cols-[1fr_110px_1.2fr_90px] gap-0 border-b border-border bg-background px-6 py-2.5 md:grid">
            {(
              ["English source", "Policy", "Kriolu targets", "Links"] as const
            ).map((header, idx) => (
              <div
                key={header}
                className={`text-[10px] font-bold tracking-[0.14em] text-foreground-faint uppercase ${
                  idx === 3 ? "text-right" : "text-left"
                }`}
              >
                {header}
              </div>
            ))}
          </div>

          {sortedEntries.length === 0 ? (
            <div className="px-6 py-12 text-center text-[13px] text-foreground-muted">
              <p className="mb-1 font-semibold text-foreground">
                No glossary policies yet
              </p>
              <p className="text-[12.5px] text-foreground-faint">
                Add one from a dictionary entry, or click{" "}
                <strong className="font-semibold text-foreground">
                  New policy
                </strong>{" "}
                above.
              </p>
            </div>
          ) : (
            sortedEntries.map((entry) => {
              const hits = hitsByEntryId.get(entry.id) ?? [];
              return (
                <GlossaryListRow
                  key={entry.id}
                  entry={entry}
                  hits={hits}
                  selected={entry.id === effectiveSelectedId}
                  onSelect={handleSelect}
                  onOpenHit={() => handleOpenHit(hits)}
                />
              );
            })
          )}
        </section>

        <section
          aria-label="Selected glossary policy"
          className={cn(
            "min-h-0 flex-1 overflow-auto",
            !mobileShowDetail && "max-md:hidden"
          )}
        >
          {/* Mobile-only back bar — returns to the list (single-pane nav).
              Hidden at md:+ where both panes are always visible. */}
          <div className="sticky top-0 z-[1] flex items-center border-b border-border bg-background px-3 py-2 md:hidden">
            <button
              type="button"
              onClick={handleMobileBack}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-foreground-muted hover:text-foreground"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M15 18l-6-6 6-6" />
              </svg>
              All policies
            </button>
          </div>
          {selectedEntry ? (
            <GlossaryDetail
              entry={selectedEntry}
              hits={hitsByEntryId.get(selectedEntry.id) ?? []}
              onOpenHit={(hit) =>
                handleOpenHit([
                  hit,
                  // pass remaining hits as fallbacks for the writable preference
                  ...(hitsByEntryId.get(selectedEntry.id) ?? []).filter(
                    (h) => h.entryUid !== hit.entryUid
                  ),
                ])
              }
            />
          ) : entries.length === 0 ? (
            <div className="mx-auto flex max-w-md flex-col items-center justify-center px-8 py-24 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-background-tertiary">
                <svg
                  className="h-6 w-6 text-foreground-faint"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                  <path d="M8 7h6" />
                  <path d="M8 11h8" />
                </svg>
              </div>
              <h3 className="mb-2 text-lg font-semibold text-foreground">
                Your glossary is empty
              </h3>
              <p className="mb-6 text-[13px] leading-relaxed text-foreground-muted">
                Glossary policies let you enforce how specific words are
                translated. You can set rules (like <strong>Must</strong>,{" "}
                <strong>Avoid</strong>, or <strong>Prefer</strong>) and Skrebe
                will apply them to your AI Drafts.
              </p>
              <button
                type="button"
                onClick={handleOpenNewPolicy}
                className="rounded-md border border-primary bg-primary px-4 py-2 text-[13px] font-medium text-primary-foreground transition-all hover:bg-primary/90"
              >
                Create your first policy
              </button>
            </div>
          ) : (
            <div className="px-8 py-12 text-center text-[13px] text-foreground-muted">
              Select a glossary policy from the list to edit it.
            </div>
          )}
        </section>
      </div>

      <GlossaryEntryModal
        open={newPolicyOpen}
        onClose={handleCloseNewPolicy}
        mode="add"
        context="glossary"
        existingGlossary={entries}
        onCreated={(created) => {
          // Focus the freshly created row so the user lands on it.
          handleSelect(created.id);
        }}
      />
    </div>
  );
}
