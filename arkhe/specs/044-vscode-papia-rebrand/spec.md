# vscode-papia v0.4.0 Rebrand Specification

**Spec ID:** 044-vscode-papia-rebrand
**Status:** Complete
**Created:** 2026-05-20
**Completed:** 2026-05-21

---

## Overview

Rebrand the VS Code extension from "ALUPEC for Cape Verdean Kriolu" to **Papia Studio** in a single prerelease minor bump (`0.3.2` → `0.4.0`). Clean-break rename — no migration shim, no legacy command aliases, no settings fallback reader. Full surface change:

- `displayName` and `contributes.configuration.title` rebranded
- All 10 command IDs renamed `alupec.*` → `papia.*`, palette grouping moved from embedded title prefix to VS Code's `category` field
- All 9 settings keys renamed (`papia.configPath` at root + 8 nested under `papia.alupec.*`)
- File layout restructured into feature folders (`src/alupec/`, `src/shared/`)
- User-facing strings rebranded to "Papia Studio" / "Papia: …"

The semantic diagnostic `source: "alupec"` is preserved.

**Driver:** anticipate non-ALUPEC siblings (TM, glossary, ASR integration) and migrate one feature's surface now rather than a growing one. We are still 0.x prerelease — breaking changes are acceptable and communicated via CHANGELOG `## Breaking Changes`.

---

## Functional Requirements

### FR-001: Manifest rebrand

**Description:** Update `packages/vscode-papia/package.json` to reflect the Papia Studio brand and prerelease version bump.

**Acceptance Criteria:**

- [ ] `displayName` is `"Papia Studio"`
- [ ] `version` is `"0.4.0"`
- [ ] `name` remains `"vscode-papia"`
- [ ] `publisher` remains `"joaquimscosta"` (marketplace migration deferred)
- [ ] `contributes.configuration.title` is `"Papia Studio"`
- [ ] `categories` array (`["Linters", "Programming Languages"]`) unchanged
- [ ] `capabilities.restrictedConfigurations` lists `"papia.configPath"` only (no legacy entry)

### FR-002: Command IDs renamed with `category` field

**Description:** Rename all 10 contributed command IDs from `alupec.*` to `papia.*`, remove the embedded `"ALUPEC: "` prefix from each title, and use VS Code's `category` field for palette grouping. All cspell-kea commands stay grouped under `category: "ALUPEC"`; `papia.openConfig` is the only command under `category: "Papia"`.

**Rename map:**

| Old                       | New                      | Category |
| ------------------------- | ------------------------ | -------- |
| `alupec.lint`             | `papia.lint`             | `ALUPEC` |
| `alupec.lintWorkspace`    | `papia.lintWorkspace`    | `ALUPEC` |
| `alupec.fix`              | `papia.fix`              | `ALUPEC` |
| `alupec.suggest`          | `papia.suggest`          | `ALUPEC` |
| `alupec.selectDialect`    | `papia.selectDialect`    | `ALUPEC` |
| `alupec.addToVocabulary`  | `papia.addToVocabulary`  | `ALUPEC` |
| `alupec.suggestUpstream`  | `papia.suggestUpstream`  | `ALUPEC` |
| `alupec.ignoreCspellHere` | `papia.ignoreCspellHere` | `ALUPEC` |
| `alupec.setupCspell`      | `papia.setupCspell`      | `ALUPEC` |
| `alupec.openConfig`       | `papia.openConfig`       | `Papia`  |

**Acceptance Criteria:**

- [ ] All 10 commands in `contributes.commands` start with `papia.`
- [ ] No command `title` contains `"ALUPEC: "` (palette renders the category prefix automatically)
- [ ] `papia.openConfig` has `category: "Papia"`; all others have `category: "ALUPEC"`
- [ ] All 10 corresponding `vscode.commands.registerCommand()` calls in `src/` use the new IDs
- [ ] Adapter cross-references (`code-action-provider.ts`, `cspell-code-action-provider.ts`) use the new IDs
- [ ] Manifest contract test: `jq -e '[.contributes.commands[].command | startswith("papia.")] | all'` exits 0
- [ ] No legacy `alupec.*` command IDs registered at runtime (clean break — no aliases)

### FR-003: Settings keys renamed (clean break — old keys removed)

