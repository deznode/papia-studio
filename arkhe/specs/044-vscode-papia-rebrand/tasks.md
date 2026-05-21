# vscode-papia v0.4.0 Rebrand — Tasks

**Spec:** 044-vscode-papia-rebrand
**Total Tasks:** 19
**Estimated Effort:** ~40–48 hours (5–6 working days)

---

## Wave 1 — Manifest + Settings Reader Switch

Intermediate state: codebase will fail to run end-to-end at the end of this wave (commands not yet renamed in `src/`). Type check may also fail until Wave 2.

### T-01: Manifest rebrand (displayName, version, configuration title, restrictedConfigurations)

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/vscode-papia/package.json`

#### Description

Update top-level manifest fields and trust-gate listing. No command or settings changes yet — those are T-02 and T-03.

#### Acceptance Criteria

- [x] `displayName` is `"Papia Studio"` (was `"ALUPEC for Cape Verdean Kriolu"`)
- [x] `version` is `"0.4.0"` (was `"0.3.2"`)
- [x] `contributes.configuration.title` is `"Papia Studio"` (was `"ALUPEC"`)
- [x] `capabilities.restrictedConfigurations` lists `"papia.configPath"` only (was `"alupec.configPath"`)
- [x] `name`, `publisher`, `categories` unchanged

#### Verification

```bash
jq -r '{displayName, version, publisher, configTitle: .contributes.configuration.title, restricted: .capabilities.restrictedConfigurations}' packages/vscode-papia/package.json
```

**Expected:** `displayName: "Papia Studio"`, `version: "0.4.0"`, `publisher: "joaquimscosta"`, `configTitle: "Papia Studio"`, `restricted: ["papia.configPath"]`.

---

### T-02: Manifest — rename 10 commands + add `category` field

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/vscode-papia/package.json`

#### Description

Rename all 10 `contributes.commands[]` entries from `alupec.*` → `papia.*`, drop the embedded `"ALUPEC: "` title prefix on each, and add a `category` field per the rename map in spec FR-002.

#### Acceptance Criteria

- [x] All 10 commands have `command` starting with `papia.`
- [x] No command `title` contains the substring `"ALUPEC: "`
- [x] 9 commands have `category: "ALUPEC"`; `papia.openConfig` has `category: "Papia"`
- [x] No legacy `alupec.*` command IDs declared in `contributes.commands`

#### Technical Notes

The full rename map lives in `spec.md` FR-002. Order: `lint`, `lintWorkspace`, `fix`, `suggest`, `selectDialect`, `addToVocabulary`, `suggestUpstream`, `ignoreCspellHere`, `setupCspell`, `openConfig`. The cspell-kea commands (last 4 ALUPEC entries) stay under `category: "ALUPEC"` per the Phase 0 decision.

#### Verification

```bash
jq -e '[.contributes.commands[].command | startswith("papia.")] | all' packages/vscode-papia/package.json && \
jq -e '[.contributes.commands[].title | contains("ALUPEC:") | not] | all' packages/vscode-papia/package.json && \
jq -r '.contributes.commands | length' packages/vscode-papia/package.json
```

**Expected:** exit 0; `10`.

---

