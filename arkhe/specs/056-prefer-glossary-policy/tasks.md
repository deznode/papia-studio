# Prefer Glossary Policy Tasks

**Spec:** 056-prefer-glossary-policy
**Total Tasks:** 11
**Estimated Effort:** ~16–20h

> Tests are folded into each implementation task (TDD-friendly), not a separate wave.

---

## Wave 1 (Parallel — No Dependencies) — Policy surface

### T-01: text-core policy surface + schema (no version bump)

**Type**: feature · **Priority**: P0 · **Effort**: M · **Status**: COMPLETED · **Dependencies**: none · **Wave**: 1
**Files**: `packages/text-core/src/glossary.ts`, `packages/text-core/src/config/papia-glossary-schema.ts`, `packages/text-core/src/config/papia-glossary-schema.test.ts`, `packages/text-core/schemas/glossary-entry.schema.json`

#### Description

Add `"prefer"` to the canonical `GlossaryPolicy` union (with a doc comment explaining Kriolu→Kriolu keying), widen `glossaryPolicySchema` Zod enum, and add it to the marketplace JSON schema's policy enum. **Keep `PAPIA_GLOSSARY_VERSION = "1.0"`** (Fork 1 = Option B). Rebuild text-core.

#### Acceptance Criteria

- [ ] `GlossaryPolicy` includes `"prefer"`; re-exported via `text-core/src/index.ts` (already wired).
- [ ] `glossaryPolicySchema = z.enum(["must","should","avoid","prefer"])`; version literal unchanged.
- [ ] `glossary-entry.schema.json` policy enum includes `"prefer"`.
- [ ] New schema test: a `prefer` entry parses `ok: true`; the existing "rejects unknown policy" (`"preferred"`) test still passes.
- [ ] `pnpm build:core` succeeds.

#### Technical Notes

Mirror the existing `accepts must/should/avoid` test (~line 21) for the `prefer` companion. Do **not** bump the version (ADR-0028).

#### Verification

```bash
pnpm build:core && pnpm test:core -- papia-glossary-schema
```

**Expected:** build clean; schema tests green incl. new `prefer` acceptance.

---

### T-02: llm-core GlossaryContext policy

**Type**: feature · **Priority**: P0 · **Effort**: S · **Status**: COMPLETED · **Dependencies**: none · **Wave**: 1
**Files**: `packages/llm-core/src/prompts/types.ts`

#### Description

Add `"prefer"` to the inlined `GlossaryContext.policy` union (`types.ts:10`). Independent of text-core (literal is inlined).

#### Acceptance Criteria

- [ ] `GlossaryContext.policy` includes `"prefer"`.
- [ ] Type-checks across llm-core.

#### Verification

```bash
pnpm -C packages/llm-core typecheck 2>/dev/null || pnpm -w typecheck
```

**Expected:** no type errors.

---

### T-03: UI + preset policy surface (independent types)