**Description:** Rename all 9 contributed configuration properties. `configPath` becomes the only root-level extension setting (`papia.configPath`); the 8 orthography-scoped settings nest under `papia.alupec.*`. Old `alupec.*` keys are completely removed from `contributes.configuration` — no `deprecationMessage` stubs, no dual declarations.

**Rename map:**

| Old                               | New                                     |
| --------------------------------- | --------------------------------------- |
| `alupec.configPath`               | `papia.configPath`                      |
| `alupec.dialect`                  | `papia.alupec.dialect`                  |
| `alupec.strictSpec`               | `papia.alupec.strictSpec`               |
| `alupec.detectKriolu`             | `papia.alupec.detectKriolu`             |
| `alupec.debounceMs`               | `papia.alupec.debounceMs`               |
| `alupec.treatWarningsAsErrors`    | `papia.alupec.treatWarningsAsErrors`    |
| `alupec.enableLLMSuggest`         | `papia.alupec.enableLLMSuggest`         |
| `alupec.lintWorkspaceConcurrency` | `papia.alupec.lintWorkspaceConcurrency` |
| `alupec.suggestCspellIntegration` | `papia.alupec.suggestCspellIntegration` |

**Acceptance Criteria:**

- [ ] All 9 settings declared in `contributes.configuration.properties` under the new keys
- [ ] No `alupec.*` setting keys remain in `contributes.configuration.properties`
- [ ] `SETTINGS_SECTION` constant in `extension.ts:48` is `"papia"`
- [ ] `SETTINGS_SECTION` constant in `config/loader.ts:42` is `"papia"`
- [ ] All `getConfiguration(SETTINGS_SECTION)` call sites resolve to the new section
- [ ] Setting-key lookups inside `loader.ts` use the new nested paths (`alupec.dialect`, `alupec.strictSpec`, etc., relative to the `papia` section)
- [ ] `affectsConfiguration("alupec")` listeners switched to `"papia"`; the configPath check listens on `"papia.configPath"`
- [ ] Existing 0.3.2 users will lose their `alupec.*` settings on upgrade — documented in CHANGELOG

### FR-004: Feature-folder restructure

**Description:** Move source files into feature folders to ready the codebase for non-ALUPEC siblings.

**Target tree:**

```
packages/vscode-papia/src/
├── extension.ts                  # ~30–50 lines — wire deps, call registerAlupec()
├── alupec/
│   ├── index.ts                  # registerAlupec(context, deps)
│   ├── adapters/
│   │   ├── code-action-provider.ts
│   │   ├── cspell-code-action-provider.ts
│   │   ├── diagnostic-adapter.ts
│   │   ├── markdown-parser.ts
│   │   └── truncate.ts
│   ├── commands/
│   │   ├── fix-all.ts
│   │   ├── lint-active.ts
│   │   ├── lint-workspace.ts
│   │   ├── select-dialect.ts
│   │   └── suggest.ts
│   ├── cspell-config-patcher.ts
│   ├── cspell-setup-prompt.ts
│   ├── package-manager.ts
│   ├── upstream-issue-url.ts
│   ├── vocabulary-file.ts
│   └── ui/status-bar.ts
└── shared/
    ├── commands/open-config.ts
    ├── config/loader.ts
    ├── workspace-config.ts
    └── utils/
        ├── concurrency.ts
        ├── debounce.ts
        ├── describe-error.ts
        └── kriolu-detection.ts
```

**Acceptance Criteria:**

- [ ] `extension.ts` is ≤ 60 lines and contains no business logic — only DI wiring and `registerAlupec()` call
- [ ] `registerAlupec(context, deps)` takes explicit dependencies: config loader, output channel, diagnostic-collection factory
- [ ] All imports in moved files updated; `tsc --noEmit` succeeds
- [ ] All existing test files moved alongside their subject under `__tests__/` and import paths updated
- [ ] esbuild bundle still emits a single `dist/extension.js`
- [ ] No deep relative imports cross feature boundaries except via `shared/`
- [ ] No `src/migrations/` folder (out of scope — clean break)

### FR-005: User-facing string rebrand

**Description:** Replace `"ALUPEC"` / `"ALUPEC: ..."` literals in the output channel name, status bar, toasts, error messages, and activation log lines with `"Papia Studio"` / `"Papia: ..."` equivalents. **Preserve** `vscode.Diagnostic.source = "alupec"` and the corresponding filters in `status-bar.ts` and `code-action-provider.ts`.

