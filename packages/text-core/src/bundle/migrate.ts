/**
 * Bundle migration helpers
 *
 * Read-time migration of older bundle versions to the current version.
 * Validation calls this before structural checks, so existing bundles in user
 * IndexedDB silently upgrade on read without a Dexie schema bump. Migration is
 * lossless and runs newest-first by chaining each step (0.2 → 0.3 → 0.4).
 */

import type { Proposal, ReviewRecord, ReviewStatus } from "./types.js";

export function migrateBundle(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  let data = raw as Record<string, unknown>;
  if (data.version === "0.2") data = migrateV02toV03(data);
  if (data.version === "0.3") data = migrateV03toV04(data);
  return data;
}

function migrateV02toV03(
  data: Record<string, unknown>
): Record<string, unknown> {
  return { ...data, version: "0.3" };
}

/**
 * v0.3 → v0.4 (spec 058 — ADR-0029): reconcile the two split review stores into
 * one paragraph-keyed `review` record and drop the deprecated `proofread` field.
 *
 * - **Bilingual** `target.segments[].status` → `review.units[segmentId].status`
 *   (`approved` → `reviewed`, `edited` → `edited`; `draft`/absent omitted since
 *   draft is the default). Keyed by the legacy segment id — the canonical
 *   `hash:offset` paragraphId is adopted when the runtime re-derives review units
 *   (see segments.ts `reconcileReview`); this fold preserves the status losslessly.
 * - **Monolingual** `proofread.proposals` → `review.pendingProposals`
 *   (+`provenance: "proofread"`), `proofread.ignored[]` → `units[pid].ignored`,
 *   `proofread.lastRunAt` → `review.lastRunAt`.
 *
 * `Segment.status` itself is left in place (deprecated, read-compat) — only the
 * review *axis* moves onto `review`. Non-mutating: returns a fresh object.
 */
function migrateV03toV04(
  data: Record<string, unknown>
): Record<string, unknown> {
  const units: ReviewRecord["units"] = {};
  let pendingProposals: Proposal[] = [];
  let lastRunAt: string | undefined;

  // Fold bilingual Segment.status → review.units (keyed by segment id).
  const target = data.target as
    | { segments?: Array<Record<string, unknown>> }
    | undefined;
  if (target?.segments) {
    for (const seg of target.segments) {
      const id = typeof seg.id === "string" ? seg.id : undefined;
      const status = typeof seg.status === "string" ? seg.status : undefined;
      if (!id) continue;
      const mapped: ReviewStatus | undefined =
        status === "approved"
          ? "reviewed"
          : status === "edited"
            ? "edited"
            : undefined;
      if (mapped) units[id] = { status: mapped };
    }
  }

  // Fold monolingual proofread store → review.{pendingProposals,units.ignored,lastRunAt}.
  const proofread = data.proofread as
    | {
        lastRunAt?: string;
        proposals?: Array<Record<string, unknown>>;
        ignored?: string[];
      }
    | undefined;
  if (proofread) {
    if (typeof proofread.lastRunAt === "string")
      lastRunAt = proofread.lastRunAt;
    if (Array.isArray(proofread.proposals)) {
      pendingProposals = proofread.proposals.map((p) => ({
        paragraphId: String(p.paragraphId ?? ""),
        before: String(p.before ?? ""),
        after: String(p.after ?? ""),
        hunks: [],
        rationale: String(p.rationale ?? ""),
        categories: (Array.isArray(p.categories)
          ? p.categories
          : []) as Proposal["categories"],
        ruleIds: Array.isArray(p.ruleIds) ? (p.ruleIds as string[]) : [],
        provenance: "proofread" as const,
      }));
    }
    if (Array.isArray(proofread.ignored)) {
      for (const pid of proofread.ignored) {
        if (typeof pid !== "string") continue;
        units[pid] = { ...(units[pid] ?? { status: "draft" }), ignored: true };
      }
    }
  }

  // Drop the deprecated proofread store; attach `review` only when non-empty.
  const { proofread: _dropped, ...rest } = data;
  const hasReview =
    Object.keys(units).length > 0 ||
    pendingProposals.length > 0 ||
    lastRunAt !== undefined;
  if (!hasReview) return { ...rest, version: "0.4" };

  const review: ReviewRecord = { units, pendingProposals };
  if (lastRunAt !== undefined) review.lastRunAt = lastRunAt;
  return { ...rest, version: "0.4", review };
}