**Type**: feature · **Priority**: P0 · **Effort**: S · **Status**: COMPLETED · **Dependencies**: none · **Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/PolicyChip.tsx`, `packages/skrebe-web/src/lib/preset/preset-bundle-io.ts`

#### Description

Add `"prefer"` to `PolicyChip`'s local `Policy` type, `POLICY_TOKEN` (`"prefer": "--primary"`), and `POLICY_LABEL` (`"prefer": "PREFER"`). Add `"prefer"` to `preset-bundle-io.ts` `VALID_POLICIES` so bundle import doesn't silently drop prefer entries.

#### Acceptance Criteria

- [ ] `PolicyChip` renders a `PREFER` chip tinted `--primary`.
- [ ] `VALID_POLICIES` includes `"prefer"`.

#### Verification

```bash
grep -n "prefer" packages/skrebe-web/src/components/ui/PolicyChip.tsx packages/skrebe-web/src/lib/preset/preset-bundle-io.ts
```

**Expected:** `prefer` present in `Policy`, `POLICY_TOKEN`, `POLICY_LABEL`, `VALID_POLICIES`.

---

## Wave 2 (Depends on T-01) — Linter + autofix + collision (linter side)

### T-04: `checkPreferPolicy` + dispatch + autofix data

**Type**: feature · **Priority**: P0 · **Effort**: M · **Status**: COMPLETED · **Dependencies**: [T-01] · **Wave**: 2
**Files**: `packages/text-core/src/qc/glossary.ts`, `packages/text-core/src/qc/glossary.test.ts`

#### Description

Add a `prefer` dispatch branch in `checkEntry` and a `checkPreferPolicy(entry, target)` method mirroring `checkAvoidPolicy`, but matching `entry.source` against the **target/Kriolu** text using `unicodeWord` from `../alupec/regex-utils.js` (`u` flag). Emit `severity: 'warning'`, `rule_id: GLOSSARY_PREFER_{id}`, `range.side: 'target'`, `data.found` = matched span, `data.expected` = `targets[0]` (→ `undefined` when targets empty). (FR-002 + FR-003)

#### Acceptance Criteria

- [ ] `prefer` entry emits a `GLOSSARY_PREFER_*` warning per match of `source` in the Kriolu text.
- [ ] Uses `unicodeWord` (NOT `\b`) — `prefer "sa"` does **not** match inside `saúdi`.
- [ ] `data.found` = matched span; `data.expected` = `targets[0]`; `expected` is `undefined` when `targets` is empty (no fix offered).
- [ ] No annotation when `source` absent from Kriolu text. Fires regardless of `source` param (mode-agnostic).
- [ ] Unit tests cover: hit, miss, diacritic boundary, empty-targets no-fix.

#### Technical Notes

`escapeRegex` already exists in `glossary.ts`. Do not replicate the `\b` bug from the must/should/avoid branches.

#### Verification

```bash
pnpm build:core && pnpm test:core -- qc/glossary
```

**Expected:** green incl. new `checkPreferPolicy` tests.

---

### T-05: Linter-side collision suppression (FR-006, part 1)

**Type**: feature · **Priority**: P1 · **Effort**: M · **Status**: COMPLETED · **Dependencies**: [T-04] · **Wave**: 2
**Files**: `packages/text-core/src/alupec/linter.ts`, `packages/text-core/src/alupec/linter.test.ts`

#### Description

Extend the existing dedup pass in `ALUPECLinter.lint` (where GlossaryCheck is folded, ~lines 223-235): build span keys from annotations whose `rule_id` starts with `GLOSSARY_PREFER_`, then drop `type:"alupec"` annotations on those spans. Covers `papia lint`/`papia fix`/vscode-papia. (Seam B)

#### Acceptance Criteria

- [ ] With a `prefer "y"→"ku"` entry, linting Kriolu containing `y` yields a `GLOSSARY_PREFER_*` annotation and **no** `AND_CONSISTENCY`/`AND_NP_NUDGE` annotation on the same span.
- [ ] Tokens without a matching `prefer` entry keep existing consistency-rule behavior.
- [ ] Integration test documents the suppression contract.

#### Technical Notes

Generic dedup keys on `start:end:type:severity` — prefer (`glossary`) vs AND (`alupec`) differ in type, so a dedicated `GLOSSARY_PREFER_`-prefix pass is required (R2).

#### Verification

```bash
pnpm build:core && pnpm test:core -- alupec/linter
```

**Expected:** green incl. new collision-suppression test.

---

## Wave 3 (Depends on T-02) — Prompt serialization (FR-004)

### T-06: Formatter `prefer` section + invariance/positive tests

**Type**: feature · **Priority**: P1 · **Effort**: S · **Status**: COMPLETED · **Dependencies**: [T-02] · **Wave**: 3
**Files**: `packages/llm-core/src/prompts/glossary-formatter.ts`, `packages/llm-core/src/prompts/__tests__/glossary-formatter.test.ts`

#### Description

Add `{key:"prefer", label:"PREFER (over alternative)"}` to `POLICY_LABELS` and `prefer: []` to `grouped`. `formatEntry` renders `- "y" → ku` (disfavored → preferred). Add a positive test and an empty-`prefer`-omitted companion.

#### Acceptance Criteria

- [ ] A `prefer` entry renders under a `PREFER` section, alpha-sorted by `source`.
- [ ] No `prefer` entries → section omitted → output byte-identical to pre-056.
- [ ] Existing "omits sections with no entries" test extended to assert `prefer` absence.

#### Verification

```bash
pnpm test:core -- glossary-formatter
```

**Expected:** green incl. positive + empty-companion `prefer` tests.

---

### T-07: System-prompt `prefer` clause + invariance confirmation

**Type**: feature · **Priority**: P1 · **Effort**: S · **Status**: COMPLETED · **Dependencies**: [T-06] · **Wave**: 3
**Files**: `packages/llm-core/src/prompts/proofread-prompt.ts`, `packages/llm-core/src/prompts/translate-prompt.ts`

#### Description

Add a `prefer` clause to the LLM glossary-category contract in both system prompts ("replace `prefer` disfavored forms with the first preferred target"). Confirm the user-prompt invariance tests still pass with zero re-baselining.

#### Acceptance Criteria

- [ ] Both system prompts instruct the model on `prefer`.
- [ ] `translate-prompt.test.ts` RISK-7 frozen baseline + `proofread-prompt.invariance.test.ts` pass **unchanged**.
- [ ] PR note records the (acceptable) system-prompt cache-bust (ADR-0021 protects the user-prompt envelope).

#### Verification

```bash
pnpm test:core -- "prompt"
```

**Expected:** all prompt tests green, no baseline edits.

---

## Wave 4 (Depends on T-01, T-03) — UI (FR-005)

### T-08: SegmentedPolicy 4th option

**Type**: feature · **Priority**: P1 · **Effort**: S · **Status**: COMPLETED · **Dependencies**: [T-01, T-03] · **Wave**: 4
**Files**: `packages/skrebe-web/src/components/ui/SegmentedPolicy.tsx`

#### Description

Add `prefer: "--primary"` to `POLICY_VAR` and `"prefer"` to `DEFAULT_POLICIES` (order `must·should·avoid·prefer`). `grid-cols-4` is already in the static class map.

#### Acceptance Criteria

- [ ] Control shows 4 options; `prefer` tinted `--primary`; mobile collapses to 4-col grid.

#### Verification

```bash
grep -n "prefer\|grid-cols-4" packages/skrebe-web/src/components/ui/SegmentedPolicy.tsx
```

**Expected:** `prefer` in `POLICY_VAR` + `DEFAULT_POLICIES`.

---

### T-09: GlossaryEntryModal FIELD_LABELS + relabel + validation

**Type**: feature · **Priority**: P1 · **Effort**: M · **Status**: COMPLETED · **Dependencies**: [T-08] · **Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/GlossaryEntryModal.tsx`

