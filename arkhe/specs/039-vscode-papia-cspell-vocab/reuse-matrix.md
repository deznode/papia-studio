# vscode-papia v0.3.0 Component Reuse Matrix

**Spec:** 039-vscode-papia-cspell-vocab
**Analysis Date:** 2026-05-13

---

## Summary

| Decision | Count | Components                                                                                                                                                                                                                                                                                                                   |
| -------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 8     | `extension.ts` activate hook (registration site), `adapters/code-action-provider.ts` (pattern), `workspace-config.ts` (watcher pattern), `kriolu-detection.ts`, `context.workspaceState`, `__tests__/vscode.mock.ts`, SMOKE.md Runs A/B/C, `release-vscode-papia` skill                                                      |
| ENHANCE  | 5     | `extension.ts` (register new provider + setup hook), `package.json` (settings + activationEvents), `CHANGELOG.md`, `README.md`, root `CLAUDE.md`                                                                                                                                                                             |
| CREATE   | 8     | `src/cspell-setup-prompt.ts`, `src/cspell-config-patcher.ts`, `src/package-manager.ts`, `src/adapters/cspell-code-action-provider.ts`, `src/vocabulary-file.ts`, `src/upstream-issue-url.ts`, `docs/adr/0014-papia-vocabulary-architecture.md`, `papia.vocabulary.txt` (file format only — no per-project file in this repo) |

---

## REUSE - Use Existing As-Is

### `packages/vscode-papia/src/extension.ts` (activate hook)

**Location:** `packages/vscode-papia/src/extension.ts:1-200`
**Current Purpose:** Lifecycle hook that registers commands, the `AlupecCodeActionProvider`, status bar, and glossary watcher.
**Why Reuse:** The registration pattern at lines ~91–105 (existing AlupecCodeActionProvider registration) is exactly the right shape for adding a second provider. We're adding _to_ this file, not replacing it.

### `packages/vscode-papia/src/adapters/code-action-provider.ts`

**Location:** `packages/vscode-papia/src/adapters/code-action-provider.ts:36-65`
**Current Purpose:** Defines `AlupecCodeActionProvider` that filters `diagnostic.source === 'alupec'` and emits engine/LLM actions.
**Why Reuse:** Shape (filtering by diagnostic source, returning array of `CodeAction`, no state) is exactly what we need to mirror for cSpell. We don't enhance this file; we create a sibling with the same shape.

### `packages/vscode-papia/src/workspace-config.ts`

**Location:** `packages/vscode-papia/src/workspace-config.ts`
**Current Purpose:** Watches `papia.glossary.json` via `FileSystemWatcher`, hot-reloads on change (Spec 036 W5).
**Why Reuse:** The watcher pattern (`vscode.workspace.createFileSystemWatcher`, `onDidChange`, lifecycle via `context.subscriptions`) is the template for a future `papia.vocabulary.txt` watcher. For v0.3.0 we do NOT need to watch the vocabulary file (cSpell handles dictionary reloads); we only WRITE to it. Watcher pattern reused only for the .cspell.json patcher's idempotency check.

### `packages/vscode-papia/src/utils/kriolu-detection.ts`

**Location:** `packages/vscode-papia/src/utils/kriolu-detection.ts`
**Current Purpose:** Detects Kriolu files by filename pattern, frontmatter, or `alupec.detectKriolu` mode.
**Why Reuse:** Both new features gate on Kriolu detection. Direct call to the existing function.

### `context.workspaceState` (VS Code API)

**Current Purpose:** Per-workspace key-value persistence.
**Why Reuse:** Standard VS Code pattern; used elsewhere in extension. Key for "don't show again": `alupec.setupPromptDone`.

### `packages/vscode-papia/src/__tests__/vscode.mock.ts`

**Current Purpose:** Mock VS Code API for unit tests.
**Why Reuse:** Already mocks `window`, `workspace`, `commands`, `extensions`, `RelativePattern`, `FileSystemWatcher`. New tests reuse these. May need small additions for `vscode.commands.executeCommand` argument capture if not already present.

### `packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md`

**Current Purpose:** Manual smoke test protocol for Runs A (dev host), B (clean .vsix), C (Cursor).
**Why Reuse:** Existing 18-step protocol covers the regression surface. We add ~3 new steps for the cSpell features; no rewrite.

### `release-vscode-papia` skill

**Current Purpose:** Orchestrates per-package release of vscode-papia (CHANGELOG draft from commits, walks SMOKE Runs A/B/C, builds .vsix, prefills GH release notes).
**Why Reuse:** Exists, well-defined, designed for exactly this workflow.

---

## ENHANCE - Extend Existing

### `packages/vscode-papia/src/extension.ts`

**Enhancement Needed:** Register new components in `activate()` after existing config/glossary load.
**Why Enhance:** Single canonical activation site; no reason for a separate entry point.
**Proposed Changes:**

