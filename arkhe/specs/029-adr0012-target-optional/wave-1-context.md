# Wave 1 Context — ADR-0012 Phase 1: Optional source/target in DocumentBundle

**Spec:** 029-adr0012-target-optional
**Wave:** 1 of 5 (Waves 4-5 deferred this session)
**Generated:** 2026-04-30
**Session:** completed

---

## Feature Summary

Drop the requirement that a `DocumentBundle` have both `source` and `target`. Bump the bundle schema v0.2 → v0.3 with a read-time migration helper, and (later waves) adapt skrebe-web's editor to render a single-pane layout when only one side is present. Wave 1 covers the text-core foundations: schema constant, type optionality, and the `migrateBundle()` seam.

**Spec path:** `arkhe/specs/029-adr0012-target-optional/`

---

## Architecture Overview

Three layers in dependency order: text-core schema (Wave 1-2), skrebe-web storage + hooks (Wave 3), skrebe-web UI (Wave 4). Wave 1 is the schema foundation — types become optional, version constant moves to `'0.3'`, and a new `migrate.ts` provides the read-time upgrade seam. validate.ts integration lands in Wave 2 (T-04).

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                                            | Effort | Status    |
| ---- | ---------------------------------------------------------------- | ------ | --------- |
| T-01 | Bump `BUNDLE_VERSION` to `0.3`                                   | S      | COMPLETED |
| T-02 | Make `source`/`target`/`*Language` fields optional in `types.ts` | S      | COMPLETED |
| T-03 | Create `migrate.ts` + `migrate.test.ts`                          | M      | COMPLETED |

### Files Changed

```
M  packages/text-core/src/bundle/constants.ts   (BUNDLE_VERSION = '0.3')
M  packages/text-core/src/bundle/types.ts       (source?, target?; v0.3 header)
M  packages/text-core/src/bundle/index.ts       (export migrateBundle)
M  packages/text-core/src/index.ts              (re-export migrateBundle)
A  packages/text-core/src/bundle/migrate.ts     (NEW — migrateBundle, migrateV02toV03)
A  packages/text-core/src/bundle/migrate.test.ts (NEW — 9 cases)
```

### Test Status

- **Tests added:** 9 (all in migrate.test.ts)
- **Tests passing:** 414/414 (entire text-core suite)
- **Coverage:** all 4 acceptance cases for T-03 + mutation-safety + 4 non-object guards

### Commits

```
(no commits yet — Wave 1 work staged for batch commit at end of session per
 spec convention; commits land at user discretion)
```

### Key Decisions

- **`meta.sourceLanguage` / `meta.targetLanguage` were already optional in the type** (carry-over from a previous edit). T-02 only had to flip `source` and `target`. The acceptance criteria for these meta fields is satisfied without type-file changes; runtime acceptance lands in T-04.
- **Migrate is a pure version-string rewrite for v0.2 → v0.3.** The existing v0.2 shape (always source + target) is already a valid v0.3 bundle. The migrate seam is the value here — future bumps slot into the same `migrateVxxxxxx` pattern.
- **Migrate does not mutate input.** Returned object is a fresh shallow copy via spread. Verified by an explicit test (`does not mutate the input bundle`).

### Notes

- `pnpm test:core` is green at 414/414 because validate.ts is unchanged in Wave 1 — its existing rules (require source + target) still hold. T-04 (Wave 2) is what will start exercising the optional shape end-to-end.

---

## Confessions — Wave 1

### T-01: Bump `BUNDLE_VERSION` to `0.3`

- **Shortcuts**: None.
- **Assumptions**: None — single-line change, mechanically verifiable.
- **Uncertainties**: None.
- **Deviations**: None.

### T-02: Make `source`/`target`/`*Language` fields optional in `types.ts`

- **Shortcuts**: None.
- **Assumptions**: `meta.sourceLanguage?` and `meta.targetLanguage?` were _already_ declared optional in `types.ts` (lines 58, 61 pre-edit). Acceptance criteria for those fields is satisfied at the type layer without a code change here; the runtime acceptance (validate.ts loosening) is intentionally Wave 2 (T-04). If the spec author expected explicit edits here, the criterion is still met by the existing declaration.
- **Uncertainties**: None — `pnpm test:core` confirms no consumers depended on `source` / `target` being non-optional in a way TypeScript would catch yet, because validate.ts still narrows at runtime. Wave 2 is when call-site null-coalesce starts to matter.
- **Deviations**: None vs. plan.md. Plan said to bump v0.2 → v0.3 in the file-header comment — done. Plan said `Version.snapshot.{source,target}` stay required strings — confirmed unchanged.

### T-03: Create `migrate.ts` + `migrate.test.ts`

- **Shortcuts**: None.
- **Assumptions**: v0.2 bundles always carried both source and target (true per the live `validateBundle` rule), so v0.2 → v0.3 needs no field synthesis — only a version-string rewrite. If a malformed "v0.2" bundle ever existed in user storage _without_ both sides, migrate would produce a malformed v0.3 that the new (Wave 2) validate would still reject. That's the desired behavior.
- **Uncertainties**: None of consequence. The shape `Record<string, unknown>` is loose by design — migrate is unknown-in / unknown-out, validate is the type narrowing point.
- **Deviations**: Added two tests beyond plan.md's enumerated cases:
  - `'returns object without version field unchanged'` — guards against a future bump where `data.version === '0.X'` would fail through and accidentally migrate to '0.3'. Defensive but cheap.
  - `'does not mutate the input bundle'` — input is shallow-copied via spread; explicit test catches any future implementation that mutates in place.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS
