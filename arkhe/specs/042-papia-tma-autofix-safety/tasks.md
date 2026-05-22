# TMA Autofix Safety + Capitalization Preservation — Tasks

**Spec:** 042-papia-tma-autofix-safety
**Total Tasks:** 14
**Estimated Effort:** ~22-28 hours

---

## Wave 0 — Foundation: RuleMatch type extensions

### T-01: Extend `RuleMatch` with optional `severity?` and `data?` fields

**Type**: refactor
**Priority**: P0
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 0
**Files**: `packages/text-core/src/alupec/types.ts`, `packages/text-core/src/alupec/linter.ts`

#### Description

Land the type changes that downstream FRs build on. Adds two optional fields to `RuleMatch` without changing any existing rule's behavior.

#### Acceptance Criteria

- [x] `RuleMatch` interface in `types.ts` gains `severity?: Severity` field.
- [x] `RuleMatch` interface in `types.ts` gains `data?: Record<string, unknown>` field.
- [x] `linter.ts::lint` annotation-build site uses `match.severity ?? rule.severity` when setting annotation severity.
- [x] `linter.ts::lint` merges `match.data` into the annotation's `data` field (alongside existing `{found, expected}`).
- [x] All existing tests pass — no behavior change for any rule that doesn't opt in.

#### Technical Notes

- `Severity` is imported from `../annotations.js` (already imported in types.ts).
- The annotation `data` shape today is `{ found: string; expected?: string }`. After this change it becomes `{ found, expected, ...match.data }`. Spread comes last so rule data wins ties.
- Document the new fields in the TSDoc block on `RuleMatch`.

#### Verification

```bash
pnpm -C packages/text-core test
```

**Expected:** All existing tests pass (~80+ tests across linter/digraphs/tma/ka-negation/function-words/wordlist suites).

---

## Wave 1 — P0 unblocker (FR-001, FR-004)

### T-02: FR-001 — Drop `expected` field from TMA diagnostics

**Type**: bug
**Priority**: P0
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/rules/tma-consistency.ts`, `packages/text-core/src/alupec/tma-consistency.test.ts`

#### Description

Emergency unblocker. Remove the `expected: dominant.marker` field from the `RuleMatch` emitted by `validateTMAConsistency` so `papia fix` becomes a no-op for TMA diagnostics. The diagnostic itself remains useful for review.

#### Acceptance Criteria

- [x] `validateTMAConsistency` no longer sets `expected` on returned matches (tma-consistency.ts:153-159).
- [x] New unit test: `papia fix` over a doc with TMA-inconsistent text returns the doc unchanged.
- [x] Existing TMA tests still pass (`papia lint` still emits the diagnostic).

#### Technical Notes

- Single-line change at tma-consistency.ts:157 — remove the `expected: dominant.marker` field entirely.
- The integration test can simulate `papia fix` by constructing an annotation from the lint output and calling `linter.applyFix`. Since `data.expected` is undefined, `applyFix` should return the input text unchanged (linter.ts:235-237 guards this).

#### Verification

```bash
pnpm -C packages/text-core test -- tma-consistency.test.ts
```

**Expected:** All TMA tests pass, including the new fix-mode no-op test.

---

### T-03: FR-004 — Wrap `preserveCase` around `applyFix` replacement

**Type**: feature
**Priority**: P0
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/linter.ts`, `packages/text-core/src/alupec/linter.test.ts`

#### Description

Apply the existing `preserveCase(source, target)` helper at the centralized `applyFix` chokepoint so every rule's autofix preserves source-text capitalization.

#### Acceptance Criteria

- [x] `linter.ts::applyFix` (line 249) uses `preserveCase(currentText, annotation.data.expected)` instead of raw `annotation.data.expected`.
- [x] Unit tests cover all 5 acceptance scenarios from FR-004:
  - lowercase-only: `junta` → `djunta`
  - sentence-initial uppercase: `Sta` → `Ta` (once TMA fix returns in 0.3.0; for now test with `Mas` → `Ma`)
  - start-of-list-item: `- Junta` → `- Djunta`
  - inside-parens after uppercase: `Merge (Junta)` → `Merge (Djunta)`
  - fully uppercase (≥2 chars): `NUNKA` → `NUNKA` (case unchanged when expected matches preserveCase semantics)
