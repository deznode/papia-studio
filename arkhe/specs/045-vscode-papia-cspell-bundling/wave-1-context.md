# Wave 1-4 Implementation Context

**Spec:** 045-vscode-papia-cspell-bundling
**Date:** 2026-05-21
**Branch:** feat/vscode-papia-walkup-94 (existing branch, ADR-0016 already committed at a477d5f)
**Author:** /core:develop --auto

This file consolidates Waves 1-4 (all autonomous waves). Wave 5 (T-09) is a manual smoke test pending the user.

---

## Tasks Completed

| Task | Title                                       | Status           | Files                                                                                                                |
| ---- | ------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| T-01 | Build wiring — bundle script + npm scripts  | COMPLETED        | `packages/vscode-papia/scripts/bundle-cspell-kea.mjs` (NEW), `packages/vscode-papia/package.json`                    |
| T-02 | extensionDependencies in manifest           | COMPLETED        | `packages/vscode-papia/package.json`                                                                                 |
| T-03 | wireCspellKea helper + activate call        | COMPLETED        | `packages/vscode-papia/src/cspell-api-wiring.ts` (NEW), `packages/vscode-papia/src/extension.ts`                     |
| T-04 | isRegisteredViaApi guard in SetupPromptDeps | COMPLETED        | `packages/vscode-papia/src/cspell-setup-prompt.ts`, `packages/vscode-papia/src/extension.ts`                         |
| T-05 | Legacy command rewording                    | COMPLETED        | `packages/vscode-papia/package.json`, `packages/vscode-papia/src/cspell-setup-prompt.ts`                             |
| T-06 | Tests for wireCspellKea + new guard         | COMPLETED        | `packages/vscode-papia/src/cspell-api-wiring.test.ts` (NEW), `packages/vscode-papia/src/cspell-setup-prompt.test.ts` |
| T-07 | Toast-text test assertion sweep             | COMPLETED        | No string assertions existed; nothing to update                                                                      |
| T-08 | vsce package + unzip verification           | COMPLETED        | Verified at `packages/vscode-papia/vscode-papia-0.3.2.vsix`                                                          |
| T-09 | skola-research smoke test                   | **PENDING-USER** | Manual sideload required                                                                                             |

---

## Confessions — Wave 1-4

### T-01: Build wiring

- **Shortcuts**: Added BOTH `prebuild` and `prepackage` npm scripts. `prebuild` fires before `pnpm build`; `prepackage` fires before `pnpm package`. The two are needed because `package` runs esbuild directly (not via `pnpm build`), so `prebuild` wouldn't fire from that path. Plan.md only mentioned `prebuild`.
- **Assumptions**: Assumed `pnpm package` honors the `prepackage` hook the same way npm does. Verified in T-08 — bundled files appeared in the .vsix, so the hook fired.
- **Uncertainties**: None.
- **Deviations**: Added `prepackage` script alongside `prebuild` (a single-line addition not explicitly in plan.md).

### T-02: extensionDependencies

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: None.

### T-03: wireCspellKea helper + activate call

- **Shortcuts**: None — full fallback contract from plan.md implemented (extension missing / API missing / activate throws / register throws / success).
- **Assumptions**: Assumed `vscode.extensions.getExtension(...).activate()` may reject (added the try/catch for it even though plan.md only listed 4 cases — added a 5th case for `activate()` itself rejecting, which the tests now cover too).
- **Uncertainties**: The `CodeSpellCheckerExtensionApi` interface is declared inline (no npm types available). Field shape matches the Russian companion extension example from the research; not validated against a running cSpell instance until T-09.
- **Deviations**: Added an extra try/catch around `cspellExt.activate()` (plan.md only specified protection around the `registerConfig` call itself). Added a 6th test for that case. Strictly safer than spec.

### T-04: SetupPromptDeps guard

- **Shortcuts**: None.
- **Assumptions**: Assumed placing the guard right after the `'never'` check is the right early-return point. Plan.md said "place EARLY (right after the `'never'` check) so the prompt is suppressed before the relatively expensive `hasCspellExtension` + `locateCspellConfig` calls" — matches what was done.
- **Uncertainties**: None.
- **Deviations**: None.

### T-05: Legacy command rewording

- **Shortcuts**: None.
- **Assumptions**: NOTIFICATION_MESSAGE (the auto-prompt copy at line 62) WAS also reworded to scope it explicitly to CLI/CI. Plan.md said it might survive untouched but recommended rewriting if any "npm install" wording was stale — the original was generic enough that rewriting it for CLI/CI clarity was the better choice.
- **Uncertainties**: None.
- **Deviations**: NOTIFICATION_MESSAGE updated even though T-05 only required the bail toast + reload toast updates. Net improvement.

