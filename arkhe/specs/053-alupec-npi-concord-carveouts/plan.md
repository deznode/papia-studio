---
name: ALUPEC NPI Concord Carve-outs — Implementation Plan
spec_id: 053-alupec-npi-concord-carveouts
status: Draft
created: 2026-06-10
type: plan
---

# ALUPEC NPI Concord Carve-outs — Implementation Plan

**Spec:** 053-alupec-npi-concord-carveouts
**Architecture:** Targeted edits to one rule + one test file, plus `nunka` recategorization. No new modules, no config surface.

---

## Overview

All four FP classes are fixed inside `validateNpiConcord` (`packages/text-core/src/alupec/rules/ka-negation.ts`). The single non-trivial decision is `nunka`'s category; everything else is additive guarding that preserves the existing argument-concord behavior (`nada`/`ningen`/`ninhun`).

The design principle: **split the NPI set by syntactic category** rather than bolt per-case exceptions onto a uniform list.

```
NPI_WORDS  →  STRICT_NPI = [ningen, nada, ninhun]   (negative arguments — concord required)
              ADVERB_NPI = [nunka]                  (negative adverb — soft handling)
```

Carve-outs apply per category:

| Class                                    | Words               | Carve-out                                     | Severity after      |
| ---------------------------------------- | ------------------- | --------------------------------------------- | ------------------- |
| A — `sen`/`sem` licenser                 | STRICT_NPI          | suppress if licenser precedes NPI in clause   | (none)              |
| C — parenthetical apposition             | STRICT_NPI + ADVERB | suppress if NPI enclosed in `( … )`           | (none)              |
| B — bare `nunka` (imperative/elliptical) | ADVERB_NPI          | suppress when no finite verb / clause-initial | (none)              |
| D — preverbal `nunka` + finite clause    | ADVERB_NPI          | OQ-2 ruling                                   | `warning` (default) |
| FR-004 invariant — argument concord      | STRICT_NPI          | unchanged                                     | `error`             |

---

## Technical Approach

### `validateNpiConcord` rewrite (the only logic change)

Current loop: for each sentence without `ka`, flag every NPI match. New loop adds three guards, evaluated per NPI match:

```
for sentence in splitSentences(text):
    hasKa = KA_TEST_PATTERN.test(sentence.text)
    for npi match m in sentence (STRICT_NPI ∪ ADVERB_NPI patterns):
        if ctx.skipMask[absStart]: continue            # existing code-fence guard
        if isParentheticallyEnclosed(sentence.text, m.index):   # FR-002 (Class C)
            continue
        if word ∈ ADVERB_NPI:                          # FR-003 (Classes B/D)
            verdict = classifyNunka(sentence.text, m.index)
            if verdict == 'exempt': continue
            if verdict == 'soft':  push(warning); continue
            # verdict == 'concord' falls through to the ka check
        else:                                          # STRICT_NPI
            if hasKa: continue                         # existing
            if hasSenSemLicenserBefore(sentence.text, m.index):  # FR-001 (Class A, OQ-1)
                continue
        if hasKa: continue                             # ka satisfies concord for any category
        push(error or emphatic-downgrade)              # existing FR-008 logic preserved
```

### Helper functions (new, local to the rule file)

1. **`isParentheticallyEnclosed(text, idx)`** — scan backward from `idx`; return true iff a `(` is found before any `)`. Forward-confirm a closing `)` exists after the NPI. This is the FR-002 guard and is the **only** safe way to catch the `(vazi, zeru, nada)` gloss without also suppressing the `…, nada ta akontese` real error (which is _not_ enclosed — the `()` belongs to `list()` and closes before the comma). Do **not** reuse FR-006's bare `(`/`,` lookback here.

2. **`hasSenSemLicenserBefore(sentence, npiIdx)`** — match `\b(sen|sem)\b` in `sentence.slice(0, npiIdx)`. OQ-1 refinement: reject a licenser that is immediately followed by a parenthesized/code token (`sem list()`) so the FR-002 regression-guard line still flags. Candidate predicate: the licenser must be followed (allowing one intervening verb) by the NPI with no `()` code-call or sentence-internal boundary between them. **Validate this predicate against all 4 Class-A lines + the FR-002 guard line before locking it.**

3. **`classifyNunka(sentence, idx)`** → `'exempt' | 'soft' | 'concord'`:
   - `'exempt'` — no finite verb after `nunka` in its segment (elliptical: `nunka =`, `nunka {}`, `nunka un string`), OR `nunka` is clause-initial with no preceding subject pronoun (imperative: `Nunka skexi`, `Nunka inventa`, heading `Nunka Manda`).
   - `'soft'` (→ warning) — `nunka` preverbal with a finite TMA-marked verb and/or a preceding subject (`bo nunka más ta skrebe`, `ma nunka txiga`). This is the OQ-2 surface; default `warning`.
   - `'concord'` — fallthrough; lets the `ka` check decide (keeps a path to `error` if OQ-2 rules "keep error").
   - Subject detection: a small pronoun set (`n, bu, bo, e, el, nu, nos, es, ela`) immediately preceding `nunka` ⇒ not imperative.

