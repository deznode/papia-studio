# TMA Autofix Safety + Capitalization Preservation — Component Reuse Matrix

**Spec:** 042-papia-tma-autofix-safety
**Analysis Date:** 2026-05-18

---

## Summary

| Decision | Count | Components                                                                                                                   |
| -------- | ----- | ---------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 4     | `preserveCase()`, `unicodeWord()`, `isProperNoun()`, `getFullWord()`                                                         |
| ENHANCE  | 6     | `tma-consistency.ts`, `linter.ts::applyFix`, `KA_POSITION_RULE`, `NPI_CONCORD_RULE`, `CH_TO_TX_RULE`, `AND_CONSISTENCY_RULE` |
| CREATE   | 3     | `NAU_CROSSOVER_RULE`, `isParentheticalGloss()` helper, stative-adjective seed list                                           |

---

## REUSE — Use Existing As-Is

### `preserveCase(source, target)`

**Location:** `packages/text-core/src/alupec/linter.ts:38-53`
**Current Purpose:** Detects ALL CAPS (≥ 2 uppercase letters) and Title Case in `source`, applies the same shape to `target`. Used by `computeExpected()` for `ALUPEC_CALQUE_*` autofixes.
**Why Reuse:** FR-004 asks for exactly this behavior. The existing helper already covers fully-uppercase (`NUNKA` → `NUNKA`) and title-case (`Junta` → `Djunta`) cases described in the spec's acceptance criteria.

### `unicodeWord(token)` / `UNICODE_WORD_BEFORE` / `UNICODE_WORD_AFTER`

**Location:** `packages/text-core/src/alupec/regex-utils.ts`
**Current Purpose:** Unicode-aware word-boundary lookarounds (replaces `\b` which is ASCII-only — see project memory `js_word_boundary_ascii_only`).
**Why Reuse:** All new rules (FR-005 `NAU_CROSSOVER`, FR-006/FR-007 modifications) MUST use this helper. Spec 041 / 0.1.4 added a regression-guard test banning raw `\b` in rule sources.

### `isProperNoun(token)`

**Location:** `packages/text-core/src/alupec/proper-nouns.ts:21-24`
**Current Purpose:** Case-insensitive lookup against `PROPER_NOUNS` set (6 brand names today: ChatGPT, Chrome, Cherokee, Chia, Chicago, Chechen).
**Why Reuse:** FR-007 extends the _allowlist contents_ but the lookup mechanism is sound. New jargon entries (`chain`, `cache`, `change`, `channel`, `chunk`, `chart`, `check`) attach as a sibling export, leaving brand-name semantics intact.

### `getFullWord(text, start, end)`

**Location:** `packages/text-core/src/alupec/word-utils.ts`
**Current Purpose:** Expands a partial match (e.g., the `ch` fragment of `chain`) to the full surrounding token.
**Why Reuse:** Already used by `CH_TO_TX_RULE` and by the linter's user-wordlist check. FR-007's parenthetical-gloss heuristic needs it to identify the gloss token.

---

## ENHANCE — Extend Existing

### `validateTMAConsistency` + `collectTMAMarkers` (FR-001, FR-002, FR-003)

**Location:** `packages/text-core/src/alupec/rules/tma-consistency.ts:78-164`
**Current Purpose:** Detects mixed TMA markers (`ta`/`sta`/`sa`/`sata`/`tita`/...) and flags non-dominant occurrences. Currently sets `expected: dominant.marker` on every diagnostic, enabling autofix.
**Enhancement Needed:** Three layered changes:

1. **Drop `expected` field unconditionally** (FR-001 emergency unblocker). Single-line change at line 157.
2. **Following-token disambiguation** (FR-002, FR-003). Before counting an occurrence of `sta`/`ta`/`sata`/`tita`, peek the next token. Exclude when the next token is:
   - A known stative adjective (new seed list — see CREATE below)
   - The preposition `na` followed by a noun (for the `sta na <noun>` locative)
   - Sentence-final punctuation
3. **`sta na` demotion** (FR-002 second AC). The multi-word marker `sta na` is removed from the marker set entirely — the locative reading dominates corpus data and we can't disambiguate by spelling.

**Why Enhance:** The architectural skeleton (marker collection → dominance check → diagnostic emission) is correct. Only the disambiguation logic is missing.

**Proposed Changes:**

- New helper `nextToken(text, afterPos): { word: string; type: "adj" | "noun" | "verb" | "punct" | "unknown" }` — co-located in `tma-consistency.ts` (not exported).
- New filter pass inside `collectTMAMarkers` after the initial `matchAll` claim.
- Remove `expected` field at the `validateTMAConsistency` emission site.
- Remove `"sta na"` from `ALL_MARKERS`, `DIALECT_MARKERS.sotavento`, `DIALECT_MARKERS.general`, and the `TMAMarker` type union.

### `Linter.applyFix` (FR-004)