- [x] Single-character uppercase token stays as title-case (existing helper behavior — `A` → `A`, not all-caps).
- [x] Integration test: run `papia fix` over a fixture file containing all the above and assert byte-for-byte expected output.

#### Technical Notes

- `preserveCase` already exists at linter.ts:38-53 and is used by `computeExpected` for `CALQUE_*` rules. Just call it from `applyFix`.
- The integration test fixture lives at `packages/text-core/src/alupec/__fixtures__/fr-004-case-preservation.md` (create new). Mirror the patterns from spec.md's regression class C examples.
- Watch out for the existing `if (currentText !== annotation.data.found) return text` guard — it short-circuits when the match has drifted. The `preserveCase` call happens AFTER that guard.

#### Verification

```bash
pnpm -C packages/text-core test -- linter.test.ts
```

**Expected:** Existing applyFix tests still pass + new case-preservation tests pass.

---

## Wave 2 — P0 TMA disambiguation (FR-002, FR-003)

### T-04: FR-002 — Stative-adjective seed list + `nextToken` helper

**Type**: feature
**Priority**: P0
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 2
**Files**: `packages/text-core/src/alupec/rules/tma-consistency.ts`

#### Description

Add the disambiguation primitives that Wave 2b's filter will use.

#### Acceptance Criteria

- [x] `STATIVE_ADJECTIVES` set in `tma-consistency.ts` (not exported): `kenti`, `bon`, `koretu`, `frésku`, `karu`, `barátu`, `prontu`, `serteza`, `klaru`, `siguru`.
- [x] `nextToken(text: string, afterPos: number): { word: string; type: "adj" | "loc-na" | "punct" | "verb" | "unknown" }` helper:
  - `"adj"` when next word (after whitespace) is in `STATIVE_ADJECTIVES`.
  - `"loc-na"` when next word is exactly `na` AND the token after `na` is not in `getVerbSet()`.
  - `"punct"` when the next non-whitespace char is `.`, `!`, `?`, or `,`.
  - `"verb"` when next word is in `getVerbSet()` (imported from `../wordlist.ts`).
  - `"unknown"` otherwise.
- [x] Helper handles end-of-string (returns `"unknown"`).
- [x] Helper uses `unicodeWord` lookarounds or similar for safe word extraction (no raw `\b`).

#### Technical Notes

- Co-locate the seed list and helper in `tma-consistency.ts`. Don't export — keep the surface narrow.
- For accented-vowel tokens like `frésku`, use a character class including `áéíóúâêîôû`.
- `getVerbSet()` is already imported in `ka-negation.ts:12` — same import pattern works here.

#### Verification

```bash
pnpm -C packages/text-core test -- tma-consistency.test.ts
```

**Expected:** Existing tests still pass; helper has unit tests (can be inline in tma-consistency.test.ts).

---

### T-05: FR-002 + FR-003 — Filter `collectTMAMarkers` by following-token

**Type**: feature
**Priority**: P0
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 2
**Files**: `packages/text-core/src/alupec/rules/tma-consistency.ts`, `packages/text-core/src/alupec/tma-consistency.test.ts`

#### Description

Use `nextToken` to drop false-positive TMA occurrences before they enter the dominance comparison.

#### Acceptance Criteria

- [x] After the existing match-claim loop in `collectTMAMarkers`, filter each marker's positions array:
  - For markers `sta`, `ta`, `sata`, `tita`: drop positions where `nextToken(text, pos.index + pos.length)` returns `"adj"`, `"loc-na"`, or `"punct"`.
  - Other markers (`sa`, `sa ta`, `sta ta`, `ata`): no filter (these are more reliably aspect markers).
