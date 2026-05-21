# vscode-papia cSpell Dictionary Bundling Specification

**Spec ID:** 045-vscode-papia-cspell-bundling
**Status:** Complete (merged in [#101](https://github.com/deznode/papia-studio/pull/101) on 2026-05-21; T-09 smoke test PENDING-USER, ships in `vscode-papia@0.3.2`)
**Created:** 2026-05-21
**ADR:** [ADR-0016](../../../docs/adr/0016-bundle-kriolu-dictionary-via-cspell-extension-api.md) (Accepted 2026-05-21)
**Research:** [docs/30-research/cspell-vscode-dict-arch.md](../../../docs/30-research/cspell-vscode-dict-arch.md)
**Summary:** [SUMMARY.md](./SUMMARY.md)

---

## Summary

Implement ADR-0016: bundle `kea.txt` + `cspell-ext.json` into the vscode-papia .vsix and register them with `streetsidesoftware.code-spell-checker` at activation via the `registerConfig()` extension API.

Primary outcome: a writing-only workspace with no `package.json` (e.g., `/Users/jcosta/Projects/skola.dev/skola-research`) installs vscode-papia, gets the Kriolu dictionary auto-wired into cSpell, and stops seeing valid Kriolu words flagged — with **zero workspace files, zero npm, zero terminal commands**.

---

## Functional Requirements

### FR-001: Extension Dependency on cSpell

**Description:** `vscode-papia` declares a hard dependency on `streetsidesoftware.code-spell-checker` via `extensionDependencies`, so VS Code auto-installs cSpell when a user installs vscode-papia.
**Source:** ADR-0016 Decision §1
**Acceptance Criteria:**

- [ ] `packages/vscode-papia/package.json` contains `"extensionDependencies": ["streetsidesoftware.code-spell-checker"]`
- [ ] Fresh install of vscode-papia in a workspace without cSpell triggers cSpell auto-install
- [ ] CHANGELOG entry for the next vscode-papia release calls out the silent-install-on-update behavior (per ADR Consequences §Negative)

### FR-002: Bundled Dictionary Assets in .vsix

**Description:** The .vsix package contains `dist/kea.txt` (copied from `packages/cspell-kea/kea.txt`) and `dist/cspell-ext.json` (slim config pointing at `./kea.txt`).
**Source:** ADR-0016 Decision §2
**Acceptance Criteria:**

- [ ] Build produces `packages/vscode-papia/dist/kea.txt` matching `packages/cspell-kea/kea.txt` byte-for-byte
- [ ] Build produces `packages/vscode-papia/dist/cspell-ext.json` with `"path": "./kea.txt"` (relative to its own dist location, NOT the source)
- [ ] `unzip -l packages/vscode-papia/vscode-papia-*.vsix | grep -E 'kea\.txt|cspell-ext\.json'` lists both files inside the .vsix
- [ ] `.vscodeignore` requires no changes (verified by unzip check)
- [ ] `pnpm -C packages/vscode-papia build` succeeds end-to-end with the new copy step wired

### FR-003: Activation Wires Dictionary via registerConfig

**Description:** On activation, vscode-papia obtains the cSpell extension's API and calls `registerConfig(absolutePath)` against the bundled `dist/cspell-ext.json`.
**Source:** ADR-0016 Decision §3
**Acceptance Criteria:**

- [ ] `activate()` in `extension.ts` calls `vscode.extensions.getExtension('streetsidesoftware.code-spell-checker')?.activate()` and invokes `.registerConfig(context.asAbsolutePath('./dist/cspell-ext.json'))` when the API is available
- [ ] Manual smoke test: open a `.kea.md` file containing a known-valid Kriolu word (e.g., `kabuverdianu`) in a writing-only workspace; cSpell does not flag it
- [ ] Same smoke test in a workspace with cSpell installed but no `.cspell.json` and no `package.json`: dictionary still active

### FR-004: Graceful Fallback When registerConfig Unavailable

**Description:** If the cSpell extension is missing or its API does not expose `registerConfig` as a function, activation logs a warning and shows a one-time toast — without blocking activation.
**Source:** ADR-0016 Decision §4
**Acceptance Criteria:**

- [ ] Activation code uses a `typeof api?.registerConfig === 'function'` check (or equivalent) before invoking
- [ ] If the check fails OR the call throws, a warning is appended to the ALUPEC output channel describing the failure mode (missing extension vs. missing API vs. exception)
- [ ] A one-time toast (per workspace) points the user at the legacy `ALUPEC: Set Up cSpell Integration` command as manual fallback
- [ ] Activation completes successfully regardless — Kriolu linting continues to work even if cSpell wiring fails
- [ ] Unit test: simulated missing API → warning logged, toast shown, no exception bubbles up

### FR-005: Version-Stamped Bundled Config

**Description:** The bundled `cspell-ext.json` description field includes the cspell-kea version string so users (and bug reporters) can see which dictionary version is active.
**Source:** ADR-0016 Decision §5
**Acceptance Criteria:**

- [ ] Build step reads `packages/cspell-kea/package.json` `version` field
- [ ] Bundled `dist/cspell-ext.json` `description` field reads e.g. `"Cape Verdean Kriolu (cspell-kea v2.0.2, bundled with vscode-papia)"`
- [ ] Inspecting the .vsix contents confirms the version string is embedded

### FR-006: Session-Scoped API-Registered Flag

**Description:** The setup prompt guard at `cspell-setup-prompt.ts:83` is extended so the prompt is suppressed when EITHER `registerConfig` succeeded this session OR the workspace `.cspell.json` already contains the kea import.
**Source:** ADR-0016 Decision §6
**Acceptance Criteria:**

- [ ] `SetupPromptDeps` interface adds `isRegisteredViaApi: () => boolean`
- [ ] `extension.ts` wires this from a module-level `let` (or equivalent in-memory scope) set after a successful `registerConfig` call
- [ ] The flag is **NOT** stored in `workspaceState` or `globalState` (correctness requirement — would persist across sessions and silently suppress prompts after cSpell uninstall)
- [ ] `maybeShowSetupPrompt` early-returns when `deps.isRegisteredViaApi()` returns true
- [ ] Unit test: with `isRegisteredViaApi: () => true`, prompt is not shown even when all other guards pass
- [ ] Unit test: with `isRegisteredViaApi: () => false` and no `.cspell.json` import, prompt still shows (existing behavior preserved)

### FR-007: Legacy Setup Command Rescoped to CLI/CI

**Description:** The existing `ALUPEC: Set Up cSpell Integration` command's title, description, and toast messages are reworded to make clear it is for CLI/CI integration only — the editor experience is already wired via the bundled dictionary.
**Source:** ADR-0016 Decision §7
**Acceptance Criteria:**

- [ ] Command title in `package.json` `contributes.commands` updated (e.g., `ALUPEC: Set Up cSpell for CLI/CI`)
- [ ] No-`package.json` bail toast in `cspell-setup-prompt.ts:122-124` rewritten — removes the `npm i -g @papia/cspell-kea` advice (which is incorrect for cSpell import resolution anyway), and explains that the editor dictionary is already active
- [ ] Successful-patch toast text references CLI/CI as the use case
- [ ] Updated test assertions for the new toast strings

---

## Non-Functional Requirements

### NFR-001: Build Pipeline Compatibility

- The asset-copy mechanism MUST work in both `pnpm -C packages/vscode-papia build` (production) and `pnpm -C packages/vscode-papia build:dev` (dev) and `watch` modes.
- Choice of mechanism (prebuild npm script vs esbuild copy plugin) is an implementation detail to be decided in Phase 2; both are listed in ADR Decision §2.

### NFR-002: Bundle Size

- Added asset size: ~26 KB (kea.txt) + ~400 bytes (cspell-ext.json) = ~26.4 KB.
- The existing soft-limit warning in `esbuild.config.mjs:33-37` applies only to `dist/extension.js`; the new assets sit alongside but are not part of that bundle. No threshold breach expected.

### NFR-003: Backward Compatibility for Node-Project Users

- The existing setup flow (npm install + .cspell.json patch) MUST continue to work for users in Node projects who want the cSpell CLI to also resolve the dictionary in CI.
- Existing users who already added the kea import to their `.cspell.json` see no change in behavior — cSpell deduplicates entries so double-registration (import + API) is functionally safe.

### NFR-004: Untrusted Workspace Behavior

- `registerConfig` call MUST be safe in untrusted workspaces (no API key reads, no shell spawning, no file writes). Pure VS Code extension API consumption.
- Existing `capabilities.untrustedWorkspaces.supported = "limited"` declaration remains valid.

---

## Constraints

- `streetsidesoftware.code-spell-checker` `registerConfig` API has **no formal semver guarantee** (documented in ADR Author's Notes). FR-004's fallback is the mitigation.
- vscode-papia's published version (`0.3.2`) is NOT bumped as part of this spec — version bump and CHANGELOG happen at release time via the `release-vscode-papia` skill.
- The pre-existing staged WIP at `arkhe/specs/044-vscode-papia-rebrand/*` and `packages/vscode-papia/src/{config/loader.ts, extension.ts}` is OUT OF SCOPE and must not be touched by commits from this spec.

---

## Out of Scope

- **Deprecating or removing `@papia/cspell-kea` npm package.** Stays published; serves CLI/CI/non-VS-Code consumers. Rejected as Alternative §3 in the ADR.
- **Renaming the `alupec.suggestCspellIntegration` setting.** Its semantics (auto/never for the legacy prompt) remain valid; only the prompt scope narrows.
- **vscode-papia version bump.** Handled by release-vscode-papia skill at ship time.
- **Editing `@papia/cspell-kea` README's "if you only use VS Code" callout.** Listed as "ENHANCE" in the reuse matrix but is a doc nicety; defer to a follow-up commit if it slips.

---

## Validation Scenario

The bug-report repro: open `/Users/jcosta/Projects/skola.dev/skola-research` (a writing/research repo with markdown content + `papia.config.json`, no `package.json`) in VS Code with the new vscode-papia .vsix sideloaded. Expected:

1. cSpell extension auto-installed if not present (FR-001)
2. No `npm i -g @papia/cspell-kea` toast appears (FR-007)
3. Open `content/some-file.kea.md` containing Kriolu text — cSpell does not flag valid words (FR-002 + FR-003)
4. ALUPEC output channel shows successful `registerConfig` log line (FR-005)
5. The legacy setup command, if invoked manually, shows the new CLI-scoped toast (FR-007)
