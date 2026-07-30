# vscode-papia v0.3.0 Tasks

**Spec:** 039-vscode-papia-cspell-vocab
**Total Tasks:** 13
**Estimated Effort:** ~30 hours

All tasks follow TDD: tests authored before/alongside implementation. Tests live next to source (`*.test.ts`).

---

## Wave 1 (Parallel — Pure Logic Foundation, no deps)

### T-01: vocabulary-file.ts — read/sorted-insert/write

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/vscode-papia/src/vocabulary-file.ts`, `packages/vscode-papia/src/vocabulary-file.test.ts`

#### Description

Implement the `papia.vocabulary.txt` reader, sorted-insert function, and atomic writer. Pure logic — no `vscode` API surface. Tests run in Node.

#### Acceptance Criteria

- [x] `readVocabulary(uri: vscode.Uri | string)` returns `{ header: string[], words: Set<string> }`. Parses `#`-prefixed comment lines into `header`; remaining non-empty lines into `words`.
- [x] `sortedInsert(word: string, words: Set<string>)` returns `{ changed: boolean, sorted: string[] }`. Uses `Intl.Collator('pt', { sensitivity: 'base', usage: 'sort' })`. Idempotent: repeat insert of existing word returns `{ changed: false }`.
- [x] `writeVocabulary(uri, header, words)` writes UTF-8 with LF line endings and trailing newline. Atomic — uses `vscode.WorkspaceEdit` so single undo restores prior state.
- [x] Auto-creates file on first write with banner: `# Papia project vocabulary — Kriolu words recognized in this project.\n# Generated and managed by vscode-papia. Manual edits preserved.\n# See ADR-0014.\n`
- [x] Tests cover: empty file, file with only comments, file with mixed content, duplicate insert, case-insensitivity, locale-aware sort (e.g., `Á` near `A`, not at end of ASCII range), atomic-write rollback on failure.

#### Technical Notes

- Use Node's `fs/promises` for read in tests; in production, prefer `vscode.workspace.fs` for cross-platform (web/remote) compatibility.
- Atomic write via `WorkspaceEdit` enables single-undo and survives external file watchers gracefully.
- pt collator chosen for cultural fit (Kriolu sorts within Portuguese/Romance family).

#### Verification

```bash
pnpm -C packages/vscode-papia test -- vocabulary-file.test.ts --reporter=verbose
```

**Expected:** All assertions pass; ≥10 test cases; coverage on `sortedInsert` >90%.

---

### T-02: cspell-config-patcher.ts — idempotent JSONC patcher

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/vscode-papia/src/cspell-config-patcher.ts`, `packages/vscode-papia/src/cspell-config-patcher.test.ts`, `packages/vscode-papia/package.json` (adds `jsonc-parser` dep)

#### Description

Implement an idempotent patcher for `.cspell.json` that adds `@papia/cspell-kea` import and `papia.vocabulary.txt` dictionary definition without disturbing user keys. Tolerant of JSONC (comments, trailing commas).

#### Acceptance Criteria

- [x] `locateCspellConfig(workspaceUri)` returns the first matching path among `.cspell.json` → `cspell.json` → `cspell.config.json` (priority order), or `null`. YAML/JS configs not supported (returns `null` + caller surfaces info message).
- [x] `readCspellConfig(uri)` uses `jsonc-parser` to tolerate comments and trailing commas. Returns the parsed object plus the original text (for round-trip preservation).
- [x] `hasCspellKeaImport(config)` returns `true` iff `import` array contains `@papia/cspell-kea/cspell-ext.json`.
- [x] `ensureCspellKeaImport(config)` returns a new config object with the import appended if absent. No-op if present.
- [x] `ensureProjectVocabularyDict(config)` adds `dictionaryDefinitions[{ name: 'papia-project', path: './papia.vocabulary.txt', addWords: true }]` and `dictionaries: ['papia-project']` if absent. Idempotent.
- [x] `writeCspellConfig(uri, config)` writes JSON with 2-space indent + trailing newline. Uses `vscode.WorkspaceEdit` for atomic write + undo support.
- [x] `createCspellConfigIfMissing(workspaceUri)` writes a minimal `.cspell.json` with banner comment when none exists: `// Auto-managed by vscode-papia for ALUPEC/Kriolu support. Edit freely; non-Papia keys are preserved.`
- [x] Tests cover: missing config, empty `.cspell.json`, config with existing import (no duplicate), config with user-set keys (preserved), JSONC with comments (parsed), JSONC with trailing commas (parsed), config with `dictionaryDefinitions` already containing other dicts (papia-project appended, not replaced).

