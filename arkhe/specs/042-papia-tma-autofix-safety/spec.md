# @papia/text-cli 0.2.0 — TMA Autofix Safety + Capitalization Preservation (P0)

**Spec ID:** 042-papia-tma-autofix-safety
**Status:** Complete (2026-05-18) — all 13 in-repo tasks shipped; T-14 (cross-repo) deferred
**Created:** 2026-05-18
**Source:** [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](../../../docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md) — `## Verification (0.1.4 fix-mode)` section
**Predecessor:** [`041-papia-unicode-brand`](../041-papia-unicode-brand/spec.md) (Complete, 2026-05-17)

---

## Summary

The 0.1.4 verification confirmed that papia's lint-mode P0 fixes shipped cleanly. **The fix-mode run on the same corpus surfaced a new and more severe class of bug**: the TMA autofix conflates the statal/locative copula `sta` with the aspect marker `ta`, and the linter's `applyFix` performs a blind span replacement that drops trailing prepositions and uppercase capitalization.

Native-speaker review during the verification session confirmed: `sta na lista` is **locative copula + preposition** ("is in the list"), not a progressive marker. Papia 0.1.4 currently rewrites this to `ta lista` — semantically broken and grammatically incorrect.

This spec hardens fix-mode safety before 0.2.0 ships. It is gating: no further field tests will run papia fix-mode until these fixes land.

Updated staged-release context (revised from spec 041):

- **0.1.4 (shipped):** P0 — Unicode boundaries + brand allowlist
- **0.2.0 (this spec):** **P0 — TMA autofix safety + capitalization preservation** (raised priority from previous plan)
- **0.2.0 (this spec, continued):** P1 — `ka` parenthetical carve-out, `ALUPEC_NEGATION_NAU_CROSSOVER` rule, English-jargon-in-parens allowlist pattern
- **0.2.0 (this spec, continued):** P2 — `NPI` per-match severity (emphatic uppercase), `FUNC_AND_CONSISTENCY` document-level consolidation
- **0.3.0 (after):** P3 — canonical-form wordlist (`funxiona` → `funsiona`)

---

## Background: regressions observed in the 0.1.4 fix-mode run

Running `papia fix --write` against `skola-research/topics/intro-python/drafts/lessons/` (32 files, 6,000 lines, all Sotavento Kriolu) introduced **33 line edits across 15 files**. Native-speaker review identified **4 regression classes**:

### Regression class A — `sta na X` collapsed to `ta X` (drops `na`)

```diff
- print(f"{buska} nau sta na lista.")
+ print(f"{buska} nau ta lista.")
- # Saída: 7 nau sta na lista.
+ # Saída: 7 nau ta lista.
```

**Root cause:** `packages/text-core/src/alupec/rules/tma-consistency.ts:36-53` includes `"sta na"` in `DIALECT_MARKERS.sotavento`. When this marker matches `sta na lista`, the 8-character span `sta na ` (including trailing space) is replaced byte-for-byte with the 2-character dominant marker `ta` (`linter.ts:247-249`). The `na` preposition that was part of the locative noun phrase, not the verb-aspect marker, is destroyed.

**Linguistic note:** `sta na <noun>` is locative copula ("is at/in <place>"). It shares orthography with the multi-word progressive marker `sta na <verb>` (rare; mostly Barlavento). The rule cannot disambiguate them by spelling alone — it must inspect the following token.

### Regression class B — `sta → ta` in stative/copular contexts

```diff
- if temperatura > 30:
-     print("Sta kenti! Bai praia di Kebra Kanela!")
+ if temperatura > 30:
+     print("ta kenti! Bai praia di Kebra Kanela!")
```

**Root cause:** Same TMA rule. `sta + adjective` is a statal copula ("it is hot / in a state of being hot"). Modern Kriolu research (cited inline in `tma-consistency.ts:13-19`) acknowledges that `ta` covers habitual+progressive but does **not** equate `sta` with `ta`. The rule's dominant-marker comparison treats all forms in the marker set as interchangeable, which is wrong.

Additional occurrences in the corpus: `syntax sta koretu`, `Kel presu li sta bon!`, `Sta un pokitu karu.`, `elementu sta dentru di un set`, `vogais_nomi sta na vogais` (this last one is class A + B combined).

### Regression class C — Lost capitalization at sentence/string/heading boundaries

```diff
- Si syntax sta koretu ma ...
+ Si syntax ta koretu ma ...
```

(acceptable in isolation, but combined with class B becomes a regression)