### T-03: Manifest — rename 9 settings (drop old keys entirely)

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/vscode-papia/package.json`

#### Description

Replace all 9 `contributes.configuration.properties` entries. `configPath` becomes root (`papia.configPath`); the 8 orthography-scoped settings nest under `papia.alupec.*`. **No `deprecationMessage` stubs — old keys are removed entirely.**

#### Acceptance Criteria

- [x] 9 new keys present: `papia.configPath`, `papia.alupec.dialect`, `papia.alupec.strictSpec`, `papia.alupec.detectKriolu`, `papia.alupec.debounceMs`, `papia.alupec.treatWarningsAsErrors`, `papia.alupec.enableLLMSuggest`, `papia.alupec.lintWorkspaceConcurrency`, `papia.alupec.suggestCspellIntegration`
- [x] Zero `alupec.*` keys in `contributes.configuration.properties`
- [x] Each new key preserves the original `type`, `default`, `enum`, `enumDescriptions`, `description`, and `scope` from its `alupec.*` predecessor
- [x] `papia.configPath` preserves `scope: "machine"` (same as old `alupec.configPath`)

#### Technical Notes

Full rename map in spec FR-003. Type/default/scope preservation matters most for `configPath` (scope: machine for trust-gate) and the enum-typed `dialect` / `detectKriolu` / `suggestCspellIntegration`.

#### Verification

```bash
jq -r '.contributes.configuration.properties | keys | sort' packages/vscode-papia/package.json
```

**Expected:** exactly `["papia.alupec.debounceMs", "papia.alupec.detectKriolu", "papia.alupec.dialect", "papia.alupec.enableLLMSuggest", "papia.alupec.lintWorkspaceConcurrency", "papia.alupec.strictSpec", "papia.alupec.suggestCspellIntegration", "papia.alupec.treatWarningsAsErrors", "papia.configPath"]` — no `alupec.*` entries.

---

### T-04: Flip `SETTINGS_SECTION` constants + `affectsConfiguration` listeners

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-03]
**Wave**: 1
**Files**: `packages/vscode-papia/src/extension.ts`, `packages/vscode-papia/src/config/loader.ts`

#### Description

Flip the two `SETTINGS_SECTION` constants and update the `affectsConfiguration` calls. Inside `loader.ts`, the relative key paths now have to include the `alupec.` nesting (because `dialect` and `strictSpec` are now `papia.alupec.dialect` from VS Code's perspective, but the section is `papia`, so the relative key is `alupec.dialect`).

#### Acceptance Criteria

- [x] `extension.ts:48` declares `const SETTINGS_SECTION = "papia"`
- [x] `config/loader.ts:42` declares `const SETTINGS_SECTION = "papia"`
- [x] `extension.ts:445/447` `affectsConfiguration("papia")` and `affectsConfiguration("papia.configPath")`
- [x] In `config/loader.ts`, the `settings.get<...>(...)` calls use the new relative paths: `"configPath"` (root), `"alupec.dialect"`, `"alupec.strictSpec"` (nested)
- [x] No `"alupec"` literal section name appears in either file (use grep)

#### Verification

```bash
grep -n 'SETTINGS_SECTION' packages/vscode-papia/src/extension.ts packages/vscode-papia/src/config/loader.ts && \
grep -n 'affectsConfiguration' packages/vscode-papia/src/extension.ts && \
grep -c '"alupec"' packages/vscode-papia/src/extension.ts packages/vscode-papia/src/config/loader.ts
```

**Expected:** `SETTINGS_SECTION = "papia"` in both files; `affectsConfiguration` calls reference `"papia"` / `"papia.configPath"`; `"alupec"` literal count is `0` outside diagnostic source assignments (which use `'alupec'` with single quotes — see T-09 for the explicit-preserve check).

---

## Wave 2 — Commands, Adapters, Workspace-State Key, Tests

Depends on Wave 1 (settings section flipped). At end of wave 2, type-check passes; tests partly pass (strings tested in Wave 3).

### T-05: Rename `registerCommand` calls in `extension.ts`

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-02, T-04]
**Wave**: 2
**Files**: `packages/vscode-papia/src/extension.ts`

#### Description

Update all 10 `vscode.commands.registerCommand("alupec.X", ...)` calls (lines 191, 212, 225, 274, 295, 330, 388, 397, 406, 424) to use the new `papia.*` IDs.

#### Acceptance Criteria

- [x] All 10 calls reference `papia.*` command IDs matching the manifest in T-02
- [x] No `registerCommand("alupec.*"` literal remains in `extension.ts`
- [x] `pnpm -C packages/vscode-papia type-check` passes (or equivalent `tsc --noEmit`)

#### Verification

```bash
grep -nE 'registerCommand\("alupec\.' packages/vscode-papia/src/extension.ts
```

**Expected:** no matches.

---

### T-06: Update adapter command references

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 2
**Files**: `packages/vscode-papia/src/adapters/code-action-provider.ts`, `packages/vscode-papia/src/adapters/cspell-code-action-provider.ts`

#### Description

Update 4 string literals that reference command IDs in code-action `command.command` fields.

#### Acceptance Criteria

- [x] `code-action-provider.ts:115` references `'papia.suggest'`
- [x] `cspell-code-action-provider.ts:64` references `'papia.addToVocabulary'`
- [x] `cspell-code-action-provider.ts:83` references `'papia.suggestUpstream'`
- [x] `cspell-code-action-provider.ts:101` references `'papia.ignoreCspellHere'`

#### Verification

```bash
grep -rn "'alupec\." packages/vscode-papia/src/adapters/
```

**Expected:** no matches (single-quoted command refs all renamed).

---

### T-07: Rename `workspaceState` key constant in `cspell-setup-prompt.ts`

**Type**: refactor
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 2
**Files**: `packages/vscode-papia/src/cspell-setup-prompt.ts`

#### Description

Change the `WORKSPACE_STATE_KEY` constant on line 50 from `'alupec.setupPromptDone'` to `'papia.setupPromptDone'`. No migration — existing users see the prompt once more on upgrade. Documented in CHANGELOG (T-17).

#### Acceptance Criteria

- [x] `WORKSPACE_STATE_KEY` constant is `'papia.setupPromptDone'`
- [x] No other `workspaceState` references with the old key

#### Verification

```bash
grep -n "WORKSPACE_STATE_KEY" packages/vscode-papia/src/cspell-setup-prompt.ts
```

**Expected:** the constant declaration uses `'papia.setupPromptDone'`.

---

### T-08: Mechanical find/replace in test files (preserve `source: "alupec"`)

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02, T-03, T-05, T-06, T-07]
**Wave**: 2
**Files**: `packages/vscode-papia/src/ui/__tests__/status-bar.test.ts`, `packages/vscode-papia/src/adapters/__tests__/code-action-provider.test.ts`, `packages/vscode-papia/src/adapters/__tests__/diagnostic-adapter.test.ts`, `packages/vscode-papia/src/config/__tests__/loader.test.ts`, `packages/vscode-papia/src/commands/__tests__/fix-all.test.ts`, `packages/vscode-papia/src/adapters/cspell-code-action-provider.test.ts`, `packages/vscode-papia/src/cspell-setup-prompt.test.ts`, `packages/vscode-papia/src/commands/__tests__/lint-active.test.ts`, `packages/vscode-papia/src/commands/__tests__/suggest.test.ts`, `packages/vscode-papia/src/upstream-issue-url.test.ts`

#### Description

Mechanically rename all command IDs and setting keys in test files (~68 literal occurrences). Preserve every `source: "alupec"` / `expect(d.source).toBe("alupec")` assertion — these test the diagnostic semantic label, which is intentionally not renamed.

#### Acceptance Criteria

- [x] Grep for any literal `"alupec.lint"`, `"alupec.fix"`, `"alupec.suggest"`, `"alupec.selectDialect"`, `"alupec.openConfig"`, `"alupec.lintWorkspace"`, `"alupec.addToVocabulary"`, `"alupec.suggestUpstream"`, `"alupec.ignoreCspellHere"`, `"alupec.setupCspell"` in `src/` test files returns zero matches
- [x] Grep for any literal `"alupec.configPath"`, `"alupec.dialect"`, `"alupec.strictSpec"`, `"alupec.detectKriolu"`, `"alupec.debounceMs"`, `"alupec.treatWarningsAsErrors"`, `"alupec.enableLLMSuggest"`, `"alupec.lintWorkspaceConcurrency"`, `"alupec.suggestCspellIntegration"` in test files returns zero matches
- [x] `expect(d.source).toBe("alupec")` assertions are preserved (count should match pre-rename count)
- [x] `pnpm -C packages/vscode-papia test` passes (brand-string mismatches still expected — fixed in Wave 3)

#### Technical Notes

Use a careful sed/regex pass — the literal `"alupec"` (no dot) IS the diagnostic source value and must remain. Search for `alupec\.` (with dot) to find command/setting refs without false-positives.

#### Verification

```bash
# Should return zero matches
grep -rnE '"alupec\.[a-zA-Z]+"' packages/vscode-papia/src --include='*.test.ts' && \
# Should return preserved source assertions
grep -rnE "source.*['\"]alupec['\"]" packages/vscode-papia/src --include='*.test.ts' | wc -l
```

**Expected:** first grep prints nothing (exit code 1); second grep prints a non-zero count matching the pre-rename baseline.

---

## Wave 3 — User-Facing String Rebrand + Feature Registration Test

Depends on Wave 2 (commands renamed). Full test suite green by end of wave.

### T-09: Rebrand output channel + activation log + `extension.ts` toast strings

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 3
**Files**: `packages/vscode-papia/src/extension.ts`

#### Description

Rebrand ~15 user-facing strings in `extension.ts`: output channel name (line 54), activation log line (line 58), and inline toast/error strings (lines 417, 424, 429, 512–566, 731). Preserve `vscode.languages.createDiagnosticCollection("alupec")` on line 55.

#### Acceptance Criteria

- [x] Output channel created as `"Papia Studio"` (was `"ALUPEC"`)
- [x] Activation log: `"Papia Studio extension activated"`
- [x] All inline `"ALUPEC: ..."` toast/error strings replaced with `"Papia Studio: ..."` or `"Papia: ..."` (style: `"Papia Studio: ..."` for activation-level messages, `"Papia: ..."` for short toasts)
- [x] `createDiagnosticCollection("alupec")` UNCHANGED on line 55

#### Technical Notes

The line numbers shift as edits accumulate. Use string-literal-based search rather than line numbers in the actual edits. After edits, re-grep to confirm no live `"ALUPEC"` strings remain (only comments/JSDoc).

#### Verification

```bash
grep -nE '"ALUPEC' packages/vscode-papia/src/extension.ts | grep -v -E '^\s*//|^\s*\*'
```

**Expected:** zero matches (no live `"ALUPEC` strings outside comments).

---

### T-10: Rebrand `open-config.ts` + `select-dialect.ts` strings

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 3
**Files**: `packages/vscode-papia/src/commands/open-config.ts`, `packages/vscode-papia/src/commands/select-dialect.ts`

#### Description

Update strings in `open-config.ts:44,57` (error + log) and `select-dialect.ts:50,75,78` (QuickPick placeholders, info messages).

#### Acceptance Criteria

- [x] `open-config.ts` "ALUPEC" strings replaced with "Papia" (toasts) or "Papia Studio" (log lines)
- [x] `select-dialect.ts` QuickPick placeholder shows "Papia: …" or "Papia ALUPEC dialect: …" (preserve the technical accuracy that the dialect IS the ALUPEC dialect)
- [x] Doc comments in these files updated to reference `papia.*` command IDs

#### Verification

```bash
grep -nE '"ALUPEC' packages/vscode-papia/src/commands/open-config.ts packages/vscode-papia/src/commands/select-dialect.ts | grep -v -E '^\s*//|^\s*\*'
```

**Expected:** zero matches outside comments.

---

### T-11: Rebrand status-bar text + tooltip

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 3
**Files**: `packages/vscode-papia/src/ui/status-bar.ts`

#### Description

Update text/tooltip strings at `status-bar.ts:38,39,47`. Preserve the diagnostic-source filter `d.source !== 'alupec'` at line 89.

#### Acceptance Criteria

- [x] Status-bar text: `'Papia $(check)'` and `'Papia'` (was `'ALUPEC $(check)'` and `'ALUPEC'`)
- [x] Tooltip mentions both `"Papia"` brand and the underlying `"ALUPEC orthography lint"` purpose (e.g., `"Papia: ALUPEC orthography lint"` or similar)
- [x] Status-bar text is ≤ 20 characters wide (per memory `vscode_status_bar_activation_race`)
- [x] Diagnostic-source filter `d.source !== 'alupec'` on line ~89 is UNCHANGED

#### Verification

```bash
grep -nE "'Papia|'ALUPEC|d\.source" packages/vscode-papia/src/ui/status-bar.ts
```

**Expected:** sees `'Papia $(check)'` and `'Papia'` literals in render code; sees `d.source !== 'alupec'` filter literal preserved.

---

### T-12: Add `feature-registration.test.ts` contract test

**Type**: test
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05, T-06, T-07]
**Wave**: 3
**Files**: `packages/vscode-papia/src/__tests__/feature-registration.test.ts` (new)

