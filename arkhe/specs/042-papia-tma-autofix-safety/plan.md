# @papia/text-cli 0.2.0 — TMA Autofix Safety + Capitalization Preservation — Implementation Plan

**Spec:** 042-papia-tma-autofix-safety
**Created:** 2026-05-18
**Architecture:** Layered defense — disambiguate at the rule, preserve case at the chokepoint, gate the field via skill docs

---

## Overview

Spec 042 hardens `papia fix` against four regression classes observed in the 0.1.4 intro-Python field test. The implementation follows three architectural moves, applied in priority order so each P0 deliverable independently unblocks the field-test gate:

1. **Defuse first, fix second.** FR-001 strips `expected` from TMA diagnostics so `papia fix` can't break `sta`/`sta na` text under any code path — even before FR-002/FR-003 land. This is the emergency unblocker.
2. **Disambiguate at the source.** FR-002 and FR-003 teach `collectTMAMarkers` that `sta`/`ta` followed by an adjective, a locative `na`, or sentence-final punctuation is _not_ an aspect marker. The `sta na` multi-word marker is demoted entirely from the marker set.
3. **Preserve case at the chokepoint.** FR-004 wraps the existing `preserveCase(source, target)` helper around the replacement string inside `Linter.applyFix`. Every existing and future autofix rule inherits capitalization preservation — no per-rule emission changes needed.

The remaining FRs (FR-005..FR-009) are narrower per-rule changes that build on the same patterns. FR-010 is documentation work spanning two repos.

---

## Technical Architecture

### Component Structure

```
packages/text-core/src/alupec/
├── linter.ts                          [ENHANCE]
│   ├── preserveCase()                 → REUSE (already there)
│   ├── applyFix()                     → ENHANCE FR-004 (wrap expected with preserveCase)
│   └── lint() main loop               → ENHANCE FR-008/FR-009 (read match.severity, match.data)
├── types.ts                           [ENHANCE]
│   └── RuleMatch                      → ENHANCE: add optional `severity?`, `data?` fields
├── parenthetical-gloss.ts             [CREATE]                       FR-007
│   ├── PARENTHETICAL_JARGON Set
│   └── isParentheticalGloss(text, matchStart)
└── rules/
    ├── tma-consistency.ts             [ENHANCE]                      FR-001, FR-002, FR-003
    │   ├── STATIVE_ADJECTIVES Set     → CREATE (co-located)
    │   ├── nextToken() helper         → CREATE (co-located)
    │   ├── collectTMAMarkers          → ENHANCE: following-token filter
    │   ├── ALL_MARKERS / dialect sets → ENHANCE: drop "sta na"
    │   └── validateTMAConsistency     → ENHANCE: drop `expected` field
    ├── ka-negation.ts                 [ENHANCE]                      FR-005, FR-006, FR-008
    │   ├── NAU_CROSSOVER_RULE         → CREATE (new export)
    │   ├── KA_POSITION_RULE           → ENHANCE: parens/comma carve-out + `ka na <digit>`
    │   ├── NPI_CONCORD_RULE           → ENHANCE: per-match severity override
    │   └── NEGATION_RULES export      → ENHANCE: include NAU_CROSSOVER_RULE
    ├── digraphs.ts                    [ENHANCE]                      FR-007
    │   └── CH_TO_TX_RULE              → ENHANCE: consult isParentheticalGloss
    └── function-words.ts              [ENHANCE]                      FR-009
        └── AND_CONSISTENCY_RULE       → ENHANCE: one diagnostic + related_positions

packages/text-cli/CHANGELOG.md         [ENHANCE]                      FR-001 (notes)
packages/text-cli/package.json         [ENHANCE]                      version 0.1.4 → 0.2.0
packages/text-core/package.json        [ENHANCE]                      version 0.1.2 → 0.1.3

[cross-repo, not in this PR]
skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/WORKFLOW.md   FR-010 (follow-up)
```