```diff
- ### Merge (Junta) Disionárius
+ ### Merge (djunta) Disionárius

- - Junta string ku int: ...
+ - djunta string ku int: ...
```

**Root cause:** `linter.ts:247-249` does a literal substring replacement. The `expected` field in the diagnostic carries the marker's canonical lowercase form (e.g. `"ta"`, `"djunta"`), so when the matched span was uppercase or sentence-initial, the replacement is lowercase. Affected positions include start-of-string-literal, start-of-list-item, and parenthetical-after-uppercase-word inside a heading.

### Regression class D — English jargon in parenthetical glosses rewritten

```diff
- > **Dika:** Bo pode enkadea (chain) vários métodus djuntu: ...
+ > **Dika:** Bo pode enkadea (txain) vários métodus djuntu: ...
```

**Root cause:** `CH_TO_TX_RULE` (`digraphs.ts:31-38`) was hardened in 0.1.4 against brand names via the `proper-nouns` allowlist, but ordinary English technical jargon inside parenthetical glosses was not added. `(chain)` is a translation gloss for the Kriolu verb `enkadea` — rewriting it defeats the gloss's purpose.

The 0.1.4 brand allowlist is the right mechanism; this regression is about expanding the recognized set and the matching pattern.

---

## Functional Requirements

### FR-001 — Drop the autofix on TMA family (P0 emergency unblocker)

**Description:** Remove the `expected` field on TMA diagnostics emitted by `TMA_CONSISTENCY_RULE`, so `papia fix` cannot rewrite any TMA marker until the rule is properly split (FR-002, FR-003). The diagnostic itself remains useful for review; only the autofix is suppressed.

**Acceptance Criteria:**

- [ ] `validateTMAConsistency` (`packages/text-core/src/alupec/rules/tma-consistency.ts:137-164`) no longer sets `expected` on the returned `RuleMatch[]`.
- [ ] `papia fix` is a no-op for `ALUPEC_TMA_INCONSISTENT` diagnostics (verified by integration test).
- [ ] `papia lint` still emits the diagnostic with the existing message — review value is preserved.
- [ ] CHANGELOG entry under 0.2.0 explicitly notes that TMA is now lint-only.

### FR-002 — Separate `sta`-copula from `sta`-aspect in marker collection

**Description:** `collectTMAMarkers` must not count `sta` (or `sta na`) as a TMA aspect marker when its right context indicates copular / locative use.

**Acceptance Criteria:**

- [ ] After collecting raw matches for marker `sta`, walk the immediate following token. If it is one of:
  - a known adjective (from a curated stative-adjective list — seed with `kenti`, `bon`, `koretu`, `frésku`, `karu`, `barátu`, `prontu`, `serteza`, `klaru`, `siguru`),
  - the preposition `na` followed by a noun (not a verb),
  - sentence-final punctuation (`!`, `.`, `?`, `,`),
    then **exclude this occurrence** from the marker's count and from the diagnostic emission.
- [ ] After collecting raw matches for marker `sta na`, **always exclude** them from the TMA count: the locative use dominates in corpus data, and the rare progressive use cannot be disambiguated by spelling alone. The whole `sta na` marker is demoted from the dominant-marker comparison.
- [ ] Unit tests cover `sta kenti`, `Si syntax sta koretu ma`, `presu li sta bon`, `elementu sta dentru di un set`, `sta na lista`, `vogais_nomi sta na vogais`, plus the negative case (a real progressive: `el sta ta korre`).

### FR-003 — Restrict TMA dominance check to verb-aspect frame

**Description:** Even within the cleaned marker set from FR-002, only flag inconsistency when the marker is followed by a lexical verb. A bare `ta` followed by an adjective is not a progressive marker (cf. FR-002 logic for `sta`).

**Acceptance Criteria:**

- [ ] `collectTMAMarkers` applies the same following-token check to `ta`, `sata`, `tita` as FR-002 applies to `sta`.
- [ ] Acceptance corpus: a synthetic doc with 10 stative `sta + adj`, 10 stative `ta + adj`, and 10 progressive `ta + verb` produces **zero** TMA diagnostics. The same doc plus 3 `sata + verb` produces 3 diagnostics for the `sata` cases.

### FR-004 — Preserve capitalization across all autofixes

**Description:** `Linter.applyFix` (`packages/text-core/src/alupec/linter.ts:234-250`) must preserve the leading-uppercase property when the matched span begins with an uppercase letter.

**Acceptance Criteria:**