#### Description

New test asserting the post-rename contract: (a) all 10 `papia.*` commands are registered, (b) no `alupec.*` runtime registrations exist (clean break), (c) the diagnostic-source constant remains `"alupec"`.

#### Acceptance Criteria

- [x] Test asserts all 10 `papia.*` command IDs are registered via `vscode.commands.registerCommand`
- [x] Test asserts no `alupec.*` command is registered at runtime
- [x] Test asserts the diagnostic collection is created with source-equivalent `"alupec"` (via the underlying constant or string check)
- [x] Test uses the existing `vscode.mock.ts` infrastructure under `src/__tests__/`
- [x] `pnpm -C packages/vscode-papia test feature-registration` is green

#### Technical Notes

Mirror the shape of existing tests under `src/__tests__/` (the `workspace-config.test.ts` is a good reference for activation-time wiring tests). Spy on `vscode.commands.registerCommand` and capture all invocations; assert the captured set equals the expected 10.

#### Verification

```bash
pnpm -C packages/vscode-papia test feature-registration
```

**Expected:** test file runs and passes.

---

## Wave 4 — File Restructure + Docs + Release-Skill Refresh

Depends on Wave 3 (functional rename complete + green tests). Highest-churn wave but mostly mechanical.

### T-13: Create folder structure + move files