#### Technical Notes

- `jsonc-parser` is small (~50KB), MIT, used by VS Code itself for settings.json. Add to `dependencies` (not `devDependencies`) since it ships with the extension.
- Round-trip preservation: parse with `jsonc-parser.modify` if you want to preserve formatting, but for v0.3.0 a clean re-serialize is acceptable since the file is auto-managed.

#### Verification

```bash
pnpm -C packages/vscode-papia test -- cspell-config-patcher.test.ts --reporter=verbose
```

**Expected:** All assertions pass; ≥15 test cases; idempotency tests demonstrate no churn on repeat patches.

---

### T-03: package-manager.ts — detect pnpm/yarn/npm

**Type**: feature
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/vscode-papia/src/package-manager.ts`, `packages/vscode-papia/src/package-manager.test.ts`

#### Description

Detect the workspace's package manager from lockfile and produce install commands.

#### Acceptance Criteria

- [x] `detectPackageManager(workspaceUri)` returns one of `'pnpm' | 'yarn' | 'npm' | 'bun' | null`. Priority order: `pnpm-lock.yaml` → `yarn.lock` → `package-lock.json` → `bun.lockb` → `null`.
- [x] `installCommand(pm, pkg, asDev)` returns argv array (string[]):
  - pnpm: `['pnpm', 'add', '--save-dev'?, pkg]` (`-D` instead of `--save-dev` is also fine)
  - yarn: `['yarn', 'add', '--dev'?, pkg]`
  - npm: `['npm', 'install', '--save-dev'?, pkg]`
  - bun: `['bun', 'add', '--dev'?, pkg]`
- [x] Tests cover each lockfile detection (mocked fs) + each install command shape.

#### Technical Notes

- Detection uses `vscode.workspace.fs.stat`; tests mock the lookup.
- Don't actually spawn install commands here — that's the setup-prompt's job (T-06). This module just builds the argv.

#### Verification

```bash
pnpm -C packages/vscode-papia test -- package-manager.test.ts
```

**Expected:** All 4 PM detection cases pass; install argv matches expected shape.

---

### T-04: upstream-issue-url.ts — GitHub Issue URL builder

**Type**: feature
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/vscode-papia/src/upstream-issue-url.ts`, `packages/vscode-papia/src/upstream-issue-url.test.ts`

#### Description

Build a prefilled GitHub Issue URL for the "Suggest for Kriolu dictionary" CodeAction.

#### Acceptance Criteria

- [x] `buildUpstreamIssueUrl({ word, contextSentence, fileRelativePath })` returns a URL string targeting `https://github.com/deznode/papia-studio/issues/new` with query params `title` (prefilled, e.g., `Add Kriolu word: <word>`), `body` (Markdown template with word, context, file path, reviewer checklist, suggested-POS TODO), `labels` (e.g., `wordlist,kriolu`).
- [x] All dynamic field values URL-encoded via `encodeURIComponent` — passes injection-safety test (e.g., `word` containing `&`, `=`, `#`, `\n`).
- [x] Body template includes (Markdown):
  - Word being suggested (with backtick-quoting).
  - Context sentence (with the word highlighted in **bold**).
  - Source file path relative to workspace.
  - Reviewer checklist: native Kriolu speaker confirms, ALUPEC orthography valid (no `ç`/`ã`/`õ`/`ñ`), POS confirmed (TODO: noun/verb/adj/etc.), no existing entry for the same word.