- Import + call `maybeShowSetupPrompt(context)` from new `cspell-setup-prompt.ts`.
- Register `CspellCodeActionProvider` alongside existing `AlupecCodeActionProvider` (same `markdown`/`mdx` languages, same `file` scheme).
- Both additions go behind no-op guards when `alupec.detectKriolu === 'never'` or new settings disabled.

### `packages/vscode-papia/package.json`

**Enhancement Needed:** Add new setting + bump version.
**Proposed Changes:**

- Version `0.2.0 → 0.3.0`.
- New `contributes.configuration.properties` entry: `alupec.suggestCspellIntegration` (string enum `"auto" | "never"`, default `"auto"`, description string).
- No new commands or activation events needed (existing `onLanguage:markdown`/`onLanguage:mdx` already fire).

### `packages/vscode-papia/CHANGELOG.md`

**Enhancement Needed:** Promote `[Unreleased]` to `[0.3.0] — 2026-MM-DD` with all PR #87 + new feature entries; create new empty `[Unreleased]` above.
**Why Enhance:** Follows existing Keep-a-Changelog structure already in file.

### `packages/vscode-papia/README.md`

**Enhancement Needed:** Document the new features and the two-axis (glossary normative / vocabulary descriptive) distinction. Update the cSpell wiring instructions section (lines 41–45 currently) to note that the new setup prompt handles this for users.
**Why Enhance:** README is the discovery surface for users opening the extension's Marketplace page (future) or repo.

### Root `CLAUDE.md` (papia-studio)

**Enhancement Needed:** One-line note distinguishing glossary (normative translation policy) from vocabulary (descriptive recognized terms). Helps future Claude sessions avoid re-conflating these.
**Why Enhance:** Already exists as project AI-context file.

---

## CREATE - Build New

### `packages/vscode-papia/src/cspell-setup-prompt.ts`

**Why New:** No existing module handles workspace-aware setup prompting. The single-responsibility module is small (~150 LOC) but distinct enough that bundling into `extension.ts` would obscure activate-hook lifecycle.
**Similar Components Considered:**

- `extension.ts` — too coarse; activate would grow significantly.
- `workspace-config.ts` — glossary-specific concern, different lifecycle.
  **Proposed Design:**
  Exports `maybeShowSetupPrompt(context)`:

1. Bail if `alupec.suggestCspellIntegration === 'never'`.
2. Bail if `workspaceState.get('alupec.setupPromptDone')`.
3. Check Kriolu detection on any open editor; bail if none.
4. Check `vscode.extensions.getExtension('streetsidesoftware.code-spell-checker')`; bail if undefined.
5. Inspect workspace for `.cspell.json` and parse to check for `@papia/cspell-kea` import; bail if already present.
6. Show notification with three actions; route response to inspect+act flow.

### `packages/vscode-papia/src/cspell-config-patcher.ts`

**Why New:** Idempotent JSON patcher with strict key-preservation semantics — non-trivial enough to deserve isolation + dedicated tests.
**Proposed Design:**

- `readCspellConfig(workspaceUri): Promise<CspellConfig | null>` — locate `.cspell.json` / `cspell.json` / `cspell.config.json` (priority order); parse with JSONC tolerant for trailing commas.
- `ensureCspellKeaImport(config): CspellConfig` — append `"@papia/cspell-kea/cspell-ext.json"` to `import[]` if absent.
- `ensureProjectVocabularyDict(config): CspellConfig` — add the `dictionaryDefinitions` + `dictionaries` entries for `papia-project` if absent.
- `writeCspellConfig(workspaceUri, config): Promise<void>` — write back preserving user keys + pretty-print stable.
- Auto-create with banner if missing.

### `packages/vscode-papia/src/package-manager.ts`

**Why New:** Small, focused detection. Could live inline but isolating lets us test the detection table.
**Proposed Design:**

- `detectPackageManager(workspaceUri): "pnpm" | "yarn" | "npm" | "bun" | null` — detect by lockfile presence in priority order (`pnpm-lock.yaml`, `yarn.lock`, `package-lock.json`, `bun.lockb`).
- `installCommand(pm: PackageManager, pkg: string, asDev: boolean): string[]` — returns argv array for `child_process.spawn`.

### `packages/vscode-papia/src/adapters/cspell-code-action-provider.ts`

**Why New:** Distinct from `AlupecCodeActionProvider` (different diagnostic source, different action set, different downstream side effects).
**Similar Components Considered:**

- Existing `AlupecCodeActionProvider` — wrong source filter; combining via branching would muddy single-responsibility.
  **Proposed Design:**
