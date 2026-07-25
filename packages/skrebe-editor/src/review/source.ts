/**
 * Unified review — the `ProposalSource` generator seam (spec 058, T-04 / FR-004).
 *
 * One interface, two implementations, both pure `(units, ctx) → Proposal[]`:
 *  - `ProofreadSource` wraps the injected `/api/proofread` service — its output
 *    is the pre-058 proofread proposal set, lifted to `Proposal` (the only
 *    additions are `provenance: "proofread"` and the derived `hunks`, which the
 *    rail/overlay previously computed on demand via `buildHunks`).
 *  - `TranslateSource` wraps an injected `/api/translate` service; for each unit
 *    it diffs the current target paragraph (`before`, may be empty) against the
 *    AI output (`after`) into a `Proposal` (`provenance: "translate"`). An empty
 *    `before` yields a single insert hunk (fast-accept).
 *
 * Neither source reads global editor mode — the mode-by-mode wiring lives at the
 * page level (T-08). NFR-1: this module stays llm-core/Dexie/Next-free (the
 * services are injected, exactly like `ProofreadServiceLike`).
 */

import type { Proposal, ProposalCategory } from "@papia/text-core";

import { buildHunks } from "../editor/proofread-overlay";
import type {
  ProofreadOptions,
  ProofreadServiceLike,
} from "../proofread/service";

/**
 * One paragraph offered to a source. `text` is the current target paragraph
 * (the proposal `before`); `sourceText` is the aligned source-language
 * paragraph a `TranslateSource` translates from (absent for proofread). `hash`
 * + `startOffset` reconstruct the `ProofreadParagraphRequest`.
 */
export interface ReviewUnitInput {
  paragraphId: string;
  hash: string;
  startOffset: number;
  text: string;
  sourceText?: string;
}

/** Run context shared by both sources. `options` is forwarded verbatim. */
export interface ProposalContext {
  mode: "single-paragraph" | "whole-doc";
  options?: ProofreadOptions;
}

/** The generator seam. Both modes feed one pipeline producing `Proposal[]`. */
export interface ProposalSource {
  generate(units: ReviewUnitInput[], ctx: ProposalContext): Promise<Proposal[]>;
}

// ───────────────────────────────────────────────────────────────────────────
// ProofreadSource
// ───────────────────────────────────────────────────────────────────────────

/**
 * Wraps the existing proofread service. Output is identical to pre-058 modulo
 * the additive `provenance` + derived `hunks` fields (the latter was already
 * computed on demand by the reducer/overlay via `buildHunks`).
 */
export class ProofreadSource implements ProposalSource {
  constructor(private readonly service: ProofreadServiceLike) {}

  async generate(
    units: ReviewUnitInput[],
    ctx: ProposalContext
  ): Promise<Proposal[]> {
    if (units.length === 0) return [];
    const result = await this.service.run({
      mode: ctx.mode,
      paragraphs: units.map((u) => ({
        id: u.paragraphId,
        hash: u.hash,
        text: u.text,
        startOffset: u.startOffset,
      })),
      options: ctx.options,
    });
    return result.proposals.map((p) => ({
      paragraphId: p.paragraphId,
      before: p.before,
      after: p.after,
      hunks: buildHunks(p.before, p.after),
      rationale: p.rationale,
      categories: p.categories as ProposalCategory[],
      ruleIds: p.ruleIds,
      provenance: "proofread" as const,
    }));
  }
}

// ───────────────────────────────────────────────────────────────────────────
// TranslateSource
// ───────────────────────────────────────────────────────────────────────────

/** One paragraph to translate (source-language seed). */
export interface TranslateUnitRequest {
  paragraphId: string;
  sourceText: string;
}

/** One translated paragraph returned by the service. */
export interface TranslateUnitResult {
  paragraphId: string;
  after: string;
}

/**
 * The injected translate transport. The host wires this to `/api/translate`
 * (per-paragraph), keeping the package llm-core-free. Mirrors the
 * `ProofreadServiceLike` injection posture.
 */
export interface TranslateServiceLike {
  translate(request: {
    units: TranslateUnitRequest[];
    options?: ProofreadOptions;
  }): Promise<TranslateUnitResult[]>;
}

/**
 * Wraps `/api/translate`. Seeds each unit from its aligned source paragraph,
 * diffs the AI output against the current target into a `Proposal`. Units with
 * no source text are skipped (nothing to translate); paragraphs whose AI output
 * is byte-identical to the current target produce no proposal (no-op, nothing
 * to review).
 */
export class TranslateSource implements ProposalSource {
  constructor(private readonly service: TranslateServiceLike) {}

  async generate(
    units: ReviewUnitInput[],
    ctx: ProposalContext
  ): Promise<Proposal[]> {
    const seeds = units
      .filter((u) => (u.sourceText ?? "").length > 0)
      .map((u) => ({ paragraphId: u.paragraphId, sourceText: u.sourceText! }));
    if (seeds.length === 0) return [];

    const results = await this.service.translate({
      units: seeds,
      options: ctx.options,
    });
    const afterById = new Map(results.map((r) => [r.paragraphId, r.after]));

    const proposals: Proposal[] = [];
    for (const u of units) {
      const after = afterById.get(u.paragraphId);
      if (after === undefined) continue;
      if (after === u.text) continue; // no-op translation → nothing to review
      proposals.push({
        paragraphId: u.paragraphId,
        before: u.text,
        after,
        hunks: buildHunks(u.text, after),
        rationale: "",
        categories: ["translation"],
        ruleIds: [],
        provenance: "translate",
      });
    }
    return proposals;
  }
}