- [x] Tests cover: clean input, input with URL-special chars (`&=#?`), input with newlines, very long context sentence (no truncation surprise).

#### Technical Notes

- Hardcode `deznode/papia-studio` for now; future v0.4+ could make this configurable.
- The Issue template doesn't exist yet on the repo; URL-based prefill works regardless of templates.

#### Verification

```bash
pnpm -C packages/vscode-papia test -- upstream-issue-url.test.ts
```

**Expected:** All cases pass; injection tests show no unescaped chars in output URL.

---

## Wave 2 (Parallel — Adapters; depends on Wave 1)

### T-05: adapters/cspell-code-action-provider.ts — CodeActionProvider

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-04]
**Wave**: 2
**Files**: `packages/vscode-papia/src/adapters/cspell-code-action-provider.ts`, `packages/vscode-papia/src/adapters/cspell-code-action-provider.test.ts`

#### Description

Mirror `AlupecCodeActionProvider`. Filters diagnostics where `source === 'cSpell'` AND the document is Kriolu-detected. Emits 3 CodeActions per matching diagnostic.

#### Acceptance Criteria

- [x] Class implements `vscode.CodeActionProvider`.
- [x] `provideCodeActions(document, range, context)` filters `context.diagnostics` for `source === 'cSpell'` AND `krioluDetection.isKriolu(document)`. Returns empty array if no match (no menu surface).
- [x] For each matching diagnostic, emits up to 3 `CodeAction`s:
  - **"Add to project vocabulary"**: kind `QuickFix`, command `alupec.addToVocabulary`, args `[document.uri, word]`.
  - **"Suggest for Kriolu dictionary"**: kind `QuickFix`, command `alupec.suggestUpstream`, args `[document.uri, word, range.start.line]`.
  - **"Ignore here only"**: kind `QuickFix`, command `alupec.ignoreCspellHere`, args `[document.uri, word, range]`. Disabled if `cSpell.addIgnoreWordToDocumentDictionary` command is not registered (checked via `vscode.commands.getCommands()`).
- [x] First action marked `isPreferred: true` (default lightbulb pick).
- [x] Tests cover: matching cSpell diagnostic on Kriolu file → 3 actions; non-Kriolu file → no actions; non-cSpell diagnostic → no actions; cSpell command unavailable → 2 actions (Ignore excluded).

#### Technical Notes

- Pattern mirrors `adapters/code-action-provider.ts:36-65` (AlupecCodeActionProvider).
- Word extraction from diagnostic range: `document.getText(diagnostic.range)`.
- Tests use the existing `__tests__/vscode.mock.ts` mock structure; may need to extend it to mock `commands.getCommands()`.

#### Verification

```bash
pnpm -C packages/vscode-papia test -- adapters/cspell-code-action-provider.test.ts
```

**Expected:** All test cases pass.

---

### T-06: cspell-setup-prompt.ts — notification flow

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-02, T-03]
**Wave**: 2
**Files**: `packages/vscode-papia/src/cspell-setup-prompt.ts`, `packages/vscode-papia/src/cspell-setup-prompt.test.ts`

#### Description

Orchestrate the one-time setup prompt: check guards, show notification, dispatch to inspect+act flow based on user response. Coordinate `cspell-config-patcher.ts` and `package-manager.ts`.

#### Acceptance Criteria

