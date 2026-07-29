# vscode-papia v0.3.0 Implementation Plan

**Spec:** 039-vscode-papia-cspell-vocab
**Created:** 2026-05-13
**Architecture:** Path 2 — Separate `papia.vocabulary.txt` (locked via `/core:think` deliberation on 2026-05-13)

---

## Overview

vscode-papia v0.3.0 ships three workstreams as one release:

1. **CHANGELOG fill + version bump** for PR #87 changes already merged to main.
2. **Setup-Prompt Feature (A)** — one-time notification on first activation in a Kriolu workspace where `streetsidesoftware.code-spell-checker` is installed but `@papia/cspell-kea` is not wired.
3. **Vocabulary CodeAction Feature (B)** — `CodeActionProvider` on `cSpell`-sourced diagnostics that lets the user add Kriolu words to a new `papia.vocabulary.txt` (which `.cspell.json` is auto-wired to consume).

Architecture decision settled before coding: **Path 2** (separate vocabulary file) chosen over Path 1 (extending `papia.glossary.json`). Rationale captured in [ADR-0014](../../../docs/adr/0014-papia-vocabulary-architecture.md). Key load-bearing reason: don't break `papia.glossary.json` v1.0 schema locked yesterday (Spec 036 W5); additive new format has zero impact on existing consumers.

---

## Technical Architecture

### Component Structure

```
┌──────────────────────────────────────────────────────────────────────┐
│  packages/vscode-papia/src/extension.ts (activate)                   │
│                                                                       │
│  ┌─ existing ──────────────────┐  ┌─ NEW ─────────────────────────┐  │
│  │ AlupecCodeActionProvider    │  │ CspellCodeActionProvider       │  │
│  │   filters source==='alupec' │  │   filters source==='cSpell'    │  │
│  └─────────────────────────────┘  └────────────────────────────────┘  │
│                                                                       │
│  ┌─ NEW ───────────────────────────────────────────────────────────┐ │
│  │ maybeShowSetupPrompt(context)                                    │ │
│  │  ├─ kriolu-detection.isKriolu(activeDoc)?                        │ │
│  │  ├─ vscode.extensions.getExtension('streetsidesoftware...')?     │ │
│  │  ├─ cspell-config-patcher.hasCspellKeaImport(uri)?               │ │
│  │  └─ workspaceState.get('alupec.setupPromptDone')?                │ │
│  └─────────────────────────────────────────────────────────────────┘ │
│                                                                       │
│  ┌─ NEW commands registered ───────────────────────────────────────┐ │
│  │ alupec.addToVocabulary, alupec.suggestUpstream,                  │ │
│  │ alupec.ignoreCspellHere, alupec.setupCspell                      │ │
│  └─────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
        │                                       │
        ▼                                       ▼
┌────────────────────────────────┐  ┌─────────────────────────────────┐
│ src/cspell-setup-prompt.ts     │  │ src/adapters/                   │
│  - notification flow            │  │   cspell-code-action-provider.ts│
│  - workspace inspection         │  │  - implements CodeActionProvider│
│  - dispatch to patcher + pm     │  │  - emits 3 CodeAction[]         │
└────────────────────────────────┘  └─────────────────────────────────┘
        │                                       │
        └───────────┬───────────────────────────┘
                    ▼
        ┌─────────────────────────────────────────────────────────┐
        │ src/cspell-config-patcher.ts                            │
        │  - readCspellConfig (jsonc-parser tolerant)             │
        │  - hasCspellKeaImport                                   │
        │  - ensureCspellKeaImport                                │
        │  - ensureProjectVocabularyDict                          │
        │  - writeCspellConfig (idempotent, preserves user keys)  │
        └─────────────────────────────────────────────────────────┘
                    │
        ┌───────────┼──────────────────────┬──────────────────────┐
        ▼           ▼                      ▼                      ▼
┌──────────────┐ ┌──────────────────┐ ┌─────────────────┐ ┌─────────────┐
│ src/         │ │ src/vocabulary-  │ │ src/upstream-   │ │ vscode.cmds.│
│ package-     │ │ file.ts          │ │ issue-url.ts    │ │ executeCmd  │
│ manager.ts   │ │  - readVocab     │ │  - buildIssueUrl│ │ ('cSpell.   │
│  - detectPM  │ │  - sortedInsert  │ │   (URL-encoded) │ │  addWordTo  │
│  - installCmd│ │  - writeVocab    │ │                 │ │  Workspace  │
└──────────────┘ │   (atomic)       │ └─────────────────┘ │  Dictionary │
                 └──────────────────┘                     │  ', word)   │
                                                          └─────────────┘
```

