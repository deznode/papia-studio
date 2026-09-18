/**
 * Spec 050 refactor W2 — chip derivation for proofread proposals.
 *
 * Centralises the mapping from raw `categories[] + ruleIds[]` (wire shape from
 * `@papia/llm-core` `proofreadProposalSchema`) into the human-facing chip
 * labels rendered by `ProposalCard` and `ProofreadPopover`. The labels
 * themselves are catalog copy (`proofread.chips.*`, spec 070 FR-003); this
 * module decides which chip a rule produces and nothing about its wording.
 *
 * Two failure modes we explicitly guard against:
 *
 * 1. **Junk rule IDs** — LLM occasionally returns `"3"`, empty strings, or
 *    numeric-only tokens. The Zod schema accepts any `z.string()` because
 *    tightening it would cascade into eval-baseline + prompt-example churn
 *    (refactor-plan W2 confession). We filter at the chip layer instead.
 *
 * 2. **Uppercase IDs vs title-case categories** mixed in one chip row look
 *    sloppy (`ORTHOGRAPHY` next to `Digraph`). The plan calls for title-case
 *    chips everywhere; we drop the `uppercase` Tailwind class on the span and
 *    title-case in the data layer instead.
 *
 * The map covers the rule IDs that actually appear in
 * `packages/llm-core/src/prompts/__examples__/proofread-examples.ts`. Anything
 * not in the map falls back to a sensible title-case rendering of the leaf
 * segment (after stripping common `ALUPEC_` / `GLOSSARY_` / `STYLE_` prefixes).
 */

import type { ProofreadCategory, ProofreadProposal } from "@/lib/prompts";

/**
 * A chip's catalog key under `proofread.chips` (spec 070 FR-003).
 *
 * The module owns *which* chip a rule ID produces, never its wording — the
 * wording lives in `messages/{locale}.json` and is resolved by the caller's
 * {@link ChipLabeler}. A module-scope record of display strings would freeze
 * whichever locale evaluated it first.
 */
export type ChipKey =
  | "calque"
  | "accent"
  | "digraph"
  | "functionWord"
  | "glossary"
  | "translation"
  | ProofreadCategory;

/**
 * What a chip resolves from. `letter` / `hardLetter` carry the character as a
 * placeholder rather than baking it into the key; `raw` is the uncurated
 * fallback — derived from the rule ID itself, so it is an identifier, not
 * copy, and is rendered as-is in every locale.
 */
export type ChipRef =
  | { key: ChipKey }
  | { key: "letter" | "hardLetter"; letter: string }
  | { raw: string };

/** Resolves a {@link ChipRef} to display text — `useChipLabeler` in React. */
export type ChipLabeler = (chip: ChipRef) => string;

/** A translator scoped to `proofread.chips` — next-intl's `t` fits. */
export type ChipTranslator = (
  key: string,
  values?: Record<string, string>
) => string;

/** Build a {@link ChipLabeler} over a `proofread.chips` translator. */
export function makeChipLabeler(t: ChipTranslator): ChipLabeler {
  return (chip) => {
    if ("raw" in chip) return chip.raw;
    if ("letter" in chip) return t(chip.key, { letter: chip.letter });
    return t(chip.key);
  };
}

/**
 * Chip for each ALUPEC / glossary / style rule ID. Keep this curated rather
 * than auto-derived — the user-facing wording is the value.
 */