- [x] `maybeShowSetupPrompt(context: vscode.ExtensionContext)`: pre-flight bails (returns) if any of:
  - `vscode.workspace.getConfiguration('alupec').get('suggestCspellIntegration') === 'never'`
  - `context.workspaceState.get('alupec.setupPromptDone') === true`
  - No active editor with Kriolu-detected document
  - `vscode.extensions.getExtension('streetsidesoftware.code-spell-checker')` is undefined
  - `.cspell.json` already imports `@papia/cspell-kea/cspell-ext.json` (via patcher's `hasCspellKeaImport`)
- [x] Shows info notification: _"Silence cSpell false positives on Kriolu words? Wire @papia/cspell-kea into your workspace's .cspell.json."_ with actions: `Set up`, `Not now`, `Don't show in this workspace`.
- [x] `Set up` action: dispatches to `runSetup(workspaceUri)`:
  - Inspects workspace: hasCspellJson, hasPackageJson, hasKeaInNodeModules, packageManager.
  - If `!hasKeaInNodeModules && hasPackageJson`: `vscode.window.withProgress` showing "Installing @papia/cspell-kea..."; spawn install via `child_process.spawn` (or VS Code's task API) with `package-manager.installCommand`. On failure: error toast with details.
  - If `!hasKeaInNodeModules && !hasPackageJson`: bail with info toast "No package.json. Install @papia/cspell-kea globally and re-run setup."
  - Then `patcher.ensureCspellKeaImport` + `patcher.writeCspellConfig`. Create `.cspell.json` if missing.
  - On success: show toast "✓ cspell-kea wired. Reload?" with `Reload` button executing `workbench.action.reloadWindow`.
- [x] `Not now`: no state mutation; will re-fire on next activation.
- [x] `Don't show in this workspace`: `context.workspaceState.update('alupec.setupPromptDone', true)`.
- [x] Workspace-untrusted handling: file edits proceed; install step gated. Use existing `capabilities.untrustedWorkspaces.restrictedConfigurations` pattern as reference.
- [x] Tests cover: all 5 pre-flight bail cases; `Set up` with each workspace state (kea-in-node_modules + cspell-json; missing kea + has package.json; missing package.json); `Not now`; `Don't show`; reload prompt success.

#### Technical Notes

- For install step, child_process.spawn is fine for v0.3.0. Long-term, prefer VS Code's task API.
- Use `vscode.workspace.fs` (not Node `fs`) for cross-platform / remote-workspace compatibility.
- Test mocks: extend `vscode.mock.ts` to support `extensions.getExtension`, `window.withProgress`, `commands.executeCommand` argument-capture, `workspaceState.{get,update}` if not already present.

#### Verification

```bash
pnpm -C packages/vscode-papia test -- cspell-setup-prompt.test.ts
```

**Expected:** All branches covered; bail cases observed (no notification shown); success path observed (toast + reload button).

---

## Wave 3 (Wiring; depends on Wave 2)

### T-07: extension.ts — wire new providers and commands

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05, T-06]
**Wave**: 3
**Files**: `packages/vscode-papia/src/extension.ts`

#### Description

Register the new `CspellCodeActionProvider` alongside the existing `AlupecCodeActionProvider`. Register 4 new commands. Call `maybeShowSetupPrompt` in `activate()` after existing config/glossary load.

#### Acceptance Criteria

- [x] `CspellCodeActionProvider` registered via `vscode.languages.registerCodeActionsProvider` for both `markdown` and `mdx` scheme `file` (same as existing AlupecCodeActionProvider). Pushed to `context.subscriptions`.
- [x] 4 new commands registered via `vscode.commands.registerCommand`:
  - `alupec.addToVocabulary(uri, word)` → calls vocabulary-file.sortedInsert + patcher.ensureProjectVocabularyDict + `cSpell.addWordToWorkspaceDictionary` executeCommand. Shows success toast.
  - `alupec.suggestUpstream(uri, word, line)` → does everything addToVocabulary does, then opens issue URL via `vscode.env.openExternal`. Catches openExternal failure with copy-URL fallback toast.
  - `alupec.ignoreCspellHere(uri, word, range)` → tries `cSpell.addIgnoreWordToDocumentDictionary` executeCommand; falls back to info toast if command unavailable.
  - `alupec.setupCspell` → command-palette entry point that invokes `runSetup` directly (skipping pre-flight bail on workspaceState — useful for re-running setup explicitly).
- [x] All commands pushed to `context.subscriptions`.
- [x] `maybeShowSetupPrompt(context)` called after existing activate-body work (config load, glossary watcher init).
- [x] No regressions to existing AlupecCodeActionProvider, commands, or status bar.

#### Technical Notes

- Pattern: mirror existing registration at lines ~91-105 of `extension.ts`.
- Use defensive try/catch around each command body so a failure in one doesn't crash the extension.

#### Verification

```bash
pnpm -C packages/vscode-papia build && pnpm -C packages/vscode-papia test --run
```

**Expected:** TypeScript compiles cleanly. All existing tests still pass. New integration tests (if any) pass.

---

### T-08: package.json — version + manifest

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-07]
**Wave**: 3
**Files**: `packages/vscode-papia/package.json`

