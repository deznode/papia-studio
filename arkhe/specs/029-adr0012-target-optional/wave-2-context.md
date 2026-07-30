# Wave 2 Context — ADR-0012 Phase 1: Optional source/target in DocumentBundle

**Spec:** 029-adr0012-target-optional
**Wave:** 2 of 5 (Waves 4-5 deferred this session)
**Generated:** 2026-04-30
**Session:** completed

---

## Feature Summary

Wave 2 wires the validation runtime to the optional-side schema. `validateBundle` now migrates v0.2 → v0.3 transparently before structural checks, requires _at least one_ of source/target (not both), and treats `meta.sourceLanguage` / `meta.targetLanguage` and `source.text` / `target.text` as conditionally validated (only when their containers are present).

**Spec path:** `arkhe/specs/029-adr0012-target-optional/`

---

## Architecture Overview

`validate.ts` is the single narrowing point from `unknown` to `DocumentBundle`. After Wave 2, the read path is `unknown → migrateBundle → validateBundle → DocumentBundle`. v0.2 records in user IndexedDB silently upgrade on first read; the on-disk record remains v0.2 until next save (acceptable per plan.md's "no Dexie schema bump" rule).

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                            | Effort | Status    |
| ---- | ------------------------------------------------ | ------ | --------- |
| T-04 | Update `validate.ts` + extend `validate.test.ts` | M      | COMPLETED |

### Files Changed (Wave 2)

```
M  packages/text-core/src/bundle/validate.ts       (+54 -35; migrate-first, optional-side rules)
M  packages/text-core/src/bundle/validate.test.ts  (+126 -35; new factories + 6 net cases)
```

### Test Status

- **Tests added (Wave 2):** +6 net (420 vs 414 from Wave 1)
- **Tests passing:** 420/420 (entire text-core suite)
- **Coverage:** all 6 new acceptance criteria for T-04 (target-only / source-only / neither / v0.2 migration / no language fields / migrated-but-malformed)

### Commits

```
(no commits yet — Wave 1+2 work staged for batch commit at user discretion)
```

### Key Decisions

- **`validBundle` factory now defaults to `version: '0.3'`.** Old factory used `'0.2'` and `expect(...).toBe(bundle)` on the validated result — that identity check would break post-migration because `migrateBundle` returns a fresh object for v0.2 input. Bumping the factory keeps existing identity-equality tests valid; v0.2 input is exercised in dedicated migration tests.
- **`migrate.ts` is unknown-in / unknown-out by design.** validate.ts then narrows. This keeps `migrateBundle` callable from non-validation contexts (future CLI, VS Code extension) without forcing a type narrow.
- **Validation error message wording.** Switched from `'missing required fields (meta, source, target)'` to two distinct errors: `'missing required field (meta)'` and `'must have at least one of source or target'`. Clearer diagnostics for the new schema.
- **Cast `migrated as unknown as DocumentBundle` at return.** After all field-level checks, the runtime structure satisfies the type contract; the double cast is intentional and explicit (vs. `as DocumentBundle` which TS rejects without the bridge).

### Notes

- skrebe-web's call sites that read `bundle.source.text` directly are now at risk under TS strict-null. **This is expected and intentionally fixed in Wave 3** (T-05..T-08). `pnpm test:core` passes; `pnpm lint` and `pnpm test:web` are deferred to end-of-Wave 3 per plan.md's verification ordering.

---

## Confessions — Wave 2

### T-04: Update `validate.ts` + extend `validate.test.ts`

- **Shortcuts**: None.
- **Assumptions**:
  - `migrateBundle(data)` returns either the same reference (v0.3 input) or a fresh shallow-copied object (v0.2 input). The validate cast `as unknown as DocumentBundle` relies on this — covered by Wave 1 tests.
  - The pre-existing test pattern `expect(validateBundle(b)).toBe(b)` (identity equality) was preserved by bumping `validBundle()` to v0.3. A reviewer expecting structural equality (`toEqual`) would still find that semantics correct, since `toBe` is the stricter relation.
- **Uncertainties**:
  - I removed the test `'rejects missing meta.sourceLanguage'` and `'rejects missing meta.targetLanguage'` (replaced with `'accepts bundle without meta.sourceLanguage and without meta.targetLanguage'`). Plan.md and FR-001 explicitly make these optional, but this is a behavior reversal worth flagging — any caller depending on the old "required string" rule would find the validator newly permissive. No such caller exists in the repo (verified via grep), but the contract change is real.
- **Deviations**: None vs. plan.md. Plan said "validate calls migrate first" — done. Plan said "require meta, require (source || target)" — done. Plan said "validate text only when side present" — done.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS
**Stage 2 (Code Quality)**: PASS
**Verdict**: PASS
**Notes**: See review breakdown below.
**Fix cycles**: 0

### Stage 1 — Spec Compliance Review

| FR / criterion                                                          | Evidence                                                                                                                                    | Verdict |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| FR-001: `validateBundle()` rejects when both source and target absent   | `validate.ts:36-38`; test `'rejects bundle with neither source nor target'`                                                                 | PASS    |
| FR-001: accepts target-only, source-only, bilingual                     | tests `'accepts bundle with only target'`, `'accepts bundle with only source'`, `'accepts a valid bilingual v0.3 bundle'`                   | PASS    |
| FR-001: validates `source.text` / `target.text` only when side present  | `validate.ts:54-67`; tests `'does not validate source.text when source is absent'`, `'does not validate target.text when target is absent'` | PASS    |
| FR-003: `validateBundle()` calls `migrateBundle()` before validation    | `validate.ts:28`; test `'migrates a v0.2 bundle and accepts it as v0.3'`                                                                    | PASS    |
| T-04 ac: bundle with only target → accepted, returns v0.3               | test asserts `result.version === '0.3'`                                                                                                     | PASS    |
| T-04 ac: bundle without meta.{sourceLanguage,targetLanguage} → accepted | test `'accepts bundle without meta.sourceLanguage and without meta.targetLanguage'`                                                         | PASS    |
| T-04 ac: v0.2 input → migrates and validates as v0.3                    | tests `'migrates a v0.2 bundle and accepts it as v0.3'`, `'migrates a v0.2 bundle and rejects if structurally invalid post-migration'`      | PASS    |

**No extra/unneeded work.** validate.ts is the only runtime file changed in Wave 2.

### Stage 2 — Code Quality Review

| Check                        | Finding                                                                                                                                                                                                 | Verdict |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Confessed weak spots         | The `meta.sourceLanguage` / `meta.targetLanguage` rejection-test removal is a real behavior change; no callers in repo depend on the old rule (grep clean for `validateBundle.*sourceLanguage`).        | PASS    |
| Cross-task interactions      | T-04 reads `migrateBundle` (Wave 1 / T-03) and `BUNDLE_VERSION` (Wave 1 / T-01). Both pass-through; no API surface conflicts.                                                                           | PASS    |
| File responsibility          | `validate.ts` stays single-purpose (~75 LOC). `validate.test.ts` grew via factory addition (`targetOnlyBundle`, `sourceOnlyBundle`) — clean parallel structure.                                         | PASS    |
| Test quality                 | Each new test exercises one acceptance criterion. Negative cases (`rejects bundle with neither`) and migration-then-reject (`v0.2 with bogus source.text`) cover the failure modes the plan called out. | PASS    |
| Type safety                  | `migrated as unknown as DocumentBundle` is the intentional widening-to-narrowing bridge. Documented. Field-level checks above the cast.                                                                 | PASS    |
| Style preferences (excluded) | n/a                                                                                                                                                                                                     | n/a     |

**Verdict:** Wave 2 is a clean PASS on both stages. No fix cycle required.

---

## Next Wave: Wave 3

### Tasks

| Task | Title                                                               | Effort | Dependencies Met?            |
| ---- | ------------------------------------------------------------------- | ------ | ---------------------------- |
| T-05 | Update `storage/bundles.ts` for optional sides                      | S      | Yes — Wave 2 (T-04) complete |
| T-06 | Update `storage/versions.ts` null-safety                            | M      | Yes                          |
| T-07 | Update `storage/export.ts` to fail-fast on missing target           | S      | Yes                          |
| T-08 | Null-safety in `useSegments`, `useVersionHistory`, `useTMIngestion` | S      | Yes                          |

### Files to Modify

```
M  packages/skrebe-web/src/lib/storage/bundles.ts
M  packages/skrebe-web/src/lib/storage/versions.ts
M  packages/skrebe-web/src/lib/storage/export.ts
M  packages/skrebe-web/src/hooks/useSegments.ts
M  packages/skrebe-web/src/hooks/useVersionHistory.ts
M  packages/skrebe-web/src/hooks/useTMIngestion.ts
```

### Prerequisites

- text-core schema ships optional `source?` / `target?` — done (Wave 1).
- `validateBundle` accepts target-only / source-only — done (Wave 2).
- Existing skrebe-web call sites still compile against the _old_ `bundle.source.text` direct access — TS strict-null will start failing here in Wave 3 until each hook/storage call site adds null-coalesce.

---

## Git State

- **Branch:** `papia-local-mode-auth-bypass`
- **Last commit:** `b507ef8 docs(roadmap): update next actions with new generated date and commit reference`
- **Diff stat (Wave 2 only):** `2 files changed, 145 insertions(+), 35 deletions(-)`
- **Cumulative diff stat (Waves 1+2):** `7 files changed (5 modified + 2 new), ~190 insertions, ~45 deletions`

---

## Resume Instructions

To continue from Wave 3:

```bash
/core:develop @arkhe/specs/029-adr0012-target-optional/
```

The skill will auto-detect this context file and offer to continue from Wave 3.

---

## Session Metadata

- **Waves completed:** 2 of 5
- **Tasks completed:** 4 (T-01..T-04) of 13
- **Tasks deferred this session:** T-09..T-13 (Waves 4-5)
- **Elapsed waves:** 1-2
- **Remaining waves this session:** Wave 3 (T-05..T-08)
