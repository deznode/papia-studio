# vscode-papia v0.4.0 Rebrand Implementation Plan

**Spec:** 044-vscode-papia-rebrand
**Status:** In Progress
**Created:** 2026-05-20
**Architecture:** Clean-break rename + feature-folder restructure (single PR)

---

## Overview

Single PR delivers a clean-break rename of all VS Code extension surfaces (commands, settings, branding, file layout). No migration shim — existing 0.3.2 users lose their `alupec.*` settings and keybindings, communicated via CHANGELOG `### Breaking Changes`. The diagnostic `source: "alupec"` is intentionally preserved as the semantic label of the rule system.

**Why clean break:** the extension is 0.x prerelease, distributed via `.vsix` / GitHub Releases (not Marketplace). Semver 0.x explicitly allows breaking changes on any bump. A migration shim's complexity, bundle weight, and security pitfalls (notably the `restrictedConfigurations` trust-gate window) buy almost no value at this user count and lifecycle stage.

**Why restructure now:** the brief argues for anticipating non-ALUPEC siblings (TM, glossary, ASR integration). Moving 30+ files into feature folders alongside the surface rename amortizes the churn — both diffs happen once, not twice.

---

## Technical Architecture

### Component Structure

```
packages/vscode-papia/
├── package.json                           # Manifest: rename displayName, version, all 10 commands, all 9 settings
├── README.md                              # Editorial pass — Papia Studio branding, new command/setting refs
├── CHANGELOG.md                           # New [0.4.0] entry with prominent ### Breaking Changes section
├── SMOKE.md                               # Runs A/B/C updated for new command/setting names
└── src/
    ├── extension.ts                       # ~30–50 lines: wire deps + call registerAlupec()
    ├── alupec/
    │   ├── index.ts                       # registerAlupec(context, deps) — feature factory
    │   ├── adapters/
    │   │   ├── code-action-provider.ts    # MOVED + papia.suggest ref updated
    │   │   ├── cspell-code-action-provider.ts  # MOVED + 3 command refs updated
    │   │   ├── diagnostic-adapter.ts      # MOVED, no logic change
    │   │   ├── markdown-parser.ts         # MOVED, no logic change
    │   │   └── truncate.ts                # MOVED, no logic change
    │   ├── commands/
    │   │   ├── fix-all.ts                 # MOVED, doc comments updated
    │   │   ├── lint-active.ts             # MOVED, doc comments updated
    │   │   ├── lint-workspace.ts          # MOVED, doc comments updated
    │   │   ├── select-dialect.ts          # MOVED + toast strings rebranded
    │   │   └── suggest.ts                 # MOVED, doc comments updated
    │   ├── cspell-config-patcher.ts       # MOVED, no logic change
    │   ├── cspell-setup-prompt.ts         # MOVED + WORKSPACE_STATE_KEY constant renamed
    │   ├── package-manager.ts             # MOVED, no logic change
    │   ├── upstream-issue-url.ts          # MOVED, no logic change
    │   ├── vocabulary-file.ts             # MOVED, no logic change
    │   └── ui/status-bar.ts               # MOVED + text/tooltip rebranded
    └── shared/
        ├── commands/open-config.ts        # MOVED + toast strings rebranded
        ├── config/loader.ts               # MOVED + SETTINGS_SECTION="papia" + nested keys
        ├── workspace-config.ts            # MOVED (from src/ to src/shared/)
        └── utils/
            ├── concurrency.ts             # MOVED
            ├── debounce.ts                # MOVED
            ├── describe-error.ts          # MOVED
            └── kriolu-detection.ts        # MOVED
```

### Data Flow