**Type**: refactor
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-12]
**Wave**: 4
**Files**: `packages/vscode-papia/src/**`

#### Description

Physical moves into feature folders per the target tree in `plan.md` Component Structure. Create `src/alupec/`, `src/alupec/adapters/`, `src/alupec/commands/`, `src/alupec/ui/`, `src/shared/`, `src/shared/commands/`, `src/shared/config/`, `src/shared/utils/`. Move ~30 files. Do NOT update imports in this task — that's T-14.

#### Acceptance Criteria

- [x] Target directory tree exists (per plan.md Component Structure section)
- [x] All files listed in plan.md tree are at their new paths
- [x] `src/workspace-config.ts` → `src/shared/workspace-config.ts`
- [x] `src/utils/*` → `src/shared/utils/*`
- [x] `src/config/loader.ts` → `src/shared/config/loader.ts`
- [x] `src/commands/open-config.ts` → `src/shared/commands/open-config.ts`
- [x] All other ALUPEC-specific files moved to `src/alupec/` subtree
- [x] `find packages/vscode-papia/src -name '*.ts' | wc -l` matches pre-move count (no file lost)

#### Technical Notes

Use `git mv` for each file so history is preserved. Test files move with their subjects (e.g., `src/adapters/__tests__/code-action-provider.test.ts` → `src/alupec/adapters/__tests__/code-action-provider.test.ts`). Build will fail until T-14 lands.

