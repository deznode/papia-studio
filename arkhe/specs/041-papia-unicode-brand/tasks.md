# Tasks — 041-papia-unicode-brand

**Spec:** [spec.md](./spec.md) · **Plan:** [plan.md](./plan.md)
**Created:** 2026-05-17 · **Status:** Complete (2026-05-17)

---

## Summary

| Wave               |            Tasks | Effort |
| ------------------ | ---------------: | -----: |
| 1 (foundation)     | T-01, T-02, T-03 |  S+S+S |
| 2 (sweep)          |       T-04, T-05 |    S+M |
| 3 (guard + corpus) |       T-06, T-07 |    S+S |
| 4 (release)        |       T-08, T-09 |    S+S |

**Total:** 9 tasks, ~10–14h sequential / ~6h with intra-wave parallelism.

---

## Dependency Diagram

```mermaid
graph TD
  subgraph Wave1[Wave 1 — Foundation]
    T01[T-01: regex-utils.ts + tests]
    T02[T-02: proper-nouns.ts + tests + export]
    T03[T-03: word-utils.ts extract from linter]
  end

  subgraph Wave2[Wave 2 — Sweep + CH_TO_TX]
    T04[T-04: sweep \\b in 4 rule files]
    T05[T-05: digraphs.ts sweep + CH_TO_TX allowlist]
  end

  subgraph Wave3[Wave 3 — Guard + Corpus]
    T06[T-06: regression-guard test]
    T07[T-07: pnpm test:core green]
  end

  subgraph Wave4[Wave 4 — Release]
    T08[T-08: version bumps + CHANGELOGs]
    T09[T-09: corpus re-run report]
  end

  T01 --> T04
  T01 --> T05
  T02 --> T05
  T03 --> T05
  T04 --> T06
  T05 --> T06
  T06 --> T07
  T07 --> T08
  T07 --> T09
```

---

## T-01: Create `regex-utils.ts` helper + unit tests

**Status:** COMPLETED
**Type:** feature
**Priority:** P0
**Effort:** S (1h)
**Dependencies:** none
**Wave:** 1
**Files:** `packages/text-core/src/alupec/regex-utils.ts` (NEW), `packages/text-core/src/alupec/regex-utils.test.ts` (NEW)

### Description

Add the `unicodeWord(escapedSource: string): string` helper that returns a Unicode-aware word-boundary lookaround regex source. This is the single point of truth for boundary semantics across all rules.

### Acceptance Criteria

- [x] `regex-utils.ts` exports `unicodeWord` with docstring covering: required `u` flag, ASCII-only token use, non-ASCII neighbor use, and tokens with escaped metacharacters.
- [x] `regex-utils.test.ts` covers:
  - [x] Token surrounded by ASCII letters does NOT match (`ka` inside `kasa`)
  - [x] Token surrounded by non-ASCII letters does NOT match (`sa` inside `saúdi`, `ka` inside `kachupa` — well-formed Kriolu words)
  - [x] Token at string start / end DOES match
  - [x] Token with adjacent punctuation DOES match (`ka,`, `(ka)`)
  - [x] Multi-word marker (`sa ta`) treated correctly when caller passes escaped source

### Technical Notes

Helper body (≤5 LOC):

```ts
export function unicodeWord(escapedSource: string): string {
  return `(?<![\\p{L}\\p{N}_])${escapedSource}(?![\\p{L}\\p{N}_])`;
}
```

Critical: the `u` flag is the caller's responsibility. Tests construct `RegExp` with `"giu"` to verify.

### Verification

```bash
pnpm -C packages/text-core test -- regex-utils
```

**Expected:** Test passes; coverage includes all 5 ACs.

---

## T-02: Create `proper-nouns.ts` allowlist + tests + export

**Status:** COMPLETED
**Type:** feature
**Priority:** P0
**Effort:** S (1h)
**Dependencies:** none
**Wave:** 1
**Files:** `packages/text-core/src/alupec/proper-nouns.ts` (NEW), `packages/text-core/src/alupec/proper-nouns.test.ts` (NEW), `packages/text-core/src/alupec/index.ts` (EDIT)

### Description

Add the brand/proper-noun allowlist module that CH_TO_TX (and future rules) consult to suppress false positives on capitalized foreign tokens.

### Acceptance Criteria

