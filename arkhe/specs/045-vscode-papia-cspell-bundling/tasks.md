# vscode-papia cSpell Dictionary Bundling — Task Breakdown

**Spec:** 045-vscode-papia-cspell-bundling
**Created:** 2026-05-21
**Plan:** [plan.md](./plan.md)
**Total tasks:** 9 across 5 waves
**Estimated effort:** ~7-10h

---

## Summary

| Wave | Tasks            | Focus                                         | Total effort |
| ---- | ---------------- | --------------------------------------------- | ------------ |
| W1   | T-01             | Build wiring (bundle script + npm scripts)    | M (2-4h)     |
| W2   | T-02, T-03       | Manifest + activation wireCspellKea           | M+M (4-6h)   |
| W3   | T-04, T-05       | Setup-prompt guard + legacy command rewording | S+S (2-3h)   |
| W4   | T-06, T-07, T-08 | Tests + packaging verification                | M+S+S (3-5h) |
| W5   | T-09             | Manual validation in skola-research           | S (1h)       |

---

## Dependency Diagram

```mermaid
graph TD
    subgraph W1[Wave 1 - Build wiring]
        T01[T-01: Bundle script + npm scripts]
    end

    subgraph W2[Wave 2 - Manifest + activation]
        T02[T-02: extensionDependencies in manifest]
        T03[T-03: wireCspellKea helper + activate call]
    end

    subgraph W3[Wave 3 - Setup prompt updates]
        T04[T-04: isRegisteredViaApi guard]
        T05[T-05: Legacy command rewording]
    end

    subgraph W4[Wave 4 - Tests + packaging]
        T06[T-06: Tests for wireCspellKea + new guard]
        T07[T-07: Tests for new toast text]
        T08[T-08: vsce package + unzip verification]
    end

    subgraph W5[Wave 5 - Manual validation]
        T09[T-09: skola-research smoke test]
    end

    T01 --> T03
    T01 --> T08
    T02 --> T08
    T03 --> T04
    T03 --> T06
    T04 --> T06
    T05 --> T07
    T06 --> T08
    T07 --> T08
    T08 --> T09
```

---

## T-01: Build wiring — bundle-cspell-kea.mjs + npm scripts

**Status**: COMPLETED
**Type**: feature
**Priority**: P0
**Effort**: M (2-4h)
**Dependencies**: none
**Wave**: 1
**Files**: `packages/vscode-papia/scripts/bundle-cspell-kea.mjs` (NEW), `packages/vscode-papia/package.json` (scripts section)
**Source**: FR-002, FR-005

### Description

Create a Node ESM script that runs before esbuild, copies `kea.txt` from the sibling cspell-kea package into `dist/`, and writes a slim version-stamped `cspell-ext.json` alongside it. Wire it as a `prebuild` npm script and prepend it to the `watch` script.

### Acceptance Criteria

- [ ] `packages/vscode-papia/scripts/bundle-cspell-kea.mjs` exists, is plain ESM, no devDeps required beyond `node:fs/promises`
- [ ] Script reads `packages/cspell-kea/package.json` and extracts `version` field
- [ ] Script copies `packages/cspell-kea/kea.txt` → `packages/vscode-papia/dist/kea.txt` byte-for-byte
- [ ] Script writes `packages/vscode-papia/dist/cspell-ext.json` with structure:
  ```json
  {
    "id": "papia-cspell-kea-bundled",
    "name": "@papia/cspell-kea",
    "description": "Cape Verdean Kriolu (cspell-kea v<version>, bundled with vscode-papia)",
    "version": "0.2",
    "dictionaryDefinitions": [
      { "name": "kea", "path": "./kea.txt", "addWords": true }
    ],
    "dictionaries": []
  }
  ```
- [ ] `packages/vscode-papia/package.json` adds `"prebuild": "node scripts/bundle-cspell-kea.mjs"` to scripts
- [ ] `packages/vscode-papia/package.json` `watch` script becomes `"watch": "pnpm prebuild && node esbuild.config.mjs --watch"`
- [ ] Script handles `dist/` not existing yet (mkdir recursive)

### Technical Notes

- Use `import.meta.dirname` to resolve relative paths reliably regardless of cwd.
- Pretty-print the JSON (2-space indent) so diffs are readable if someone inspects.
- Do NOT delete `dist/` first — esbuild's clean step (or lack thereof) is not our concern.

### Verification

```bash
pnpm -C packages/vscode-papia build && ls -la packages/vscode-papia/dist/kea.txt packages/vscode-papia/dist/cspell-ext.json && grep -F "cspell-kea v" packages/vscode-papia/dist/cspell-ext.json
```

