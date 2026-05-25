# Wave 3 Context — ALUPEC Orthography Rule Expansion

**Spec:** 046-alupec-ortho-rules
**Wave:** 3 of 3 (final)
**Generated:** 2026-05-25
**Session:** verification gate complete

---

## Feature Summary

Expand the ALUPEC linter (`@papia/text-core`) to close orthographic coverage gaps: eliminate bare `c`/`q` (Portuguese interference), add missing forbidden diacritics (`ñ`, circumflex/grave), and surface the existing `strictSpec` "and" rules in the skrebe-web UI.

**Spec path:** `arkhe/specs/046-alupec-ortho-rules/`

---

## Architecture Overview

Approach A — idiomatic multi-rule family, additive only. Wave 3 is the verification gate: no production code changes, just full-suite validation + smoke of the shipped rules against the built bundle.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                    | Effort | Status    |
| ---- | ---------------------------------------- | ------ | --------- |
| T-06 | Verification — build, tests, lint, smoke | S      | COMPLETED |

### Files Changed

None (verification-only wave). Only spec artifacts updated: `tasks.md` (Status + acceptance checkboxes), this context file.

### Verification Evidence (fresh output)

| Gate       | Command           | Result                                            |
| ---------- | ----------------- | ------------------------------------------------- |
| Build      | `pnpm build:core` | clean — tsc + schema-integrity (3 hashes written) |
| Core tests | `pnpm test:core`  | **868/868 passing** (50 files), exit 0            |
| Web tests  | `pnpm test:web`   | **750/750 passing** (65 files), exit 0            |
| Lint       | `pnpm lint`       | **exit 0** — 11 warnings, 0 errors                |

**Lint warnings provenance:** all 11 warnings are pre-existing in files _untouched_ by spec-046 (`AIProviderSection.tsx`, `BottomSheet.tsx`, `useAutosave.ts`, `lint-decorations.ts`). Cross-checked: zero overlap with the 20 spec-046 changed files. `@papia/text-core` eslint: clean.

### Smoke Test (programmatic, against built `dist/`)

Sample `casa que cidade ñiru` → 4 diagnostics via `createLinter().registerAll(ALL_ALUPEC_RULES)`:

- `ñ` → **error** `ALUPEC_CHAR_TILDE_N` — "Use 'nh' instead of 'ñ'"
- `casa` `c` → warning `C_HARD` — "use 'k'"
- `cidade` `c` → warning `C_SOFT` — "use 's'"
- `que` `qu` → warning `Q` — "use 'k' (or 'ku' before a/o)"

strictSpec gating on `omi e mudjer` (exact UI API path `createLinter({ policy: { strictSpec } })`):

- OFF (default) → `[]` (no AND diagnostics)
- ON → `ALUPEC_FUNC_AND_COPULA` [warning] on `e`

This exercises the same policy API that T-04's `/settings` toggle threads through `useAnnotations.ts`.

---

## Confessions — Wave 3

### T-06: Verification — build, tests, lint, smoke

- **Shortcuts**: The "manual skrebe Check" smoke was executed programmatically against the built bundle rather than by clicking through the live `/settings` UI in a browser. Rationale: the programmatic path invokes the identical `createLinter({ policy: { strictSpec } })` API the UI consumes, so it proves rule behavior + policy gating deterministically. A live browser smoke remains available via the Quality gate's VERIFY UI option if desired.
- **Assumptions**: The pre-existing 11 lint warnings are accepted baseline (none in spec-046 files); `pnpm lint` exiting 0 is the project's pass bar (warnings non-blocking).
- **Uncertainties**: None for the automated gate. The only behavioral note carried from Wave 2 remains open as a documented follow-up: `co` ("with") double-fires C_HARD + K_APOSTROPHE — mitigated by the `RULE_OWNED_TOKENS` deferral set; a general cross-rule ownership mechanism is deferred.
- **Deviations**: None.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — T-06 is a verification gate; all acceptance criteria met with fresh command output (build/test/lint exit codes + smoke diagnostics).
**Stage 2 (Code Quality)**: N/A — no production code changed in Wave 3.
**Verdict**: PASS.
**Fix cycles**: 0

---

## All Waves Complete

| Wave | Tasks            | Status                                  |
| ---- | ---------------- | --------------------------------------- |
| 1    | T-01, T-02, T-04 | COMPLETED (committed `b41255e`)         |
| 2    | T-03, T-05       | COMPLETED (uncommitted in working tree) |
| 3    | T-06             | COMPLETED (verification gate)           |

All 6 tasks COMPLETED. Spec 046 implementation is verification-green.

---

## Git State

- **Branch:** `feat/alupec-ortho-rules-046`
- **Wave 1:** committed (`b41255e`)
- **Wave 2 + 3:** uncommitted in working tree (text-core rules/wiring/tests + skrebe-web strictSpec toggle + docs/ADR-0019 + spec artifacts)

---

## Resume Instructions

```bash
/core:develop @arkhe/specs/046-alupec-ortho-rules/
```

Next step: Phase 5 (summary) after the Quality & Completion gate is approved. Wave 2+3 changes still need to be committed (user-gated).