#### Verification

```bash
ls packages/vscode-papia/src/alupec/ packages/vscode-papia/src/shared/ && \
test -f packages/vscode-papia/src/shared/workspace-config.ts && \
test -f packages/vscode-papia/src/shared/config/loader.ts && \
test -f packages/vscode-papia/src/alupec/ui/status-bar.ts
```

**Expected:** new directories exist, key moved files at new paths.

---

### T-14: Update imports after restructure

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-13]
**Wave**: 4
**Files**: `packages/vscode-papia/src/**/*.ts`

#### Description

After all moves are complete, sweep import statements to point at the new paths. `extension.ts` imports from `./alupec/`, `./shared/`. Cross-feature imports go via `src/shared/`. No deep relative imports between feature folders.

#### Acceptance Criteria

- [x] `pnpm -C packages/vscode-papia type-check` is green
- [x] No `from "../../../"` or longer back-traversal (feature folders import via `shared/` only)
- [x] No imports from a deleted path (grep for old paths returns zero)
- [x] esbuild still produces a single `dist/extension.js` of comparable size (±5%)

#### Verification

```bash
pnpm -C packages/vscode-papia type-check && \
grep -rn 'from "../../../' packages/vscode-papia/src --include='*.ts' | wc -l
```

**Expected:** type check passes; back-traversal count is `0` (or matches a documented baseline if 2-level back-traversal is acceptable).

