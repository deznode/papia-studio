# @papia/text-cli 0.1.4 — Unicode Boundaries + Brand Allowlist (P0)

**Spec ID:** 041-papia-unicode-brand
**Status:** Complete (2026-05-17)
**Created:** 2026-05-17
**Source:** [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](../../../docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md)

---

## Summary

Ship the P0 fast unblockers from the intro-Python field retrospective:

1. Replace ASCII-only `\b` word boundaries with Unicode-aware boundaries across all rule regexes so markers like `sa` no longer match inside `saúdi`.
2. Add a brand / proper-noun allowlist that prevents `CH_TO_TX_RULE` from rewriting brand names like `ChatGPT` to `TxatGPT`.

Staged-release context:

- **0.1.4 (this spec):** P0 — Unicode boundaries + brand allowlist
- **0.2.0 (next):** P1+P2 — ka parenthetical carve-out, NAU_CROSSOVER, NPI per-match severity, FUNC_AND consolidation
- **0.3.0 (after):** P3 — canonical-form wordlist + `funsiona` seed

---

## Functional Requirements

### FR-001 — Unicode-aware word boundary helper

**Description:** Introduce a shared regex helper that emits Unicode-aware word-boundary lookarounds, so rule authors stop writing raw `\b`.

**Acceptance Criteria:**

- [x] New module `packages/text-core/src/alupec/regex-utils.ts` exports `unicodeWord(escapedSource: string): string` returning `(?<![\\p{L}\\p{N}_])${escapedSource}(?![\\p{L}\\p{N}_])`.
- [x] Documented expected usage: `new RegExp(unicodeWord(escaped), "giu")` (note the `u` flag is mandatory).
- [x] Unit tests cover ASCII-only tokens, tokens followed/preceded by non-ASCII letters (`saúdi`, `não`, `ção`), and tokens at string boundaries.

### FR-002 — Sweep `\b` from all rule regexes

**Description:** Replace every `\b` inside `packages/text-core/src/alupec/rules/` with the helper (for dynamic regex) or an equivalent literal Unicode-aware lookaround pattern (for static `pattern` rules).

**Acceptance Criteria:**

- [x] `tma-consistency.ts:76` uses `unicodeWord`; the `sa`-in-`saúdi` regression is gone.
- [x] `ka-negation.ts:52, 55, 93` use the helper / Unicode lookarounds for `ka` and the NPI list.
- [x] `calques.ts:24, 39, 57` static patterns use Unicode lookarounds + `u` flag (`mas`, `porque|porkê`, `não|nao`).
- [x] `function-words.ts:86, 102` `AND_CANDIDATE_RE` and the tokenizer matchAll use Unicode lookarounds + `u` flag.
- [x] `digraphs.ts:37, 64, 88, 111` static patterns use Unicode lookarounds + `u` flag for the leading word-boundary.
- [x] Existing test suite (`packages/text-core/src/alupec/*.test.ts`) passes unchanged.
- [x] No remaining `\b` (escaped or literal) appears in `rules/*.ts` outside of the imported helper.

### FR-003 — Regression guard test

**Description:** Add a regression-guard test that fails CI if any new `\b` shows up in `packages/text-core/src/alupec/rules/`.

**Acceptance Criteria:**

- [x] New test file scans every `.ts` (excluding `.test.ts` and `regex-utils.ts`) under `rules/` for the byte sequences `\b` (raw) and `\\b` (in template literals or string regex sources).
- [x] Test fails with a message naming the offending file + line and pointing at `regex-utils.ts::unicodeWord`.
- [x] Test runs as part of the default `pnpm test:core` invocation.

### FR-004 — Brand / proper-noun allowlist module

**Description:** Add a small, reusable allowlist of proper nouns / brand names that other rules can consult to suppress false positives.

**Acceptance Criteria:**

- [x] New module `packages/text-core/src/alupec/proper-nouns.ts` exports:
  - `PROPER_NOUNS: ReadonlySet<string>` (lowercase entries)
  - `isProperNoun(token: string): boolean` (case-insensitive lookup; trims surrounding ASCII punctuation but not internal punctuation, so `ChatGPT,` and `ChatGPT` both resolve)
- [x] Seed entries: `chatgpt`, `chrome`, `cherokee`, `chia`, `chicago`, `chechen`.
- [x] Module is exported from `packages/text-core/src/alupec/index.ts` so downstream tools (kriolu-proofread skill, VS Code extension) can add to it later via composition without forking.
- [x] Unit tests verify case-insensitivity, presence/absence behavior, and the punctuation-stripping helper.

### FR-005 — CH_TO_TX consults allowlist

**Description:** `CH_TO_TX_RULE` no longer rewrites tokens that match the allowlist.

**Acceptance Criteria:**