- [ ] If `currentText[0]` is uppercase and `annotation.data.expected[0]` is lowercase, the replacement uses `expected[0].toUpperCase() + expected.slice(1)`.
- [ ] If the matched span is fully uppercase (≥ 2 chars, all uppercase letters), the replacement is fully uppercased (`expected.toUpperCase()`). This handles `NUNKA` / `NADA` emphatic patterns.
- [ ] Unit tests cover: lowercase-only token; sentence-initial uppercase (`Sta kenti` → `Ta kenti` once TMA fix returns); start-of-list-item bullet (`- Junta` → `- Djunta`); inside-parens after uppercase (`Merge (Junta)` → `Merge (Djunta)`); fully uppercase (`NUNKA` → `NUNKA` not `nunka`).
- [ ] Integration test: run `papia fix` over a fixture file containing all the above patterns and assert the output preserves case correctly.

### FR-005 — `ALUPEC_NEGATION_NAU_CROSSOVER` rule (P1)

**Description:** New rule: flag Barlavento-style `nau + (sta|sta na|sa|sa ta|sta ta|ta)` as a Sotavento crossover when no `--dialect=barlavento` flag is set.

**Acceptance Criteria:**

- [ ] New rule in `packages/text-core/src/alupec/rules/ka-negation.ts`: `NAU_CROSSOVER_RULE`, id `ALUPEC_NEGATION_NAU_CROSSOVER`, severity `warning`.
- [ ] Pattern uses `unicodeWord` helper from `regex-utils.ts`.
- [ ] Skips when `ctx.dialect === "barlavento"`.
- [ ] Does **not** flag standalone `nau` (e.g. `Si nau, …` = "If not, …") — only the preverbal-before-TMA pattern.
- [ ] Emits a warning with suggested replacement `ka` but does **not** set `expected` (no autofix; review-only per the lessons from regression class A and B).
- [ ] Test corpus: `Si nau, nha ta bai sin el` (not flagged), `nau ta para nunka` (flagged), `nau sabi kuántus ves` (NOT flagged — `sabi` is a generic verb, not a TMA marker; see Phase 0/Phase 4 addendum below), `nau sta na lista` (flagged).

### FR-006 — `KA_POSITION` parenthetical carve-out (P1)

**Description:** `KA_POSITION_RULE` (`ka-negation.ts:88-119`) should skip when `ka` is preceded by `(` or `,` (parenthetical / elliptical contrastive shorthand).

**Acceptance Criteria:**

- [ ] Before pushing to `matches`, check `text[m.index - 1]`. If it is `(` or `,` (after trimming whitespace inside the lookbehind window), skip.
- [ ] Additional carve-out: `ka na <digit>` (e.g. `(ka na 1)`) is contrastive shorthand — skip.
- [ ] Test cases: `(ka na 1)` (skipped), `, ka na inísiu` (skipped), `el ka konseji` (still flagged as a real non-verb violation).

### FR-007 — English-jargon-in-parens allowlist pattern (P2)

**Description:** Extend the `proper-nouns` allowlist (or add a sibling mechanism in `digraphs.ts`) to recognize the `(english-gloss)` pattern. When a `ch`-starting token appears inside parentheses immediately following a Kriolu word, treat it as a translation gloss and skip the `CH_TO_TX_RULE` fix.

**Acceptance Criteria:**

- [ ] New utility: `isParentheticalGloss(text: string, matchStart: number): boolean`. Returns true when the matched token is the only content inside a `( … )` pair AND the preceding non-whitespace token outside the parens looks like a Kriolu word (heuristic: lowercase first letter, no English-only digraphs).
- [ ] `CH_TO_TX_RULE` consults the new utility in addition to `isProperNoun`.
- [ ] Seed additional generic English tech jargon in the allowlist: `chain`, `cache`, `change`, `channel`, `chunk`, `chart`, `check`.
- [ ] Test cases: `enkadea (chain)` (not flagged), `kade (cache) ta funsiona` (not flagged), `txora pa kel` (still flagged as a real `ch → tx` violation).

### FR-008 — `NPI` per-match severity (P2)

**Description:** `NPI_CONCORD_RULE` (`ka-negation.ts:72-80`) should downgrade severity to `warning` when the NPI token is fully uppercase (emphatic style).

**Acceptance Criteria:**

- [ ] Per-match severity override: when `match.found` is all-uppercase (≥ 2 chars, all letters uppercase), the emitted diagnostic carries `severity: "warning"` instead of the rule-level `severity: "error"`.
- [ ] The diagnostic message gains a hint: `(emphatic style detected — downgraded to warning)`.
- [ ] Test cases: `Métodus di string NUNKA ta muda` (warning), `el nunka ta muda` (error).

### FR-009 — `FUNC_AND_CONSISTENCY` document-level consolidation (P2)