### Data Flow

Two flows change in 0.2.0:

**Diagnostic emission (lint time):**

```
text + dialect
  ↓ collectTMAMarkers  ←── now consults nextToken() + STATIVE_ADJECTIVES
  ↓ determineDominant
  ↓ validateTMAConsistency  ←── no longer sets `expected`
  → RuleMatch[] (no `expected` for TMA)

text
  ↓ validateNpiConcord  ←── now sets match.severity = "warning" when emphatic
  → RuleMatch[] (some with severity override)

text + skipMask
  ↓ AND_CONSISTENCY_RULE.validate  ←── now emits ONE match with data.related_positions
  → RuleMatch[1] (single diagnostic with attached offsets)
```

**Fix application (write time):**

```
annotation { range, data.found, data.expected }
  ↓ applyFix
    currentText = text.slice(range.start, range.end)
    if currentText === data.found:
      ↓ preserveCase(currentText, data.expected)    ←── NEW chokepoint
      → before + cased + after
```

### Key Files

| File                                                     | Purpose                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `packages/text-core/src/alupec/linter.ts`                | Linter pipeline. FR-004 chokepoint; FR-008/FR-009 annotation-build extensions. |
| `packages/text-core/src/alupec/types.ts`                 | `RuleMatch` interface — gains optional `severity?` and `data?` fields.         |
| `packages/text-core/src/alupec/rules/tma-consistency.ts` | Bulk of FR-001/FR-002/FR-003 work.                                             |
| `packages/text-core/src/alupec/rules/ka-negation.ts`     | FR-005 (new rule) + FR-006 (carve-out) + FR-008 (per-match severity).          |
| `packages/text-core/src/alupec/parenthetical-gloss.ts`   | NEW. FR-007 allowlist + heuristic.                                             |
| `packages/text-core/src/alupec/rules/digraphs.ts`        | FR-007 consults the new helper.                                                |
| `packages/text-core/src/alupec/rules/function-words.ts`  | FR-009 emission-shape change for AND_CONSISTENCY.                              |
| `packages/text-cli/CHANGELOG.md`                         | Document the user-visible behavior changes.                                    |

### Test Files

| File                                                                            | Coverage                                                                   |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `packages/text-core/src/alupec/tma-consistency.test.ts`                         | FR-001, FR-002, FR-003 (existing file).                                    |
| `packages/text-core/src/alupec/linter.test.ts`                                  | FR-004 case preservation (existing file).                                  |
| `packages/text-core/src/alupec/ka-negation.test.ts`                             | FR-005, FR-006, FR-008 (existing file).                                    |
| `packages/text-core/src/alupec/digraphs.test.ts`                                | FR-007 (existing file).                                                    |
| `packages/text-core/src/alupec/function-words.test.ts` (or co-located)          | FR-009 (verify single diagnostic + related_positions).                     |
| `packages/text-core/src/alupec/parenthetical-gloss.test.ts`                     | NEW. Unit tests for `isParentheticalGloss`.                                |
| `packages/text-cli/src/__tests__/fix-integration.test.ts` (or similar existing) | Integration test: `papia fix` over a multi-pattern fixture preserves case. |

---

## Implementation Phases

### Wave 0 — Type extensions (foundation; everything else builds on this)

**Goal:** Land the `RuleMatch` interface changes first so subsequent waves can rely on them.

- Extend `RuleMatch` (types.ts) with `severity?: Severity` and `data?: { related_positions?: Array<{ start: number; end: number }> }`.
- Update `linter.ts::lint` to read `match.severity ?? rule.severity` when building the annotation.
- Update `linter.ts::lint` to merge `match.data` into the annotation's `data` field (alongside `{found, expected}`).
- Existing tests should all still pass — no behavior change yet.

**Acceptance:** `pnpm -C packages/text-core test` green on the existing suite.

---

### Wave 1 — P0 unblocker (FR-001, FR-004)

