# Wave 5 Context — Packaging & distribution

**Spec:** 051-skrebe-editor-embeddable · **Plan:** `plan.md` · **ADR:** ADR-0024
**Wave:** 5 of 5 · **Completed:** 2026-06-06 · **Status:** ✅ COMPLETE (publish deferred by decision)

---

## Feature summary

Final wave of the `@papia/skrebe-editor` extraction: finalize the publishable
package surface (exports, tree-shaking, wordlist delivery), write consumer docs,
stage the release, and clear the W4 orphan-cleanup carry-forward (delete the host
hooks the controller swap made dead, porting their tests into the package so
coverage moves rather than regresses).

## Architecture (this wave's slice)

W5 is packaging + cleanup — no new runtime behavior. The package was already
feature-complete after W3; W4 wired the host to it. W5:

- **Confirms** the two-entry tsup graph (`.` + `/ai`) that keeps `@papia/llm-core`
  out of the root import graph (NFR-1).
- **Documents** the controlled-mode public API (3 runnable examples).
- **Stages** the v0.1.0 release (CHANGELOG promoted; dry-run pack verified) but
  **defers the actual npm publish** — see the publish blocker below.
- **Removes** ~940 lines of now-dead host hook code, re-pointing 5 type-only
  imports at the package's canonical type exports.

## Completed tasks

| Task  | Title                                     | Effort | Evidence                                                                                                                                                                                                                                                                                                                              |
| ----- | ----------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-20  | Finalize tsup output/exports/sideEffects  | M      | Build exit 0; **NFR-1 verified**: `grep @papia/llm-core dist/index.js` → none, present only in `dist/adapters/ai.js`; all 3 ESM exports (`.`, `/ai`, `/styles.css`) resolve via `import.meta.resolve`; peerDeps match actual imports (no stray `@uiw/react-codemirror`); `sideEffects: ["**/*.css"]`; d.ts emitted                    |
| T-21  | Wordlist delivery (eager v0.1)            | S      | text-core eagerly imports `alupec-wordlist.json` (`import … with { type: "json" }`); package consumes it via `createLinter` + `ALL_ALUPEC_RULES` (`useAnnotations.ts:131`) — identical path to skrebe-web, no regression. Delivered transitively + deduped (text-core is `external`). v0.2 lazy `import()` noted in plan + README     |
| T-22  | README + examples                         | M      | `README.md` rewritten: install/peerDeps, 3 entry points, styling, **3 runnable examples** (lint-only / controlled+AI / FS-host with imperative ref), feature-flag table, wordlist + v0.2 roadmap. Examples **typechecked** against the real d.ts (throwaway `__readme_check.tsx`, tsc exit 0, then removed)                           |
| T-23  | Release ceremony (`skrebe-editor-v0.1.0`) | S      | CHANGELOG `[Unreleased]` → `[0.1.0] - 2026-06-06` (full v0.1 surface) + fresh `[Unreleased]`; `npm pack --dry-run` clean (12 files, 186 kB tarball); RELEASING.md "What ships" row added marking the deferred track. **Tag NOT pushed, npm NOT published** — gated on the publish-deps decision below                                 |
| W5-CF | Orphan hook cleanup (W4 carry-forward)    | M      | Deleted 7 host files (`useAnnotations`(+test)/`useSegments`/`useTMIngestion`/`useReviewLog`(+test)/`useVersionHistory`, ~940 lines); ported `useAnnotations.test.ts` + `useReviewLog.test.ts` into the package (50→63 tests); re-pointed 5 type-only imports (`FilterValue`/`ReviewLogStats`/`DiffSegment`) to `@papia/skrebe-editor` |

## Quality gates (fresh evidence)