```
VS Code activation
       │
       ▼
  extension.ts::activate(ctx)
       │
       ├─► createOutputChannel("Papia Studio")
       ├─► createDiagnosticCollection("alupec")     # source label preserved
       ├─► loader.loadConfig(ctx)                   # reads papia.configPath, papia.alupec.*
       │
       ▼
  registerAlupec(ctx, { output, diagnostics, config, ... })
       │
       ├─► registerCommand("papia.lint", ...)
       ├─► registerCommand("papia.fix", ...)
       ├─► registerCommand("papia.suggest", ...)
       ├─► registerCommand("papia.selectDialect", ...)
       ├─► registerCommand("papia.lintWorkspace", ...)
       ├─► registerCommand("papia.addToVocabulary", ...)
       ├─► registerCommand("papia.suggestUpstream", ...)
       ├─► registerCommand("papia.ignoreCspellHere", ...)
       ├─► registerCommand("papia.setupCspell", ...)
       ├─► registerCommand("papia.openConfig", ...)  # registered here, lives in shared/
       │
       ├─► registerStatusBar(diagnostics)            # "Papia $(check)"
       └─► registerCspellSetupPrompt(ctx)            # workspaceState["papia.setupPromptDone"]
```

### Key Files Summary

| File                                                      | Purpose                | Change                                                                        |
| --------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------- |
| `packages/vscode-papia/package.json`                      | Manifest               | Surgical rename (lines 3, 5, 36, 42–81, 85–154)                               |
| `packages/vscode-papia/src/extension.ts`                  | Activation entry       | Slimmed to wiring layer (~50 lines); body logic moves into `registerAlupec()` |
| `packages/vscode-papia/src/alupec/index.ts`               | ALUPEC feature factory | NEW — `registerAlupec(context, deps)`                                         |
| `packages/vscode-papia/src/shared/config/loader.ts`       | Config loader          | `SETTINGS_SECTION = "papia"`, nested key paths (`alupec.dialect` etc.)        |
| `packages/vscode-papia/src/alupec/ui/status-bar.ts`       | Status bar             | Text/tooltip rebranded; `source !== "alupec"` filter preserved                |
| `packages/vscode-papia/src/alupec/cspell-setup-prompt.ts` | cSpell setup prompt    | `WORKSPACE_STATE_KEY = "papia.setupPromptDone"`                               |
| `packages/vscode-papia/CHANGELOG.md`                      | Changelog              | New `[0.4.0]` entry with `### Breaking Changes`                               |

---

## Implementation Phases

The work breaks into 4 ordered waves. Each wave is independently testable and reviewable.

### Wave 1 — Manifest + Settings Reader Switch

**Scope:** flip every identifier at its declaration site. The codebase will not compile / run end-to-end at the end of this wave (intermediate state).

1. `package.json`: `displayName` → `"Papia Studio"`, `version` → `"0.4.0"`, `contributes.configuration.title` → `"Papia Studio"`
2. `package.json`: rename all 10 command IDs, drop `"ALUPEC: "` prefix from titles, add `category: "ALUPEC"` (× 9) / `category: "Papia"` (× 1)
3. `package.json`: rename all 9 settings keys (`papia.configPath` root + 8 nested under `papia.alupec.*`)
4. `package.json`: `capabilities.restrictedConfigurations` → `["papia.configPath"]`
5. `src/extension.ts:48`: `SETTINGS_SECTION = "papia"`
6. `src/config/loader.ts:42`: `SETTINGS_SECTION = "papia"`
7. `src/config/loader.ts`: setting-key relative paths → `alupec.dialect`, `alupec.strictSpec` (relative to the `papia` section)
8. `src/extension.ts:445/447`: `affectsConfiguration("papia")` / `affectsConfiguration("papia.configPath")`

**Gate:** `jq -e '[.contributes.commands[].command | startswith("papia.")] | all'` passes. `tsc --noEmit` may still fail (commands not yet renamed in src/).

### Wave 2 — Commands, Adapters, Workspace-State Key

**Scope:** rename all command registrations and intra-code command references; restore compilability.