- [x] `proper-nouns.ts` exports:
  - [x] `PROPER_NOUNS: ReadonlySet<string>` seeded with: `chatgpt`, `chrome`, `cherokee`, `chia`, `chicago`, `chechen` (lowercase)
  - [x] `isProperNoun(token: string): boolean` — case-insensitive lookup
- [x] Re-exported from `packages/text-core/src/alupec/index.ts` so downstream tools can compose against it.
- [x] Tests cover: case-insensitivity for each seed brand (Lower / Title / UPPER / Mixed), unknown tokens return false, empty string returns false.

### Technical Notes

Keep the helper deliberately small — no punctuation trimming, no fuzzy matching. Callers pass the full word (`getFullWord` extracts it).

### Verification

```bash
pnpm -C packages/text-core test -- proper-nouns
```

**Expected:** All tests pass.

---

## T-03: Extract `getFullWord` to `word-utils.ts`

**Status:** COMPLETED
**Type:** refactor
**Priority:** P0
**Effort:** S (30m)
**Dependencies:** none
**Wave:** 1
**Files:** `packages/text-core/src/alupec/word-utils.ts` (NEW), `packages/text-core/src/alupec/linter.ts` (EDIT)

### Description

Pure refactor — extract the existing `getFullWord(text, start, end)` helper from `linter.ts:37-43` into a shared module so both `linter.ts` and the upcoming CH_TO_TX `validate` rule can call it without duplication.

### Acceptance Criteria

- [x] `word-utils.ts` exports `getFullWord(text: string, start: number, end: number): string` with the same body as the current `linter.ts` private function.
- [x] `linter.ts` imports `getFullWord` from the new module and removes the local function definition.
- [x] Existing `linter.test.ts` passes unchanged (pure refactor; behavior identical).

### Technical Notes