**Description:** Instead of emitting one diagnostic per occurrence of an inconsistent `i`/`y`/`ku` conjunction, emit a **single** document-level diagnostic at the first occurrence with a count summary in the message.

**Acceptance Criteria:**

- [ ] When the rule detects inconsistency, only the first non-dominant occurrence is emitted as a diagnostic.
- [ ] Message format: `Mixed 'and' forms (i: N, y: M, ku: K). Pick one and apply consistently throughout the document.` Counts derived from actual occurrences.
- [ ] Subsequent occurrences are tracked in `data.related_positions` (array of `{line, column}`) but do not surface as separate diagnostics. Reporters that want to show them can opt in.
- [ ] Test corpus: a doc with 4 `i` + 2 `e` + 1 `ku` produces **exactly one** diagnostic, attached to the first non-dominant occurrence (the first `e`), with the count summary in the message.

### FR-010 — Field-test gate on fix-mode

**Description:** Block `papia fix` from running unattended on production drafts until this spec is closed.

**Acceptance Criteria:**

- [ ] Update `kriolu-proofread` skill's `WORKFLOW.md` to flag fix-mode as gated until 0.2.0 ships.
- [ ] Re-run the intro-Python corpus through `papia lint` (lint-only, no fix) after 0.2.0 lands; append a `## Verification (0.2.0 fix-mode)` section to the retrospective doc once fix-mode is re-enabled and clean.

---

## Phase 0 Addendum (2026-05-18)

Two design refinements confirmed during Phase 0 discovery, applied across all FRs below:

- **FR-004 lives at the `applyFix` chokepoint, not per-rule.** The existing `preserveCase(source, target)` helper (`linter.ts:38-53`) is wrapped around `annotation.data.expected` inside `applyFix` (line 249). Every existing and future rule inherits capitalization preservation for free; no per-rule emission changes are needed.
- **FR-009 `related_positions` uses byte offsets `{start, end}`, not `{line, column}`.** Line/column are not computed at lint time; reporters derive them from offsets when needed. The spec text's `{line, column}` was a presentation-layer projection and is normalized here.

## Phase 4 Addendum (2026-05-18) — FR-005 scope clarification

The original AC test corpus on FR-005 listed `nau sabi kuántus ves` as `(flagged)`, contradicting the FR-005 description which restricts the detection pattern to `nau + (sta|sta na|sa|sa ta|sta ta|ta)` — all TMA markers. The contradiction was surfaced by the Phase 4 spec-compliance review.

**Decision:** Narrow scope wins. `NAU_CROSSOVER_RULE` flags only `nau + TMA-marker` patterns, not `nau + arbitrary-verb`. Rationale:

- The TMA-marker patterns (`nau ta para`, `nau sta na lista`) are structurally impossible in Sotavento — Sotavento expresses these as `ka ta para` / `ka sta na lista`. Detection is high-confidence with negligible false-positive risk.
- Bare-verb `nau` patterns (`nau sabi`, `nau ten`) are also Barlavento crossover but coincide with rare Sotavento idioms and standalone exclamation/conditional uses (`Nau!`, `Si nau,`). Broadening the rule depends on `getVerbSet()` completeness and risks false positives.
- The bare-verb case is tracked for 0.3.0 once the verb set has been field-tested against a Sotavento corpus.

The AC test corpus entry for `nau sabi kuántus ves` is corrected to `(NOT flagged)`.

---

## Out of scope (deferred to 0.3.0 or later)

- Canonical-form wordlist for `funxiona` → `funsiona` (per spec 041's "0.3.0 after" note — still on track).
- A native-speaker review process for stative-adjective seed lists (FR-002 ships with a curated initial set; expansion is a 0.3.0 task).
- `--dialect=sotavento` as a hard papia flag (LLM-side concern only in 0.2.0; reconsider in 0.3.0).

---

## References

- Retrospective: [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](../../../docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md), `## Verification (0.1.4 fix-mode)` section.
- Predecessor spec: [`041-papia-unicode-brand`](../041-papia-unicode-brand/spec.md).
- TMA rule source: `packages/text-core/src/alupec/rules/tma-consistency.ts`.
- Linter fix engine: `packages/text-core/src/alupec/linter.ts:234-250` (`applyFix`).
- Negation rule source: `packages/text-core/src/alupec/rules/ka-negation.ts`.
- Native-speaker reference correction: `skola-research/topics/intro-python/drafts/lessons/v1-m1-10-loops-kea.mdx:241-242` (`nau sta na lista` → `ka sta na lista`).
