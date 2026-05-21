# vscode-papia v0.4.0 Rebrand — Component Reuse Matrix

**Spec:** 044-vscode-papia-rebrand
**Analysis Date:** 2026-05-20
**Updated:** 2026-05-21 (simplified after user opted for clean-break — migration shim and 4 related FRs dropped)

---

## Summary

| Decision | Count | Components                                                                                                                                                                                                                                                                                                                 |
| -------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 3     | `vscode.Diagnostic.source = "alupec"` label, `scripts/release-vscode-papia.sh`, status-bar item target command                                                                                                                                                                                                             |
| ENHANCE  | 10    | `package.json` manifest, `extension.ts`, `config/loader.ts`, command registrations + adapter cross-references, status-bar UI strings, output channel + log strings, toast strings in commands, `cspell-setup-prompt.ts` workspace-state key constant, tests, `README.md` / `CHANGELOG.md` / `SMOKE.md`, release-skill docs |
| CREATE   | 2     | `src/alupec/index.ts` (`registerAlupec(context, deps)` feature factory), feature-folder layout                                                                                                                                                                                                                             |

**Scope reductions vs. original brief:**

- ~~CREATE: `src/migrations/v1-from-v0.ts`~~ — dropped (clean break, no shim)
- ~~ENHANCE: settings fallback wired into `loader.ts`~~ — dropped
- ~~ENHANCE: workspace-state key migration path~~ — dropped (constant just renamed; users see prompt once on upgrade)
- ~~ENHANCE: dual `deprecationMessage` stubs on legacy setting keys~~ — dropped (legacy keys removed entirely)

---

## REUSE — Use Existing As-Is

### Diagnostic source label `"alupec"`

**Location:** `packages/vscode-papia/src/extension.ts:55`, asserted at `src/ui/status-bar.ts:89` and `src/adapters/code-action-provider.ts:51`.
**Current Purpose:** Identifies diagnostics in the VS Code Problems panel as coming from the ALUPEC rule system.
**Why Reuse:** "ALUPEC" is the orthography spec name, not the product name. Renaming to "papia" would erase the rule-system identity. The product (Papia Studio) hosts the ALUPEC linter; the label correctly identifies the linter.

### `scripts/release-vscode-papia.sh`

**Location:** `scripts/release-vscode-papia.sh`
**Current Purpose:** Tag-driven release script. Reads version from `package.json`, packages `.vsix`, creates draft GH release.
**Why Reuse:** Already name-agnostic — no `"ALUPEC"` references in shell logic, tag prefix is already `vscode-papia-v`. No changes required.

### Status-bar item target command

