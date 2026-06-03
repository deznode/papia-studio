/**
 * Spec 050 T-23 — paragraph-hash stale detector.
 *
 * Subscribes to CM6 update transactions. For every paragraph the React side
 * has registered as "has an active proposal", the detector re-hashes the
 * current slice at `record.startOffset` whenever the changed range overlaps
 * that paragraph, and fires `onStale(paragraphId)` (which the page wires to
 * `proofread.markOutdated`) if the live 8-char hash prefix no longer matches
 * the prefix encoded in the proposal's `paragraphId` (FR-004).
 *
 * Three load-bearing design choices:
 *
 * 1. **Per-paragraph overlap check is synchronous** so the CM6 update tick
 *    stays well under the 5ms / 30-paragraph / 10-active-proposals NFR-001
 *    perf budget. The actual SHA-1 re-hash runs async after the tick — the
 *    delay (sub-millisecond on Web Crypto) is still inside the FR-004 100ms
 *    window. `hashFn` is injected so tests can pass a deterministic sync
 *    stub (no `setImmediate` flakes).
 *
 * 2. **Slice scope is `[record.startOffset, record.startOffset + record.beforeLength)`**.
 *    We do NOT re-segment the whole document on every update — that would
 *    blow the NFR. The trade-off: this slice is the original `before`-span,
 *    not the live paragraph boundary, so a paragraph that grew by typing at
 *    the end will hash the same prefix that's still in the original span.
 *    The slice check still catches the failure modes the spec cares about:
 *    in-place edits inside the original span, deletions that shrink/move
 *    the span. For paragraph-boundary changes (e.g. user adds a new line
 *    splitting the paragraph into two), the proposal still goes Outdated
 *    via the `applyProposalInEditor` slice-equality check at accept time
 *    (FR-004 second layer of defense).
 *
 * 3. **Per-paragraph isolation**: editing paragraph A only triggers re-hash
 *    for records whose `startOffset` falls within the updated range. Other
 *    records' onStale is never called. This is the property tasks.md T-23
 *    acceptance #3 asserts.
 */

"use client";

import { StateEffect, Transaction, type Extension } from "@codemirror/state";
import { ViewPlugin, type ViewUpdate } from "@codemirror/view";

import { parseHashPrefix } from "@/lib/editor/proofread-apply";
import { PROOFREAD_USER_EVENT_PREFIX } from "@/lib/editor/proofread-events";

export interface ActiveProposalRecord {
  /** `<8-char-prefix>:<startOffset>` from the proposal. */
  paragraphId: string;
  /** Byte offset of the paragraph's first character at request time. */
  startOffset: number;
  /** Length of the `before` text the proposal was diffed against. */
  beforeLength: number;
}

/** Publish the set of currently-active proposals to the detector. */
export const setActiveProposalsEffect =
  StateEffect.define<ActiveProposalRecord[]>();

export interface StaleDetectorOptions {
  /** Fired once per record when a hash mismatch is observed post-update. */
  onStale(paragraphId: string): void;
  /**
   * Sync- or async-friendly hash function. The async stable in production
   * (Web Crypto), the tests pass a sync stub. Default implementation uses
   * the same algorithm as `@papia/text-core::paragraphHash`.
   */
  hashFn?(text: string): string | Promise<string>;
}

/**
 * Default sync FNV-1a 32-bit hex digest. Same algorithm the design-handoff
 * prototype uses (`ProofreadEditor.jsx`). We don't ship this as the wire
 * hash — paragraphHash() is still SHA-1 — but for the stale-detector hot
 * path it's exactly the kind of collision-resistant-enough sync function
 * the NFR-001 budget asks for.
 */