**Location:** `packages/text-core/src/alupec/linter.ts:234-250`
**Current Purpose:** Replaces the matched span with `annotation.data.expected` verbatim. No case preservation.
**Enhancement Needed:** Apply `preserveCase(currentText, annotation.data.expected)` as a final transform on the replacement string.
**Why Enhance:** This is the centralized fix-application chokepoint. Doing the case work here (rather than at every rule's emission site) means every existing AND every future rule gets capitalization preservation for free.

**Proposed Changes:**

- Line 249: replace `annotation.data.expected` with `preserveCase(currentText, annotation.data.expected)`.
- Single test case suite under `linter.test.ts` (existing file) covering the FR-004 acceptance scenarios.

### `KA_POSITION_RULE` (FR-006)

**Location:** `packages/text-core/src/alupec/rules/ka-negation.ts:94-123`
**Current Purpose:** Flags `ka` followed by a known non-verb noun/adjective.
**Enhancement Needed:** Add parenthetical / elliptical carve-out:

- Skip when preceding non-whitespace char is `(` or `,`.
- Skip when the immediate context is `ka na <digit>` (contrastive shorthand).

**Why Enhance:** The base rule logic is correct; only the false-positive carve-out is missing.

**Proposed Changes:**

- In `validateKaPosition` loop, before the non-verb check, inspect `text[m.index - 1]` (after trimming whitespace) and check forward for `na <digit>`. Continue (skip) on match.

### `NPI_CONCORD_RULE` (FR-008)

**Location:** `packages/text-core/src/alupec/rules/ka-negation.ts:56-86`
**Current Purpose:** Flags NPIs (`ningen`, `nada`, `nunka`, `ninhun`) lacking `ka` in their sentence. Rule-level `severity: "error"`.
**Enhancement Needed:** Per-match severity override: emit `severity: "warning"` (instead of `"error"`) when the matched NPI is fully uppercase (emphatic style).
**Why Enhance:** Rule semantics are right; the change is purely about per-occurrence severity.

**Proposed Changes:**

- Extend `RuleMatch` interface (types.ts) with optional `severity?: Severity` override.
- Update linter (linter.ts:183) to prefer `match.severity ?? rule.severity` when building the annotation.
- In `validateNpiConcord`, set `severity: "warning"` and add the emphatic hint to the message when the matched string is uppercase + length ≥ 2.

### `CH_TO_TX_RULE` (FR-007)

**Location:** `packages/text-core/src/alupec/rules/digraphs.ts:43-67`
**Current Purpose:** Flags Portuguese-influenced `ch` → ALUPEC `tx`. Already skips `isProperNoun(fullWord)`.
**Enhancement Needed:** Additional skip path for parenthetical English-jargon glosses.
**Why Enhance:** The brand-allowlist pattern is the right mechanism (per spec text); we extend the recognized set + add a new positional heuristic.

**Proposed Changes:**

- New utility `isParentheticalGloss(text, matchStart): boolean` in a new file `packages/text-core/src/alupec/parenthetical-gloss.ts` (sibling to `proper-nouns.ts`).
- Extend `validateChToTx` to consult both `isProperNoun(fullWord)` AND `isParentheticalGloss(text, m.index)`.
- Seed additional English jargon as a new `PARENTHETICAL_JARGON` set (separate from `PROPER_NOUNS` to keep brand semantics clean).

### `AND_CONSISTENCY_RULE` (FR-009)

**Location:** `packages/text-core/src/alupec/rules/function-words.ts:134-170`
**Current Purpose:** Emits one diagnostic per occurrence of minority `and`-variant tokens.
**Enhancement Needed:** Consolidate to a single document-level diagnostic at the first non-dominant occurrence, with a count summary in the message and `related_positions` attached for opt-in consumers.

**Why Enhance:** The detection logic is unchanged; only the emission shape changes. Existing tests must be updated to expect a single diagnostic.

**Proposed Changes:**

- Extend `RuleMatch` (types.ts) with optional `data?: { related_positions?: Array<{ start: number; end: number }> }`.
  - **NOTE:** The spec's `{line, column}` is normalized to `{start, end}` because line/column aren't computed at lint time. Editors/reporters that need line/column derive them from offsets.
- Update linter (linter.ts:181-196) to merge `match.data` into the annotation's `data` field.
- In `AND_CONSISTENCY_RULE.validate`, after computing minority variants, emit only the first occurrence with `data.related_positions` containing the remaining offsets and a new message format including the counts.

---

## CREATE — Build New

### `NAU_CROSSOVER_RULE` (FR-005)

**Why New:** No existing rule covers the Barlavento `nau + TMA` crossover pattern. Sits naturally alongside the other negation rules.
**Similar Components Considered:**

- `NPI_CONCORD_RULE`, `KA_POSITION_RULE` — different patterns; can't be extended without overloading their messages.
- `ALUPEC_CALQUE_NAO` (calques.ts) — handles `nao`/`não` → `ka` everywhere; `NAU_CROSSOVER` is dialect-aware and narrower.

**Proposed Design:** Document-level rule (`scope: "document"`) with `validate` callback. Pattern: `nau` followed by any TMA marker (`ta|sta|sa|sa ta|sta ta|sta na`). Skips when `ctx.dialect === "barlavento"`. Does **not** set `expected` (no autofix — review-only).

Location: append to `packages/text-core/src/alupec/rules/ka-negation.ts` (existing negation home).

### `isParentheticalGloss(text, matchStart)` helper (FR-007)

**Why New:** No existing positional heuristic covers the "(english-jargon)" pattern. The `isProperNoun` allowlist is content-based; this one is structure-based.
**Similar Components Considered:**

- `isProperNoun` — content-based; doesn't read surrounding parens.
- `buildSkipMask` — masks fenced regions; parenthetical glosses are _inline_ and need a different mechanism.

**Proposed Design:** Walk back from `matchStart` to find a `(`; walk forward from end-of-match to find a `)`; verify the parenthetical contains only the matched token; verify the word immediately preceding `(` looks like a Kriolu word (lowercase first letter heuristic).

Location: `packages/text-core/src/alupec/parenthetical-gloss.ts` (new file, sibling to `proper-nouns.ts`).

### Stative-adjective seed list (FR-002)

**Why New:** The TMA disambiguation needs a stable, project-local seed list of stative adjectives that follow `sta`/`ta` to indicate copular use rather than progressive aspect.
**Similar Components Considered:**

- Generic word lists in `wordlist.ts` (verbs, non-verbs) — orthogonal sets; conflating them risks scope creep.

**Proposed Design:** Small `Set<string>` constant: `STATIVE_ADJECTIVES = new Set(["kenti", "bon", "koretu", "frésku", "karu", "barátu", "prontu", "serteza", "klaru", "siguru"])`. Co-located in `tma-consistency.ts` (not exported initially — keep the API surface narrow). 0.3.0 may move this to a project-glossary-driven list per the spec's "Out of scope".

---

## Integration Points

| Existing Component                        | Integration Type                    | Notes                                                                                                                                                        |
| ----------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- | ----------------------------------------------------- |
| `linter.ts::applyFix`                     | Modified at the chokepoint          | Wraps `expected` with `preserveCase` for every rule — no per-rule changes needed for case preservation.                                                      |
| `linter.ts::lint`                         | Reads new optional `match.severity` | Falls back to `rule.severity` when match-level override absent. Backward-compatible.                                                                         |
| `linter.ts::lint`                         | Reads new optional `match.data`     | Merges into annotation `data` field alongside `{found, expected}`. Backward-compatible.                                                                      |
| `types.ts::RuleMatch`                     | Two new optional fields             | `severity?: Severity` (FR-008), `data?: { related_positions?: ... }` (FR-009). Both optional → all existing rules unaffected.                                |
| `tma-consistency.ts`                      | Internal rewrite                    | `collectTMAMarkers` gains following-token filter; `validateTMAConsistency` drops the `expected` field.                                                       |
| `digraphs.ts::CH_TO_TX_RULE`              | Two-allowlist consultation          | Calls `isProperNoun(fullWord)                                                                                                                                |     | isParentheticalGloss(text, m.index)` before emitting. |
| `ka-negation.ts::KA_POSITION_RULE`        | Add carve-out                       | Pre-check on `text[m.index - 1]` and forward scan for `na <digit>`.                                                                                          |
| `ka-negation.ts::NPI_CONCORD_RULE`        | Per-match severity                  | Sets `match.severity = "warning"` when emphatic uppercase detected.                                                                                          |
| `ka-negation.ts`                          | Append `NAU_CROSSOVER_RULE`         | Export from `NEGATION_RULES` array; auto-picks up in `createLinter`.                                                                                         |
| `function-words.ts::AND_CONSISTENCY_RULE` | Emission shape change               | One diagnostic + `data.related_positions`. Existing tests will need updates.                                                                                 |
| `kriolu-proofread/WORKFLOW.md`            | **Cross-repo edit**                 | Lives in `skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/`. FR-010 requires a follow-up PR in that repo. Out-of-tree work tracked in tasks.md. |

---

## Open Questions for Phase 2

1. **`RuleMatch.data` shape** — should it be `Record<string, unknown>` (max flexibility) or a typed union (`AndConsistencyData | ...`)? Lean toward typed.
2. **`STATIVE_ADJECTIVES` location** — co-located in `tma-consistency.ts` for now, or pull out to a sibling `stative-adjectives.ts`? Lean toward co-located until a second consumer needs it.
3. **FR-009 + autofix interaction** — spec says no autofix on `AND_CONSISTENCY`. We must explicitly NOT set `expected` even on the consolidated diagnostic.
4. **FR-010 cross-repo coordination** — should we open the skola.dev PR before or after merging the papia-studio changes? Likely after (since the skill consumes the published `@papia/text-cli@0.2.0`).
