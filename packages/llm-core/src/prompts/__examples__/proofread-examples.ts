/**
 * Spec 050 / T-10 — proofread few-shot reference set.
 *
 * Hand-crafted exemplar pairs covering all four categories (orthography,
 * glossary, style, register) plus the spec-required cases: glossary policy
 * enforcement (must / should / avoid) and a register-switch (neutral →
 * formal). Curated against ALUPEC fidelity with reference to:
 *
 *   - `alupec-rules.ts::ALUPEC_RULES_SUMMARY` (the same persona-prompt rules)
 *   - `alupec_and_conjunction_design` memory (ku / y / i / never `e`)
 *   - `alupec_mas_vs_ma` memory (PT calques: `mas`→`ma`, `más`→`mas`, `é`→`e`)
 *   - docs/skrebe glossary terminology guide
 *
 * These are committed as `.ts` (not `.json`) so they are greppable, refactor-
 * safe, and importable by both tests and any future eval harness (T-32/T-33).
 * They are intentionally NOT spliced into the system prompt itself — the
 * proofread invariance fixture (T-07) requires the neutral-baseline render
 * to stay byte-identical. Examples drive review + regression tests instead.
 */

import type { GlossaryContext } from "../types.js";
import type { ProofreadProposal } from "../proofread-schema.js";

export interface ProofreadExample {
  /** Short slug for test IDs / snapshot identifiers. */
  id: string;
  /** One-line summary — what the example demonstrates. */
  summary: string;
  /** Glossary in scope for this paragraph (optional — drives policy cases). */
  glossary?: GlossaryContext[];
  /** Per-run register the example is authored against. */
  register: "neutral" | "formal" | "informal";
  /** Per-run skipStyle flag the example is authored against. */
  skipStyle: boolean;
  /** The input paragraph the proofreader is reviewing. */
  paragraph: { id: string; text: string; startOffset: number };
  /** The ideal proposal the proofreader should emit. */
  expected: ProofreadProposal;
}

/**
 * One representative example per category. Each `expected.paragraphId`
 * matches its `paragraph.id` so the route's defense-in-depth filter
 * (drop unknown paragraphIds + drop before-mismatches) accepts the
 * proposal without further massaging.
 */
export const PROOFREAD_EXAMPLES: ProofreadExample[] = [
  // --- Orthography ---------------------------------------------------------
  {
    id: "orthography-mas-and-acute",
    summary:
      "PT calque conjunction `mas` + acute accent on copula `é`. ALUPEC: `ma` + `e`.",
    register: "neutral",
    skipStyle: false,
    paragraph: {
      id: "ortho1:0",
      text: "Mas kel kasa é grandi.",
      startOffset: 0,
    },
    expected: {
      paragraphId: "ortho1:0",
      before: "Mas kel kasa é grandi.",
      after: "Ma kel kasa e grandi.",
      rationale:
        "'Mas' is a PT-calque conjunction (ALUPEC: 'ma'); the acute on 'é' is forbidden — copula spells 'e'.",
      categories: ["orthography"],
      ruleIds: ["ALUPEC_CALQUE_MAS", "ALUPEC_FORBIDDEN_ACCENT_ACUTE"],
    },
  },

  // --- Glossary (must) -----------------------------------------------------
  {
    id: "glossary-must-house",
    summary:
      "Glossary `must` policy: replace `casa` with the project-canonical `kasa`.",
    glossary: [{ source: "house", targets: ["kasa"], policy: "must" }],
    register: "neutral",
    skipStyle: false,
    paragraph: {
      id: "gloss1:0",
      text: "N ten un casa na Praia.",
      startOffset: 0,
    },
    expected: {
      paragraphId: "gloss1:0",
      before: "N ten un casa na Praia.",
      after: "N ten un kasa na Praia.",
      rationale:
        "Glossary `must` policy requires `kasa` (ALUPEC `k`-spelling) — the PT `casa` is non-compliant.",
      categories: ["glossary", "orthography"],
      ruleIds: ["GLOSSARY_MUST_HOUSE", "ALUPEC_C_HARD"],
    },
  },

  // --- Glossary (avoid) ----------------------------------------------------
  {
    id: "glossary-avoid-pra",
    summary:
      "Glossary `avoid` policy: drop `pra` (PT particle) in favor of ALUPEC `pa`.",
    glossary: [{ source: "pra", targets: ["pa"], policy: "avoid" }],
    register: "neutral",
    skipStyle: false,
    paragraph: {
      id: "gloss2:0",
      text: "El ben pra djuda-nu na trabadju.",
      startOffset: 0,
    },
    expected: {
      paragraphId: "gloss2:0",
      before: "El ben pra djuda-nu na trabadju.",
      after: "El ben pa djuda-nu na trabadju.",
      rationale:
        "Glossary marks `pra` as `avoid`; ALUPEC writes the particle as `pa`.",
      categories: ["glossary", "orthography"],
      ruleIds: ["GLOSSARY_AVOID_PRA", "ALUPEC_FUNCTION_WORD_PA"],
    },
  },

  // --- Style (clarity rewrite, skipStyle: false) ---------------------------
  {
    id: "style-redundant-clause",
    summary:
      "Style category: collapse a redundant `é grandi mé grandi` repetition into a single intensifier.",
    register: "neutral",
    skipStyle: false,
    paragraph: {
      id: "style1:0",
      text: "Kel rua e grandi mé grandi, ku kabésa di djenti.",
      startOffset: 0,
    },
    expected: {
      paragraphId: "style1:0",
      before: "Kel rua e grandi mé grandi, ku kabésa di djenti.",
      after: "Kel rua e mutu grandi, ku txeu djenti.",
      rationale:
        "Replace the `grandi mé grandi` reduplication with the idiomatic intensifier `mutu grandi`; `kabésa di djenti` → `txeu djenti` reads more natural.",
      categories: ["style"],
      ruleIds: [],
    },
  },

  // --- Register (neutral → formal) -----------------------------------------
  {
    id: "register-formal-address",
    summary:
      "Register switch: shift second-person `bu` → formal `sinhor/sinhora` and adjust verb agreement.",
    register: "formal",
    skipStyle: false,
    paragraph: {
      id: "reg1:0",
      text: "Bu ten ki txiga sedu pa reuniaun di amanha.",
      startOffset: 0,
    },
    expected: {
      paragraphId: "reg1:0",
      before: "Bu ten ki txiga sedu pa reuniaun di amanha.",
      after: "Sinhor ten ki txiga sedu pa reuniaun di amanha.",
      rationale:
        "Formal register addresses the reader as `sinhor` rather than the familiar `bu`; verb agreement stays the same.",
      categories: ["register"],
      ruleIds: [],
    },
  },
];

/** Categories represented across {@link PROOFREAD_EXAMPLES}. */
export function exampleCategories(): Set<string> {
  const out = new Set<string>();
  for (const ex of PROOFREAD_EXAMPLES) {
    for (const c of ex.expected.categories) out.add(c);
  }
  return out;
}
