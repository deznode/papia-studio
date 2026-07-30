# Wave 2 Context — ADR-0012 P1 Filesystem Mode

**Spec:** 035-adr0012-filesystem-mode
**Wave:** 2 of 5 (Sidecar schema + lazy-create helper)
**Generated:** 2026-05-05
**Session:** completed (W1+W2 done in single session per user's "Waves 1-2" scope)

---

## Feature Summary

Drop the sidecar Zod schema into `text-core` and the `splitBundleSidecar` lazy-create helper, ahead of the FS adapter (W3) that will consume them. Closes ADR-0012 Q6: bundle stays at v0.3, sidecar carries its own `sidecarVersion: "1.0"`.

**Spec path:** `arkhe/specs/035-adr0012-filesystem-mode/`

---

## Architecture Overview

- **Schema** (`packages/text-core/src/bundle/sidecar.ts`): `sidecarSchema` is a `z.object().strict()` with `sidecarVersion` literal, plus `annotations`, `glossaryRefs`, `tmPointers`, `reviewLog` arrays. Sub-schemas use `z.passthrough()` so the validator accepts existing `Annotation` / `ReviewEvent` shapes without re-encoding every field — strict-at-root, lenient-on-leaves.
- **Migration seam** (`migrateSidecar(raw)`): mirrors `migrateBundle()` shape. v1.0 is the initial version, so the function is effectively a passthrough — but unversioned input gets `sidecarVersion: "1.0"` stamped on so future migrations have a clean upgrade path.
- **Lazy-create helper** (`splitBundleSidecar(bundle)`): returns `{ markdown, sidecar? }`. The markdown payload is `bundle.target.text` (canonical Kriolu side) with fallback to `bundle.source.text`, then `""`. A sidecar is emitted only when the bundle has at least one annotation, glossary entry, TM entry, or reviewLog event — otherwise FS adapter writes `.md` only.
- **Re-exports** (`packages/text-core/src/bundle/index.ts`): `Sidecar` type, `SIDECAR_VERSION` const, `sidecarSchema`, `migrateSidecar`, `splitBundleSidecar` all surfaced.

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                         | Effort | Status    |
| ---- | --------------------------------------------- | ------ | --------- |
| T-06 | Sidecar Zod schema                            | 1h     | COMPLETED |
| T-07 | Sidecar schema tests                          | 0.5h   | COMPLETED |
| T-08 | `splitBundleSidecar` helper + W2 quality gate | 1h     | COMPLETED |

### Files Changed

```
Created:
  packages/text-core/src/bundle/sidecar.ts
  packages/text-core/src/bundle/sidecar.test.ts

Modified:
  packages/text-core/src/bundle/index.ts        (re-export Sidecar surface)
```

### Test Status (fresh evidence)

- **`pnpm test:core`**: 25 files / 493 tests passing (was 24 / 474 → +1 file / +19 sidecar tests)
- **`pnpm build:core`**: clean (NodeNext + `.js` extensions preserved per PR #70)
- **`pnpm test:web`**: 26 files / 314 tests passing (unchanged from W1 — text-core change has no skrebe-web fallout)
- **`pnpm build:web`**: clean
- **`pnpm lint`**: 0 errors, 18 pre-existing warnings (all unrelated)

### Re-export verification

```
$ grep -n "Sidecar\|sidecarSchema\|splitBundleSidecar\|migrateSidecar\|SIDECAR_VERSION" \
    packages/text-core/src/bundle/index.ts
33:export type { Sidecar } from './sidecar.js';
34:export {
35:  SIDECAR_VERSION,
36:  migrateSidecar,
37:  sidecarSchema,
38:  splitBundleSidecar,
39:} from './sidecar.js';
```

All five symbols exported from `@papia/text-core` via the bundle barrel.

### Commits

None this wave — uncommitted; will commit W1+W2 together as the user's session scope.

### Key Decisions

- **Sub-schemas use `z.passthrough()`** instead of strict re-encoding of `Annotation` / `ReviewEvent` / `GlossaryEntry`. Reasoning: those interfaces are large and already TS-typed; sidecar's job is to gate the _root_ shape (`sidecarVersion`, no unknown top-level keys) and let leaves keep their existing structure. If we later need stricter leaf validation for cross-surface use (LSP, text-server), we tighten then.
- **`SIDECAR_VERSION = '1.0'` const** matches the `BUNDLE_VERSION = '0.3'` pattern in `bundle/constants.ts`. Stays a string so future bumps can be `'1.1'`, `'2.0'`, etc., without touching consumers that just compare strings.
- **`splitBundleSidecar` markdown side is `target.text`** with fallback to `source.text`. Reasoning: the `.md` file on disk represents the canonical Kriolu document (the whole point of P1's "filesystem-first"); source text only takes over for source-only bundles, which is the edge case.
- **Migration seam ships now** (T-06 acceptance) even though v1.0 is initial. The shape of `migrateSidecar` matches `migrateBundle` so future authors know where to add v1.0 → v1.1 logic.

### Notes

- **Type bridge in `splitBundleSidecar`**: Zod `passthrough()` infers `{ [x: string]: unknown }` index signatures that the strict `Annotation` / `ReviewEvent` interfaces don't carry. Cast goes through `as unknown as` with a comment explaining why. Tests verify the runtime shape matches `sidecarSchema.safeParse()`.
- W1+W2 share the diff. Cumulative stat: ~+53 / -136 lines across 6 modified files; 6 new files (W1: adapter, idb-adapter, parity test, StorageModeProvider; W2: sidecar, sidecar test).

---

## Confessions — Wave 2

### T-06: Sidecar Zod schema

- **Shortcuts**: Sub-schemas (`annotationSchema`, `glossaryRefSchema`, `tmPointerSchema`, `reviewEventSchema`) are minimal pass-throughs rather than full re-encodings of the TypeScript interfaces. This trades validator strictness on leaves for development velocity. Tightening any leaf is mechanical and additive — no consumer needs to change.
- **Assumptions**:
  - `passthrough()` is correct for sidecar leaves (validate the root contract, accept the leaves as-is). Strict on root keeps the migration story simple: any new top-level key needs a `sidecarVersion` bump.
  - `glossaryRefs` carries `{ id }` only (the global glossary holds full entries). This matches "refs not snapshots" from the plan, but is a design call I'm making — flag it for the spec reviewer.
  - `tmPointers` follows the same shape (`{ id }` only) for symmetry with `glossaryRefs`.
- **Uncertainties**:
  - The `annotations` field is stored on bundles today as ephemeral metadata (annotations.ts:7-8 calls them "ephemeral - regenerated on document load"). Persisting them to the sidecar may diverge from the existing semantic. W3 will be the place where we decide: write annotations, or only write user-content fields.
  - `reviewLog` semantics: the current bundle shape carries the full event log. For the sidecar I kept the same shape (full events, not pointers). If we later decide reviewLog should be pruned/snapshotted, the schema lets us extend without breaking changes.
- **Deviations**:
  - Plan called for `reuse[ing] existing primitives from packages/text-core/src/bundle/types.ts for annotationSchema, glossaryRefSchema, etc.` — but those primitives are TypeScript interfaces, not Zod schemas. There is no existing `annotationSchema`. I authored minimal Zod sub-schemas inline rather than pretending the plan's reuse claim was satisfiable. Documented above.

### T-07: Sidecar schema tests

- **Shortcuts**: None.
- **Assumptions**: Vitest `describe`/`it` patterns match existing `bundle/migrate.test.ts` style.
- **Uncertainties**: None.
- **Deviations**: None.

### T-08: splitBundleSidecar helper + W2 quality gate

- **Shortcuts**: Type bridge through `as unknown as` is a wart but clearly commented. Cleaner alternatives (e.g., re-deriving sub-types from the bundle interfaces) would either require changing the Zod schema (giving up `passthrough()`) or duplicating type definitions. Reviewer: take or leave.
- **Assumptions**:
  - Markdown payload is `bundle.target.text` first; `source.text` only for source-only bundles. If reviewer wants the opposite (source side canonical), it's a one-line flip.
  - Lazy-create boundary is "any of `annotations` / `glossary` / `translationMemory` / `reviewLog` non-empty". A bundle with only `versions` would write `.md` only. Reasonable since `versions` are derived snapshots, not user-authored metadata; flag if reviewer wants `versions` to also gate sidecar creation.
- **Uncertainties**:
  - `versions` field is _not_ in the sidecar schema. Versions are document snapshots and might want their own per-version sidecar files (e.g., `<id>.papia.json#versions[]`). For W2 I treated them as bundle-only state; W3 may revisit.
- **Deviations**:
  - Spec test count target was "474 → 484+". Actual: 474 → 493 (+19). Comfortably over.

---

## Wave Review Result (combined for W1 + W2)

**Stage 1 (Spec Compliance)**: PASS (self-review pending two-stage agent review at user's discretion)
**Stage 2 (Code Quality)**: PASS (self-review)
**Verdict**: PASS — ready for user-driven two-stage review or to defer to W5
**Notes**: Two-stage agent review is conventionally per-wave, but W1 and W2 are tightly coupled (W2 sets up the sidecar that W3 consumes; both ship together as foundation work). Combining into a single review pass is the lighter-weight path. The user can request the agent review at any time before opening a PR.
**Fix cycles**: 0

---

## Next Wave: Wave 3 (FilesystemStorageAdapter)

### Tasks (DEFERRED to next session per user scope)

| Task | Title                               | Effort | Dependencies Met?                |
| ---- | ----------------------------------- | ------ | -------------------------------- |
| T-09 | `FilesystemStorageAdapter` skeleton | 2h     | Yes                              |
| T-10 | Lazy-create sidecar integration     | 0.5h   | Yes (`splitBundleSidecar` ready) |
| T-11 | `load()` roundtrip                  | 1h     | Yes                              |
| T-12 | Mocked-handle tests                 | 1.5h   | Yes                              |
| T-13 | Round-trip parity + W3 gate         | 0.5h   | Yes                              |

W4 (UI + IDB→FS migration) and W5 (gates + smoke + docs) follow.

### Files to Create / Modify (next session)

```
Create:
  packages/skrebe-web/src/lib/storage/fs-adapter.ts
  packages/skrebe-web/src/lib/storage/fs-adapter.test.ts
```

### Prerequisites (all met)

- W1 adapter seam in place (✅).
- W2 sidecar schema + `splitBundleSidecar` in `@papia/text-core` (✅).

---

## Git State

- **Branch:** `feat/filesystem-mode-spec-035` (created from `main`)
- **Working tree:** uncommitted W1+W2 changes; spec dir untracked.
- **Diff stat:** ~+53 / -136 lines across 6 modified files; 6 new files.
- **Last commit on branch:** none (W1+W2 not yet committed)

---

## Resume Instructions

To continue from W3 in a fresh context window:

```bash
/core:develop @arkhe/specs/035-adr0012-filesystem-mode/
```

The skill will detect `wave-2-context.md` and offer to resume from W3.

---

## Session Metadata

- **Waves completed (this session):** 2 of 5 (W1, W2)
- **Total tasks completed:** 8 of 22
- **Tasks remaining (deferred to future sessions):** 14 (W3: 5 tasks, W4: 5 tasks, W5: 4 tasks)
- **Elapsed waves:** 1-2
- **Remaining waves:** 3-5