- [x] Remove `"sta na"` from `TMAMarker` type union, `ALL_MARKERS`, `DIALECT_MARKERS.sotavento`, `DIALECT_MARKERS.general`, and `MARKER_PATTERNS`.
- [x] Unit tests cover: `sta kenti`, `Si syntax sta koretu ma`, `presu li sta bon`, `elementu sta dentru di un set`, `sta na lista`, `vogais_nomi sta na vogais`, `el sta ta korre` (still detected as real progressive — uses `sta ta` not `sta`).
- [x] Synthetic-doc acceptance test: doc with 10 `sta + adj` + 10 `ta + adj` + 10 `ta + verb` → zero diagnostics. Same doc + 3 `sata + verb` → 3 diagnostics for the `sata` cases.

#### Technical Notes

- The filter pass runs after the claim loop is complete — don't filter inline (it would interfere with the claimed-position invariant for longer markers).
- After removing `"sta na"`, the `MARKER_PATTERNS` constant initialization loop will produce one fewer entry. Verify TypeScript inference still narrows correctly.
- For `el sta ta korre`: the existing longest-match algorithm should claim `sta ta` first, leaving no `sta` or `ta` to filter. Test this explicitly.

#### Verification

```bash
pnpm -C packages/text-core test -- tma-consistency.test.ts
```

**Expected:** New tests pass; all existing TMA tests still pass.

---

## Wave 3 — P1 (FR-005, FR-006, FR-010 in-tree)

### T-06: FR-005 — `NAU_CROSSOVER_RULE`

**Type**: feature
**Priority**: P1
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 3
**Files**: `packages/text-core/src/alupec/rules/ka-negation.ts`, `packages/text-core/src/alupec/ka-negation.test.ts`

#### Description

New rule that flags Barlavento-style `nau + TMA` as a Sotavento crossover.

#### Acceptance Criteria

- [x] New export `NAU_CROSSOVER_RULE` in `ka-negation.ts`. `id: "ALUPEC_NEGATION_NAU_CROSSOVER"`, `severity: "warning"`, `category: "negation"`, `scope: "document"` (uses `validate`).
- [x] Validator matches `nau` followed (after whitespace) by any of: `ta`, `sta`, `sa`, `sa ta`, `sta ta`, `sta na`.
- [x] Skip when `ctx.dialect === "barlavento"`.
- [x] Does NOT flag standalone `nau` (e.g. `Si nau,` = "If not,"). The TMA follow-up is the discriminator.
- [x] Does NOT set `expected` (review-only — no autofix).
- [x] Pattern uses `unicodeWord` lookarounds, not raw `\b`.
- [x] Append to `NEGATION_RULES` export array.
- [x] Tests: `Si nau, nha ta bai sin el` (not flagged — `nau,` not `nau ta`), `nau ta para nunka` (flagged), `nau sabi kuántus ves` (not flagged — `sabi` is a verb but not a TMA marker), `nau sta na lista` (flagged), `nau sta na korre` (flagged — even though `sta na` was removed from TMA disambig, the NAU_CROSSOVER rule still recognizes the multi-word pattern).

#### Technical Notes

- Use `unicodeWord("nau")` for the leading word, then verify the following token via a small lookup.
- Suggested replacement (in the message, not as `expected`): `ka`.
- Message: `"\"nau\" + TMA is a Barlavento pattern. Use \"ka\" for Sotavento negation."`

#### Verification

```bash
pnpm -C packages/text-core test -- ka-negation.test.ts
```

**Expected:** New NAU_CROSSOVER tests pass; existing NPI / KA_POSITION tests still pass.

---

### T-07: FR-006 — `KA_POSITION_RULE` parenthetical carve-out

**Type**: feature
**Priority**: P1
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 3
**Files**: `packages/text-core/src/alupec/rules/ka-negation.ts`, `packages/text-core/src/alupec/ka-negation.test.ts`

#### Description

Skip the `KA_POSITION_RULE` violation when `ka` follows `(` or `,` (parenthetical / elliptical contrastive shorthand), or when the context is `ka na <digit>`.

#### Acceptance Criteria