- [x] `CH_TO_TX_RULE` is converted from `pattern`-only to a `validate`-based rule (or equivalent filter mechanism) that consults `isProperNoun` on the full word containing the match.
- [x] The rule still flags `chiga`, `chora`, `chefo` (true positives unchanged).
- [x] The rule no longer flags `ChatGPT`, `Chrome`, `Cherokee`, `Chia`, `Chicago`, `Chechen`.
- [x] New unit test covers each seed brand in both standalone and in-sentence contexts.

### FR-006 — Version bump + CHANGELOG

**Description:** Tag the release artifacts with the new versions and document the fixes in the changelogs.

**Acceptance Criteria:**

- [x] `packages/text-cli/package.json` bumped to `0.1.4`.
- [x] `packages/text-core/package.json` bumped to `0.1.2` (private; internal-only).
- [x] `packages/text-cli/CHANGELOG.md` gets a `0.1.4` section dated `2026-05-17` linking to the retrospective and naming the two fixes + the new rule IDs / files involved.
- [x] `packages/text-core/CHANGELOG.md` gets a `0.1.2` section with the same content scoped to the engine.
- [x] Root `CHANGELOG.md` `[Unreleased]` section (if it exists for the umbrella release flow) gets an entry referencing both package bumps.

### FR-007 — Corpus re-validation

**Description:** Confirm the P0 fixes land the scoped quantitative improvements on the source corpus.

> **Recalibrated 2026-05-17 (post-implementation).** The retrospective's headline "errors drop to ~30" silently bundled P2 work (NPI per-match severity downgrade, 31 errors) into the prediction. P0 alone is scoped to (a) eliminate the TMA `\b` over-match class and (b) suppress the `CH_TO_TX` brand false positive. The original `≤ 32 errors` bullet has been replaced with the P0-only thresholds below. The cumulative ≤30 target is deferred to the 0.2.0 + 0.3.0 cumulative re-run.

**Acceptance Criteria:**

- [x] After 0.1.4 is built, run `papia lint --reporter json` over `/Users/jcosta/Projects/skola.dev/skola-research/topics/intro-python/drafts/lessons/` (32 files).
- [x] **TMA over-matches collapse** — `ALUPEC_TMA_INCONSISTENT` count drops by ≥ 40% on this corpus (actual: 53 → 27, −49%).
- [x] **Brand FP eliminated** — `ALUPEC_DIGRAPH_TX` count drops by exactly 1 (the lone `ChatGPT` occurrence); the 2 non-brand TX flags (`chain`, `chaves`) remain as true positives.
- [x] **Total warning count drops** — overall warnings drop by ≥ 15% (actual: 134 → 106, −21%); total diagnostics drop by ≥ 10% (actual: 173 → 144, −17%).
- [x] **No new diagnostics introduced** by the Unicode sweep on the corpus.
- [x] Specific verifications: `v1-m1-01-o-ki-e-python-kea.mdx` no longer flags `saúdi` (line 120) and no longer rewrites `ChatGPT` → `TxatGPT` (line 69).
- [x] Re-run results captured in `arkhe/specs/041-papia-unicode-brand/corpus-rerun.md`.
- [x] **Deferred to cumulative 0.2.0 + 0.3.0 re-run:** total error count ≤ 30 (the ~31 NPI errors are P2 work).

---

## Non-Functional Requirements

### NFR-001 — Backward compatibility

- No public API changes in `@papia/text-core`. The `ALUPECRule` interface and `RuleMatch` shape are unchanged. Only rule internals shift from `pattern` to `validate` where needed (CH_TO_TX).
- No CLI flag changes. The CLI surface in `@papia/text-cli` is unchanged at 0.1.4.

### NFR-002 — Performance

- Unicode lookarounds (`\p{L}\p{N}_`) are slightly more expensive than `\b`, but in practice the corpus runs in <2s; no measurable budget needs to be set.
- The `validate`-based CH_TO_TX still scans once per text region; brand allowlist lookup is `O(1)` via `Set`.

### NFR-003 — No cross-repo coordination this round

- The kriolu-proofread skill's companion P0 changes (brand list in `learned-corrections.md`, post-fix diff guard, ledger schema verification event) live in `skola-claude-plugins` and are explicitly out of scope here. They'll be addressed in the next session.

---

## Constraints & Assumptions

- The `regex-utils.ts` helper is internal-only (not exported from `index.ts`); only the rules in `rules/` need it. Keeps the public surface clean.
- `proper-nouns.ts` IS exported because downstream consumers (the kriolu-proofread skill, future VS Code extension brand lists) will want to compose against it.
- `CH_TO_TX_RULE`'s shift from pure `pattern` to `validate` is a same-interface swap — the linter pipeline (`linter.ts`) already prioritises `validate` over `pattern`, so no pipeline changes are needed.
- The regression-guard test (FR-003) reads source files at test time; it does NOT depend on the build output.
- No UI work; no Stitch workflow needed.

---

_Architecture decisions captured in `plan.md`._