**Goal:** Ship the smallest-possible change that makes `papia fix` safe to run on field corpora. Each item independently restores some safety.

#### Wave 1a — FR-001: Drop TMA autofix

- `tma-consistency.ts::validateTMAConsistency`: remove the `expected: dominant.marker` field from the emitted `RuleMatch`.
- Add a unit test asserting `papia fix` is a no-op against a doc that has TMA-inconsistent text.
- CHANGELOG entry under `[Unreleased]`: TMA now lint-only.

#### Wave 1b — FR-004: Preserve case in applyFix

- `linter.ts::applyFix` (line 249): change the replacement to `preserveCase(currentText, annotation.data.expected)`.
- Add unit tests for the 5 acceptance scenarios (lowercase-only, sentence-initial uppercase, start-of-list-item, inside-parens-after-uppercase, fully uppercase NUNKA).
- Add integration test over a fixture file exercising all patterns.

**Acceptance:** All existing tests pass + new tests pass. `papia fix --write` over the intro-Python corpus produces zero regressions of class A, B, or C.

---

### Wave 2 — P0 TMA disambiguation (FR-002, FR-003)

**Goal:** Reduce TMA diagnostic noise so `papia lint` is still useful for review. With FR-001 already shipped, this wave is about **lint precision**, not fix safety.

#### Wave 2a — Stative-adjective seed list + nextToken helper

- Add `STATIVE_ADJECTIVES` set in `tma-consistency.ts` (co-located, not exported): `kenti`, `bon`, `koretu`, `frésku`, `karu`, `barátu`, `prontu`, `serteza`, `klaru`, `siguru`.
- Add `nextToken(text, afterPos)` helper returning `{ word: string; type: "adj" | "loc-na" | "punct" | "verb" | "unknown" }`.
  - `"adj"` when next word is in `STATIVE_ADJECTIVES`.
  - `"loc-na"` when next two tokens are `na <word>` and `<word>` is NOT in `STATIVE_ADJECTIVES` and not in the project's verb set (best-effort; conservative).
  - `"punct"` when the next non-whitespace char is `.`/`!`/`?`/`,`.
  - `"verb"` when next word is in `getVerbSet()` (reuse from wordlist.ts).
  - `"unknown"` otherwise.

#### Wave 2b — collectTMAMarkers filter pass

- After the existing match-claim loop, filter each marker's occurrences:
  - For `sta`, `ta`, `sata`, `tita`: drop occurrences where `nextToken(...)` returns `"adj"`, `"loc-na"`, or `"punct"`.
- Remove `"sta na"` from `TMAMarker`, `ALL_MARKERS`, `DIALECT_MARKERS.sotavento`, and `DIALECT_MARKERS.general`. Update `MARKER_PATTERNS` accordingly.

#### Wave 2c — Test corpus

- Add unit tests for: `sta kenti`, `Si syntax sta koretu ma`, `presu li sta bon`, `elementu sta dentru di un set`, `sta na lista`, `vogais_nomi sta na vogais`, `el sta ta korre` (still detected as a real progressive — uses `sta ta` not `sta`).
- Synthetic-doc acceptance test: 10 stative `sta + adj` + 10 stative `ta + adj` + 10 progressive `ta + verb` → zero diagnostics; add 3 `sata + verb` → 3 diagnostics.

**Acceptance:** Zero false positives on the intro-Python corpus's `sta kenti` / `sta koretu` / `sta na lista` patterns.

---

### Wave 3 — P1 (FR-005, FR-006, FR-010)

#### Wave 3a — FR-005: NAU_CROSSOVER_RULE