**Acceptance Criteria:**

- [ ] Output channel created as `"Papia Studio"` (was `"ALUPEC"`)
- [ ] Activation log line says `"Papia Studio extension activated"`
- [ ] Status bar text is `"Papia $(check)"` / `"Papia"` (was `"ALUPEC $(check)"` / `"ALUPEC"`); width stays under ~20 chars per memory `vscode_status_bar_activation_race`
- [ ] Status bar tooltip mentions both `"Papia"` (brand) and the underlying `"ALUPEC orthography lint"` purpose
- [ ] All toasts in `extension.ts`, `commands/open-config.ts`, `commands/select-dialect.ts` use `"Papia"` / `"Papia Studio"` prefixes
- [ ] `vscode.Diagnostic.source` remains `"alupec"` (verified by grep)
- [ ] Internal `workspaceState` key in `cspell-setup-prompt.ts` renamed to `"papia.setupPromptDone"` (existing 0.3.2 users who'd dismissed the prompt will see it once more on upgrade — documented in CHANGELOG, acceptable for prerelease)

### FR-006: Tests updated for new IDs (diagnostic source preserved)

**Description:** Update all hardcoded `alupec.*` command IDs and setting keys in test files; preserve assertions that test `diagnostic.source === "alupec"`. Add a feature-registration contract test.

**Acceptance Criteria:**

- [ ] No test file contains the literal `"alupec.lint"`, `"alupec.fix"`, `"alupec.suggest"`, `"alupec.selectDialect"`, `"alupec.openConfig"`, `"alupec.lintWorkspace"`, `"alupec.addToVocabulary"`, `"alupec.suggestUpstream"`, `"alupec.ignoreCspellHere"`, `"alupec.setupCspell"`
- [ ] No test file contains the literal `"alupec.configPath"`, `"alupec.dialect"`, `"alupec.strictSpec"`, `"alupec.detectKriolu"`, `"alupec.debounceMs"`, `"alupec.treatWarningsAsErrors"`, `"alupec.enableLLMSuggest"`, `"alupec.lintWorkspaceConcurrency"`, `"alupec.suggestCspellIntegration"`
- [ ] Assertions like `expect(diagnostic.source).toBe("alupec")` are unchanged
- [ ] New: `src/__tests__/feature-registration.test.ts` asserts all 10 commands registered with `papia.*` IDs and no duplicate command IDs; verifies the diagnostic `source: "alupec"` constant
- [ ] `pnpm -C packages/vscode-papia test` is green

### FR-007: Documentation and release-skill updates

**Description:** Refresh `README.md`, `CHANGELOG.md`, `SMOKE.md`, and the `release-vscode-papia` Claude skill to reflect the new brand and command/setting names. Historical CHANGELOG entries for v0.1.x–v0.3.x stay as-written.

**Acceptance Criteria:**

- [ ] `packages/vscode-papia/README.md` — every setting and command reference uses the new name; "Papia Studio" branding in opening paragraph; CHANGELOG link in upgrade section
- [ ] `packages/vscode-papia/CHANGELOG.md` — new `## [0.4.0] - 2026-MM-DD` entry with prominent `### Breaking Changes` section containing both full rename tables (10 commands + 9 settings), a one-paragraph "What to do as an existing user" callout, and a note that custom `keybindings.json` entries for `alupec.*` will need to be updated manually; v0.3.2 and earlier entries unchanged
- [ ] `packages/vscode-papia/SMOKE.md` — Runs A/B/C updated for new command palette names, setting keys, and status-bar text
- [ ] `.claude/skills/release-vscode-papia/SKILL.md` — description references "Papia Studio (formerly ALUPEC extension)"
- [ ] `.claude/skills/release-vscode-papia/WORKFLOW.md` — smoke checklist command names and setting names updated; expected status-bar text updated
- [ ] `.claude/skills/release-vscode-papia/EXAMPLES.md` — palette names and setting keys updated
- [ ] `.claude/skills/release-vscode-papia/TROUBLESHOOTING.md` — `alupec.lintWorkspaceConcurrency` → `papia.alupec.lintWorkspaceConcurrency`

### FR-008: Release-script reuse verification

**Description:** Confirm `scripts/release-vscode-papia.sh` ships unchanged. The script is already tag-driven (`vscode-papia-v*` prefix) and reads version from `package.json` at runtime, so the rename is invisible to it.

**Acceptance Criteria:**

- [ ] `scripts/release-vscode-papia.sh` has zero diff in this PR
- [ ] Dry-run / manual review confirms the new `0.4.0` version reads correctly
- [ ] Tag `vscode-papia-v0.4.0` is the target for the release

---

## Non-Functional Requirements

### NFR-001: Clean-break communication (no in-product migration)

- No migration shim, no fallback reader, no legacy command aliases, no auto-migration prompt
- Communication channel is the CHANGELOG `### Breaking Changes` section and the README upgrade note — that's it
- Users with custom `keybindings.json` entries for `alupec.*` lose those bindings; documented but not auto-fixed
- Users with `alupec.*` in `.vscode/settings.json` or user settings lose those values; documented but not auto-migrated
- Users who'd previously dismissed the cSpell setup prompt will see it once more on upgrade; minor regression accepted for prerelease

### NFR-002: No test regression

- All current 195 tests (after find/replace updates) plus the new feature-registration test pass: `pnpm -C packages/vscode-papia test`
- Type check is green: `pnpm -C packages/vscode-papia type-check` (or workspace equivalent)
- Lint is green: `pnpm lint`

### NFR-003: No activation regression

- Cold activation time on the SMOKE.md fixture is within 10% of `v0.3.2` baseline (manual check during Run A)
- Status bar item visible within the first render tick (per memory `vscode_status_bar_activation_race`)

### NFR-004: Trust-gate behavior preserved

- The renamed `papia.configPath` is correctly listed in `capabilities.restrictedConfigurations`
- SMOKE Run C (workspace trust path) confirms the trust prompt appears on first open of an untrusted workspace with a `papia.configPath` setting
- Auto-reload on trust grant continues to work (per recent fix in commit `2b4f0ad`)

### NFR-005: Marketplace publish decision deferred

- `publisher: joaquimscosta` retained for `v0.4.0`
- Any move to `publisher: deznode` is a separate decision documented in a future spec or marketplace ADR
- This spec does NOT publish to Marketplace; ship a draft GH release per existing release flow

---

## Constraints

### Compatibility

- **Clean-break upgrade.** Users upgrading from `0.3.2` lose their `alupec.*` settings, custom `keybindings.json` entries for `alupec.*` commands, and their dismissed cSpell-setup prompt state. All documented in CHANGELOG; no auto-migration provided.
- The on-disk `papia.config.json` file (project-level config; not VS Code settings) is unaffected — that file uses its own schema, not VS Code settings.

### Performance

- No new dependencies; bundle size unchanged within ±5%
- Activation does no synchronous I/O beyond what already exists

### Security

- Trust-gated `papia.configPath` cannot be set from workspace scope in untrusted workspaces (VS Code enforces this via `restrictedConfigurations`)
- Removing the old `alupec.configPath` key from `restrictedConfigurations` is safe because the old key is also removed from `contributes.configuration` — VS Code will not surface it as a settable key at all

### Dependencies

- None added or removed

---

## Out of Scope

- Migration shim (settings fallback reader, legacy command aliases, one-shot settings migrator prompt) — **clean break, no shim**
- `workspaceState` / `globalState` key migration — keys are simply renamed; users see prompts again, accepted for prerelease
- `deprecationMessage` stubs on old setting keys — **clean break, no stubs**
- Marketplace publication (deferred per NFR-005)
- Publisher rename to `deznode` (deferred)
- Any TM, glossary, or ASR feature work (the rebrand merely readies the structure for these)
- Changes to the underlying ALUPEC rule system in `@papia/text-core` or `@papia/cspell-kea` packages
- Renaming `vscode.Diagnostic.source = "alupec"` (intentionally preserved per FR-005)

---

## Assumptions

- Target version is `0.4.0` (next prerelease minor after current `0.3.2`)
- Single PR delivers all 8 FRs (no incremental shipping of partial renames)
- CHANGELOG date placeholder `2026-MM-DD` is filled when the PR is ready to merge
- Existing `papia.config.json` schema is untouched
- All current 195 unit tests can be updated via find/replace + manual review; no test should require redesign
- Project is in 0.x prerelease — breaking changes communicated via CHANGELOG are sufficient