- [x] In `validateKaPosition`, before the non-verb check at line 111, inspect `text[m.index - 1]` (after lookback past whitespace). If `(` or `,`, continue (skip).
- [x] Additional carve-out: if the match is followed by `na` and then a digit character, continue (skip).
- [x] Tests: `(ka na 1)` (skipped — paren), `, ka na inísiu` (skipped — comma), `el ka konseji` (still flagged — real violation), `ka na 1` at start of sentence (skipped — `na <digit>` carve-out fires).

#### Technical Notes

- The lookback for `(` / `,` should trim whitespace: walk back from `m.index - 1` while `text[i]` is whitespace, then check the resulting char.
- The `ka na <digit>` carve-out can be a simple regex test: `text.slice(m.index + m[0].length).match(/^\s+na\s+\d/)`.

#### Verification

```bash
pnpm -C packages/text-core test -- ka-negation.test.ts
```

**Expected:** New carve-out tests pass; the existing `el ka konseji`-style violation tests still flag.

---

### T-08: FR-010 — Field-test gate documentation (in-tree only)

**Type**: docs
**Priority**: P1
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 3
**Files**: `packages/text-cli/CHANGELOG.md`, `docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`

#### Description

Document that fix-mode is re-enabled on the intro-Python corpus after 0.2.0 ships. The cross-repo `kriolu-proofread/WORKFLOW.md` update is tracked as a follow-up (T-14).

#### Acceptance Criteria

- [x] CHANGELOG entry under `[0.2.0]` notes that fix-mode is safe again on the intro-Python corpus per the post-0.2.0 verification.
- [x] Retrospective doc appends a `## Verification (0.2.0 fix-mode)` section with the diff (will be filled in during/after implementation by re-running `papia fix` against the corpus).
- [x] No changes to the kriolu-proofread skill in this PR (cross-repo, tracked separately).

#### Technical Notes

- The 0.2.0 verification section in the retro doc can be a placeholder during this PR — the actual content lands after merging and re-running.

#### Verification

```bash
grep -q "Verification (0.2.0" docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md
```

**Expected:** Exit code 0 — placeholder section exists.

---

## Wave 4 — P2 (FR-007, FR-008, FR-009)

### T-09: FR-007 — `isParentheticalGloss` helper + jargon allowlist

**Type**: feature
**Priority**: P2
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 4
**Files**: `packages/text-core/src/alupec/parenthetical-gloss.ts` (NEW), `packages/text-core/src/alupec/parenthetical-gloss.test.ts` (NEW)

#### Description

New module providing the parenthetical-gloss detection that `CH_TO_TX_RULE` will consult.

#### Acceptance Criteria

- [x] New file `packages/text-core/src/alupec/parenthetical-gloss.ts` exports:
  - `PARENTHETICAL_JARGON: ReadonlySet<string>` — seeded with `chain`, `cache`, `change`, `channel`, `chunk`, `chart`, `check`.
  - `isParentheticalGloss(text: string, matchStart: number, matchEnd: number): boolean`.
- [x] `isParentheticalGloss` returns true when:
  - The token at `[matchStart, matchEnd]` is in `PARENTHETICAL_JARGON` (lookup the surrounding word using `getFullWord`).
  - The matched token sits inside a `(…)` pair where the parenthetical contains only this token (modulo trailing punctuation).
  - The word immediately preceding `(` is lowercase-starting (Kriolu-like) — proxy for "this is a translation gloss, not a brand mention".