- Append `NAU_CROSSOVER_RULE` to `ka-negation.ts`. `severity: "warning"`, `scope: "document"`. Uses `unicodeWord` lookarounds.
- Pattern: `nau` followed by any of `(ta|sta|sa|sa ta|sta ta|sta na)`.
- Skip when `ctx.dialect === "barlavento"`.
- Does **not** set `expected` (review-only).
- Add to `NEGATION_RULES` array (auto-picks up in `createLinter`).
- Tests: `Si nau, nha ta bai sin el` (not flagged), `nau ta para nunka` (flagged), `nau sabi kuántus ves` (flagged), `nau sta na lista` (flagged).

#### Wave 3b — FR-006: KA_POSITION_RULE carve-out

- In `validateKaPosition`, pre-check `text[m.index - 1]` (after lookback past whitespace). Skip if `(` or `,`.
- Additional skip: `ka` followed by `na <digit>` (peek forward 2 tokens).
- Tests: `(ka na 1)` (skipped), `, ka na inísiu` (skipped), `el ka konseji` (still flagged).

#### Wave 3c — FR-010: Field-test gate

- **In-tree:** Append a one-line note to `packages/text-cli/CHANGELOG.md` under 0.2.0 stating that fix-mode is re-enabled on the intro-Python corpus after this release.
- **Out-of-tree (deferred):** Update `kriolu-proofread/WORKFLOW.md` in `skola.dev/skola-claude-plugins` — this is a separate PR in the skola repo. Tracked in tasks.md but NOT executed in this papia-studio implementation.

---

### Wave 4 — P2 (FR-007, FR-008, FR-009)

#### Wave 4a — FR-007: Parenthetical gloss allowlist

- Create `packages/text-core/src/alupec/parenthetical-gloss.ts`:
  - `PARENTHETICAL_JARGON: ReadonlySet<string>` seeded with `chain`, `cache`, `change`, `channel`, `chunk`, `chart`, `check`.
  - `isParentheticalGloss(text: string, matchStart: number, matchEnd: number): boolean` — walks back to find `(`, forward to `)`, verifies token-only-content inside parens, verifies preceding word looks Kriolu (lowercase first letter, no English-only digraphs heuristic).
- In `digraphs.ts::validateChToTx`: after the `isProperNoun(fullWord)` check, also check `isParentheticalGloss(text, m.index, m.index + m[0].length)`. Skip if either is true.
- Tests: `enkadea (chain)` (not flagged), `kade (cache) ta funsiona` (not flagged), `txora pa kel` (still flagged), `Merge (Junta)` (preserved — note this tests case + gloss interaction).

#### Wave 4b — FR-008: NPI per-match severity

- In `ka-negation.ts::validateNpiConcord`: when `m[0]` is length ≥ 2 and `m[0] === m[0].toUpperCase()` and contains a letter, set `severity: "warning"` on the match. Append `(emphatic style detected — downgraded to warning)` to the message via a per-match override (requires either appending to a new optional `match.message?` field OR carrying the hint via `data.emphatic_uppercase: true` and letting reporters compose the message).
- **Design choice:** Use `data.emphatic_uppercase: true` rather than adding a `message?` override field — keeps the type surface narrow. The hint string lives in the rule emission code.

  > Note: this means `RuleMatch.data` needs to be `Record<string, unknown>`-like (or a union including this case). See ADR-001 below.

- Tests: `Métodus di string NUNKA ta muda` (warning + emphatic flag), `el nunka ta muda` (error).

#### Wave 4c — FR-009: AND_CONSISTENCY document-level consolidation

- In `function-words.ts::AND_CONSISTENCY_RULE.validate`: after computing minority variants, emit only the first occurrence as a `RuleMatch`. Attach the remaining offsets as `data.related_positions: Array<{start, end}>`.
- New message format on the rule: `Mixed 'and' forms (i: N, y: M, ku: K). Pick one and apply consistently.` — counts substituted at emission time. Since message is rule-level (not match-level), the per-instance count text needs to be carried via the rule's `message` getter OR by overriding on the match with a new `match.message?` field.
  - **Design choice:** Switch the rule's `message` to a placeholder (`"Mixed 'and' forms — pick one and apply consistently."`) and emit the count summary via `data.count_summary: { i: N, e: M, y: K, ku: J }`. Reporters compose the user-visible string. This keeps the message stable and avoids per-emission state on the rule type.