1. `src/extension.ts`: rename all 10 `registerCommand("alupec.X", ...)` → `registerCommand("papia.X", ...)`
2. `src/adapters/code-action-provider.ts:115`: `'alupec.suggest'` → `'papia.suggest'`
3. `src/adapters/cspell-code-action-provider.ts:64/83/101`: 3 command refs renamed
4. `src/cspell-setup-prompt.ts:50`: `WORKSPACE_STATE_KEY = 'papia.setupPromptDone'`
5. Update all 10 test files' command/setting string literals via mechanical find/replace
6. JSDoc comments in `commands/*.ts` and `commands/open-config.ts` updated where they reference command IDs

**Gate:** `pnpm -C packages/vscode-papia type-check` is green. `pnpm -C packages/vscode-papia test` may have brand-string failures but no missing-symbol failures.

### Wave 3 — User-Facing String Rebrand + Feature Registration Test

**Scope:** rebrand every `"ALUPEC"` / `"ALUPEC: ..."` user-visible string; preserve `source: "alupec"`.

1. `src/extension.ts:54`: `createOutputChannel("Papia Studio")`
2. `src/extension.ts:58`: log line `"Papia Studio extension activated"`
3. `src/extension.ts:417,424,429,512–566,731`: ~15 toast/error strings rebranded
4. `src/commands/open-config.ts:44,57`: error + log strings
5. `src/commands/select-dialect.ts:50,75,78`: QuickPick placeholders and info messages
6. `src/ui/status-bar.ts:38,39,47`: text + tooltip strings (verify ≤ 20 chars per memory `vscode_status_bar_activation_race`)
7. Verify by grep: `grep -rn '"ALUPEC' src/ --include='*.ts' | grep -v __tests__` returns only intentional comments/JSDoc, no live strings
8. Verify by grep: `grep -rn "source.*['\"]alupec['\"]" src/` still returns the diagnostic source assignments
9. NEW: `src/__tests__/feature-registration.test.ts` — asserts all 10 `papia.*` commands registered, no `alupec.*` runtime registrations, diagnostic source still `"alupec"`

**Gate:** `pnpm -C packages/vscode-papia test` is fully green. Cold activation latency unchanged.

### Wave 4 — File Restructure + Docs + Release-Skill Refresh

**Scope:** physical moves into feature folders, import-path updates, docs editorial pass. Highest-churn wave but mostly mechanical.

1. Create `src/alupec/`, `src/shared/`, `src/shared/commands/`, `src/shared/config/`, `src/shared/utils/`
2. Move files per the target tree (see Component Structure above)
3. Update all import paths in moved files and any consumers
4. Extract `registerAlupec(context, deps)` factory from current `extension.ts` body into `src/alupec/index.ts`
5. Slim `src/extension.ts` to wiring (~50 lines): create output channel, diagnostic collection, config loader, then call `registerAlupec()`
6. Verify esbuild still emits a single `dist/extension.js`
7. README rewrite — Papia Studio branding, all command/setting refs updated, upgrade callout linking to CHANGELOG
8. CHANGELOG `[0.4.0]` entry with prominent `### Breaking Changes` block: rename tables for 10 commands + 9 settings, "what to do" callout, keybindings note
9. SMOKE.md — update Runs A/B/C for new palette names, setting keys, status-bar text
10. `.claude/skills/release-vscode-papia/`: SKILL.md description, WORKFLOW.md smoke checklist, EXAMPLES.md palette names, TROUBLESHOOTING.md setting key

**Gate:** Full test suite green; manual SMOKE Run A passes; manifest contract `jq` check passes; `release-vscode-papia` skill content reflects new naming.

---

## Dependencies & Risks

### Dependencies

- `@papia/text-core` (provides ALUPEC rule engine) — no version bump, no API contact surface affected by the rename
- `@papia/cspell-kea` (cSpell integration) — no version bump
- `scripts/release-vscode-papia.sh` — used as-is for the eventual `vscode-papia-v0.4.0` tag

### Risks