function fnv1aHex(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * Check whether any change in the update transaction touches the paragraph
 * span `[startOffset, startOffset + beforeLength)`. Touching includes
 * insertions *inside* the span, deletions that overlap the span at either
 * end, and replacements anywhere across the span.
 */
function changeIntersectsSpan(
  update: ViewUpdate,
  startOffset: number,
  beforeLength: number
): boolean {
  if (!update.docChanged) return false;
  const spanEnd = startOffset + beforeLength;
  let touched = false;
  update.changes.iterChanges((fromA, toA) => {
    if (touched) return;
    // changes are inserts iff fromA === toA — even a pure insert *inside*
    // the span is a touch.
    if (toA < startOffset) return;
    if (fromA > spanEnd) return;
    touched = true;
  });
  return touched;
}

/**
 * Build the proofread stale-detector extension. The page mounts the returned
 * extension into the CM6 view and dispatches `setActiveProposalsEffect.of(...)`
 * whenever the useProofread proposal set changes.
 */
export function createProofreadStaleDetector(
  options: StaleDetectorOptions
): Extension {
  const onStale = options.onStale;
  const hashFn = options.hashFn ?? fnv1aHex;

  return ViewPlugin.define((_view) => {
    // Records live in plugin closure rather than a StateField so we can
    // skip a re-render on every dispatch.
    let records: ActiveProposalRecord[] = [];
    // De-dupe: once a paragraphId fires onStale, suppress further checks
    // for it until the page clears the record set.
    const firedThisGeneration = new Set<string>();

    function clearGeneration() {
      firedThisGeneration.clear();
    }

    function recheckAfterUpdate(update: ViewUpdate) {
      if (records.length === 0) return;
      const docLength = update.state.doc.length;

      for (const record of records) {
        if (firedThisGeneration.has(record.paragraphId)) continue;
        const { startOffset, beforeLength, paragraphId } = record;

        // Out-of-bounds: paragraph offset is beyond the live doc, OR the
        // span no longer fits. Either way, immediately stale.
        if (startOffset < 0 || startOffset + beforeLength > docLength) {
          firedThisGeneration.add(paragraphId);
          onStale(paragraphId);
          continue;
        }

        if (!changeIntersectsSpan(update, startOffset, beforeLength)) continue;

        const liveSlice = update.state.doc.sliceString(
          startOffset,
          startOffset + beforeLength
        );
        const expectedPrefix = parseHashPrefix(paragraphId);

        // Capture the id so the async closure doesn't reference the loop var.
        const idForCallback = paragraphId;

        const livePromiseOrValue = hashFn(liveSlice);
        if (typeof livePromiseOrValue === "string") {
          if (livePromiseOrValue.slice(0, 8) !== expectedPrefix) {
            firedThisGeneration.add(idForCallback);
            onStale(idForCallback);
          }
        } else {
          firedThisGeneration.add(idForCallback);
          livePromiseOrValue.then((live) => {
            if (live.slice(0, 8) !== expectedPrefix) {
              onStale(idForCallback);
            } else {
              // false alarm — let the next update re-check.
              firedThisGeneration.delete(idForCallback);
            }
          });
        }
      }
    }

    return {
      update(update: ViewUpdate) {
        // Pull in any new active-proposal snapshot first so the recheck
        // below runs against the freshly published record set. This step
        // is NOT gated on the proofread-system bail below — a per-hunk
        // accept dispatched alongside an updated record set must still
        // land its new records.
        for (const tx of update.transactions) {
          for (const effect of tx.effects) {
            if (effect.is(setActiveProposalsEffect)) {
              records = effect.value;
              clearGeneration();
            }
          }
        }
        // PR #123 fix #4: skip the recheck when ANY transaction in this
        // update carries a proofread-system userEvent. The detector would
        // otherwise see the paragraph hash flip under a self-edit (per-hunk
        // accept, popover accept-all, rail accept) and silently dispatch
        // MARK_OUTDATED on the very paragraphs we just modified —
        // making surviving hunks vanish into outdated between clicks.
        const isProofreadSelfEdit = update.transactions.some((tx) => {
          const evt = tx.annotation(Transaction.userEvent);
          return (
            typeof evt === "string" &&
            evt.startsWith(PROOFREAD_USER_EVENT_PREFIX)
          );
        });
        if (isProofreadSelfEdit) return;
        recheckAfterUpdate(update);
      },
      destroy() {
        records = [];
        firedThisGeneration.clear();
      },
    };
  });
}

export const __internal = { fnv1aHex, changeIntersectsSpan };