#### Description

Bump version, add the new setting, declare new commands, add `jsonc-parser` dep.

#### Acceptance Criteria

- [x] `version`: `0.2.0` → `0.3.0`.
- [x] `dependencies`: add `jsonc-parser` (latest 3.x).
- [x] `contributes.commands` gains 4 entries:
  - `{ "command": "alupec.addToVocabulary", "title": "ALUPEC: Add Word to Project Vocabulary" }`
  - `{ "command": "alupec.suggestUpstream", "title": "ALUPEC: Suggest Word for Kriolu Dictionary" }`
  - `{ "command": "alupec.ignoreCspellHere", "title": "ALUPEC: Ignore cSpell Word Here" }`
  - `{ "command": "alupec.setupCspell", "title": "ALUPEC: Set Up cSpell Integration" }`
- [x] `contributes.configuration.properties` gains:
  ```json
  "alupec.suggestCspellIntegration": {
    "type": "string",
    "enum": ["auto", "never"],
    "default": "auto",
    "description": "Show a one-time setup prompt for wiring @papia/cspell-kea into the workspace's .cspell.json when a Kriolu file is opened with streetsidesoftware.code-spell-checker installed but the dictionary isn't imported."
  }
  ```
- [x] No new `activationEvents` (existing `onLanguage:markdown`/`onLanguage:mdx` cover the surface).
- [x] `private: true` retained.

#### Technical Notes

- Run `pnpm -C packages/vscode-papia install` after editing to update the lockfile.

#### Verification

```bash
pnpm -C packages/vscode-papia install && cat packages/vscode-papia/package.json | jq '.version, .dependencies."jsonc-parser", .contributes.configuration.properties."alupec.suggestCspellIntegration"'
```

**Expected:** Outputs `"0.3.0"`, jsonc-parser version string, and the new setting object.

---

## Wave 4 (Parallel — Docs polish; depends on Wave 3)

### T-09: CHANGELOG.md — promote [Unreleased] → [0.3.0]

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 4
**Files**: `packages/vscode-papia/CHANGELOG.md`

#### Description

Fill in the empty `[Unreleased]` section with all PR #87 entries + new v0.3.0 features. Create new empty `[Unreleased]` above.

#### Acceptance Criteria

