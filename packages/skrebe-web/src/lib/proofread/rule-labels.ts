/**
 * Spec 050 refactor W2 — chip derivation for proofread proposals.
 *
 * Centralises the mapping from raw `categories[] + ruleIds[]` (wire shape from
 * `@papia/llm-core` `proofreadProposalSchema`) into the human-facing chip
 * labels rendered by `ProposalCard` and `ProofreadPopover`.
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
 * Visible chip label for each ALUPEC / glossary / style rule ID. Keep this
 * curated rather than auto-derived — the user-facing wording is the value.
 */
export const RULE_ID_TO_LABEL: Record<string, string> = {
  // ALUPEC orthography
  ALUPEC_CALQUE_MAS: "Calque",
  ALUPEC_FORBIDDEN_ACCENT_ACUTE: "Accent",
  ALUPEC_FORBIDDEN_ACCENT_GRAVE: "Accent",
  ALUPEC_FORBIDDEN_ACCENT_CIRCUMFLEX: "Accent",
  ALUPEC_FORBIDDEN_CHAR_C: "Letter c",
  ALUPEC_FORBIDDEN_CHAR_Q: "Letter q",
  ALUPEC_FORBIDDEN_CHAR_NTILDE: "Letter ñ",
  ALUPEC_C_HARD: "Hard c",
  ALUPEC_TX_DIGRAPH: "Digraph",
  ALUPEC_DJ_DIGRAPH: "Digraph",
  ALUPEC_LH_DIGRAPH: "Digraph",
  ALUPEC_NH_DIGRAPH: "Digraph",
  ALUPEC_FUNCTION_WORD_PA: "Function word",
  ALUPEC_FUNCTION_WORD_KU: "Function word",

  // Glossary
  GLOSSARY_MUST_HOUSE: "Glossary",
  GLOSSARY_AVOID_PRA: "Glossary",
};

/** Title-case label for each `ProofreadCategory` enum value. */
export const CATEGORY_TO_LABEL: Record<ProofreadCategory, string> = {
  orthography: "Orthography",
  glossary: "Glossary",
  style: "Style",
  register: "Register",
};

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
 * Map a single rule ID to its chip label, falling back to a title-case of the
 * stripped leaf segment for IDs we haven't curated yet (e.g.,
 * `ALUPEC_NEW_RULE` → `New rule`, `alupec.tx-digraph` → `Tx digraph`).
 */
export function ruleIdToLabel(raw: string): string {
  if (RULE_ID_TO_LABEL[raw]) return RULE_ID_TO_LABEL[raw];

  const leafSegment = raw
    .replace(/^(ALUPEC|GLOSSARY|STYLE|REGISTER)[_.]/i, "")
    .split(/[._-]/)
    .join(" ")
    .toLowerCase()
    .trim();

  if (!leafSegment) return raw;
  return leafSegment.charAt(0).toUpperCase() + leafSegment.slice(1);
}

/**
 * Build the chip array a proposal card / popover should render.
 *
 * Order: rule-ID-derived labels first (most specific), then category labels
 * (broader buckets) — matches the design handoff's visual hierarchy. Dedups
 * case-insensitively and clamps to {@link CHIP_CAP} chips for layout safety.
 */
export function chipsFromProposal(
  proposal: Pick<ProofreadProposal, "categories" | "ruleIds">
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  const push = (label: string): void => {
    const key = label.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(label);
  };

  for (const ruleId of proposal.ruleIds) {
    if (!isValidRuleId(ruleId)) continue;
    push(ruleIdToLabel(ruleId));
    if (ordered.length === CHIP_CAP) return ordered;
  }

  for (const category of proposal.categories) {
    const label =
      CATEGORY_TO_LABEL[category as ProofreadCategory] ??
      category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
    push(label);
    if (ordered.length === CHIP_CAP) return ordered;
  }

  return ordered;
}