#### Description

Introduce the `FIELD_LABELS[policy]` lookup (per handoff README) driving source/targets label, required-state, aside, placeholder, **mono font** (Kriolu), helper line, and info-banner copy. `prefer` → "Disfavored form" (Kriolu, mono, required) + "Preferred form" (Kriolu, first wins, required). Match `GlossaryEntryModal.dc.html`.

#### Acceptance Criteria

- [ ] Switching to `prefer` re-derives both labels + asides + placeholders + mono font + helper + banner from `FIELD_LABELS`, no scattered ternaries.
- [ ] `prefer` requires both fields; `must`/`should`/`avoid` copy + `avoid`-optional-source logic unchanged.
- [ ] Info banner uses the `prefer` (auto-fixable) variant copy.
- [ ] Uses existing theme tokens, not literal `oklch()`. Focus rings / Modal↔BottomSheet swap unchanged.

#### Technical Notes

Existing `sourceValid`/`isValid` already correct for `prefer` (not `avoid` ⇒ both required) — only label/font wiring changes.

#### Verification

```bash
pnpm test:web -- GlossaryEntryModal && pnpm -C packages/skrebe-web lint
```

**Expected:** modal tests + lint green. (Manual: open modal, pick `prefer`, confirm relabel matches handoff.)

---

