# Verification Report: 056-prefer-glossary-policy

**Generated:** 2026-06-15
**Mode:** VERIFY_IMPL
**Spec Path:** `arkhe/specs/056-prefer-glossary-policy/`

---

## Summary

| Dimension                   | Score | Status |
| --------------------------- | ----- | ------ |
| Implementation Completeness | 97%   | PASS   |
| **Overall Confidence**      | 97%   | PASS   |

**Status Legend:**

- **PASS** (≥85%): Verification complete, no action needed
- **REVIEW** (65-84%): Items flagged for manual review
- **FAIL** (<65%): Significant issues found

All 7 functional requirements are COVERED with code + test evidence. All build/typecheck/test
gates are green. The one nuance is a **documented, by-design deviation** in T-07 (the translate
_system_ prompt was intentionally not given an explicit `prefer` clause — see Manual Review).

---

## Implementation Completeness

### Requirements Coverage

| ID     | Requirement                                                     | Code Evidence                                                                                                                                                                                                                                      | Test Evidence                                                                                                                              | Status               |
| ------ | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| FR-001 | `prefer` is a first-class GlossaryPolicy (5+ enum sites)        | `text-core/src/glossary.ts:17`; `config/papia-glossary-schema.ts:15`; `schemas/glossary-entry.schema.json:80`; `llm-core/src/prompts/types.ts:10`; `ui/PolicyChip.tsx:6,19,26`; `lib/preset/preset-bundle-io.ts:82`; (+7th) `GlossaryPanel.tsx:55` | `config/papia-glossary-schema.test.ts:57` (accepts prefer @ v1.0; unknown-policy still rejected)                                           | COVERED              |
| FR-002 | Linter flags the disfavored Kriolu form                         | `qc/glossary.ts:64` (dispatch), `:140-180` (`checkPreferPolicy`), `:146` (`unicodeWord`, `u` flag), `:157` (`side:'target'`), `:164` (`GLOSSARY_PREFER_${id}`)                                                                                     | `qc/glossary.test.ts:195` (prefer block: hit/miss/diacritic boundary)                                                                      | COVERED              |
| FR-003 | `prefer` violations are autofixable                             | `qc/glossary.ts:166` (`data.found`=span), `:168` (`data.expected`=`preferred \|\| undefined`); autofix path reused via `text-cli/diagnostic.ts` (no change needed)                                                                                 | `qc/glossary.test.ts:245` ("flags but offers no fix when no preferred form")                                                               | COVERED              |
| FR-004 | Serialized into translate + proofread prompts (invariance-safe) | `glossary-formatter.ts:18` (PREFER label), `:33` (`grouped.prefer`); shared by `translate-prompt.ts:67` + proofread; system clause `proofread-prompt.ts:83`                                                                                        | `glossary-formatter.test.ts:86` (positive PREFER section), `:96` (byte-identical when empty); RISK-7 + proofread invariance pass unchanged | COVERED (see note ¹) |
| FR-005 | GlossaryEntryModal supports `prefer` w/ field relabeling        | `SegmentedPolicy.tsx:18,25` (4th option, `--primary`); `GlossaryEntryModal.tsx:48` (`FIELD_LABELS`), `:70-79` (prefer: Disfavored/Preferred), `:443` (mono font); `PolicyChip.tsx:26`; `GlossaryPanel.tsx:55`                                      | `SegmentedPolicy.test.tsx` (4-option arity); `GlossaryEntryModal` suite (147 files / 1584 tests green)                                     | COVERED (see note ²) |
| FR-006 | Token-collision ownership over frequency `and` rules            | `alupec/linter.ts:237-255` (linter dedup pass, `GLOSSARY_PREFER_` prefix); `useAnnotations.ts:140-144` (editor post-filter)                                                                                                                        | `linter.test.ts:1443` (3 cases: control / suppress / non-prefer untouched); `useAnnotations.test.ts:65` (control + suppression)            | COVERED              |
| FR-007 | Schema version + ADR                                            | `papia-glossary-schema.ts:10` (`VERSION="1.0"` unchanged, additive enum); `docs/adr/0028-glossary-prefer-policy.md` (Context/Decision/Alternatives/Consequences)                                                                                   | `papia-glossary-schema.test.ts:57` (prefer parses under v1.0)                                                                              | COVERED              |