- [x] `[Unreleased]` → `[0.3.0] — YYYY-MM-DD` (today's date at time of release commit).
- [x] Sections (Keep-a-Changelog format): Added / Changed / Fixed / Removed.
- [x] Entries (NON-EXHAUSTIVE, fill all):
  - Added: `alupec.strictSpec` setting + ADR-0013 + AND_SPEC_RULE; `alupec.suggestCspellIntegration` setting; setup prompt UX; vocabulary CodeAction (3 actions); `papia.vocabulary.txt` format + ADR-0014; 4 new commands; Spec 036 W5 glossary watcher (papia.glossary.json hot-reload); `toDiagnosticsAbsolute()` adapter for document-scoped rules.
  - Changed: `lintText()` options expanded to accept `glossary`, `source`, `policy`. AND_CONSISTENCY_RULE replaces the prior `ALUPEC_FUNC_I_TO_E` autofix (consistency-first, no autofix). License `UNLICENSED` → `MIT`.
  - Removed: `ALUPEC_FUNC_I_TO_E` autofix (was harmful — wrong-direction; deleted per ADR-0013).
- [x] New empty `[Unreleased]` section created above `[0.3.0]`.

#### Verification

```bash
head -50 packages/vscode-papia/CHANGELOG.md
```

**Expected:** Sections present in Keep-a-Changelog format; release date filled.

---

### T-10: README.md — feature docs + two-axis distinction

**Type**: task
**Priority**: P2
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 4
**Files**: `packages/vscode-papia/README.md`

#### Description

Document the new features. Update the cSpell setup section (currently lines ~41-45) to mention the automatic setup prompt. Add a new section explaining the glossary (normative) vs vocabulary (descriptive) two-axis model.

#### Acceptance Criteria

- [x] New section "Project vocabulary vs glossary" — distinguishes the two files with a table similar to the one in ADR-0014.
- [x] cSpell setup section updated to mention: "vscode-papia automatically offers to wire `@papia/cspell-kea` when you open a Kriolu file with cSpell installed. Manual wiring instructions below for advanced users."
- [x] New section "Vocabulary CodeAction" — describes the 3 lightbulb actions on cSpell unknown words.
- [x] New section "ALUPEC strictSpec mode" — describes the new `alupec.strictSpec` setting and links to ADR-0013.
- [x] Link to ADR-0014 from the vocabulary section.

#### Verification

```bash
grep -c "papia.vocabulary.txt\|alupec.suggestCspellIntegration\|alupec.strictSpec" packages/vscode-papia/README.md
```

**Expected:** ≥3 hits (each key feature referenced).

---

### T-11: CLAUDE.md root — one-liner on glossary/vocabulary

**Type**: task
**Priority**: P3
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 4
**Files**: `CLAUDE.md`

#### Description

Add a single line to the root CLAUDE.md noting the glossary/vocabulary distinction so future Claude sessions don't re-conflate them.

#### Acceptance Criteria

- [x] One line added under appropriate section (likely "Skrebe Design System" or a new "Project Conventions" subsection): "**Project vocabulary vs glossary:** `papia.glossary.json` is normative (translation policy: must/should/avoid). `papia.vocabulary.txt` is descriptive (recognized Kriolu words for cSpell). See ADR-0014."

#### Verification

```bash
grep -c "papia.vocabulary.txt" CLAUDE.md
```

**Expected:** 1.

---

### T-12: SMOKE.md — add cSpell feature steps

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 4
**Files**: `packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md`

#### Description

Add ~3 new manual smoke steps for the cSpell features. To be exercised in Runs A/B/C during T-13 release.

#### Acceptance Criteria

- [x] Step N: "Open a `.kea.md` file in a fresh workspace with cSpell installed; verify setup prompt fires; click `Set up`; verify `.cspell.json` is patched and cspell-kea installed; verify reload prompt appears."
- [x] Step N+1: "Open a Kriolu file with cSpell diagnostics; verify lightbulb menu shows 3 cSpell actions on a flagged word; click `Add to project vocabulary`; verify word appended to `papia.vocabulary.txt` (sorted) AND cSpell diagnostic clears immediately."
- [x] Step N+2: "Click `Suggest for Kriolu dictionary` on another flagged word; verify browser opens with prefilled GitHub Issue URL targeting `deznode/papia-studio` AND word also added to local `papia.vocabulary.txt`."

#### Verification

```bash
grep -c "setup prompt\|vocabulary\|suggestUpstream" packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md
```

**Expected:** ≥3.

---

## Wave 5 (Release; depends on Wave 4)

### T-13: Release v0.3.0 via release-vscode-papia skill

**Type**: task
**Priority**: P0
**Effort**: L
**Status**: SELECTED
**Dependencies**: [T-09, T-10, T-11, T-12]
**Wave**: 5
**Files**: `packages/vscode-papia/vscode-papia-0.3.0.vsix` (generated artifact), draft GitHub Release page

#### Description

Orchestrate the per-package release using the `release-vscode-papia` skill: walk SMOKE.md Runs A/B/C in isolated VS Code & Cursor profiles, run `scripts/release-vscode-papia.sh`, prefill draft release notes, open for human publish.

#### Acceptance Criteria

- [ ] SMOKE.md Run A (dev host, source) — all steps green; smoke evidence captured if location standardized.
- [ ] SMOKE.md Run B (clean `.vsix` install in VS Code) — all steps green.
- [ ] SMOKE.md Run C (Cursor) — all steps green; any divergence documented.
- [ ] `vscode-papia-0.3.0.vsix` built (signed if configured).
- [ ] Draft GitHub Release page opened with prefilled notes (CHANGELOG-derived).
- [ ] `package.json` stays `private: true` (Marketplace deferred until repo flip per roadmap action #3).
- [ ] User performs final publish manually after reviewing draft.

#### Technical Notes

- Skill location: `release-vscode-papia` (already installed; see arkhe-claude-plugins).
- Skill handles git tag creation per its protocol.

#### Verification

```bash
ls packages/vscode-papia/vscode-papia-0.3.0.vsix && gh release list --repo deznode/papia-studio | head -3
```

**Expected:** `.vsix` artifact present; draft release listed in `gh release list`.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 — Foundation pure logic]
        T01[T-01: vocabulary-file.ts]
        T02[T-02: cspell-config-patcher.ts]
        T03[T-03: package-manager.ts]
        T04[T-04: upstream-issue-url.ts]
    end

    subgraph Wave2[Wave 2 — Adapters]
        T05[T-05: cspell-code-action-provider.ts]
        T06[T-06: cspell-setup-prompt.ts]
    end

    subgraph Wave3[Wave 3 — Wiring]
        T07[T-07: extension.ts]
        T08[T-08: package.json manifest]
    end

    subgraph Wave4[Wave 4 — Docs polish]
        T09[T-09: CHANGELOG.md]
        T10[T-10: README.md]
        T11[T-11: CLAUDE.md root]
        T12[T-12: SMOKE.md]
    end

    subgraph Wave5[Wave 5 — Release]
        T13[T-13: release-vscode-papia skill]
    end

    T01 --> T05
    T02 --> T05
    T04 --> T05
    T02 --> T06
    T03 --> T06
    T05 --> T07
    T06 --> T07
    T07 --> T08
    T08 --> T09
    T08 --> T10
    T08 --> T11
    T08 --> T12
    T09 --> T13
    T10 --> T13
    T11 --> T13
    T12 --> T13
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-02 → T-06 → T-07 → T-08 → T-09 → T-13 (longest chain at ~12-14 hours)

---

## Summary

| Wave      | Tasks                  | Effort     | Dependencies              |
| --------- | ---------------------- | ---------- | ------------------------- |
| 1         | T-01, T-02, T-03, T-04 | M, M, S, S | none — fully parallel     |
| 2         | T-05, T-06             | M, L       | Wave 1 (specific subsets) |
| 3         | T-07, T-08             | M, S       | Wave 2                    |
| 4         | T-09, T-10, T-11, T-12 | S, M, S, S | Wave 3                    |
| 5         | T-13                   | L          | Wave 4                    |
| **Total** | 13                     | ~30 hours  |                           |

Note: ADR-0014 (would be T-XX in Wave 4) was already authored during Phase 2 of this SDLC pipeline; no separate task needed.

## Testing Strategy

Each task in Waves 1–2 ships with its tests (TDD-first). No separate "testing wave" because:

- All pure-logic modules (Wave 1) have dedicated test files included in their task.
- Both adapter modules (Wave 2) have dedicated test files included in their task.
- Wiring task (T-07) covered by build/typecheck + existing extension test suite passing as a regression gate.
- Manual smoke testing covered by T-12 + T-13 (Runs A/B/C).

If integration tests reveal gaps (e.g., a real `executeCommand('cSpell.addWordToWorkspaceDictionary')` behaves differently than mocked), add follow-up tasks to a Phase 5 Next Steps list.