---

### T-15: Extract `registerAlupec` factory + slim `extension.ts`

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-14]
**Wave**: 4
**Files**: `packages/vscode-papia/src/extension.ts`, `packages/vscode-papia/src/alupec/index.ts` (new)

#### Description

Extract the feature-wiring body of `extension.ts` into a new `registerAlupec(context, deps)` factory at `src/alupec/index.ts`. After extraction, `extension.ts` becomes a thin wiring layer (~30–50 lines): create shared deps (output channel, diagnostic collection, config loader), call `registerAlupec()`, return.

#### Acceptance Criteria

- [x] `src/alupec/index.ts` exists and exports `registerAlupec(context: vscode.ExtensionContext, deps: AlupecDeps): void`
- [x] `AlupecDeps` interface declared with at least `output: vscode.OutputChannel`, `diagnostics: vscode.DiagnosticCollection`, `loadConfig: () => Promise<PapiaConfig>`
- [x] `extension.ts::activate` is ≤ 60 lines
- [x] `extension.ts` does not import from `src/alupec/commands/` or `src/alupec/adapters/` directly (only from `src/alupec/index.ts`)
- [x] Full test suite green: `pnpm -C packages/vscode-papia test`
- [x] SMOKE Run A (manual) passes — cold activation works, status bar shows "Papia", palette shows all 10 `papia.*` commands

#### Technical Notes

The extraction is logical, not structural — code moves between files but does the same work. Keep the contract: same activation order, same listeners, same registrations. The feature-registration test from T-12 catches regressions.

#### Verification

```bash
wc -l packages/vscode-papia/src/extension.ts && \
test -f packages/vscode-papia/src/alupec/index.ts && \
grep -n 'export function registerAlupec' packages/vscode-papia/src/alupec/index.ts && \
pnpm -C packages/vscode-papia test
```

**Expected:** `extension.ts` ≤ 60 lines; `registerAlupec` exported from `src/alupec/index.ts`; test suite green.

---

### T-16: README rewrite

**Type**: task
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-03]
**Wave**: 4
**Files**: `packages/vscode-papia/README.md`

#### Description

Editorial rewrite. Every `alupec.*` command/setting reference updates to its new `papia.*` form. Opening paragraph rebranded to "Papia Studio". Add a short "Upgrading from v0.3.x" callout linking to the CHANGELOG breaking-changes section (which T-17 writes).

#### Acceptance Criteria