| Risk                                                  | Likelihood | Impact                   | Mitigation                                                                                                         |
| ----------------------------------------------------- | ---------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Test find/replace misses a literal                    | Med        | Low (caught by test run) | Grep gates at Wave 2 & 3 boundaries; the negative-grep assertions in FR-006 are explicit                           |
| File move breaks an import path                       | Med        | Med (TS error at build)  | `tsc --noEmit` after each batch of moves in Wave 4; treat the move as a series of small commits if tree gets large |
| `keybindings.json` regression unnoticed               | Low        | User irritation          | Documented in CHANGELOG; SMOKE Run A includes a "test default keybinding" step                                     |
| Trust-gate prompt behavior changes                    | Low        | Med (security adjacent)  | SMOKE Run C explicitly exercises untrusted-workspace path with `papia.configPath`                                  |
| Status bar width regression                           | Low        | Cosmetic                 | Check status bar in SMOKE Run A; per memory `vscode_status_bar_activation_race`, keep text ≤ 20 chars              |
| Activation race or timing regression                  | Low        | Med                      | SMOKE Run A; status bar visible within first render tick                                                           |
| Existing dismissed cSpell prompt re-appears for users | High       | Low (one-time annoyance) | Documented in CHANGELOG; acceptable for prerelease                                                                 |

---

## Decision Rationale

**Selected Approach:** Clean-break rename + full feature-folder restructure in a single PR.

**Alternatives Considered:**

1. **Migration shim approach (original brief)** — settings fallback reader + runtime legacy command aliases + one-shot migrator prompt + `deprecationMessage` stubs + extended grace to 0.6.0.
   - **Why not chosen:** Research surfaced a security gap (`restrictedConfigurations` trust window), an unwanted-git-diff failure mode (modal that writes to workspace settings), and a "user skips a version" failure mode (`.vsix` users can jump 0.3.x → 0.5.0). The user judged the complexity not worth it given the prerelease status and small install base.

2. **Incremental, 3 PRs** — separate PRs for migration foundation / manifest rename / restructure.
   - **Why not chosen:** Three times the release ceremony for a coherent change; two extra interim versions on `.vsix` that nobody installs.

3. **Skip restructure, defer feature folders** — rename only, leave flat `src/`.
   - **Why not chosen:** The brief argues correctly that the next non-ALUPEC feature triggers the same reorg, and the rename PR is the natural moment to absorb the churn — both diffs happen once.

**Key Factors:**

- Project is 0.x prerelease and `.vsix`-distributed — semver allows breaking changes; no Marketplace auto-update pressure
- Small user base (single developer + collaborators) — manual reconfiguration after upgrade is acceptable
- Migration shim's complexity is real (research surfaced 5+ pitfalls); avoiding it removes ~250 lines of code and ~40 test cases
- File restructure compounds with the rename — doing both now amortizes the churn

---

## Research References

**Topic:** VS Code extension breaking rebrand: best practices for renaming command IDs and settings keys
**Cache:** `~/.claude/plugins/research/entries/vscode-extension-breaking-rebrand-migration/`
**Key Findings (informing the simplified clean-break decision):**

- vscode-pull-request-github precedent: migrate user-scope silently, never auto-write workspace-scope. Drove the rejection of the three-button modal.
- `restrictedConfigurations` rename is a security gap during any shim window. Removing the shim removes the gap entirely.
- `.vsix`-distributed extensions can have users skip versions; a one-version grace shim is unreliable for that distribution model.
- VS Code Marketplace odd/even minor convention is irrelevant here (we don't publish to Marketplace).
- `contributes.commands[].category` is the officially-recommended palette grouping mechanism; switching from embedded title prefix is strictly better.

**Source:** deep-research skill (cache miss → fresh research via EXA on 2026-05-20)

---

## Design Assets

**Source:** None
**Status:** N/A — this work has no UI design surface beyond the status-bar/output-channel/toast string rebrands, which are governed by FR-005 acceptance criteria, not by new mockups.