| Gate                  | Result | Evidence                                                                                                                                                                                                             |
| --------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Task completion     | ✅     | tasks.md: T-20..T-23 `COMPLETED`                                                                                                                                                                                     |
| 2 File evidence       | ✅     | `git diff --stat`: 16 files, **+335 / −969**; 7 host hooks deleted, 2 tests ported, 5 imports re-pointed, README/CHANGELOG                                                                                           |
| 3 Tests green         | ✅     | **test:web 1377 ✓** (was 1390; −13 = the two test files moved to the package), **test:core 936 ✓**, **package 63 ✓** (was 50; +13 ported); skrebe-web `tsc --noEmit` ✓; both packages `eslint` ✓; `build:web` exit 0 |
| 4 No placeholders     | ✅     | grep TODO/FIXME on W5-touched docs/config: none                                                                                                                                                                      |
| 5 Acceptance criteria | ✅     | NFR-1 (build graph), Q5/NFR-2 (eager wordlist), FR-009 (self-contained CSS), 3 examples, dry-run clean — all met                                                                                                     |
| 6 Confessions         | ✅     | below                                                                                                                                                                                                                |

**Coverage parity:** the −13 web tests are not lost — `useAnnotations.test.ts`
and `useReviewLog.test.ts` were copied verbatim into the package (the package
hooks are signature-identical to the deleted host ones), so total coverage is
conserved and now lives next to the code it tests.

---

## Publish blocker (decision recorded)

`@papia/skrebe-editor` declares `@papia/text-core` + `@papia/llm-core` as
**external** `workspace:*` `dependencies` (a deliberate NFR-1/dedup choice — see
`tsup.config.ts` comment). Both are `private: true` and absent from npm, so a
real `pnpm publish` would emit a package whose deps don't resolve for external
installers. `text-cli` sidesteps this by **bundling** `@papia/*` (`noExternal`),
which skrebe-editor intentionally does not (it would lose wordlist dedup and
break the literal `@papia/llm-core` NFR-1 grep invariant).

**User decision (this session): "Keep internal / defer publish."** v0.1 is
treated as workspace-consumable only (skrebe-web already uses it). T-23 done as
prep — CHANGELOG staged, dry-run clean, tag command documented but not pushed.
The standalone npm track (bundle-`@papia/*` **vs** publish text-core+llm-core
first) is parked for a follow-up. Recorded in RELEASING.md.

---

## Confessions — Wave 5

### T-20: Finalize exports/sideEffects

- **Shortcuts**: None — the W1 scaffold already had the correct exports map and
  `sideEffects`; W5 was verification (NFR-1 grep, ESM resolution, peerDep/import
  reconciliation) rather than new config.
- **Assumptions**: The package is **ESM-only** (no CJS `require`). The tasks.md
  T-20 verification command `node -e "require('@papia/skrebe-editor')"` is wrong
  for an ESM-only package (`ERR_PACKAGE_PATH_NOT_EXPORTED`); used
  `import.meta.resolve` instead, which is the correct check. ESM-only is right for
  React 19 / Next App Router consumers.
- **Uncertainties**: None.
- **Deviations**: None.

### T-21: Wordlist delivery

- **Shortcuts**: Verification-only task (no code). The wordlist is **not** in
  skrebe-editor's own dist — it resolves transitively from the `external`
  `@papia/text-core` dep. That IS the eager v0.1 model (deduped, not re-bundled);
  "build output includes the wordlist via text-core" is satisfied transitively.
- **Assumptions/Uncertainties/Deviations**: None.

### T-22: README + examples

- **Shortcuts**: None. Examples were typechecked against the real `.d.ts` via a
  throwaway file (tsc exit 0) before removal — they compile, but were **not** run
  in a live React app (the `/api/*` fetch routes in the controlled example are
  illustrative).
- **Assumptions**: The FS-host example documents `<SkrebeEditor>` + the imperative
  ref as the supported external-embedder pattern; a note clarifies that skrebe-web
  itself consumes `useSkrebeController` directly (W4 decision) for chrome reuse.
- **Uncertainties/Deviations**: None.

### T-23: Release ceremony

- **Shortcuts**: Did **not** scaffold a `release-skrebe-editor.yml` workflow or add
  the package to `scripts/release-audit.sh` — scaffolding a publish track for a
  package that can't yet resolve its deps on npm would be premature and would risk
  shipping a broken tarball. Deferred with the publish decision.
- **Assumptions**: CHANGELOG date `2026-06-06` reflects the staging date; if the
  publish is deferred indefinitely the date may need a bump at actual release.