- Tests: a doc with 4 `i` + 2 `e` + 1 `ku` produces exactly 1 diagnostic at the first `e`'s position; `data.related_positions` has 1 entry (the second `e`); `data.count_summary = { i: 4, e: 2, y: 0, ku: 1 }`.
- **Behavior change for downstream consumers:** the JSON reporter's annotation count for `ALUPEC_FUNC_AND_CONSISTENCY` drops from N to 1. Document explicitly in CHANGELOG.

---

### Wave 5 — Release plumbing

- Bump `packages/text-core/package.json` `0.1.2` → `0.1.3`.
- Bump `packages/text-cli/package.json` `0.1.4` → `0.2.0`.
- Flesh out `[Unreleased]` → `[0.2.0]` section in `packages/text-cli/CHANGELOG.md`. Include:
  - **Fixed:** four regression classes (A/B/C/D) with the diff examples from spec.
  - **Added:** `ALUPEC_NEGATION_NAU_CROSSOVER` rule.
  - **Changed:** `ALUPEC_FUNC_AND_CONSISTENCY` now document-level; downstream JSON consumers see one diagnostic per document instead of N.
  - **Changed:** `ALUPEC_NEGATION_NPI` per-match severity downgrade for emphatic uppercase.
- Update predecessor reference in spec 041 status if relevant (likely no).

---

## Dependencies & Risks

### Dependencies

- **`@papia/text-core`** internal version bump must precede `@papia/text-cli` bump (workspace dependency).
- **Existing test suite** — `pnpm -C packages/text-core test` must remain green throughout. The Wave 0 type extensions are the most invasive change; verify after each wave.
- **No new npm dependencies** — all work is internal.

### Risks

| Risk                                                                                                             | Mitigation                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-002 stative-adjective seed list is too small → false negatives (real TMA inconsistencies missed)              | Ship with 10-entry seed; document expansion path as a 0.3.0 task. The corpus-based acceptance test in Wave 2c covers known false positives — false negatives are tracked manually in retro doc.                  |
| FR-002 `nextToken` peeks ahead and may misclassify near string boundaries / mixed-language content               | `nextToken` returns `"unknown"` on unrecognized words; the filter only drops occurrences with `"adj"`/`"loc-na"`/`"punct"` results — never `"unknown"`. Conservative by default (preserves existing detections). |
| FR-004's `preserveCase` is fully uppercase only when ≥ 2 letters — single-letter uppercase tokens stay lowercase | This is the existing helper's documented behavior (single uppercase = title case, not all-caps). The spec's FR-004 AC matches this. Add a test asserting `"A"` → not uppercased.                                 |
| FR-009 message-format change breaks downstream snapshot tests in vscode-papia or kriolu-proofread skill          | Search for `ALUPEC_FUNC_AND_CONSISTENCY` references in dependent repos before merge. CHANGELOG note must be explicit.                                                                                            |
| FR-008 emphatic detection conflicts with all-caps headings / shouted text                                        | NPI words (`ningen`, `nada`, `nunka`, `ninhun`) are all 5+ chars and rarely appear in headings. Risk is low; tests cover the primary case.                                                                       |
| `RuleMatch.data` is `Record<string, unknown>`-like → loses type safety across rules                              | Use a discriminated union or attach via a typed-key system. See ADR-001 below.                                                                                                                                   |
| TMA disambiguation in `nextToken` may fail on word-boundary edge cases (apostrophes, hyphens)                    | Reuse `unicodeWord()` lookarounds; add unit tests for apostrophe and accented-vowel cases (`sa'kel`, `sta áudi`).                                                                                                |
| Cross-repo coordination (FR-010 + downstream skill consumption)                                                  | Sequence: merge papia-studio PR → publish `@papia/text-cli@0.2.0` → open skola.dev PR to update `kriolu-proofread/WORKFLOW.md` referencing 0.2.0. Tracked in tasks.md.                                           |