**Stage 2 (Code Quality)**: PASS
**Verdict**: PASS
**Notes**: See Two-Stage Wave Review section below.
**Fix cycles**: 0

### Stage 1 — Spec Compliance Review (FR-001, FR-002, FR-003)

**Reviewer:** orchestrator (inline; wave is mechanical and small)

| FR     | Acceptance criterion                                                                     | Evidence                                                                                                                                                                                         | Verdict |
| ------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| FR-001 | `types.ts` declares `source?`, `target?`, `meta.sourceLanguage?`, `meta.targetLanguage?` | `types.ts:24` (`source?: DocumentContent`), `:27` (`target?: DocumentContent`); `meta.sourceLanguage?` at `types.ts:62`, `meta.targetLanguage?` at `:65` (already optional pre-Wave 1, retained) | PASS    |
| FR-002 | `constants.ts` exports `BUNDLE_VERSION = '0.3'`                                          | `constants.ts:6`                                                                                                                                                                                 | PASS    |
| FR-003 | `migrate.ts` exports `migrateBundle(raw: unknown): unknown`                              | `migrate.ts:9`                                                                                                                                                                                   | PASS    |
| FR-003 | v0.2 input → v0.3 output                                                                 | `migrate.test.ts:25-28`, `:31-49`                                                                                                                                                                | PASS    |
| FR-003 | v0.3 input → unchanged                                                                   | `migrate.test.ts:51-55`                                                                                                                                                                          | PASS    |
| FR-003 | `migrate.test.ts` covers all three cases above                                           | All 9 cases pass                                                                                                                                                                                 | PASS    |

**Note:** FR-003 also requires "validateBundle calls migrateBundle before validation" — this is **deferred to T-04 (Wave 2)** by design. Plan.md splits the migrate file (Wave 1, T-03) from the validate integration (Wave 2, T-04). Acceptance criterion is wave-bounded correctly.

**No extra/unneeded work.** No code outside the plan's Wave 1 scope was touched.

### Stage 2 — Code Quality Review

**Reviewer:** orchestrator (inline)

| Check                   | Finding                                                                                                                                                                                                      | Verdict |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Confessed shortcuts     | None confessed.                                                                                                                                                                                              | PASS    |
| Confessed assumptions   | T-03 assumes v0.2 always had both sides — true per existing `validateBundle` rule. T-02 assumes pre-existing optionality of `meta.*Language` is intentional — type already declared `?`.                     | PASS    |
| Tests are meaningful    | Each test exercises a distinct branch: (a) v0.2 upgrade, (b) field preservation, (c) v0.3 passthrough, (d-g) non-object guards, (h) missing-version guard, (i) immutability.                                 | PASS    |
| File responsibility     | migrate.ts is 18 LOC, single-purpose. types.ts and constants.ts are mechanically minimal edits. Barrel files (`bundle/index.ts`, `src/index.ts`) re-export `migrateBundle` — symmetry with `validateBundle`. | PASS    |
| Cross-task interactions | T-01 changes the constant; T-02 makes types optional; T-03 adds the migrate seam. None of the three blocks the others. validate.ts is unchanged → existing 414 tests still green.                            | PASS    |
| Type safety             | `migrateBundle(raw: unknown): unknown` is intentionally loose. The narrowing point is `validateBundle` (Wave 2).                                                                                             | PASS    |
| No dead code            | All new exports are reachable from `@papia/text-core` root.                                                                                                                                                  | PASS    |

**Verdict:** Wave 1 is a clean PASS on both stages. No fix cycle required.

---

## Next Wave: Wave 2

### Tasks

| Task | Title                                            | Effort | Dependencies Met?                        |
| ---- | ------------------------------------------------ | ------ | ---------------------------------------- |
| T-04 | Update `validate.ts` + extend `validate.test.ts` | M      | Yes — Wave 1 (T-01, T-02, T-03) complete |

### Files to Modify

```
M  packages/text-core/src/bundle/validate.ts
M  packages/text-core/src/bundle/validate.test.ts
```

### Prerequisites

- `migrateBundle` export from `./migrate` — done (Wave 1).
- `BUNDLE_VERSION = '0.3'` constant — done (Wave 1).
- `source?` / `target?` optional in types — done (Wave 1).

---

## Git State

- **Branch:** `papia-local-mode-auth-bypass`
- **Last commit:** `b507ef8 docs(roadmap): update next actions with new generated date and commit reference`
- **Diff stat:** `5 files changed, 18 insertions(+), 8 deletions(-)` (excludes 2 new untracked files: `migrate.ts`, `migrate.test.ts`)

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/029-adr0012-target-optional/
```

The skill will auto-detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 5
- **Tasks completed:** 3 (T-01, T-02, T-03) of 13 (8 selected this session, 5 deferred)
- **Tasks deferred this session:** T-09, T-10, T-11, T-12, T-13 (Waves 4-5)
- **Elapsed waves:** 1
- **Remaining waves this session:** 2-3 (T-04 in Wave 2; T-05, T-06, T-07, T-08 in Wave 3)