### Data Flow

**A. Setup Prompt (activation):**

```
extension.activate(context)
  └─> maybeShowSetupPrompt(context)
       ├─ pre-flight bails if any guard fails (setting=never, done flag, no Kriolu file, no cSpell ext, kea already imported)
       └─> window.showInformationMessage(msg, "Set up", "Not now", "Don't show in this workspace")
            ├─ "Set up"   → runSetup(workspaceUri)
            │     ├─ inspectWorkspace → { hasCspellJson, hasPackageJson, hasKeaInNodeModules, packageManager }
            │     ├─ if !hasKeaInNodeModules && hasPackageJson:
            │     │    └─> withProgress("Installing @papia/cspell-kea...")
            │     │         └─> spawn(installCommand(pm, "@papia/cspell-kea", asDev=true))
            │     ├─ patcher.ensureCspellKeaImport(workspaceUri)
            │     └─ window.showInformationMessage("✓ cspell-kea wired. Reload?", "Reload")
            │          └─ "Reload" → vscode.commands.executeCommand('workbench.action.reloadWindow')
            ├─ "Not now"  → no-op (no state mutation; re-fires next activation)
            └─ "Don't show in this workspace"
                  → context.workspaceState.update('alupec.setupPromptDone', true)
```

**B. Vocabulary CodeAction (`source === 'cSpell'` diagnostic on Kriolu file):**

```
CspellCodeActionProvider.provideCodeActions(doc, range, ctx)
  └─ filter ctx.diagnostics where source === 'cSpell' AND krioluDetection.isKriolu(doc)
       └─> emit CodeAction[]:
            ├─ "Add to project vocabulary"     → command: alupec.addToVocabulary  | args: { doc, word }
            ├─ "Suggest for Kriolu dictionary" → command: alupec.suggestUpstream  | args: { doc, word, line }
            └─ "Ignore here only"              → command: alupec.ignoreCspellHere | args: { doc, word, range }

alupec.addToVocabulary handler:
  ├─ vocabulary-file.sortedInsert(workspaceUri, word)              // atomic via WorkspaceEdit
  ├─ cspell-config-patcher.ensureProjectVocabularyDict(workspaceUri) // idempotent
  ├─ vscode.commands.executeCommand('cSpell.addWordToWorkspaceDictionary', word)  // live clear
  └─ window.showInformationMessage(`Added '${word}' to project vocabulary.`)

alupec.suggestUpstream handler:
  ├─ {everything addToVocabulary does, so the local diagnostic clears}
  ├─ const url = upstream-issue-url.buildUpstreamIssueUrl({ word, contextSentence: extractSentence(doc, line), fileRelativePath })
  ├─ try { await vscode.env.openExternal(vscode.Uri.parse(url)); }
  │  catch { window.showInformationMessage(`Could not open browser. Copy this URL: ${url}`) }
  └─ window.showInformationMessage(`Word added locally + Issue opened for upstream review.`)

alupec.ignoreCspellHere handler:
  ├─ if extensions.getExtension('streetsidesoftware.code-spell-checker') has cSpell.addIgnoreWordToDocumentDictionary command:
  │     vscode.commands.executeCommand('cSpell.addIgnoreWordToDocumentDictionary', word)
  └─ else: window.showInformationMessage(`cSpell version doesn't support 'Ignore here' command. Manually add 'cspell: disable-line' comment.`)