**Expected:** both files exist with non-zero size; grep finds the version stamp.

---

## T-02: Add extensionDependencies to manifest

**Status**: COMPLETED
**Type**: feature
**Priority**: P0
**Effort**: S (1h)
**Dependencies**: none
**Wave**: 2
**Files**: `packages/vscode-papia/package.json`
**Source**: FR-001

### Description

Add `"extensionDependencies": ["streetsidesoftware.code-spell-checker"]` to the top-level extension manifest. VS Code will auto-install cSpell on extension install/update.

### Acceptance Criteria

- [ ] `packages/vscode-papia/package.json` contains `"extensionDependencies": ["streetsidesoftware.code-spell-checker"]` at top level (e.g., near `engines` block)
- [ ] `pnpm -C packages/vscode-papia typecheck` and `pnpm -C packages/vscode-papia lint` pass
- [ ] No other manifest fields modified

### Technical Notes

- Per VS Code docs, `extensionDependencies` triggers auto-install on first activation AND on extension update for users who don't already have the listed extension.
- This is the behavior change called out in ADR Consequences §Negative — capture in CHANGELOG when shipping.

### Verification

```bash
node -e "const p=require('./packages/vscode-papia/package.json'); console.log(JSON.stringify(p.extensionDependencies))"
```

**Expected:** `["streetsidesoftware.code-spell-checker"]`

---

## T-03: wireCspellKea helper + activate call