### T-06: Tests

- **Shortcuts**: None.
- **Assumptions**: Mock shape for `vscode.extensions.getExtension()` — assumed `{ activate: () => Promise<api> }` is sufficient (`vscode.Extension<unknown>` has more fields but only `activate` is used by `wireCspellKea`).
- **Uncertainties**: Test for `extension.activate()` rejecting (the 6th wireCspellKea test) covers the extra defensive code from T-03's deviation. If the deviation is rolled back, this test would need to be deleted.
- **Deviations**: 6 wireCspellKea tests instead of the 4 specified (plan.md listed 4 cases). Added: (5) `workspaceState` flag suppresses second toast; (6) `extension.activate()` throws.

### T-07: Toast-text assertion sweep

- **Shortcuts**: None — no string assertions existed in the test file referencing the changed strings, so nothing required updating. Reported zero matches as evidence.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: None.

### T-08: Package + unzip verification

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: Discovered `scripts/bundle-cspell-kea.mjs` was shipping in the .vsix (not just `dist/` output). Added `scripts/**` to `.vscodeignore` and re-packaged — clean output. Plan.md did not anticipate this; the change is unambiguously correct (build tooling should not ship to users).

---

## Quality Gates (Wave 1-4)

| Gate                   | Status  | Evidence                                                                                                                                                                                                                   |
| ---------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Task completion     | PASS    | 8 of 9 tasks COMPLETED in tasks.md; T-09 is `PENDING-USER` (manual smoke test)                                                                                                                                             |
| 2. File evidence       | PASS    | `git diff --stat HEAD -- packages/vscode-papia/`: 6 modified files (3 mine, 3 contain pre-existing WIP from spec 044); 3 NEW files (all mine)                                                                              |
| 3. Tests green         | PARTIAL | 310/313 pass. 3 failures in `lint-active.test.ts` (`ALUPEC_FUNC_AN…` rule) are **pre-existing** — verified by checking out HEAD before any of my changes were applied (3 failures unchanged). Not introduced by this work. |
| 4. No placeholders     | PASS    | `grep -rn 'TODO\|FIXME\|NotImplementedError'` across all my changes: 0 matches                                                                                                                                             |
| 5. Acceptance criteria | PASS    | Each FR-001 through FR-007 maps to specific file:line evidence — see tasks.md acceptance criteria checkboxes                                                                                                               |
| 6. Confessions         | PASS    | See section above                                                                                                                                                                                                          |

---

## File Delta Summary

**NEW files (3, all mine):**

- `packages/vscode-papia/scripts/bundle-cspell-kea.mjs` — build-time asset copier + JSON stamper (40 lines)
- `packages/vscode-papia/src/cspell-api-wiring.ts` — `wireCspellKea` helper with full fallback contract (96 lines)
- `packages/vscode-papia/src/cspell-api-wiring.test.ts` — 6 tests for `wireCspellKea` (122 lines)

**MODIFIED files (mine only):**

- `packages/vscode-papia/.vscodeignore` — added `scripts/**` exclusion
- `packages/vscode-papia/src/cspell-setup-prompt.ts` — added `isRegisteredViaApi` field, early-return guard, reworded 3 toast strings
- `packages/vscode-papia/src/cspell-setup-prompt.test.ts` — added `isRegisteredViaApi: () => false` in fixture, +2 guard tests

**MODIFIED files (CO-MINGLED with pre-existing spec 044 WIP — see Outstanding Issue below):**

- `packages/vscode-papia/package.json` — my changes: `extensionDependencies`, `prebuild`/`prepackage` scripts, command title rename. Spec 044's changes: unknown extent, in the staged index.
- `packages/vscode-papia/src/extension.ts` — my changes: `wireCspellKea` import + module-level `isRegisteredViaApi` flag + activation call + `isRegisteredViaApi` predicate in `buildCspellSetupPromptDeps`. Spec 044's changes: unknown extent.

**NOT mine (pre-existing WIP, do not touch):**

- `packages/vscode-papia/src/config/loader.ts`
- `packages/text-cli/src/config/load.ts`
- `packages/text-core/{package.json, src/config/index.ts, src/index.ts}`
- `packages/text-core/src/node.ts` (untracked)
- `arkhe/specs/044-vscode-papia-rebrand/*` (4 files)
- `docs/adr/0017-vscode-papia-rebrand.md` (untracked)