### Why not a config flag

FR-001/002 are unambiguous bugfixes — always on. Only OQ-2's `nunka` severity is debatable, and that is a single constant (`ADVERB_NPI_SEVERITY`) resolved at spec-approval time, not a user-facing toggle. Keeps the rule prompt-cache / API surface unchanged (contrast spec 038, which needed `strictSpec` because the policy itself was opt-in).

---

## Files to Change

| File                                                 | Change                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/text-core/src/alupec/rules/ka-negation.ts` | Split `NPI_WORDS`→`STRICT_NPI`/`ADVERB_NPI`; add 3 helpers; rewrite `validateNpiConcord` loop; keep FR-008 emphatic logic                                                                                                                                                                                                                                           |
| `packages/text-core/src/alupec/ka-negation.test.ts`  | Add `describe("FR-001 sen/sem licenser")`, `describe("FR-002 parenthetical apposition")`, `describe("FR-003 nunka recategorization")`; **update** the existing `"should flag nunka without ka"` + `"FR-008 … lowercase (nunka)"` assertions to the new policy; add the FR-002 **regression guard** (`…list(), nada ta akontese` still errors) and FR-004 invariants |
| `packages/text-core/src/alupec/index.ts`             | Only if new exports needed (likely none)                                                                                                                                                                                                                                                                                                                            |
| `CHANGELOG.md`                                       | text-core entry; note behavior change for `nunka`                                                                                                                                                                                                                                                                                                                   |
| build artifacts                                      | `pnpm --filter @papia/text-core build` (text-cli bundles `dist/`)                                                                                                                                                                                                                                                                                                   |

No changes to `types.ts` expected unless OQ-2 adds a `data` field (e.g. `{ nunka_adverbial: true }`) mirroring FR-008's `{ emphatic_uppercase: true }`.

---

## Test Strategy

- **Corpus-derived fixtures:** every spec acceptance line becomes a `vitest` case. The 14 FP lines are the positive (should-be-clean / should-be-warning) set; the 3 fixed real errors (`nada ka ta …`) and their pre-fix forms are the negative (must-still-error) set.
- **Invariant regression (FR-004):** assert `nada ta akontese`, `nada ta impidi bo`, `ningen ben` all still `error`. This is the guardrail against over-suppression.
- **OQ-1 cross-check:** a dedicated test for `…sem list(), nada ta akontese …` asserting `error` (proves the licenser refinement + enclosure interplay).
- **Existing suite:** `pnpm --filter @papia/text-core test` must stay green except the two intentionally-updated `nunka` assertions.
- **End-to-end:** re-lint the Skola corpus with the rebuilt CLI; expect NPI errors 14 → 0 (Class D possibly → warnings per OQ-2).

---

## Phases

1. **Decide OQ-1 / OQ-2** — settle the `sen`/`sem` licenser predicate and `nunka` severity (native validation for OQ-2). Blocks coding the two ambiguous helpers. _(Recommend resolving via a short native-speaker review using the corpus lines.)_
2. **TDD the rule** — write the fixtures first (all spec acceptance criteria), then refactor `validateNpiConcord` to green. Lock `hasSenSemLicenserBefore` against the OQ-1 line.
3. **Rebuild + corpus re-lint** — build `@papia/text-core`, run the Skola corpus, confirm 14→0 (or 14→2 warnings).
4. **Changelog + PR** — conventional commit `fix(text-core): scope NPI concord to negative arguments (#NNN)`; PR references this spec and the Skola evidence commit `9d2b5fa7`.
5. **Downstream (separate)** — `papia` CLI release; Skola re-lint clears the FPs; optionally simplify `KRIOLU-STYLE.md §5` once shipped.

---

## Risks

- **Over-suppression (highest):** the FR-002 enclosure and FR-001 licenser guards must not eat real concord errors. Mitigated by the FR-004 invariants + the OQ-1 cross-check test, both written before the logic.
- **`nunka` policy churn:** if OQ-2 is later reversed, only `ADVERB_NPI_SEVERITY` + `classifyNunka`'s `'soft'`/`'concord'` branch change. Isolated by design.
- **Sentence splitter limits:** `splitSentences` breaks on `.!?` only; a `nunka` clause joined by `—`/`:` lives in one "sentence". `classifyNunka`'s clause-initial check must treat `:`/`—`/`--` as clause boundaries, not just sentence start.