- [x] Opening paragraph mentions "Papia Studio" as the product name
- [x] All 10 command references use `papia.*` IDs (or category-prefixed palette names)
- [x] All 9 setting references use the new keys (`papia.configPath`, `papia.alupec.*`)
- [x] "Upgrading from v0.3.x" section exists and links to CHANGELOG `[0.4.0]` Breaking Changes section
- [x] No `alupec.*` (with dot) references in the file outside of explicit "OLD"/"NEW" rename tables
- [x] Status bar screenshot or text reference uses the new "Papia" branding

#### Verification

```bash
grep -nE 'alupec\.' packages/vscode-papia/README.md | grep -v -i 'old\|deprecated\|formerly\|was'
```

**Expected:** zero matches (any remaining `alupec.*` references are in rename tables or "formerly" notes).

---

### T-17: CHANGELOG `[0.4.0]` entry with Breaking Changes section

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-03]
**Wave**: 4
**Files**: `packages/vscode-papia/CHANGELOG.md`

#### Description

Add a new `## [0.4.0] - 2026-MM-DD` entry above the v0.3.2 entry. Include a prominent `### Breaking Changes` block with full rename tables (10 commands + 9 settings), a "What to do as an existing user" callout, and a note about custom `keybindings.json` entries needing manual updates plus the one-time cSpell-setup prompt reappearance.

#### Acceptance Criteria

- [x] New `## [0.4.0] - 2026-MM-DD` entry added (date placeholder filled at merge time)
- [x] `### Breaking Changes` section contains:
  - Rename table for all 10 commands (old → new)
  - Rename table for all 9 settings (old → new)
  - "What to do" callout (3–5 sentences)
  - Note on `keybindings.json` manual update requirement
  - Note on cSpell-setup-prompt one-time reappearance
- [x] Historical entries for v0.3.2 and earlier are unchanged
- [x] `### Changed` section lists displayName rebrand, output-channel name, status-bar text
- [x] `### Internal` section lists feature-folder restructure (for transparency, not user-visible)

#### Verification

```bash
head -80 packages/vscode-papia/CHANGELOG.md | grep -E '^## \[0\.4\.0\]|^### Breaking Changes'
```

**Expected:** matches both the version header and the Breaking Changes subheading.

---

### T-18: SMOKE.md updates (Runs A/B/C)

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-02, T-03, T-11]
**Wave**: 4
**Files**: `packages/vscode-papia/SMOKE.md`

#### Description

Update Runs A/B/C in the smoke checklist for the new command palette names (`Papia: …` / `ALUPEC: …`), setting keys, and expected status-bar text ("Papia $(check)").

#### Acceptance Criteria

- [x] Run A step "command palette shows ALUPEC commands" updates to use new `Papia: …` and `ALUPEC: …` category prefixes
- [x] Run B step that toggles `alupec.lintWorkspaceConcurrency` updates to `papia.alupec.lintWorkspaceConcurrency`
- [x] Run C trust-gate step references `papia.configPath` (was `alupec.configPath`)
- [x] Status-bar text expectation: `Papia` (was `ALUPEC`)
- [x] No surviving `alupec.*` references in SMOKE.md outside of explicit "verify legacy doesn't work" steps (if any)

#### Verification

```bash
grep -nE 'alupec\.' packages/vscode-papia/SMOKE.md
```

**Expected:** zero matches (or all matches are in a deliberate "verify these don't exist anymore" verification step).

---

### T-19: `release-vscode-papia` skill updates

**Type**: task
**Priority**: P2
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02, T-03, T-11]
**Wave**: 4
**Files**: `.claude/skills/release-vscode-papia/SKILL.md`, `.claude/skills/release-vscode-papia/WORKFLOW.md`, `.claude/skills/release-vscode-papia/EXAMPLES.md`, `.claude/skills/release-vscode-papia/TROUBLESHOOTING.md`

#### Description

Update the release skill so the next release (v0.4.0 and beyond) follows the new naming. Description tweak in `SKILL.md`, smoke-checklist updates in `WORKFLOW.md`, command/setting refs in `EXAMPLES.md`, setting key in `TROUBLESHOOTING.md:122`.