- Implements `vscode.CodeActionProvider`.
- `provideCodeActions(document, range, context)`:
  - Filter `context.diagnostics` where `source === 'cSpell'` AND `kriolu-detection.isKriolu(document)`.
  - For each, emit up to three `CodeAction`s: Add-to-vocabulary, Suggest-upstream, Ignore-here. Each action's `command` points to a new VS Code command we register in `extension.ts`.

### `packages/vscode-papia/src/vocabulary-file.ts`

**Why New:** Sorted-insert + parse for a new file format.
**Proposed Design:**

- `readVocabulary(uri): Promise<{ words: Set<string>, header: string[] }>` — parse `#`-comment lines as header, accumulate words into a Set.
- `sortedInsert(word: string, words: Set<string>): { changed: boolean, sorted: string[] }` — Intl.Collator(`pt`, { sensitivity: 'base' }) sort; idempotent when word present.
- `writeVocabulary(uri, header, words): Promise<void>` — UTF-8, LF, trailing newline. Atomic via `WorkspaceEdit` (undo-friendly).

### `packages/vscode-papia/src/upstream-issue-url.ts`

**Why New:** Small URL builder; isolating keeps URL-encoding logic in one place with tests.
**Proposed Design:**

- `buildUpstreamIssueUrl(params: { word, contextSentence, fileRelativePath })`: returns prefilled GitHub Issue URL targeting `deznode/papia-studio` (or `joaquimscosta/papia-studio` — confirm in Phase 2).
- Issue body includes word, context sentence, file path, suggested POS as TODO checkbox, and a checklist for the reviewer (Kriolu-fluent verification, ALUPEC compliance, etc.).
- URL-encodes all dynamic fields.

### `docs/adr/0014-papia-vocabulary-architecture.md`

**Why New:** Documents the Path 2 architecture decision from `/core:think`. Lightweight ADR per project convention. Numbered after existing ADR-0013 (ALUPEC "and" rule, 2026-05-13).
**Proposed Design:**

- Decision: `papia.vocabulary.txt` (separate file) over extending `papia.glossary.json`.
- Rationale: reversibility (don't break locked spec 036 v1.0), separation of concerns (translation policy vs descriptive vocabulary), cSpell integration directness.
- Consequences: future "Promote to translation entry" lifecycle CodeAction (deferred); Skrebe vocab-recognition reads same file (roadmap); two-axis documentation needed.

### `papia.vocabulary.txt` (file format spec only)

**Why New:** New file format. The format itself is part of v0.3.0, but no per-project file is added to _this_ repo (papia-studio doesn't author a vocabulary; consumer repos like skola.dev do).
**Proposed Design:**
See FR-003 acceptance criteria for the format spec.

---

## Integration Points

| Existing Component                      | Integration Type                         | Notes                                                                                                                                                                      |
| --------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `streetsidesoftware.code-spell-checker` | External — calls into                    | `vscode.commands.executeCommand('cSpell.addWordToWorkspaceDictionary', word)` for live diagnostic clear; `cSpell.addIgnoreWordToDocumentDictionary` for "Ignore here only" |
| `@papia/cspell-kea`                     | External — installs / wires              | Added as workspace devDep by setup-prompt; imported in `.cspell.json`                                                                                                      |
| `@papia/text-core` ALUPEC wordlist      | External — references via upstream Issue | "Suggest for Kriolu dictionary" action opens an Issue against the canonical wordlist; no in-code coupling                                                                  |
| `papia.glossary.json` (Spec 036)        | Parallel — no coupling                   | Glossary stays translation-only; vocabulary stays separate. ADR-0014 documents the boundary                                                                                |
| `release-vscode-papia` skill            | Calls into                               | Invoked at the end of Phase 4 to ship the .vsix                                                                                                                            |
| `kriolu-detection.ts`                   | Calls into                               | Both new features gate on its result                                                                                                                                       |
| Existing `AlupecCodeActionProvider`     | Coexists                                 | Two providers register for the same file types; VS Code dispatches by diagnostic source naturally                                                                          |

---

## Risks identified for Phase 2

- **cSpell command name reliability** — `cSpell.addWordToWorkspaceDictionary` is documented; `cSpell.addIgnoreWordToDocumentDictionary` may have changed names across cSpell versions. Phase 2 should add a command-existence guard and graceful fallback.
- **JSONC vs JSON in `.cspell.json`** — Users may have `.cspell.json` with comments. Patcher should use a tolerant JSONC parser; `jsonc-parser` is a common pick and is small. Phase 2 decides parser vs. error-on-comments.
- **Cursor (fork of VS Code) compatibility** — `vscode.extensions.getExtension('streetsidesoftware.code-spell-checker')` should work identically; SMOKE Run C covers it.
- **Untrusted workspace gating** — `npm install` inside an untrusted workspace is unsafe; existing capabilities pattern handles this. Phase 2 confirms the exact API call.