- [x] New test file with cases: `enkadea (chain)` → true, `kade (cache) ta funsiona` → true, `txora pa kel` → false, `Merge (Junta)` → false (token not in jargon list — falls through to existing logic), `(ChatGPT)` → false (uppercase preceding context — wait, there's no preceding word; covered by lowercase-start check returning false).
- [x] Edge cases tested: nested parens, end-of-string, start-of-string.

#### Technical Notes

- Use `getFullWord(text, matchStart, matchEnd)` (from `word-utils.ts`) to get the candidate token.
- The preceding-Kriolu-word check: walk back past `(` and any whitespace, then check `text[i]` is in the lowercase-letter range. Be Unicode-aware: `/[\p{Ll}]/u`.
- The "only this token in parens" check: between the `(` and `)`, only whitespace + the matched token should appear (allow optional trailing punctuation inside the parens).

#### Verification

```bash
pnpm -C packages/text-core test -- parenthetical-gloss.test.ts
```

**Expected:** All gloss-detection cases pass.

---

### T-10: FR-007 — Wire `isParentheticalGloss` into `CH_TO_TX_RULE`

**Type**: feature
**Priority**: P2
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-09]
**Wave**: 4
**Files**: `packages/text-core/src/alupec/rules/digraphs.ts`, `packages/text-core/src/alupec/digraphs.test.ts`

#### Description

Extend `validateChToTx` to consult `isParentheticalGloss` in addition to `isProperNoun`.

#### Acceptance Criteria

- [x] `validateChToTx` (digraphs.ts:43-58) skips matches where `isProperNoun(fullWord) || isParentheticalGloss(text, m.index, m.index + m[0].length)`.
- [x] Existing CH_TO_TX tests still pass (`txora pa kel`-style violations still flagged).
- [x] New tests: `enkadea (chain)` (not flagged), `kade (cache) ta funsiona` (not flagged), `Chrome` (still skipped via existing brand allowlist).

#### Technical Notes

- Import `isParentheticalGloss` from `../parenthetical-gloss.js` (note: `.js` extension required by NodeNext per project memory `papia_pkg_esm_nodenext_posture`).

#### Verification

```bash
pnpm -C packages/text-core test -- digraphs.test.ts
```

**Expected:** New parenthetical-gloss skip tests pass; existing CH_TO_TX tests still pass.

---

### T-11: FR-008 — NPI per-match severity downgrade for emphatic uppercase

**Type**: feature
**Priority**: P2
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 4
**Files**: `packages/text-core/src/alupec/rules/ka-negation.ts`, `packages/text-core/src/alupec/ka-negation.test.ts`

#### Description

When the matched NPI token (`NINGEN`, `NADA`, `NUNKA`, `NINHUN`) is fully uppercase with length ≥ 2, downgrade per-match severity to `"warning"` and attach an emphatic-style hint.

#### Acceptance Criteria

- [x] In `validateNpiConcord`, when `m[0].length >= 2` AND `m[0] === m[0].toUpperCase()` AND `/[A-Z]/.test(m[0])`:
  - Set `match.severity = "warning"`.
  - Set `match.data = { emphatic_uppercase: true }`.
- [x] Otherwise behavior unchanged (rule-level `severity: "error"` is used).
- [x] Tests: `Métodus di string NUNKA ta muda` (warning + emphatic flag), `el nunka ta muda` (error, no emphatic flag).
- [x] Reporter-side hint composition is deferred (reporters compose messages from `data` keys — out of scope here).

#### Technical Notes

- Requires T-01 (RuleMatch.severity field) to be in place.
- The check `/[A-Z]/.test(m[0])` ensures we don't flag punctuation-only tokens (impossible for NPI words but defense-in-depth).

#### Verification

```bash
pnpm -C packages/text-core test -- ka-negation.test.ts
```

**Expected:** Existing NPI tests pass + new emphatic-uppercase test asserts annotation severity is `"warning"`.

---

### T-12: FR-009 — `AND_CONSISTENCY_RULE` document-level consolidation

**Type**: feature
**Priority**: P2
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 4
**Files**: `packages/text-core/src/alupec/rules/function-words.ts`, `packages/text-core/src/alupec/function-words.test.ts` (CREATE if not exists) or `packages/text-core/src/alupec/linter.test.ts`

#### Description

Switch `AND_CONSISTENCY_RULE` from per-occurrence emission to one diagnostic at the first non-dominant occurrence, with remaining offsets attached via `data.related_positions` and counts via `data.count_summary`.

#### Acceptance Criteria