**Location:** `packages/vscode-papia/src/ui/status-bar.ts` (status-bar item's `.command` field)
**Current Purpose:** Clicking the status bar opens the Problems panel via `workbench.actions.view.problems`.
**Why Reuse:** Built-in VS Code command — unchanged by rebrand.

---

## ENHANCE — Extend Existing

### `packages/vscode-papia/package.json`

**Location:** `packages/vscode-papia/package.json:3–154`
**Current Purpose:** Extension manifest. Declares `displayName`, version, 10 commands, 9 configuration properties, restricted configurations (trust gate).
**Enhancement Needed:**

- `displayName`: `"ALUPEC for Cape Verdean Kriolu"` → `"Papia Studio"`
- `version`: `0.3.2` → `0.4.0`
- `contributes.configuration.title`: `"ALUPEC"` → `"Papia Studio"`
- All 10 command IDs rename `alupec.*` → `papia.*`, drop embedded `"ALUPEC: "` title prefix, add `"category"` field (9 × `"ALUPEC"`, 1 × `"Papia"` for `papia.openConfig`)
- All 9 settings: rename `alupec.configPath` → `papia.configPath` (root) and `alupec.<other>` → `papia.alupec.<other>` (nested under orthography). **Old keys removed entirely** — no `deprecationMessage` stubs.
- `capabilities.restrictedConfigurations`: `["alupec.configPath"]` → `["papia.configPath"]`

**Why Enhance:** Single file, surgical edits — keeps manifest history clean and avoids spurious churn.

### `packages/vscode-papia/src/extension.ts`

**Location:** `packages/vscode-papia/src/extension.ts:48` (constant `SETTINGS_SECTION = "alupec"`), and 10 `vscode.commands.registerCommand(...)` calls at lines 191, 212, 225, 274, 295, 330, 388, 397, 406, 424.
**Current Purpose:** Activation entry. Wires output channel, diagnostic collection, all 10 commands, configuration change listener.
**Enhancement Needed:**

- Flip `SETTINGS_SECTION = "alupec"` → `"papia"` (cascades to all 12 `getConfiguration` call sites)
- Rename 10 command IDs in `registerCommand` calls
- `affectsConfiguration("alupec")` / `affectsConfiguration("alupec.configPath")` → `papia` / `papia.configPath` (lines 445, 447)
- Output channel `"ALUPEC"` → `"Papia Studio"` (line 54)
- Log line `"ALUPEC extension activated"` → `"Papia Studio extension activated"` (line 58)
- ~15 inline `"ALUPEC: ..."` toast/error strings (lines 417, 424, 429, 512–566, 731)
- Extract feature wiring into `registerAlupec(context, deps)` in `src/alupec/index.ts` — slim `extension.ts` to ~50 lines of DI wiring

**Why Enhance:** All command logic stays; only identifiers, user-visible strings, and structural extraction.

### `packages/vscode-papia/src/config/loader.ts`

**Location:** `packages/vscode-papia/src/config/loader.ts:42` (own `SETTINGS_SECTION = "alupec"`), used at line 96/102.
**Current Purpose:** Loads `papia.config.json`, resolves dialect, strictSpec, configPath.
**Enhancement Needed:**

- Flip own `SETTINGS_SECTION = "alupec"` → `"papia"`
- Setting-key relative paths inside the section: `dialect` → `alupec.dialect`, `strictSpec` → `alupec.strictSpec` (because they nest under `papia.alupec.*` from VS Code's perspective). `configPath` stays at the root of the `papia` section.

**Why Enhance:** Same loader logic, one constant flip + two key-path edits.

### Adapter cross-references to commands

**Location:**

- `src/adapters/code-action-provider.ts:115` — `command: 'alupec.suggest'`
- `src/adapters/cspell-code-action-provider.ts:64` — `'alupec.addToVocabulary'`
- `src/adapters/cspell-code-action-provider.ts:83` — `'alupec.suggestUpstream'`
- `src/adapters/cspell-code-action-provider.ts:101` — `'alupec.ignoreCspellHere'`

**Enhancement Needed:** Update 4 literal command IDs to `papia.*` equivalents.
**Why Enhance:** Trivial string replacement; affects the `vscode.CodeAction.command.command` field consumed by VS Code.

### `packages/vscode-papia/src/ui/status-bar.ts`

**Location:** `src/ui/status-bar.ts:38` (status text), `:39` (alt text), `:47` (tooltip), `:83` and `:89` (diagnostic filter — keeps `'alupec'`).
**Enhancement Needed:** User-facing strings `'ALUPEC $(check)'`, `'ALUPEC'`, `'ALUPEC orthography lint'` → `'Papia $(check)'`, `'Papia'`, `'Papia: ALUPEC orthography lint'` (or similar). Keep `d.source !== 'alupec'` filter unchanged.
**Why Enhance:** Surgical text edits; preserves status bar width spec (memory `vscode_status_bar_activation_race`).

### Output channel + log strings

**Location:** `extension.ts:54`, `:58`, `:417`, `:424`, `:429`, `:512–566`, `:566`, `:731`, plus `commands/open-config.ts:44`, `:57`, `commands/select-dialect.ts:50`, `:75`, `:78`.
**Enhancement Needed:** Replace `"ALUPEC: ..."` and `"ALUPEC ..."` user-facing strings with `"Papia Studio: ..."` or `"Papia: ..."`. Programmatic logs that say `"ALUPEC extension activated"` → `"Papia Studio extension activated"`.
**Why Enhance:** Strings only; no behavioral change.

### `packages/vscode-papia/src/cspell-setup-prompt.ts` workspace-state key

**Location:** `src/cspell-setup-prompt.ts:50` — `const WORKSPACE_STATE_KEY = 'alupec.setupPromptDone'`.
**Enhancement Needed:** Change constant to `'papia.setupPromptDone'`. **No migration of the old key value** — existing 0.3.2 users who had dismissed the cSpell setup prompt will see it once more after upgrading. Acceptable for prerelease.
**Why Enhance:** One-line constant change; behavioral cost documented in CHANGELOG.

### Tests (~68 hits across 10 files)

**Location:** `src/**/__tests__/*.test.ts` files. See Phase 0 inventory:

- `ui/__tests__/status-bar.test.ts` (13 hits)
- `adapters/__tests__/code-action-provider.test.ts` (14)
- `adapters/__tests__/diagnostic-adapter.test.ts` (9)
- `config/__tests__/loader.test.ts` (9)
- `commands/__tests__/fix-all.test.ts` (9)
- `adapters/cspell-code-action-provider.test.ts` (4)
- `cspell-setup-prompt.test.ts` (4)
- `commands/__tests__/lint-active.test.ts` (4)
- `commands/__tests__/suggest.test.ts` (1)
- `upstream-issue-url.test.ts` (1)

**Enhancement Needed:** Mechanical find/replace for command IDs (`alupec.suggest` → `papia.suggest`) and setting keys; manual review of assertions to ensure `source: "alupec"` is preserved where the test is testing the diagnostic source (keep) vs where it's testing a settings key or command ID (rename).
**Why Enhance:** Same tests, updated identifiers. No new migration-shim test files needed (FR-004 through FR-007 dropped).

### `README.md`, `CHANGELOG.md`, `SMOKE.md`

**Location:** `packages/vscode-papia/README.md`, `packages/vscode-papia/CHANGELOG.md`, `packages/vscode-papia/SMOKE.md`.
**Enhancement Needed:**

- README: editorial pass — all command/setting references update, upgrade callout linking to CHANGELOG, "Papia Studio" branding in opening paragraph
- CHANGELOG: prominent `## [0.4.0] - 2026-MM-DD` entry with `### Breaking Changes` section: full rename tables (10 commands + 9 settings), "What to do as an existing user" callout (reconfigure settings, update custom keybindings), note on the cSpell setup prompt one-time reappearance. **Historical entries unchanged**.
- SMOKE.md: update command names in steps and setting name in concurrency step; update expected status-bar text

**Why Enhance:** Existing docs — re-write content, keep file location.

### Release skill (`.claude/skills/release-vscode-papia/`)

**Location:** `.claude/skills/release-vscode-papia/SKILL.md`, `WORKFLOW.md`, `EXAMPLES.md`, `TROUBLESHOOTING.md`.
**Enhancement Needed:**

- `SKILL.md:9` — description tweak: "Papia Studio (formerly ALUPEC extension)"
- `WORKFLOW.md:175,179–182` — smoke checklist command/setting names, expected status-bar text
- `EXAMPLES.md` — palette names and setting keys throughout
- `TROUBLESHOOTING.md:122` — `alupec.lintWorkspaceConcurrency` → `papia.alupec.lintWorkspaceConcurrency`

**Why Enhance:** Docs that drive future releases; updating now avoids the next release fighting v0.4.0 conventions.

---

## CREATE — Build New

### `src/alupec/index.ts` (`registerAlupec(context, deps)`)

**Why New:** No existing feature-factory pattern. The current `extension.ts` contains all the command wiring inline; we extract it into a feature factory so future siblings (`registerTm`, `registerGlossary`) follow the same DI shape.

**Similar Components Considered:**

- None — this is a new pattern for the extension.

**Proposed Design:**

```typescript
// src/alupec/index.ts
export interface AlupecDeps {
  output: vscode.OutputChannel;
  diagnostics: vscode.DiagnosticCollection;
  loadConfig: () => Promise<PapiaConfig>;
}

export function registerAlupec(
  context: vscode.ExtensionContext,
  deps: AlupecDeps
): void {
  // Registers all 10 papia.* commands, status bar, cSpell setup prompt
  // Wires diagnostic collection + output channel into command handlers
}
```

`extension.ts` shrinks to ~50 lines: create the shared dependencies (output channel, diagnostic collection, config loader), then call `registerAlupec(context, { output, diagnostics, loadConfig })`. When TM/glossary land, `extension.ts` adds `registerTm(context, ...)` calls in the same shape.

### Feature-folder layout

**Why New:** Current `src/` is flat (`adapters/`, `commands/`, `config/`, `ui/`, `utils/` at the top, with feature-specific files mixed in). The architecture brief proposes:

```
src/
├── extension.ts            # ~50 lines — wire deps, call registerAlupec()
├── alupec/
│   ├── index.ts            # registerAlupec(context, deps)
│   ├── adapters/
│   ├── commands/
│   └── ui/status-bar.ts
└── shared/
    ├── commands/open-config.ts
    ├── config/loader.ts
    ├── workspace-config.ts        # moved from src/workspace-config.ts
    └── utils/{concurrency,debounce,describe-error,kriolu-detection}.ts
```

**Proposed Design:** Move files into feature folders, introduce a `registerAlupec(context, deps)` factory that takes config loader, output channel, diagnostic-collection factory as explicit dependencies (clean DI). The shape readies the codebase for TM (`src/tm/`) and glossary (`src/glossary/`) siblings without further restructure.

---

## Integration Points

| Existing Component                            | Integration Type                                                                        | Notes                                                                                                     |
| --------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `config/loader.ts::loadConfig`                | Called by `extension.ts` at activation, trust-grant, configPath change                  | Reads `papia.configPath`, `papia.alupec.dialect`, `papia.alupec.strictSpec` directly — no fallback reader |
| `cspell-setup-prompt.ts::WORKSPACE_STATE_KEY` | Reads/writes `vscode.ExtensionContext.workspaceState`                                   | Constant flipped to `'papia.setupPromptDone'`; no copy from old key                                       |
| `workspace-config.ts` (spec 036 watcher)      | Watches `papia.glossary.json` via `FileSystemWatcher`, imported by `extension.ts:37–38` | Moves to `src/shared/workspace-config.ts`; one import-path update                                         |
| `scripts/release-vscode-papia.sh`             | Reads `package.json` version, builds + tags + publishes                                 | No change needed                                                                                          |
| `vscode.Diagnostic.source = "alupec"`         | Asserted/filtered in `status-bar.ts`, `code-action-provider.ts`, tests                  | **Preserved** — kept intentionally                                                                        |
| Trust gate (`restrictedConfigurations`)       | VS Code workspace-trust prompt for `papia.configPath`                                   | Renamed to `papia.configPath`; SMOKE Run C verifies the trust prompt flows correctly with the new key     |