- **Uncertainties**: None — `npm pack --dry-run` confirms tarball contents; the
  only open item is the deps-resolution strategy (user-owned).
- **Deviations**: Tag not created/pushed; npm not published (per decision +
  task's explicit "stop before publish without go-ahead").

### W5-CF: Orphan hook cleanup

- **Shortcuts**: None. Ported both host tests before deleting; verified all 5
  re-pointed types byte-identical; ran the full web+core+package suites + tsc +
  lint + build:web.
- **Assumptions**: The 5 re-pointed imports are all `import type` (type-only), so
  re-pointing them to `@papia/skrebe-editor` adds no runtime dependency edge from
  those host components to the package beyond the type graph — confirmed by grep.
- **Uncertainties**: None — independent critic traced all three risk areas
  (type identity, behavioral superset, residual importers) and returned Clean.
- **Deviations**: None.

---

## Wave Review Result

**Mode:** independent critic subagent (Critic-Actor) focused on the
behavior-affecting slice (orphan deletion + import re-pointing). Packaging/docs
(T-20/21/22/23) are verification-and-config and were gate-checked directly.

**Verdict: CLEAN — no findings ≥ 80 confidence.** The reviewer confirmed:

1. `FilterValue` / `ReviewLogStats` / `DiffSegment` are byte-identical between the
   deleted host hooks and the package's canonical `lib/types.ts` (no
   widening/narrowing).
2. Each deleted host hook is a true subset of its package equivalent:
   `useSegments`/`useVersionHistory` differ only by the intentional functional-
   updater `onBundleChange` signature (composes with the FR-002 `latestRef`
   accumulator; `restoreVersion`'s `didRestore` flag is logically equivalent to
   the host's return-value check); `useTMIngestion`'s service injection is strictly
   additive (no-op guards when absent), and skrebe-web passes the concrete
   `TranslationMemoryService` which satisfies `TMServiceLike`.
3. Zero live importers of any deleted hook remain (the four `page.tsx` hits are
   migration-comment prose; no barrel/alias re-export).

Non-blocking note: future alternative `TMServiceLike` adapters should check the
downstream store's `sourceLanguage`/`targetLanguage` constraints — inert here
because the host passes the concrete service (tsc-verified).

---

## Git state

- **Branch:** `feat/051-skrebe-editor-embeddable`
- **Last commit:** `3f89a96` (W1–W4). **W5 changes are uncommitted** (per repo
  convention — commit only on explicit request).
- **W5 diff:** 16 files, **+335 / −969**. Docs/config: `RELEASING.md`,
  `packages/skrebe-editor/{README.md,CHANGELOG.md}`, spec `tasks.md`. Host
  cleanup: 7 deleted hooks under `packages/skrebe-web/src/hooks/`, 5 re-pointed
  imports under `packages/skrebe-web/src/components/`. Ported: 2 new untracked
  tests under `packages/skrebe-editor/src/hooks/`.

### Staged release tag (NOT pushed)

```sh
# When the publish-deps strategy is resolved:
git tag skrebe-editor-v0.1.0
git push origin skrebe-editor-v0.1.0
```

---

## Spec status — ALL WAVES COMPLETE

| Wave                           | Status                                                       |
| ------------------------------ | ------------------------------------------------------------ |
| W1 — Seams & scaffold          | ✅ COMPLETED (committed `d4d99af`)                           |
| W2 — Move tree + cut couplings | ✅ COMPLETED (committed `347d382`)                           |
| W3 — Controller extraction     | ✅ COMPLETED (committed `3f89a96`)                           |
| W4 — Re-integrate skrebe-web   | ✅ COMPLETED (committed `3f89a96`)                           |
| W5 — Packaging & distribution  | ✅ COMPLETED (uncommitted; npm publish deferred by decision) |

**Residual (non-blocking, tracked):**

- Live IDB+FS browser smoke (FS picker can't run headless) — manual pre-release check (from W4).
- npm publish track — parked on the bundle-vs-publish-deps decision (T-23).

## Resume

```
/core:develop @arkhe/specs/051-skrebe-editor-embeddable/
```