**Status**: COMPLETED
**Type**: feature
**Priority**: P0
**Effort**: M (3h)
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/vscode-papia/src/cspell-api-wiring.ts` (NEW), `packages/vscode-papia/src/extension.ts` (activate + deps wiring)
**Source**: FR-003, FR-004, FR-005

### Description

Extract `wireCspellKea(context, log)` into its own module for testability. Call it early in `activate()`. Implement the full fallback contract from plan.md §"Required Fallback Contract". Store the success result in a module-level `let` so `buildCspellSetupPromptDeps()` can read it through the new `isRegisteredViaApi` predicate (T-04 will consume it).

### Acceptance Criteria

- [ ] `packages/vscode-papia/src/cspell-api-wiring.ts` exports `wireCspellKea(context, log)` returning `Promise<boolean>`
- [ ] Handles 4 cases per plan.md fallback contract: extension missing (log, no toast, false) / API missing (log + one-time toast + false) / register throws (log + one-time toast + false) / success (log + true)
- [ ] One-time toast uses `workspaceState` key `'alupec.cspellApiFallbackToastShown'` — distinct from the `isRegisteredViaApi` flag (which is session-scoped per FR-006)
- [ ] `extension.ts` `activate()` calls `wireCspellKea` and stores the result in `let isRegisteredViaApi = false` at module scope
- [ ] Path resolved via `context.asAbsolutePath('dist/cspell-ext.json')` — works in both packaged + dev (`--extensionDevelopmentPath`) modes
- [ ] `wireCspellKea` does NOT throw under any condition

### Technical Notes

- Place the `wireCspellKea` call after `outputChannel` is created but before `maybeShowSetupPrompt` — the prompt needs to know the registration result.
- The CodeSpellCheckerExtension type is not on npm — declare a minimal local interface inline:
  ```ts
  interface CodeSpellCheckerExtension {
    registerConfig?: (path: string) => Promise<void> | void;
  }
  ```
- Use the existing `describeError` from `utils/describe-error.js` for the catch branch.

### Verification

```bash
pnpm -C packages/vscode-papia typecheck && pnpm -C packages/vscode-papia lint
```

**Expected:** both pass with no new errors.

---

## T-04: Extend SetupPromptDeps with isRegisteredViaApi guard

**Status**: COMPLETED
**Type**: feature
**Priority**: P0
**Effort**: S (1-2h)
**Dependencies**: T-03
**Wave**: 3
**Files**: `packages/vscode-papia/src/cspell-setup-prompt.ts` (interface + maybeShowSetupPrompt), `packages/vscode-papia/src/extension.ts` (deps wiring)
**Source**: FR-006

### Description

Add `isRegisteredViaApi: () => boolean` to `SetupPromptDeps`. Extend `maybeShowSetupPrompt` to early-return when it returns true (before the existing `hasCspellExtension` + `locateCspellConfig` checks fire). Wire it in `buildCspellSetupPromptDeps` to read from the module-level flag set by T-03.

### Acceptance Criteria

- [ ] `SetupPromptDeps` interface (lines 9-41) adds `isRegisteredViaApi: () => boolean`
- [ ] `maybeShowSetupPrompt` early-returns immediately after the `getSetting() === 'never'` check, when `deps.isRegisteredViaApi()` returns true
- [ ] `buildCspellSetupPromptDeps` in `extension.ts` (line 623) adds the predicate reading from the module-level `isRegisteredViaApi` boolean from T-03
- [ ] `runSetup` (line 113) is NOT modified — it's still allowed to run when the user explicitly invokes the legacy command, regardless of API registration state

### Technical Notes

- The predicate is called as a function (not a boolean field) intentionally — preserves the dep-injection pattern used by every other field in `SetupPromptDeps`, and lets tests inject `() => true` / `() => false` cleanly.
- Place the guard EARLY (right after the `'never'` check) so the prompt is suppressed before the relatively expensive `hasCspellExtension` + `locateCspellConfig` calls.

### Verification

```bash
pnpm -C packages/vscode-papia typecheck
```

**Expected:** passes.

---

## T-05: Reword legacy "Set Up cSpell Integration" command

**Status**: COMPLETED
**Type**: refactor
**Priority**: P1
**Effort**: S (1h)
**Dependencies**: none
**Wave**: 3
**Files**: `packages/vscode-papia/package.json` (commands), `packages/vscode-papia/src/cspell-setup-prompt.ts` (toast text in runSetup)
**Source**: FR-007

### Description

Rewrite the legacy command's title and its toast strings to scope it explicitly to CLI/CI usage. Remove the misleading `npm i -g @papia/cspell-kea` advice from the no-`package.json` bail message — replace with text that explains the editor dictionary is already active.

### Acceptance Criteria

- [ ] `package.json` `contributes.commands` entry for `alupec.setupCspell` (lines 78-81) title changes from `"ALUPEC: Set Up cSpell Integration"` → `"ALUPEC: Set Up cSpell for CLI/CI"`
- [ ] `cspell-setup-prompt.ts:122-124` (no-`package.json` bail toast) replaced with:
  > `ALUPEC: This workspace has no package.json. The Kriolu dictionary is already active in your editor via vscode-papia — this setup command is only needed if you also run cspell from the command line or CI.`
- [ ] `cspell-setup-prompt.ts:150-152` (reload prompt after patch) text updated to reference CLI/CI scope, e.g.:
  > `cspell-kea wired into .cspell.json for CLI/CI. Reload window for cSpell to pick up the dictionary?`
- [ ] No other behavior changes — the install flow itself stays intact

### Technical Notes

- The NOTIFICATION_MESSAGE at line 53 (the auto-prompt one shown by `maybeShowSetupPrompt`) does NOT need rewording — that prompt only fires now when `isRegisteredViaApi` is false AND the import isn't already in `.cspell.json`, which is a sane "we couldn't auto-wire and you don't have manual wiring" state. But review its text for any "npm install" wording that's now stale.
- If the NOTIFICATION_MESSAGE survives untouched, document why in a code comment.

### Verification

```bash
grep -F "npm i -g" packages/vscode-papia/src/cspell-setup-prompt.ts packages/vscode-papia/package.json || echo "PASS: npm i -g removed"
```

**Expected:** `PASS: npm i -g removed`

---

## T-06: Unit tests for wireCspellKea + isRegisteredViaApi guard

**Status**: COMPLETED
**Type**: test
**Priority**: P0
**Effort**: M (2-3h)
**Dependencies**: T-03, T-04
**Wave**: 4
**Files**: `packages/vscode-papia/src/cspell-api-wiring.test.ts` (NEW), `packages/vscode-papia/src/cspell-setup-prompt.test.ts` (additions)
**Source**: FR-003, FR-004, FR-006

### Description

Test `wireCspellKea` against mock VS Code API for all 4 fallback cases. Add 2 new test cases to `cspell-setup-prompt.test.ts` covering the `isRegisteredViaApi` early-return path.

### Acceptance Criteria

- [ ] `cspell-api-wiring.test.ts` — 4 tests:
  - cSpell extension missing → returns false, log message only, no toast
  - API present but `registerConfig` is undefined → returns false, log + one-time toast
  - `registerConfig` throws → returns false, log + one-time toast
  - Success → returns true, log success message
- [ ] `cspell-setup-prompt.test.ts` — 2 new tests in the "pre-flight bails" describe block:
  - bails when `isRegisteredViaApi: () => true` (skips other guards)
  - falls through to normal flow when `isRegisteredViaApi: () => false`
- [ ] Existing test for "bails install-step…with informational toast when no package.json" (line 178) — update expected toast text per T-05
- [ ] All existing tests still pass

### Technical Notes

- Mock `vscode.extensions.getExtension` returning `{ activate: () => Promise.resolve(mockApi) }` shape.
- Mock `context.workspaceState.get/update` and `context.asAbsolutePath`.
- Assert log content via the existing log channel mock pattern (sample existing tests for the shape).

### Verification

```bash
pnpm -C packages/vscode-papia test 2>&1 | tail -20
```

**Expected:** all tests pass, new tests visible in output, count increase ≥ 6.

---

## T-07: Verify all toast-text test assertions

**Status**: COMPLETED
**Type**: test
**Priority**: P1
**Effort**: S (1h)
**Dependencies**: T-05
**Wave**: 4
**Files**: `packages/vscode-papia/src/cspell-setup-prompt.test.ts`
**Source**: FR-007

### Description

Spot-check that no test assertions still reference the removed `npm i -g` toast text or the old "Set Up cSpell Integration" title. Update any stragglers.

### Acceptance Criteria

- [ ] `grep -rn 'npm i -g' packages/vscode-papia/src/__tests__/ packages/vscode-papia/src/*.test.ts` returns no matches
- [ ] `grep -rn 'Set Up cSpell Integration' packages/vscode-papia/src/__tests__/ packages/vscode-papia/src/*.test.ts` returns no matches (or only matches that have been intentionally retained with comment explaining why)
- [ ] `pnpm -C packages/vscode-papia test` passes

### Verification

```bash
grep -rn 'npm i -g' packages/vscode-papia/src/ || echo "PASS"
```

**Expected:** `PASS`

---

## T-08: Build .vsix and verify bundling via unzip

**Status**: COMPLETED
**Type**: test
**Priority**: P0
**Effort**: S (1h)
**Dependencies**: T-01, T-02, T-06, T-07
**Wave**: 4
**Files**: none (runs against built artifact)
**Source**: FR-002

### Description

Run the full packaging command and verify both bundled files land in the .vsix.

### Acceptance Criteria

- [ ] `pnpm -C packages/vscode-papia package` succeeds (no errors)
- [ ] `unzip -l packages/vscode-papia/vscode-papia-*.vsix | grep -E 'extension/dist/(kea\.txt|cspell-ext\.json)'` lists both files
- [ ] Bundled `cspell-ext.json` extracted from .vsix matches the dist file byte-for-byte
- [ ] .vsix file size delta vs current baseline (`vscode-papia-0.3.2.vsix`) is ~26-30 KB increase (kea.txt + JSON)

### Verification

```bash
pnpm -C packages/vscode-papia package && unzip -l packages/vscode-papia/vscode-papia-*.vsix | grep -E 'kea\.txt|cspell-ext\.json'
```

**Expected:** both files listed with non-zero size.

---

## T-09: Smoke test in skola-research workspace

**Status**: PENDING-USER (manual test required)
**Type**: test
**Priority**: P0
**Effort**: S (1h)
**Dependencies**: T-08
**Wave**: 5
**Files**: none
**Source**: spec.md §Validation Scenario

### Description

End-to-end manual validation against the original bug-report repro. Sideload the new .vsix into VS Code (or Cursor), open `/Users/jcosta/Projects/skola.dev/skola-research`, and verify the full UX.

### Acceptance Criteria

- [ ] Install vscode-papia .vsix from T-08 in a clean VS Code profile WITHOUT cSpell pre-installed → cSpell auto-installs
- [ ] Open `/Users/jcosta/Projects/skola.dev/skola-research` in that profile
- [ ] No `npm i -g @papia/cspell-kea` toast appears
- [ ] Open a Kriolu file (e.g., `content/*.kea.md` if any exist, otherwise create a test `kea.md` with the word `kabuverdianu`) → cSpell does NOT flag valid Kriolu words
- [ ] ALUPEC output channel shows `Kriolu dictionary registered with cSpell` log line
- [ ] Manually invoke `ALUPEC: Set Up cSpell for CLI/CI` (Command Palette) → toast text references CLI/CI, NOT `npm i -g`
- [ ] Setup prompt does NOT fire (because `isRegisteredViaApi` guard suppresses it)

### Technical Notes

- Use VS Code's "Extensions: Install from VSIX..." command to sideload.
- Test in a profile separate from the dev profile to validate the `extensionDependencies` auto-install path.
- The release-vscode-papia skill's SMOKE.md may have steps that overlap — reuse them if applicable.

### Verification

Manual visual + log check. Document outcome in PR description.

---

## Next Steps (after all waves green)

1. Open PR against `main` from `feat/vscode-papia-walkup-94` (or rebase onto fresh branch if reviewer prefers)
2. PR description includes a screenshot from T-09 showing no Kriolu false positives in skola-research
3. On PR merge: `/adr status 16 accepted` (strips Author's Notes from ADR-0016)
4. Schedule a release-vscode-papia run (version bump, CHANGELOG with extensionDependencies note, .vsix publish)