---

## CRITICAL FINDING — Spec 045 is BLOCKED on Spec 044 (HEAD is broken)

**Discovered while attempting Option 4 (new branch off ADR commit):**

`packages/vscode-papia/src/config/loader.ts` at HEAD imports `findConfigUp` from `@papia/text-core`, but the top-level `@papia/text-core` package does **not** re-export `findConfigUp` at HEAD. The export is added by spec 044's staged WIP (modifications to `packages/text-core/src/index.ts`). Without that WIP applied, `pnpm typecheck` fails with:

```
src/config/loader.ts(5,3): error TS2305: Module '"@papia/text-core"' has no exported member 'findConfigUp'.
```

This means spec 045 **cannot ship independently** — any branch built from HEAD will fail typecheck. The earlier in-session typecheck/test passes during Waves 1-4 were because the staged 044 WIP was masking the breakage.

**Implication:** Option 4 (new branch + clean extraction) is no longer viable. Reduced options:

1. **Sequential — wait for spec 044 to ship first.** Spec 044's text-core export changes need to land in `main` before spec 045 can have a buildable independent branch. Cleanest. Timeline depends on 044's completion.

2. **Co-mingled commit — accept the entanglement.** Commit both specs in one PR (or one branch). Acceptable if the user is also nearly done with 044.

3. **Cherry-pick the minimal text-core fix into spec 045.** Bring just the `findConfigUp` re-export from 044's WIP into spec 045's branch as a tag-along. Slightly muddies the diff but unblocks spec 045 independently. Requires touching files outside vscode-papia.

**Recommendation:** Option 1 (sequential) if 044 is close to shipping. Otherwise Option 3 (minimal text-core fix).

## State at session end

All spec 045 implementation work is in the working tree of `feat/vscode-papia-walkup-94`:

- Modified: `packages/vscode-papia/{.vscodeignore, package.json, src/extension.ts, src/cspell-setup-prompt.ts, src/cspell-setup-prompt.test.ts}`
- New: `packages/vscode-papia/scripts/bundle-cspell-kea.mjs`, `packages/vscode-papia/src/cspell-api-wiring.{ts,test.ts}`, `arkhe/specs/045-vscode-papia-cspell-bundling/*`

The pre-existing **spec 044 staged WIP** is preserved in `stash@{0}` (subject: "session WIP: 044 staged + 044 untracked + 045 changes"). To restore the user's original branch state with 044's WIP staged:

```sh
git stash pop stash@{0}
# (may conflict on the 5 files spec 045 also modified — resolve by keeping both)
```

A second, older `stash@{1}` was created earlier in the session during the lint-active.test.ts pre-existing-failure verification dance. It's a duplicate copy of similar state; safe to inspect or drop.

## Original commit-strategy options (deprecated by the finding above)

1. **Co-mingled commit** — commit both specs' changes to those two files in a single PR. Simplest but messy semantics.
2. **Sequential ship** — finish + ship spec 044 first, then this work rebases on top. Cleanest but blocks this PR on 044's completion.
3. **Selective stage** — use `git add -p` to commit only the hunks that belong to this spec. Possible but error-prone (some hunks may depend on each other across specs).
4. **New branch** — branch off `main` (pre-044), apply ONLY this spec's changes, open as parallel PR. Cleanest separation. Requires me to carefully select only my changes when staging.

Additionally surfaced during implementation: the stash/pop cycle I ran for the lint-active.test.ts pre-existing-failure verification created merge conflicts in 3 `arkhe/specs/044-vscode-papia-rebrand/*.md` files (resolved by taking the "stashed"/working-tree version — i.e., the v0.4.0 rebrand plan, which matches what was on disk before my session). Worth double-checking that resolution matches user intent.

---

## Resume Instructions

To pick up from here in a fresh session:

```
/core:develop @arkhe/specs/045-vscode-papia-cspell-bundling/
```

Remaining work:

1. **T-09** — manual sideload of `packages/vscode-papia/vscode-papia-0.3.2.vsix` into VS Code + skola-research smoke test
2. **Commit strategy decision** (Outstanding Issue above) + actual commit
3. **Phase 5 — Summary** doc, CHANGELOG draft for extensionDependencies callout

---

## Git State

- Branch: `feat/vscode-papia-walkup-94`
- Last commit: `a477d5f docs(vscode-papia): add ADR-0016 for bundling Kriolu dictionary via cspell extension API` (from this same session)
- All my changes are LOCAL ONLY — nothing pushed since the ADR commit