export const RULE_ID_TO_CHIP: Record<string, ChipRef> = {
  // ALUPEC orthography
  ALUPEC_CALQUE_MAS: { key: "calque" },
  ALUPEC_FORBIDDEN_ACCENT_ACUTE: { key: "accent" },
  ALUPEC_FORBIDDEN_ACCENT_GRAVE: { key: "accent" },
  ALUPEC_FORBIDDEN_ACCENT_CIRCUMFLEX: { key: "accent" },
  ALUPEC_FORBIDDEN_CHAR_C: { key: "letter", letter: "c" },
  ALUPEC_FORBIDDEN_CHAR_Q: { key: "letter", letter: "q" },
  ALUPEC_FORBIDDEN_CHAR_NTILDE: { key: "letter", letter: "ñ" },
  ALUPEC_C_HARD: { key: "hardLetter", letter: "c" },
  ALUPEC_TX_DIGRAPH: { key: "digraph" },
  ALUPEC_DJ_DIGRAPH: { key: "digraph" },
  ALUPEC_LH_DIGRAPH: { key: "digraph" },
  ALUPEC_NH_DIGRAPH: { key: "digraph" },
  ALUPEC_FUNCTION_WORD_PA: { key: "functionWord" },
  ALUPEC_FUNCTION_WORD_KU: { key: "functionWord" },

  // Glossary — the same key as the `glossary` category, so a glossary rule
  // and the glossary category collapse into one chip in every locale.
  GLOSSARY_MUST_HOUSE: { key: "glossary" },
  GLOSSARY_AVOID_PRA: { key: "glossary" },
};

/**
 * Categories with a curated chip. `translation` is not a `ProofreadCategory`:
 * it arrives from bilingual AI Draft proposals, whose text-core
 * `ProposalCategory` is a superset of the proofread enum (spec 058).
 */
const CATEGORIES: ReadonlySet<string> = new Set<ChipKey>([
  "orthography",
  "glossary",
  "style",
  "register",
  "translation",
]);

const CHIP_CAP = 3;

/**
 * Drop obviously-junk rule IDs at the chip layer (`"3"`, `""`, numeric tokens,
 * etc.). The regex is case-insensitive so it accommodates today's uppercase
 * canonical IDs **and** a future lowercase-with-dots convention without
 * breaking either.
 */
export function isValidRuleId(raw: string): boolean {
  return /^[A-Za-z][A-Za-z0-9._-]{2,}$/.test(raw);
}

/**
 * Map a single rule ID to its chip, falling back to a title-case of the
 * stripped leaf segment for IDs we haven't curated yet (e.g.,
 * `ALUPEC_NEW_RULE` → `New rule`, `alupec.tx-digraph` → `Tx digraph`).
 */
export function ruleIdToChip(raw: string): ChipRef {
  const curated = RULE_ID_TO_CHIP[raw];
  if (curated) return curated;

  const leafSegment = raw
    .replace(/^(ALUPEC|GLOSSARY|STYLE|REGISTER)[_.]/i, "")
    .split(/[._-]/)
    .join(" ")
    .toLowerCase()
    .trim();

  if (!leafSegment) return { raw };
  return { raw: leafSegment.charAt(0).toUpperCase() + leafSegment.slice(1) };
}

function categoryToChip(category: string): ChipRef {
  if (CATEGORIES.has(category)) return { key: category as ChipKey };
  // Defense in depth: a category not yet typed in `ProofreadCategory`.
  return {
    raw: category.charAt(0).toUpperCase() + category.slice(1).toLowerCase(),
  };
}

/**
 * Build the chip array a proposal card / popover should render.
 *
 * Order: rule-ID-derived labels first (most specific), then category labels
 * (broader buckets) — matches the design handoff's visual hierarchy. Dedups
 * case-insensitively on the **resolved** label and clamps to
 * {@link CHIP_CAP} chips for layout safety.
 */
export function chipsFromProposal(
  proposal: Pick<ProofreadProposal, "categories" | "ruleIds">,
  label: ChipLabeler
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  const push = (text: string): void => {
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(text);
  };

  for (const ruleId of proposal.ruleIds) {
    if (!isValidRuleId(ruleId)) continue;
    push(label(ruleIdToChip(ruleId)));
    if (ordered.length === CHIP_CAP) return ordered;
  }

  for (const category of proposal.categories) {
    push(label(categoryToChip(category)));
    if (ordered.length === CHIP_CAP) return ordered;
  }

  return ordered;
}