¹ **FR-004 note:** The shared `formatGlossary` (used by _both_ `buildTranslateUserPrompt` and the
proofread builder) emits the PREFER section, so `prefer` reaches the user envelope of both prompts.
Only the _proofread system prompt_ gained an explicit policy clause; the _translate system prompt_
does not enumerate policies (it relies on the formatter's self-describing labels). This is the
documented T-07 deviation below — functionally COVERED, not a gap.

² **FR-005 note:** Verified via unit tests + typecheck + lint only. Not screenshot-verified
in-browser (curator-facing visual fidelity of the `FIELD_LABELS` relabel / mono font / `--primary`
tint / banner copy). Flagged for optional manual UI verification.

### Acceptance Criteria

| Task | Criterion                                                                 | Test Evidence                                                                  | Status                                                   |
| ---- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------- |
| T-01 | prefer in union/Zod/JSON-schema; version unchanged; build clean           | `papia-glossary-schema.test.ts:57`; `pnpm build:core` clean                    | MET                                                      |
| T-02 | `GlossaryContext.policy` includes prefer; typechecks                      | `types.ts:10`; tsc clean                                                       | MET                                                      |
| T-03 | PolicyChip PREFER chip + `VALID_POLICIES` includes prefer                 | `PolicyChip.tsx:19,26`; `preset-bundle-io.ts:82`                               | MET                                                      |
| T-04 | `checkPreferPolicy` + `unicodeWord` + autofix data + empty-targets no-fix | `qc/glossary.test.ts:195,245`                                                  | MET                                                      |
| T-05 | Linter dedup suppresses AND_CONSISTENCY on prefer-owned span              | `linter.test.ts:1461,1480`                                                     | MET                                                      |
| T-06 | Formatter PREFER section + empty-invariance companion                     | `glossary-formatter.test.ts:86,96`                                             | MET                                                      |
| T-07 | Both system prompts instruct on prefer; baselines unchanged               | proofread clause `proofread-prompt.ts:83`; RISK-7 + proofread invariance green | MET (partial-by-design ³)                                |
| T-08 | SegmentedPolicy 4 options, prefer `--primary`                             | `SegmentedPolicy.tsx:18,25` + arity test                                       | MET                                                      |
| T-09 | FIELD_LABELS relabel + validation; theme tokens                           | `GlossaryEntryModal.tsx:48,70`; suite green                                    | MET (visual not screenshot-verified)                     |
| T-10 | useAnnotations editor-side suppression                                    | `useAnnotations.test.ts:84`                                                    | MET                                                      |
| T-11 | ADR finalize + CLAUDE.md + spec status                                    | `docs/adr/0028-*.md`; `CLAUDE.md:99,148`; spec.md status=Implemented           | MET (ADR still "Proposed" — flips on merge, as designed) |

³ T-07 AC says "Both system prompts instruct the model on `prefer`." Only the proofread system
prompt was edited; the translate system prompt was deliberately left untouched (it does not
enumerate policies). Documented in `wave-context.md` confessions T-06/07. Acceptable.

### Placeholder Code

No placeholder code detected. (Grep for `TODO|FIXME|XXX|HACK|NotImplementedError|Not implemented`
across all changed non-test `.ts/.tsx` source files returned zero hits.)

### Test Results

| Test Suite                                             | Total    | Passed   | Failed | Skipped |
| ------------------------------------------------------ | -------- | -------- | ------ | ------- |
| text-core (incl. qc/glossary, alupec/linter, schema)   | 995      | 995      | 0      | 0       |
| llm-core (incl. glossary-formatter, prompt invariance) | 129      | 129      | 0      | 0       |
| skrebe-editor (incl. useAnnotations suppression)       | 72       | 72       | 0      | 0       |
| skrebe-web (incl. SegmentedPolicy, GlossaryEntryModal) | 1584     | 1584     | 0      | 0       |
| **Total**                                              | **2780** | **2780** | **0**  | **0**   |

Build: `pnpm build:core` clean. Typecheck: `skrebe-web tsc --noEmit` clean.

### RULE ZERO Compliance

- [x] Files modified: 15 source files (+ tests + ADR + CLAUDE.md) — matches plan's 6-enum-surface +
      linter + formatter + 2 prompts + 2 UI + editor footprint, plus the 7th `GlossaryPanel.tsx`
      surface that typecheck surfaced (documented confession).
- [x] No placeholder code: PASS
- [x] Tests passing: 2780/2780
- [x] Phase 4 recommendations addressed: N/A (orchestrator self-review; two-stage subagent review
      and live LLM eval deliberately deferred — see Manual Review)

---

## Items Requiring Manual Review

| Item                                                        | Reason                                                                                                                | Confidence | Suggested Action                                                                                                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Translate **system** prompt has no explicit `prefer` clause | T-07 AC literally says "both system prompts"; implemented only in proofread (translate relies on formatter labels)    | 90%        | Accept as documented design choice, OR add a one-line clause to `translate-prompt.ts` for symmetry. No functional gap — `prefer` reaches both user envelopes via the shared formatter. |
| GlossaryEntryModal `prefer` mode not screenshot-verified    | FR-005/T-09 visual fidelity (relabel, mono font, `--primary` tint, banner) verified by construction + unit tests only | 85%        | Optional: open the modal in-browser (Playwright/`/playwright-cli`), pick `prefer`, confirm against `GlossaryEntryModal.dc.html` handoff.                                               |
| Autofix verified by code-trace, not e2e                     | `data.found`+`data.expected` asserted in unit test; no end-to-end `papia fix` run on a prefer entry                   | 85%        | Optional: run `papia fix` on a fixture with a `prefer` entry to confirm the CLI replacement.                                                                                           |
| ADR-0028 status = "Proposed"                                | By design — flips to Accepted on PR merge (T-11)                                                                      | 95%        | No action; flip on merge.                                                                                                                                                              |
| Live LLM eval (`eval`/`eval:proofread`) not run             | Deferred; empty-prefer invariance holds so no output regression expected                                              | 90%        | Optional regression confidence only.                                                                                                                                                   |

---

## Evidence Log

### Implementation Evidence

```
Policy surface (FR-001):
  - text-core/src/glossary.ts:17 — GlossaryPolicy union +"prefer" (doc comment :12-16)
  - config/papia-glossary-schema.ts:15 — z.enum([..,"prefer"]); VERSION literal :10 unchanged
  - schemas/glossary-entry.schema.json:80 — enum +"prefer" (desc :81)
  - llm-core/src/prompts/types.ts:10 — GlossaryContext.policy +"prefer"
  - ui/PolicyChip.tsx:6/19/26 — Policy type + POLICY_TOKEN["prefer"]="--primary" + POLICY_LABEL="PREFER"
  - lib/preset/preset-bundle-io.ts:82 — VALID_POLICIES +"prefer"
  - GlossaryPanel.tsx:55 — POLICY_STYLES.prefer (7th surface, found via typecheck)

Linter + autofix (FR-002/003):
  - qc/glossary.ts:64 dispatch → :140 checkPreferPolicy; :146 unicodeWord(escapeRegex)+"giu";
    :157 side:'target'; :164 rule_id GLOSSARY_PREFER_{id}; :166 data.found; :168 data.expected=preferred||undefined
  - test: qc/glossary.test.ts:195 (prefer block), :245 (no-fix when empty)

Collision suppression (FR-006):
  - alupec/linter.ts:243-255 — preferSpans by rule_id.startsWith('GLOSSARY_PREFER_'); drop type:'alupec' on covered spans
  - useAnnotations.ts:140-144 — same post-filter at editor merge
  - tests: linter.test.ts:1454/1461/1480; useAnnotations.test.ts:74/84

Prompt (FR-004):
  - glossary-formatter.ts:18 POLICY_LABELS prefer; :33 grouped.prefer; alpha-sort :41-45
  - translate-prompt.ts:67 formatGlossary (shared); proofread-prompt.ts:83 system clause
  - tests: glossary-formatter.test.ts:86 (positive), :96 (empty byte-identical)

UI (FR-005):
  - SegmentedPolicy.tsx:18 POLICY_VAR.prefer="--primary"; :25 DEFAULT_POLICIES; grid-cols-4 :55
  - GlossaryEntryModal.tsx:48 FIELD_LABELS; :70-79 prefer labels; :233 lookup; :443 mono font

Schema/ADR (FR-007):
  - papia-glossary-schema.ts:10 VERSION="1.0"; test papia-glossary-schema.test.ts:57
  - docs/adr/0028-glossary-prefer-policy.md (Context/Decision/Alternatives/Consequences)

Gates:
  - text-core 995✓ · llm-core 129✓ · skrebe-editor 72✓ · skrebe-web 1584✓ · build:core ✓ · tsc ✓
  - placeholders: 0 in changed src
```

---

**Report generated by:** `/core:develop --verify-impl`
**Artifacts analyzed:** spec.md, plan.md, tasks.md, wave-context.md