- [x] `AND_CONSISTENCY_RULE.validate` (function-words.ts:142-169) computes counts and minority variants as before, but emits at most ONE `RuleMatch` (the first non-dominant occurrence in document order).
- [x] The single match's `data` field contains:
  - `related_positions: Array<{ start: number; end: number }>` — offsets of remaining non-dominant occurrences (excludes the emitted one).
  - `count_summary: Record<string, number>` — keys `i`, `e`, `y` (plus `ku` when surfaced separately) with their counts.
- [x] Rule message changed to: `"Mixed 'and' forms — pick one and apply consistently."` (counts live in `data.count_summary`, reporter composes the user-facing string).
- [x] Tests: doc with 4 `i` + 2 `e` + 1 `ku` → exactly 1 diagnostic at the first `e`, `related_positions` length 1 (the second `e`), `count_summary = { i: 4, e: 2, y: 0 }`.
- [x] Existing tests for AND_CONSISTENCY are updated to expect the new shape (snapshot diff captured).

#### Technical Notes

- `count_summary` includes only the `{i, e, y}` set (the existing `AND_VARIANTS`). `ku` is not currently tracked by AND_CONSISTENCY (it's covered by AND_NP_NUDGE). Do not expand scope here.
- Don't set `expected` (no autofix — preserves existing intent).

#### Verification

```bash
pnpm -C packages/text-core test -- function-words.test.ts linter.test.ts
```

**Expected:** AND_CONSISTENCY tests pass with new emission shape; other function-words rules still pass.

---

## Wave 5 — Release plumbing

### T-13: Version bumps + CHANGELOG flesh-out

**Type**: task
**Priority**: P0
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-03, T-04, T-05, T-06, T-07, T-08, T-09, T-10, T-11, T-12]
**Wave**: 5
**Files**: `packages/text-core/package.json`, `packages/text-cli/package.json`, `packages/text-cli/CHANGELOG.md`

#### Description

Bump versions and write the user-facing CHANGELOG for 0.2.0.

#### Acceptance Criteria

- [x] `packages/text-core/package.json`: `0.1.2` → `0.1.3`.
- [x] `packages/text-cli/package.json`: `0.1.4` → `0.2.0`.
- [x] `packages/text-cli/CHANGELOG.md`: move `[Unreleased]` content into `[0.2.0] — YYYY-MM-DD` section. Sections:
  - **Fixed:** four regression classes (A/B/C/D) with brief diff examples.
  - **Added:** `ALUPEC_NEGATION_NAU_CROSSOVER` rule; `isParentheticalGloss` helper + `PARENTHETICAL_JARGON` allowlist.
  - **Changed:** `ALUPEC_FUNC_AND_CONSISTENCY` now emits one document-level diagnostic with `data.related_positions`. Downstream JSON consumers see one entry per document instead of N.
  - **Changed:** `ALUPEC_NEGATION_NPI` downgrades to `warning` for emphatic-uppercase matches.
  - **Internal:** `RuleMatch` interface gained optional `severity?` and `data?` fields; `applyFix` now wraps replacements with `preserveCase`.
- [x] All tests still green: `pnpm test`.

#### Technical Notes

- The CHANGELOG date is set at merge/release time. Use `YYYY-MM-DD` placeholder until then.
- Don't bump `text-cli`'s `@papia/text-core` workspace dep version — it's `workspace:*` and resolves automatically.

#### Verification

```bash
pnpm -C packages/text-core test && pnpm -C packages/text-cli test
```

**Expected:** Both suites green.

---

## Cross-repo follow-up (NOT in this PR)

### T-14: FR-010 cross-repo — Update `kriolu-proofread/WORKFLOW.md`

**Type**: docs
**Priority**: P1
**Effort**: S (1-2h)
**Status**: DEFERRED (out of repo — tracked here, executed in `skola.dev/skola-claude-plugins`)
**Dependencies**: [T-13 + npm publish of @papia/text-cli@0.2.0]
**Wave**: post-merge
**Files**: `skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/WORKFLOW.md`