## Wave 5 (Depends on T-04) — Editor collision suppression (FR-006, part 2)

### T-10: useAnnotations post-filter

**Type**: feature · **Priority**: P1 · **Effort**: S · **Status**: COMPLETED · **Dependencies**: [T-04] · **Wave**: 5
**Files**: `packages/skrebe-editor/src/hooks/useAnnotations.ts`

#### Description

After merging pipeline + ALUPEC annotations (~lines 134-137), collect spans from `rule_id?.startsWith("GLOSSARY_PREFER_")` entries and drop `type:"alupec"` entries whose span is contained — implementing FR-006 for the editor consumer (which runs the two systems separately).

#### Acceptance Criteria

- [ ] In the editor, a `prefer`-owned token shows only the `GLOSSARY_PREFER_*` finding, not the frequency-rule duplicate.
- [ ] Non-prefer tokens unaffected.
- [ ] Hook test covers the suppression at the merge step.

#### Verification

```bash
pnpm test -- useAnnotations
```

**Expected:** green incl. suppression test.

---

## Wave 6 (Depends on all) — Docs + close-out

### T-11: ADR finalize + docs + spec status

**Type**: task · **Priority**: P2 · **Effort**: S · **Status**: COMPLETED · **Dependencies**: [T-01..T-10] · **Wave**: 6
**Files**: `docs/adr/0028-glossary-prefer-policy.md`, `CLAUDE.md`, `arkhe/specs/056-prefer-glossary-policy/spec.md`

#### Description

On branch-ready, flip ADR-0028 Proposed→Accepted (on merge), add a `prefer` mention to the CLAUDE.md glossary/conventions section, and set spec.md status to Complete.

#### Acceptance Criteria

- [ ] CLAUDE.md notes the `prefer` policy (Kriolu→Kriolu, linter + both prompts, autofixable).
- [ ] spec.md status → Complete; ADR cross-linked.

#### Verification

```bash
grep -n "prefer" CLAUDE.md docs/adr/0028-glossary-prefer-policy.md
```

**Expected:** `prefer` documented; ADR present.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 - Policy surface]
        T01[T-01: text-core type+schema]
        T02[T-02: llm-core type]
        T03[T-03: UI/preset types]
    end
    subgraph Wave2[Wave 2 - Linter+autofix+collision]
        T04[T-04: checkPreferPolicy]
        T05[T-05: linter dedup]
    end
    subgraph Wave3[Wave 3 - Prompt]
        T06[T-06: formatter]
        T07[T-07: system prompts]
    end
    subgraph Wave4[Wave 4 - UI]
        T08[T-08: SegmentedPolicy]
        T09[T-09: GlossaryEntryModal]
    end
    subgraph Wave5[Wave 5 - Editor collision]
        T10[T-10: useAnnotations]
    end
    subgraph Wave6[Wave 6 - Docs]
        T11[T-11: ADR+docs+status]
    end

    T01 --> T04
    T04 --> T05
    T02 --> T06
    T06 --> T07
    T01 --> T08
    T03 --> T08
    T08 --> T09
    T04 --> T10
    T05 --> T11
    T07 --> T11
    T09 --> T11
    T10 --> T11
```

**Critical path:** T-01 → T-04 → T-05 → T-11 (linter chain) ‖ T-01 → T-08 → T-09 → T-11 (UI chain).

---

## Summary

| Wave      | Tasks            | Effort  | Dependencies |
| --------- | ---------------- | ------- | ------------ |
| 1         | T-01, T-02, T-03 | M, S, S | none         |
| 2         | T-04, T-05       | M, M    | T-01         |
| 3         | T-06, T-07       | S, S    | T-02         |
| 4         | T-08, T-09       | S, M    | T-01, T-03   |
| 5         | T-10             | S       | T-04         |
| 6         | T-11             | S       | all          |
| **Total** | 11               | ~16–20h |              |