---

## ADR-001 — `RuleMatch.data` shape

**Decision:** `data?: Record<string, unknown>` (untyped escape hatch) for now, with documented per-key conventions.

**Why:** Two consumers in this spec alone (`related_positions` for FR-009, `emphatic_uppercase` + `count_summary` for FR-008/FR-009) plus speculative future use (e.g. dialect hints). A discriminated union by `rule_id` would couple `types.ts` to every rule and force a release every time a rule adds a data key.

**Alternatives Considered:**

1. **Discriminated union by `rule_id`** — type-safe but bloats `types.ts` and couples it to rule code. Rejected.
2. **`unknown` + per-rule type assertions** — same as chosen path but with `unknown` instead of `Record<string, unknown>`. Slightly weaker since `unknown` blocks key access without assertion. Chosen path lets consumers use `data?.related_positions` directly.

**Documented Conventions (this PR):**

- `data.related_positions`: `Array<{ start: number; end: number }>` — additional offsets the rule wants to surface (FR-009).
- `data.emphatic_uppercase`: `boolean` — FR-008 emphatic hint flag.
- `data.count_summary`: `Record<string, number>` — count of variant occurrences for consistency rules (FR-009).

Future additions: document the key, type, and emitting rule in the rule's TSDoc block.

---

## Decision Rationale

**Selected Approach:** Layered defense (drop autofix → disambiguate at rule → preserve case at chokepoint)

**Alternatives Considered:**

1. **Disambiguate-only (no FR-001).** Ship FR-002/FR-003 immediately and trust the disambiguation. _Rejected:_ the regression class is severe enough that any disambiguation miss is a production incident. FR-001 is a 1-line safety net.

2. **Per-rule preserveCase (instead of FR-004 at applyFix).** Each rule sets `expected` already case-preserved. _Rejected by user in Phase 0:_ duplicates the case logic across rules and means any new rule must remember to do this. The chokepoint approach is DRY.

3. **Line/column for `related_positions`.** Spec text suggested `{line, column}`. _Rejected by user in Phase 0:_ line/column aren't lint-time concepts; reporters compute them from offsets when needed.

4. **Inline message construction (FR-009).** Build the user-visible message inside `validate` and override `match.message`. _Rejected:_ keeps the rule's static message stable and pushes presentation to reporters via `data.count_summary`. Better separation of concerns.

5. **Single mega-rule for all of TMA disambiguation.** Combine FR-002/FR-003 into one big rewrite. _Rejected:_ the spec's per-FR ACs are easier to test in isolation.

**Key Factors:**

- **Safety first** — every P0 deliverable independently restores some correctness. No "all or nothing" landing.
- **Reuse over creation** — `preserveCase`, `unicodeWord`, `isProperNoun`, `getFullWord` already do the work.
- **Backward compatibility** — every interface change is optional/additive. Existing rules and tests unchanged.
- **Field-driven testing** — corpus from the 0.1.4 retrospective drives the acceptance tests, not synthetic patterns.

---

## Research References

**Topic:** N/A — research skipped (spec 042 is field-test driven, not literature-driven)
**Cache:** N/A

**Key Findings (from the 2026-05-17 retrospective):**

- `sta + adj` and `sta na + noun` are linguistically distinct from `sta ta + verb` and `sta na + verb` (progressive)
- Native-speaker review at `skola-research/topics/intro-python/drafts/lessons/v1-m1-10-loops-kea.mdx:241-242` corrected `nau sta na lista` → `ka sta na lista`
- 33 line edits across 15 files in the 0.1.4 fix-mode run; 4 regression classes identified

**Source:** `docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md` § Verification (0.1.4 fix-mode)