```

### Key Files

| File                                                                | Type    | Purpose                                                                                         |
| ------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------- |
| `packages/vscode-papia/src/extension.ts`                            | ENHANCE | Activate hook registers new provider + commands + setup prompt                                  |
| `packages/vscode-papia/src/cspell-setup-prompt.ts`                  | CREATE  | Notification flow + workspace inspection orchestration                                          |
| `packages/vscode-papia/src/cspell-config-patcher.ts`                | CREATE  | Idempotent JSONC patcher; preserves user keys                                                   |
| `packages/vscode-papia/src/package-manager.ts`                      | CREATE  | Detect pnpm/yarn/npm from lockfile; build install argv                                          |
| `packages/vscode-papia/src/vocabulary-file.ts`                      | CREATE  | Sorted-insert (pt collator), parse, atomic write                                                |
| `packages/vscode-papia/src/upstream-issue-url.ts`                   | CREATE  | Build URL-encoded GitHub Issue URL with prefilled body                                          |
| `packages/vscode-papia/src/adapters/cspell-code-action-provider.ts` | CREATE  | Mirrors AlupecCodeActionProvider; filters source==='cSpell'                                     |
| `packages/vscode-papia/package.json`                                | ENHANCE | Version 0.2.0→0.3.0, new setting `alupec.suggestCspellIntegration`, 4 new command contributions |
| `packages/vscode-papia/CHANGELOG.md`                                | ENHANCE | Promote [Unreleased] → [0.3.0] with full entry set                                              |
| `packages/vscode-papia/README.md`                                   | ENHANCE | Document new features + two-axis distinction                                                    |
| `docs/adr/0014-papia-vocabulary-architecture.md`                    | CREATE  | Architecture decision record for Path 2                                                         |
| `CLAUDE.md` (root)                                                  | ENHANCE | One-line note on glossary vs vocabulary                                                         |

**Test files** (one per new module, plus integration tests for command handlers):

- `cspell-setup-prompt.test.ts`
- `cspell-config-patcher.test.ts`
- `package-manager.test.ts`
- `vocabulary-file.test.ts`
- `upstream-issue-url.test.ts`
- `adapters/cspell-code-action-provider.test.ts`

**Runtime dependency added:** `jsonc-parser@^3.x` (small, MIT, ~50KB) for tolerant `.cspell.json` parsing. Added to `packages/vscode-papia/dependencies` (gets bundled via esbuild).

---

## Implementation Phases

### Phase 1 (Foundation — pure logic modules)

TDD-first. No vscode API surface. Each module < 200 LOC.

- **T-01** `vocabulary-file.ts` + tests — parse, sortedInsert, write
- **T-02** `cspell-config-patcher.ts` + tests — read, ensureImport, ensureDict, write
- **T-03** `package-manager.ts` + tests — detect, installCommand
- **T-04** `upstream-issue-url.ts` + tests — URL builder with URL-encoding

These four can be parallelized — no inter-deps.

### Phase 2 (Adapters — VS Code API wrappers)

- **T-05** `adapters/cspell-code-action-provider.ts` + tests — emit 3 actions, filter on source
- **T-06** `cspell-setup-prompt.ts` + tests — orchestrate notification flow, dispatch on action

Depends on Phase 1 modules. Can be parallelized with each other.

### Phase 3 (Wiring + Manifest)

- **T-07** `extension.ts` activate hook — register provider, commands, setup-prompt
- **T-08** `package.json` — version bump, new setting, 4 command contributions
- **T-09** Integration smoke — manual SMOKE.md Run A in dev host (informally — formal Run A in release phase)

T-07 and T-08 land together; T-09 is the gate.

### Phase 4 (Docs + Release)

- **T-10** `CHANGELOG.md` — promote [Unreleased]→[0.3.0] with full entry set
- **T-11** `README.md` — feature docs + two-axis distinction
- **T-12** `docs/adr/0014-papia-vocabulary-architecture.md` — full ADR
- **T-13** `CLAUDE.md` (root) — one-liner
- **T-14** Update `packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md` — add ~3 new steps for cSpell features (setup prompt fires; vocabulary add clears diagnostic; upstream Issue URL opens correctly)
- **T-15** Release via `release-vscode-papia` skill — Runs A/B/C, build .vsix, draft GH release notes

T-10..T-13 parallelize. T-14 sequential before T-15. T-15 is the release gate.

---

## Dependencies & Risks

### Dependencies

- **Runtime (extension)**: `jsonc-parser@^3.x` — new, small, MIT. For tolerant `.cspell.json` parsing.
- **Workspace (consumer)**: `@papia/cspell-kea@^2.0.0` — already published. Setup-prompt installs it as devDep.
- **Third-party VS Code extension**: `streetsidesoftware.code-spell-checker` — required at runtime for Feature A trigger and Feature B live-clear. Features bail gracefully when absent.
- **Internal**: `@papia/text-core` (existing workspace dep, no changes), `@papia/llm-core` (existing dep, no changes).

### Risks

| Risk                                                                                           | Likelihood | Impact | Mitigation                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------- | ---------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| cSpell command name changes (`cSpell.addWordToWorkspaceDictionary` etc.)                       | Low        | Medium | Wrap each `executeCommand` call in a try/catch; if `getCommands()` doesn't list the expected command, fall back to direct settings-update or graceful no-op with toast |
| User's `.cspell.json` is YAML/JS (not JSON)                                                    | Low        | Low    | Bail with informational message; user keeps manual setup. JSONC tolerance for the common case.                                                                         |
| Workspace-untrusted blocks install in setup-prompt                                             | Medium     | Low    | Existing capability pattern handles this; the file-edit half of "Set up" proceeds; install half shows trust-required toast                                             |
| Multi-root workspaces                                                                          | Low        | Low    | Use `workspaceFolders[0]` only (consistent with glossary watcher); explicit non-goal documented in spec                                                                |
| Cursor/VS Code fork divergence                                                                 | Low        | Low    | SMOKE Run C covers Cursor; provider registration uses standard API                                                                                                     |
| `cSpell.addWordToWorkspaceDictionary` writes to `.vscode/settings.json` not our vocabulary.txt | High       | Low    | Acceptable — we ALSO write to `papia.vocabulary.txt` (durable, project-shared); cSpell's settings-write is the live-clear mechanism. Two writes is intentional         |
| Diff churn on `papia.vocabulary.txt` causes merge conflicts                                    | Low        | Low    | Sorted-insert with pt collator; consistent line endings; deterministic output                                                                                          |

---

## Decision Rationale

**Selected Approach:** Path 2 — separate `papia.vocabulary.txt`

**Alternatives Considered:**

1. **Path 1 (extend `papia.glossary.json`)** — Rejected. Would require breaking the Spec 036 v1.0 schema locked 2026-05-12 (one day before this plan). Coordinated rollout across vscode-papia, Skrebe, and future text-cli. Also a category error: `policy: "vocabulary"` lies about its name since vocabulary isn't a _policy_ but a _record type_. Schema discriminator with silent-skip semantics in `<GlossaryCheck>` is a known smell.

2. **Path 1b (top-level `vocabulary: string[]` in glossary.json)** — Rejected. Dominates Path 1 but still requires v1.0→v1.1 spec amendment one day after lock. Worse: cSpell's `dictionaryDefinitions` cannot natively read a JSON array — would require either a derive-on-build cache file, a custom cSpell dictionary plugin, or duplicating the list into `.cspell.json`'s `words` array. All three add drift risk or operational friction.

3. **Path 3 (skip Papia file; route to `cSpell.addWordToWorkspaceDictionary` only)** — Rejected. Word would live only in `.vscode/settings.json` cSpell config. Invisible to Skrebe, text-cli, future Papia tooling. Wastes the strategic value of a persistent, version-controlled project vocabulary.

**Key Factors:**

- **Reversibility asymmetry**: Path 2 is purely additive — zero changes to any locked schema or existing consumer. If we ever conclude Path 1 is the right answer in 12 months, migrating one .txt file into glossary entries is mechanical. Reverse migration from a schema extension is sticky.
- **Separation of consumers**: Glossary = _normative_ (must/should/avoid translation policy); vocabulary = _descriptive_ (recognized terms). Different semantics, different consumers, clean boundaries.
- **cSpell integration directness**: Path 2's `.cspell.json` → `papia.vocabulary.txt` is a one-hop reference; no derive step or cache invalidation.
- **Schema purity**: Both `papia.glossary.json` schema integrity AND Zod validation remain strict.
- **Discoverability tradeoff accepted**: Two files instead of one. Mitigated by docs (two-axis model in CLAUDE.md + README), CodeAction success messages, and a future "Promote to translation entry" lifecycle CodeAction (spec'd in ADR-0014, deferred to v0.4+).

---

## Design Assets

**Source:** None (VS Code-native UI surfaces only — info notifications, CodeAction lightbulb menu, toast confirmations). No Stitch generation or Figma assets needed.
**Status:** Skipped (no custom UI design).

---

## Research References

**Topic:** N/A — research skipped (architecture locked via `/core:think` deliberation; cSpell mechanism findings already gathered from prior Explore agents).
**Cache:** N/A
**Key Findings (from prior explorations):**

- `cSpell.addWordToWorkspaceDictionary` writes to VS Code workspace settings → live re-lint via `onDidChangeConfiguration` (no reload needed). Source: streetsidesoftware vscode-spell-checker docs.
- Spec 036 v1.0 papia.glossary.json schema locked 2026-05-12; existing consumers (vscode-papia workspace-config.ts, Skrebe ProjectPanel, future text-cli glossary check) depend on it.
- VS Code untrusted-workspace API: `capabilities.untrustedWorkspaces.restrictedConfigurations` already in use for `alupec.configPath`.

**Source:** Prior /core:discuss + /core:think conversation; not re-fetched in Phase 2 (architecture-locked).