#### Description

After `@papia/text-cli@0.2.0` is published to npm, remove the fix-mode gate language from the `kriolu-proofread` skill's WORKFLOW.md.

#### Acceptance Criteria

- [ ] Skill's WORKFLOW.md no longer mentions a fix-mode hold or 0.2.0 gating.
- [ ] Skill references `@papia/text-cli@^0.2.0` (or `^0.2`) as the minimum version.
- [ ] Skill's regression-test corpus is re-run against `@papia/text-cli@0.2.0` and the run is clean.

#### Technical Notes

- This is a separate PR in `skola.dev/skola-claude-plugins`. Not blocking this papia-studio implementation.

#### Verification

```bash
# Run in skola.dev/skola-claude-plugins:
grep -L "0.2.0.*gated\|fix.mode.*hold" skola/skills/kriolu-proofread/WORKFLOW.md
```

**Expected:** File found and gate language absent.

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave0[Wave 0 — Foundation]
        T01[T-01: RuleMatch type ext]
    end

    subgraph Wave1[Wave 1 — P0 Unblocker]
        T02[T-02: FR-001 drop TMA expected]
        T03[T-03: FR-004 preserveCase in applyFix]
    end

    subgraph Wave2[Wave 2 — TMA disambig]
        T04[T-04: FR-002 stative+nextToken]
        T05[T-05: FR-002/003 filter]
    end

    subgraph Wave3[Wave 3 — P1]
        T06[T-06: FR-005 NAU_CROSSOVER]
        T07[T-07: FR-006 KA carve-out]
        T08[T-08: FR-010 docs in-tree]
    end

    subgraph Wave4[Wave 4 — P2]
        T09[T-09: FR-007 gloss helper]
        T10[T-10: FR-007 wire CH_TO_TX]
        T11[T-11: FR-008 NPI severity]
        T12[T-12: FR-009 AND_CONSISTENCY]
    end

    subgraph Wave5[Wave 5 — Release]
        T13[T-13: Version + CHANGELOG]
    end

    subgraph PostMerge[Post-merge — cross-repo]
        T14[T-14: kriolu-proofread skill update]
    end

    T01 --> T06
    T01 --> T11
    T01 --> T12
    T02 --> T04
    T04 --> T05
    T09 --> T10
    T02 --> T13
    T03 --> T13
    T05 --> T13
    T06 --> T13
    T07 --> T13
    T08 --> T13
    T10 --> T13
    T11 --> T13
    T12 --> T13
    T13 --> T14
```

**Legend:**

- Tasks in same subgraph can run in parallel (within their wave).
- Arrows show blocking dependencies.
- Critical path: T-01 → T-02 → T-04 → T-05 → T-13 → T-14.

---

## Summary

| Wave       | Tasks                   | Effort        | Dependencies                       |
| ---------- | ----------------------- | ------------- | ---------------------------------- |
| 0          | T-01                    | S             | none                               |
| 1          | T-02, T-03              | S + M         | none (parallel)                    |
| 2          | T-04, T-05              | M + M         | T-02 (Wave 1)                      |
| 3          | T-06, T-07, T-08        | M + S + S     | T-01 (only T-06) — others parallel |
| 4          | T-09 → T-10, T-11, T-12 | M + S + S + M | T-01 (T-11/T-12), T-09 (T-10)      |
| 5          | T-13                    | M             | all of 0–4                         |
| post-merge | T-14                    | S             | T-13 + npm publish                 |
| **Total**  | 14 tasks                | **~22-28h**   |                                    |

**Selected for implementation now:** T-01..T-13 (in-repo). T-14 is deferred to the skola.dev repo after npm publish.

**Priorities:**

- **P0 (must ship in 0.2.0):** T-01, T-02, T-03, T-04, T-05, T-13. ~12-14h.
- **P1 (target 0.2.0):** T-06, T-07, T-08. ~5-7h.
- **P2 (stretch 0.2.0 or slip to 0.2.1):** T-09, T-10, T-11, T-12. ~5-7h.