The function is a 6-LOC pure function — no state, no dependencies. Note that the current implementation uses `/\w/` which is ASCII-only. **Do not** "Unicode-ify" it in this task — that is a behavior change outside the scope of 0.1.4. (If `getFullWord` later needs Unicode-awareness for CH_TO_TX brand detection on non-ASCII brands, that's a 0.2.0+ concern.)

### Verification

```bash
pnpm -C packages/text-core test -- linter
```

**Expected:** All existing linter tests still pass.

---

## T-04: Sweep `\b` from 4 rule files

**Status:** COMPLETED
**Type:** refactor
**Priority:** P0
**Effort:** S (1.5h)
**Dependencies:** T-01
**Wave:** 2
**Files:** `packages/text-core/src/alupec/rules/tma-consistency.ts`, `ka-negation.ts`, `calques.ts`, `function-words.ts`

### Description

Replace every `\b` in these four rule files with Unicode-aware boundaries — `unicodeWord(...)` for dynamic regex sites, inline lookaround literals + `u` flag for static `pattern` rules.

### Acceptance Criteria

- [x] `tma-consistency.ts:76` uses `new RegExp(unicodeWord(escapedMarker), "giu")`.
- [x] `ka-negation.ts:52` literal `/\bka\b/i` → `new RegExp(unicodeWord("ka"), "iu")` (or inline literal with `u` flag).
- [x] `ka-negation.ts:55` dynamic NPI loop uses `new RegExp(unicodeWord(npi), "giu")`.
- [x] `ka-negation.ts:93` literal `/\bka\b/gi` → equivalent Unicode-aware form.
- [x] `calques.ts:24,39,57` patterns rewritten with inline `(?<![\p{L}\p{N}_])...(?![\p{L}\p{N}_])` and `u` flag.
- [x] `function-words.ts:86,102` patterns rewritten the same way (note: line 102 is inside `text.matchAll(...)` — adjust accordingly).
- [x] All existing tests in `tma-consistency.test.ts`, `ka-negation.test.ts`, `linter.test.ts` still pass.
- [x] New test cases added:
  - [x] `tma-consistency.test.ts`: input `"Estatístikas di saúdi pa melhora"` (no TMA marker in document) produces no matches for `sa`.
  - [x] `tma-consistency.test.ts`: input with explicit TMA marker still flags it (regression: confirm we didn't break detection).
  - [x] `ka-negation.test.ts`: input containing `kachupa` does NOT trigger `ka` position scan match.
  - [x] `calques.test.ts` (create if missing) or inline in `linter.test.ts`: `não` still flagged; `mas` still flagged.

### Technical Notes

For `function-words.ts:102` (`text.matchAll(/\b([iIeEyY])\b/g)`):

```ts
for (const m of text.matchAll(/(?<![\p{L}\p{N}_])([iIeEyY])(?![\p{L}\p{N}_])/gu)) {
```

Similarly for line 86.

For `calques.ts`, inline rather than helper since these are static `pattern: RegExp` fields:

```ts
pattern: /(?<![\p{L}\p{N}_])mas(?![\p{L}\p{N}_])/giu,
```

### Verification

```bash
pnpm -C packages/text-core test -- tma-consistency ka-negation linter
```

**Expected:** All tests green, new `saúdi`/`kachupa`/etc. tests included and passing.

---

## T-05: Sweep `digraphs.ts` + CH_TO_TX `validate` + allowlist integration

**Status:** COMPLETED
**Type:** feature
**Priority:** P0
**Effort:** M (2h)
**Dependencies:** T-01, T-02, T-03
**Wave:** 2
**Files:** `packages/text-core/src/alupec/rules/digraphs.ts`, `packages/text-core/src/alupec/rules/digraphs.test.ts` (NEW or extend)

### Description

Two related changes in one file: (a) sweep all 4 `\b` patterns in `digraphs.ts` to Unicode-aware form, (b) convert `CH_TO_TX_RULE` from a pure `pattern` rule to a `validate`-based rule that consults `isProperNoun` to skip brand names.

### Acceptance Criteria

- [x] All 4 patterns in `digraphs.ts` (lines 37, 64, 88, 111) rewritten with Unicode lookarounds + `u` flag.
- [x] `CH_TO_TX_RULE` no longer has a `pattern` field; instead has a `validate(text)` callback that:
  - [x] Runs `(?<![\p{L}\p{N}_])ch(?=[aeiouáéíóú])` with `giu` flags
  - [x] For each match, calls `getFullWord(text, m.index, m.index + m[0].length)` and skips when `isProperNoun(fullWord)` is true
- [x] New tests in `digraphs.test.ts`:
  - [x] True positives still flagged: `chiga`, `chora`, `chefo`
  - [x] Each brand seed NOT flagged: `ChatGPT`, `Chrome`, `Cherokee`, `Chia`, `Chicago`, `Chechen` (in standalone + in-sentence form)
  - [x] Case-insensitivity: `CHATGPT` and `chatgpt` also not flagged
  - [x] Negative: a non-brand `Cha` word like `Chada` (hypothetical Kriolu word) IS still flagged

### Technical Notes

The other 3 digraph rules (`J_TO_DJ_RULE`, `LI_TO_LH_RULE`, `NI_TO_NH_RULE`) only need the boundary sweep — their wordlist filtering happens in `linter.ts:WORDLIST_RULE_IDS` and stays untouched.

### Verification

```bash
pnpm -C packages/text-core test -- digraphs
```

**Expected:** All true-positive cases still flag; all 6 brand-allowlist cases pass.

---

## T-06: Regression-guard test

**Status:** COMPLETED
**Type:** test
**Priority:** P0
**Effort:** S (45m)
**Dependencies:** T-04, T-05
**Wave:** 3
**Files:** `packages/text-core/src/alupec/rules/no-ascii-boundary.test.ts` (NEW)

### Description

Add a test that fails CI if any new `\b` shows up in `rules/*.ts`. This is the structural guard that prevents the bug class from coming back.

### Acceptance Criteria

- [x] Test reads each `.ts` file under `rules/` (excluding `.test.ts` siblings) and scans for `\b` byte sequences in regex contexts.
- [x] Test strips line comments (`// ...`) before scanning so docstrings mentioning `\b` don't false-trigger.
- [x] On failure, error message names the offending file + line + offending substring and points at `regex-utils.ts::unicodeWord`.
- [x] Test PASSES after T-04 and T-05 land (i.e. no `\b` remains in `rules/` after the sweep).
- [x] Verification: temporarily add `\b` to one rule file, run test, see it fail with a helpful message. Revert.

### Technical Notes

Use `node:fs` to read files synchronously inside the test. The test file ends in `.test.ts` so it's excluded from the scan. Use `__dirname`-equivalent for ESM: `dirname(fileURLToPath(import.meta.url))`.

### Verification

```bash
pnpm -C packages/text-core test -- no-ascii-boundary
```

**Expected:** Passes; offender list is empty.

---

## T-07: `pnpm test:core` green

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (30m, expected; could blow up to M if regressions surface)
**Dependencies:** T-04, T-05, T-06
**Wave:** 3
**Files:** —

### Description

Run the full `text-core` test suite. Triage and fix any regressions surfaced by the sweep before moving to release artifacts.

### Acceptance Criteria

- [x] `pnpm test:core` exits 0.
- [x] No skipped tests added.
- [x] If any regressions surface, root-cause them: was it a behavior change in the boundary semantics? An accidental syntax error? Fix before proceeding.

### Verification

```bash
pnpm test:core
```

**Expected:** Exit 0; full suite green.

---

## T-08: Version bumps + CHANGELOG entries

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (30m)
**Dependencies:** T-07
**Wave:** 4
**Files:** `packages/text-cli/package.json`, `packages/text-core/package.json`, `packages/text-cli/CHANGELOG.md`, `packages/text-core/CHANGELOG.md`

### Description

Bump versions and write CHANGELOG entries for both packages.

### Acceptance Criteria

- [x] `packages/text-cli/package.json`: `"version": "0.1.3"` → `"0.1.4"`
- [x] `packages/text-core/package.json`: `"version": "0.1.1"` → `"0.1.2"`
- [x] `packages/text-cli/CHANGELOG.md`: new `## [0.1.4] — 2026-05-17` section with bullets covering: Unicode boundary fix (with `saúdi` example), brand allowlist for CH_TO_TX (with `ChatGPT` example), regression-guard test. Link to retrospective doc.
- [x] `packages/text-core/CHANGELOG.md`: new `## [0.1.2] — 2026-05-17` section with the same content scoped to the engine + the new `regex-utils.ts`, `proper-nouns.ts`, `word-utils.ts` modules.

### Technical Notes

Follow the existing CHANGELOG conventions in each file (Keep-a-Changelog format if used; otherwise match the prior section's style).

### Verification

```bash
git diff packages/text-cli/package.json packages/text-core/package.json packages/text-cli/CHANGELOG.md packages/text-core/CHANGELOG.md
```

**Expected:** Diffs show only version bumps and new changelog sections.

---

## T-09: Corpus re-run report

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (45m)
**Dependencies:** T-07
**Wave:** 4
**Files:** `arkhe/specs/041-papia-unicode-brand/corpus-rerun.md` (NEW)

### Description

Build the new CLI, lint the intro-Python corpus, aggregate diagnostics, compare to the retro baseline, and write the report.

### Acceptance Criteria

- [x] `pnpm -C packages/text-cli build` succeeds with the new 0.1.4 code.
- [x] Lint each `.mdx` under `/Users/jcosta/Projects/skola.dev/skola-research/topics/intro-python/drafts/lessons/` (32 files) with JSON reporter.
- [x] Aggregate by ruleId; produce a comparison table vs. the retro's quantitative-results table.
- [x] Spot-check: `v1-m1-01-o-ki-e-python-kea.mdx` line 120 no longer has a `sa`-in-`saúdi` flag; line 69 no longer has a `ch`-in-`ChatGPT` flag.
- [x] P0-scoped quantitative wins land (per recalibrated FR-007 in spec.md): TMA over-matches −≥40%, brand TX FP eliminated, total warnings −≥15%, no new diagnostics. (Cumulative ≤30-errors target deferred to 0.2.0 + 0.3.0.)
- [x] Report written to `arkhe/specs/041-papia-unicode-brand/corpus-rerun.md` with: table, spot-check evidence, and a brief verdict (PASS / FAIL with explanation).

### Technical Notes

The CLI is at `packages/text-cli/dist/cli.js` post-build. The `--reporter json` flag and `--editor` switches are documented in the retro doc. Use a small bash loop or per-file invocation; aggregate with `jq` or a one-shot node script. Use `execFile`-style invocation patterns (avoid building shell strings with file paths).

### Verification

```bash
test -f arkhe/specs/041-papia-unicode-brand/corpus-rerun.md && grep -E "^## Verdict" arkhe/specs/041-papia-unicode-brand/corpus-rerun.md
```

**Expected:** File exists; verdict section present and reads PASS.

---

## Out of scope (deferred per spec)

- ka parenthetical carve-out → 0.2.0
- NAU_CROSSOVER rule + `--dialect=sotavento` flag → 0.2.0
- NPI per-match severity → 0.2.0
- FUNC_AND consolidation → 0.2.0
- Canonical-form wordlist + `funsiona` seed → 0.3.0
- kriolu-proofread skill companion changes → separate session (different repo)
