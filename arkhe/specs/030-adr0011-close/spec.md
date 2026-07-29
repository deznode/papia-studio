# Close ADR-0011 (Typed Variant Fields) End-to-End — Specification

**Spec ID:** 030-adr0011-close
**Status:** In Progress
**Created:** 2026-05-01
**ADR:** [docs/adr/0011-typed-variant-fields.md](../../../docs/adr/0011-typed-variant-fields.md)
**Predecessor context:** `.scratch/context/context-2026-05-01-adr-0011-close.md`

---

## Summary

Close ADR-0011 end-to-end with no further deferrals. Phase 0 (gloss-leakage cleanup, PR #53) and Phase 1 narrow ship (typed extractor + 45 `dialect_variants` populated, commit `e667e91`) are landed. Remaining work: tighten the orthographic-variant heuristic to meet the ADR's 95% precision gate, populate all three typed fields, perform the breaking text-core API rewrite, run eval verification, and flip the ADR to Accepted with an implementation-outcome addendum.

## Scope Expansion 2026-05-02 (post-PR1, pre-Wave-7)

PR1 shipped (commit `26bf975`, PR #54 merged as `9354c4c`). Pre-flight investigation for Wave 7 surfaced that the original FR-007 plan ("run `pnpm eval`, document delta") was structurally unable to produce the predicted gp-014/gp-015/gp-018 flips because (a) the eval scorer's `checkKeywords` uses naive `.includes()` and never consults the typed APIs, and (b) the wordlist has near-zero coverage for the watched-pair keywords (`trabadja`, `txobe`, `bai`, `manha`, `fla-m` are missing as primary entries; `kasa` lacks `kaza` as orthographic variant).

Per user direction (2026-05-02): finish the workstream end-to-end rather than deferring. FR-007 expanded to include scorer wiring, a wordlist overrides mechanism, hand-curated coverage backfill for the watched-pair gaps, and a deliberate baseline regen. See expanded acceptance criteria under FR-007 below.

## Locked Decisions (from /core:discuss)

1. **Orthographic gate fallback**: Hybrid — tighten the heuristic until the bucket is small enough (~≤50 rows), then hand-curate every survivor.
2. **PR sequencing**: 3 PRs — PR1 (close Phase 1) / PR2 (breaking API rewrite + tests) / PR3 (eval + ADR flip + docs).
3. **Eval gate failure mode**: If 0/3 of gp-014/gp-015/gp-018 flip, investigate before flipping the ADR (don't auto-pass; don't strict-block).

## Open Sub-Decisions for Phase 2

- **PR1/PR2 boundary**: should PR1 strip legacy `variants[]` (per discuss-session description) or keep it parallel until PR2 (purely additive PR1)? Tension: ADR rejects shims, but stripping `variants[]` in PR1 either breaks `getCorrectSpelling`/`getVariants` callers (which means PR1 is no longer "just data") or needs a temporary read-from-typed-fields shim (which the ADR rejects). Resolve in Phase 2 architecture.

---

## Functional Requirements

### FR-001: Tighten Classifier to Meet 95% Orthographic Precision Gate

**Description:** Extend `scripts/audit/classify-variants.mjs` with the missing phonological rules and a POS-equality filter, then tighten the orthographic-bucket criterion until validation precision ≥95% on a freshly verdicted 50-row stratified sample. If rules-alone plateau below 95%, apply the hybrid policy: keep tightening until the bucket is hand-curatable (~≤50 rows), then manually confirm every survivor.
**Acceptance Criteria:**

- [ ] Add `final:u<->i`, `final:u<->e`, apostrophe-elision rules to `SIGNAL_RULES`
- [ ] Add POS-equality filter (reject pairs whose parent and variant POS differ when classified as orthographic)
- [ ] Tighten orthographic-bucket criterion (default: `dist=1 + same POS + shared 3-char prefix`)
- [ ] Truth-set check (`--check-truth`) still passes after rule changes
- [ ] Fresh stratified `--sample` regenerated and re-verdicted by hand
- [ ] `dialect_variant @ 0.95` precision ≥95% (was 10/10 = 100% in pre-tightening sample — must hold)
- [ ] `orthographic_variant @ 0.60` precision ≥95% OR bucket reduced to ≤50 rows AND `arkhe/audit/orthographic-residual-curated.csv` documents every shipped row
- [ ] `dialect_variant @ 0.70` bucket dropped (was 1/15 = 7%, kept-by-rule per Phase 1 narrow ship)

### FR-002: Tighten Python Schema to ADR Shape

**Description:** Replace `WordEntry.dialect_variants: dict[str, list[str]]` in `extract_dictionary.py` with a `DialectVariants(BaseModel)` Pydantic submodel that has fixed `badiu` and `sanpajudu` keys (matching ADR § Decision exactly).
**Acceptance Criteria:**

- [ ] `DialectVariants(BaseModel)` defined with two list fields: `badiu: list[str]` and `sanpajudu: list[str]` (defaults `[]`)
- [ ] `WordEntry.dialect_variants: DialectVariants` (not `dict`)
- [ ] `apply_typed_variants_from_csv` populates the submodel correctly per CSV row's `dialect_bucket` column
- [ ] Re-running the extractor on the same input is idempotent (byte-identical JSON output)
- [ ] All existing pytest tests pass (128/128); new tests added for the submodel shape

### FR-003: Regenerate Wordlist with Full Typed Schema (v2.0.0)

**Description:** Regenerate `packages/text-core/src/alupec/alupec-wordlist.json` so every entry has all three typed fields populated, bump `version → "2.0.0"`, add top-level `schema_version: 2`. Sub-decision (PR1/PR2 boundary): legacy `variants[]` removal timing resolved in Phase 2.
**Acceptance Criteria:**

- [ ] Every entry has `dialect_variants: { badiu: string[], sanpajudu: string[] }` (always present, may be empty)
- [ ] Every entry has `orthographic_variants: string[]` (always present, may be empty)
- [ ] Every entry has `synonyms: string[]` (always present, may be empty)
- [ ] Top-level `version === "2.0.0"`
- [ ] Top-level `schema_version === 2`
- [ ] `dialect_variants` non-empty count ≥ 45 (Phase 1 narrow-ship baseline)
- [ ] `orthographic_variants` non-empty count > 0 (curated residual lands)
- [ ] `synonyms` non-empty count > 0 (CSV-tagged synonym rows propagate)
- [ ] `probe-gloss-leakage` reports 0 suspect blocks (Phase 0 regression check)

### FR-004: text-core API Hard Cutover

**Description:** In `packages/text-core/src/alupec/wordlist.ts`, remove the legacy variant API and add the typed counterparts per ADR § API changes. Update `wordlist-merged.ts` overlay shape and `index.ts` re-exports.
**Acceptance Criteria:**

- [ ] `isVariant`, `getCorrectSpelling`, `getVariants` removed from `wordlist.ts`
- [ ] `isOrthographicVariant(text: string): boolean` added
- [ ] `getOrthographicCorrection(variant: string): string | undefined` added (canonical spell-check pathway; replaces internal call previously at line 245)
- [ ] `isDialectVariant(text: string): { word: string, dialect: Dialect } | undefined` added
- [ ] `getDialectVariants(word: string, dialect?: Dialect): string[]` added (flattened or per-dialect)
- [ ] `getOrthographicVariants(word: string): string[]` added
- [ ] `getSynonyms(word: string): string[]` added
- [ ] `variantToWord` lookup split into `orthographicToWord: Map<string, string>` and `dialectVariantToWord: Map<string, { word: string, dialect: Dialect }>`
- [ ] No reverse map for synonyms (per ADR — discoverable only via parent entry)
- [ ] `wordlist-merged.ts`: `WordCorrectionOverlay.corrections.variants?` replaced with `dialect_variants?`, `orthographic_variants?`, `synonyms?`
- [ ] `index.ts` re-exports updated to new function names
- [ ] No backward-compat shim (per ADR Q3)

### FR-005: Specialized Dialect Filter for Wordlist

**Description:** Add `filterWordEntriesByDialect` to `packages/text-core/src/dialect/mapping.ts`. Leave the generic `filterByDialect<T extends {dialect}>` unchanged for `MergedWordEntry` callers.
**Acceptance Criteria:**

- [ ] `filterWordEntriesByDialect(entries: WordEntry[], preference: DialectPreference): WordEntry[]` added
- [ ] Function returns parents matching `preference` directly OR parents whose `dialect_variants[d]` is non-empty for any preference-allowed dialect
- [ ] Generic `filterByDialect<T extends {dialect: Dialect}>` is unchanged
- [ ] `MergedWordList.filterByDialect` continues calling the generic version (no behavior change to merged-overlay path)
- [ ] `filterWordEntriesByDialect(entries, 'barlavento')` returns > 0 entries (was 0 in v1 schema)

### FR-006: Test Coverage for Typed Schema

**Description:** Rewrite `wordlist.test.ts` against typed buckets, add `mapping.test.ts`, and add a schema-shape regression test.
**Acceptance Criteria:**

- [ ] `wordlist.test.ts` rewritten — no references to `isVariant`/`getCorrectSpelling`/`getVariants`
- [ ] New tests cover all 6 new typed APIs (FR-004)
- [ ] `packages/text-core/src/dialect/mapping.test.ts` created — covers both generic and specialized filter
- [ ] Schema-shape regression test (inline in `wordlist.test.ts` or standalone) asserts every loaded entry has all 3 typed fields with correct types
- [ ] Pre-existing `test:core` count holds (420/420) modulo the rewrites
- [ ] Pre-existing `test:web` count holds (335/335)
- [ ] Pre-existing pytest count holds (128/128)

### FR-007: Eval Verification — End-to-End Closure (expanded 2026-05-02)

**Description:** Wire the typed schema into the eval scoring path AND backfill the wordlist coverage required for the watched golden pairs to actually flip — then run the eval and document a measurable end-to-end win. (See `## Scope Expansion 2026-05-02` below for context.)
**Acceptance Criteria:**

- **Scorer integration (FR-007a):**
  - [ ] `packages/skrebe-web/src/eval/score.ts` `checkKeywords` consumes `getOrthographicCorrection` / `getOrthographicVariants` from `@papia/text-core`. A keyword is "found" if the translation contains the keyword OR any of its orthographic equivalents (canonical-to-variant or variant-to-canonical, bidirectional).
  - [ ] `checkAcceptable` updated symmetrically.
  - [ ] `checkForbidden` is **not** changed — forbidden patterns are explicit Portuguese-form negative tests; expanding equivalence there would defeat their purpose.
  - [ ] `score.eval.test.ts` covers orthographic-equivalence positive and negative cases (e.g., `trabaja` matches expected `trabadja`; `trabaaja` does not).
- **Wordlist overrides mechanism (FR-007b):**
  - [ ] `packages/data-pipeline/src/extract_dictionary.py` reads `arkhe/audit/wordlist-additions.json` (when present) and merges the entries into the regenerated wordlist. Schema: array of `WordEntry`-shaped objects; new entries are appended, existing entries (matched by `word`) have their `orthographic_variants` / `synonyms` / `dialect_variants` extended (not replaced) without breaking idempotency.
  - [ ] Each override entry includes a `_source_note` field documenting the linguistic justification (e.g., ALUPEC digraph rule, source dictionary citation) so the additions are reviewable as scholarship, not curation-to-the-test.
  - [ ] Pytest covers the merge (file-absent, file-empty, new-word, existing-word-extension, idempotency).
- **Coverage backfill (FR-007c):** Hand-author entries in `wordlist-additions.json` for the watched golden-pair gaps. Minimum required:
  - [ ] `trabadja` (verb, "work") with orthographic variant `trabaja` (j/dj alternation).
  - [ ] `kasa` (existing) extended with orthographic variant `kaza` (s/z alternation).
  - [ ] `txobe` (verb, "rain") with orthographic variant `tchobe` (tx/tch alternation).
  - [ ] `bai` (verb, "go") — primary entry; no variants needed.
  - [ ] `manha` (noun, "morning") — primary entry; no variants needed.
  - [ ] `fla-m` (clitic-verb form, "tell-me") with orthographic variants `fram`, `flam`. Decision: ship as a hyphenated entry to mirror conventional Kriolu orthography for the 1sg-clitic.
  - Each entry uses `dialect: "common"`, `alupec_verified: true`, `confidence ≥ 0.9`. Each carries a `_source_note` citing the ALUPEC rule that justifies the canonical/variant choice.
- **Eval run + baseline regen (FR-007d):**
  - [ ] After Wave 7a/c land, regenerate the eval baseline: `pnpm -C packages/skrebe-web eval -- --update-baseline --write-baseline`. The scorer semantics changed (now ortho-aware), and the wordlist coverage changed — both are deliberate, reviewed improvements per the eval README.
  - [ ] At least 2 of gp-014, gp-015, gp-018 lock to 3/3 majority pass (vs prior 2/3 borderline or 0/3 fail). Target: all 3 flip cleanly.
  - [ ] No regressions on previously passing pairs (gp-001..gp-013, gp-016, gp-017).
- **Documentation (FR-007e):**
  - [ ] `arkhe/specs/030-adr0011-close/eval-delta.md` documents per-pair pre/post outcomes with citations to specific wordlist entries / scorer code paths that drove the change.
  - [ ] ADR-0011 implementation-outcome addendum cross-references `eval-delta.md` and lists the watched-pair flips with their causes.

### FR-008: Documentation & Governance

**Description:** Update all governance and reference docs to reflect the closed state of ADR-0011.
**Acceptance Criteria:**

- [ ] `docs/skrebe/quality-sprint-plan.md` Phase 3 section rewritten to reflect typed schema (not legacy promotion plan)
- [ ] ADR-0011 Status flipped from `Proposed` → `Accepted`
- [ ] Implementation-outcome addendum added at end of ADR with: per-bucket validation precisions, hand-curated residual count, eval delta verdict, deviations from original Decision (if any)
- [ ] ADR index entry added or updated (if a `docs/adr/README.md` or similar index exists)
- [ ] `arkhe/roadmap/next-actions.md` updated — variant-handling items marked closed
- [ ] `docs/PROJECT-STATUS.md` updated — Phase 3 / ADR-0011 state reflects closure

### FR-009: 3-PR Sequencing

**Description:** Deliver in three independently revertable PRs per /core:discuss decision. Final PR1/PR2 boundary resolved in Phase 2 architecture.
**Acceptance Criteria:**

- [ ] PR1 lands first; gates green; revertable without affecting PR2
- [ ] PR2 lands second; gates green; revertable without affecting PR3
- [ ] PR3 lands third; gates green; ADR-0011 flips Accepted only after PR3 merge
- [ ] Each PR has a focused review surface (no cross-cutting refactors smuggled in)

---

## Non-Functional Constraints

- **Quality gates** (each PR): `pnpm test:core`, `pnpm test:web`, `pnpm lint`, `pnpm build:core`, `uv run ruff check`, `node scripts/audit/probe-gloss-leakage.mjs` (0 blocks)
- **No backward-compat shims** — per ADR § Open Question 3 (hard cutover)
- **`dialect_variants` schema** — fixed keys `badiu` and `sanpajudu` only (per ADR Author's Notes — schema widening to `Record<Dialect, string[]>` minus `'common'` is deferred)
- **Precision gate** — 95% on `dialect_variant @ 0.95` and `orthographic_variant` buckets (non-negotiable per ADR § Decision)
- **Synonyms have no precision gate** — silent misclassification per ADR § Decision
- **text-core consumer scope** — monorepo-internal only (verified via grep: `isVariant`/`getCorrectSpelling`/`getVariants` have zero callers outside text-core); `skrebe-web` imports text-core types but doesn't touch the removed APIs
- **Branch** — continue on `feat/029-adr0011-phase1-variants` for PR1 (already carries the Phase 1 commit `e667e91`)

## Dependencies

- ADR-0011 spec — ground truth for schema and API shape
- Phase 0 PR #53 (already merged) — gloss-leakage prerequisite
- Phase 1 commit `e667e91` (already on branch) — typed extractor scaffolding
- `gemini-2.5-flash-baseline.json` — eval reference (pinned at commit `b235c81`)

## Out of Scope (deferred per ADR)

- Porting the classifier into `extract_dictionary.py` (Phase 4 territory; classifier stays in `scripts/audit/`)
- Per-variant `confidence` field
- Sub-typing `orthographic_variants` into `accent_variant` vs `letter_variant`
- Schema widening to support a third dialect (e.g., Fogo)
- `MergedWordEntry` typing (intentionally untyped per ADR § Filter change)