#### Acceptance Criteria

- [x] `SKILL.md:9` description references "Papia Studio (formerly ALUPEC extension)"
- [x] `WORKFLOW.md:175,179–182` smoke checklist uses new command names, setting keys, and status-bar text expectations
- [x] `EXAMPLES.md` palette names, command IDs, and setting keys use `papia.*` forms
- [x] `TROUBLESHOOTING.md:122` references `papia.alupec.lintWorkspaceConcurrency`
- [x] No surviving `alupec.<commandName>` or `alupec.<settingKey>` literals across the four files (excluding explicit "formerly known as" notes)

#### Verification

```bash
grep -rnE 'alupec\.' .claude/skills/release-vscode-papia/ | grep -v -i 'formerly\|was\|old name'
```

**Expected:** zero matches outside of explanatory "formerly" notes.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph W1[Wave 1 - Manifest + Settings Reader]
        T01[T-01: Manifest rebrand]
        T02[T-02: Commands manifest]
        T03[T-03: Settings manifest]
        T04[T-04: SETTINGS_SECTION + listeners]
    end

    subgraph W2[Wave 2 - Commands + Adapters + Tests]
        T05[T-05: registerCommand calls]
        T06[T-06: Adapter command refs]
        T07[T-07: workspaceState key]
        T08[T-08: Test file find/replace]
    end

    subgraph W3[Wave 3 - Strings + Feature-Reg Test]
        T09[T-09: extension.ts strings]
        T10[T-10: open-config/select-dialect strings]
        T11[T-11: status-bar text]
        T12[T-12: feature-registration test]
    end

    subgraph W4[Wave 4 - Restructure + Docs]
        T13[T-13: Move files]
        T14[T-14: Update imports]
        T15[T-15: Extract registerAlupec]
        T16[T-16: README rewrite]
        T17[T-17: CHANGELOG 0.4.0]
        T18[T-18: SMOKE.md updates]
        T19[T-19: release-skill updates]
    end

    T01 --> T04
    T02 --> T04
    T03 --> T04
    T02 --> T05
    T04 --> T05
    T02 --> T06
    T02 --> T08
    T03 --> T08
    T05 --> T08
    T06 --> T08
    T07 --> T08

    T05 --> T09
    T05 --> T10
    T05 --> T11
    T05 --> T12
    T06 --> T12
    T07 --> T12

    T12 --> T13
    T13 --> T14
    T14 --> T15
    T01 --> T16
    T02 --> T16
    T03 --> T16
    T01 --> T17
    T02 --> T17
    T03 --> T17
    T02 --> T18
    T03 --> T18
    T11 --> T18
    T02 --> T19
    T03 --> T19
    T11 --> T19
```

**Legend:**

- Tasks in same subgraph can run in parallel within their wave
- Arrows show blocking dependencies
- Critical path: T-01/02/03 → T-04 → T-05 → T-08 → T-12 → T-13 → T-14 → T-15 → T-17 (longest chain, ~5–6 working days)

---

## Summary

| Wave      | Tasks                                    | Effort              | Dependencies                                                                               |
| --------- | ---------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------ |
| 1         | T-01, T-02, T-03, T-04                   | S, M, M, S          | T-04 depends on T-01/02/03                                                                 |
| 2         | T-05, T-06, T-07, T-08                   | S, S, S, M          | T-05 depends on T-02/04; T-08 depends on Wave 1 + T-05/06/07                               |
| 3         | T-09, T-10, T-11, T-12                   | M, S, S, M          | All depend on T-05 (some also T-06/07)                                                     |
| 4         | T-13, T-14, T-15, T-16, T-17, T-18, T-19 | L, M, M, M, S, S, M | T-13 → T-14 → T-15 (restructure chain); docs tasks (T-16/17/18/19) depend on Wave 1 + T-11 |
| **Total** | 19                                       | ~40–48 hours        | Single PR delivery                                                                         |
