# ADR-0016: Bundle Kriolu dictionary via cSpell extension API

**Date:** 2026-05-20
**Status:** Proposed
**Deciders:** Joaquim Costa
**Related ADRs:** ADR-0006 (Word-list validation), ADR-0014 (Papia vocabulary architecture)
**Related research:** [`~/.claude/plugins/research/cspell-vs-code-extension-custom-dictionary-distribution-for-no-package-json-workspaces.md`](../../../.claude/plugins/research/cspell-vs-code-extension-custom-dictionary-distribution-for-no-package-json-workspaces.md) (cached, promotable)
**Affected packages:** `packages/vscode-papia`, `packages/cspell-kea`

## Context

The `vscode-papia` extension provides a command, **ALUPEC: Set Up cSpell Integration**, intended to wire `@papia/cspell-kea` (a CSpell-compatible Kriolu wordlist of ~3267 entries) into a workspace's `.cspell.json` so CSpell stops flagging valid Kriolu words as misspelled. The current setup flow:

1. Detects the workspace's `.cspell.json` (or creates one).
2. Detects `package.json` at workspace root.
3. Runs `npm install --save-dev @papia/cspell-kea` in the workspace.
4. Patches `.cspell.json` to add `"import": ["@papia/cspell-kea/cspell-ext.json"]`.

This flow bails entirely when no `package.json` exists at the workspace root, returning a misleading toast:

> ALUPEC: No package.json found. Run `npm i -g @papia/cspell-kea` (or equivalent) and re-run "ALUPEC: Set Up cSpell Integration".

Three concrete problems:

1. **Fails for writing/research workspaces.** Example: `skola.dev/skola-research` is a content repo with markdown + `papia.config.json` and no Node project. This is a primary `vscode-papia` user persona — Kriolu writers working in plain content directories.
2. **The `npm i -g` advice is broken.** CSpell resolves `"import"` entries through Node module resolution starting from the config file's directory; globally-installed packages are not on that path. Re-running the setup command after a global install fires the exact same error.
3. **Forcing a `package.json` + `node_modules` + lockfile into a content repo** is infrastructure tax for zero benefit.

The `core:deep-research` skill was used to validate the assumption that the choice space was "npm install" vs "copy local file." The research surfaced a third architecture: `streetsidesoftware.code-spell-checker` exposes a public extension API, `registerConfig(absolutePath: string)`. All 50+ official CSpell companion language extensions (Russian, Portuguese, Spanish, French, German, etc.) use this pattern. It requires zero workspace files, zero npm, and works in virtual + untrusted + no-folder workspaces.

## Decision

`vscode-papia` will **bundle a snapshot of `kea.txt` and a slim `cspell-ext.json` into the .vsix, and register them with `streetsidesoftware.code-spell-checker` at activation via its `registerConfig()` extension API.**

Implementation shape:

1. **Manifest.** Add `"extensionDependencies": ["streetsidesoftware.code-spell-checker"]` to `packages/vscode-papia/package.json`. VS Code auto-installs the cSpell extension when a user installs vscode-papia.

2. **Build mechanism.** Bundle `packages/cspell-kea/kea.txt` and a slim `cspell-ext.json` into the .vsix. The two files MUST land at `packages/vscode-papia/dist/kea.txt` and `packages/vscode-papia/dist/cspell-ext.json`. The bundled `cspell-ext.json` MUST use `"path": "./kea.txt"` (relative to its own dist location, NOT the source location). Concrete implementation choices, in preference order:
   - **(a)** A `prebuild` npm script in `packages/vscode-papia/package.json` that `cp`s the two files from `../cspell-kea/` into `dist/` before esbuild runs. Simplest, no esbuild plugin churn.
   - **(b)** An esbuild copy plugin (e.g., `esbuild-plugin-copy`) configured in `esbuild.config.mjs`. Cleaner if other static assets join later.
   - Either way: verify that `packages/vscode-papia/.vscodeignore` does not exclude `dist/kea.txt` or `dist/cspell-ext.json`. At time of writing it has no `dist/**` exclusion rule, so the two files ship automatically — no `.vscodeignore` change is expected to be needed, but confirm in the first packaging run with `unzip -l packages/vscode-papia/vscode-papia-*.vsix | grep -E 'kea\.txt|cspell-ext\.json'`. `vsce package --no-dependencies` does not affect dist/ contents.

3. **Activation.** On `activate()`, call `vscode.extensions.getExtension('streetsidesoftware.code-spell-checker')?.activate()` and invoke `.registerConfig(context.asAbsolutePath('./dist/cspell-ext.json'))`. Pattern lifted verbatim from the `vscode-cspell-dict-extensions` monorepo (~10 lines).

4. **Required fallback when `registerConfig` is unavailable.** Activation MUST check that the returned API object exposes `registerConfig` as a function before calling it. If the cSpell extension is missing (despite `extensionDependencies` — possible in offline-install scenarios), the API shape has changed (a future cSpell major removes `registerConfig`), or the call throws, the extension MUST: (i) log a warning to the existing output channel describing the failure mode, (ii) show a one-time per-workspace toast pointing the user at the legacy **ALUPEC: Set Up cSpell Integration** command as a manual fallback, and (iii) continue activating normally — Kriolu writing should never be blocked by a CSpell wiring failure.

5. **Diagnosability.** Stamp the cspell-kea version into the bundled `cspell-ext.json` `description` field (e.g., `"Cape Verdean Kriolu (cspell-kea v0.X.Y, bundled with vscode-papia)"`) so users can see which dictionary version is active, and bug reports include it without further investigation.

6. **Setup prompt guard.** The existing `hasCspellKeaImport()` check at `cspell-setup-prompt.ts:83` MUST be extended: the setup prompt is suppressed when EITHER (a) `registerConfig` registration succeeded at this session's activation, OR (b) the workspace `.cspell.json` already contains the `@papia/cspell-kea` import. Without this change, writing-repo users would see the setup prompt re-fire on every activation forever, because the dictionary is wired via the runtime API but the file-based import check stays false.

   Implementation contract: add `isRegisteredViaApi: () => boolean` to the `SetupPromptDeps` interface (`cspell-setup-prompt.ts:9-41`), wire it from `extension.ts` to read an activation-scoped in-memory flag set after the `registerConfig` call returns. **The flag MUST NOT be persisted to `workspaceState` or `globalState`** — those survive across sessions and would silently keep suppressing the prompt even after the user uninstalls the cSpell extension or the API call starts failing. Session-scoped only.

7. **Legacy command scope.** The existing **ALUPEC: Set Up cSpell Integration** command remains for users who also want the CSpell CLI working in CI/terminal (Node-project case — npm install + `.cspell.json` patch). It is no longer load-bearing for the VS Code UX. The misleading `npm i -g` toast is removed as a consequence; the bail message for the no-`package.json` case is replaced with a less misleading one (see Consequences §Neutral).

   The command's title, description, and toast messages MUST be reworded to make clear it is for **CLI/CI integration only** — the editor experience is already wired via the bundled dictionary and does not require running this command. Without this rewording, the §4 fallback toast would direct users at a command whose existing copy implies it is the way to fix editor squiggles, producing a Node-user edge case where they end up with both `registerConfig` registration AND a `"@papia/cspell-kea"` import in `.cspell.json`. CSpell deduplicates dictionary entries so functional behavior is fine, but if the user never actually ran `npm install @papia/cspell-kea`, cSpell logs a load error for the missing import path even while the API-registered dictionary works correctly.

`@papia/cspell-kea` (the npm package) **continues to be published on the same release cadence**, serving CSpell CLI / CI / non-VS Code consumers (e.g., `cspell **/*.kea.md` in GitHub Actions, the JetBrains cSpell plugin, Sublime/Neovim cspell setups). Its README gains a "if you only use VS Code, install `vscode-papia` and skip this" note at the top.

## Alternatives Considered

1. **Bundle `kea.txt` and copy it into the workspace** (e.g., `.kriolu/cspell-kea/kea.txt`) + write `dictionaryDefinitions` in workspace `.cspell.json`. Rejected: writes files into the user's content repo for state that is actually the extension's responsibility. Adds a committable artifact that needs lifecycle management (sync on extension update). Doesn't work in virtual or single-file workspaces. The chosen architecture achieves the same outcome with zero workspace mutation.

2. **Auto-scaffold a minimal `package.json`** and proceed with the existing npm-install flow. Rejected: writes Node infrastructure (`package.json`, lockfile, `node_modules`, `.gitignore` tweaks) into a writer's content repo. Requires internet + npm at setup time. Fails silently in offline or sandboxed environments. Adds friction for users who explicitly chose to not have a Node project.

3. **Deprecate `@papia/cspell-kea` entirely; ship the dictionary only via `vscode-papia`.** Rejected: abandons CLI / CI / non-VS Code consumers (teams running `cspell` in GitHub Actions, JetBrains cSpell users, terminal-first workflows). The npm package and the extension serve different surfaces; both should exist.

4. **Reference the .vsix-bundled `cspell-ext.json` via absolute path in the workspace `.cspell.json`.** Rejected: absolute extension-install paths are machine-specific and version-stamped (e.g., `~/.vscode/extensions/papia.vscode-papia-0.1.6/...`). Breaks on extension upgrade, breaks across machines, can't be committed.

5. **Have `vscode-papia` itself depend on `@papia/cspell-kea` and call `registerConfig` against the bundled-in-node_modules path.** Rejected for three concrete reasons: (a) `vsce package` is currently invoked with `--no-dependencies` (see `packages/vscode-papia/package.json` scripts) — flipping to dependency bundling would package the entire `node_modules/@papia/cspell-kea/` tree (package metadata, README, LICENSE, etc.) into the .vsix instead of just the two files we need; (b) the runtime path depends on pnpm hoisting / virtual store layout, which is hostile to reasoning about what's actually inside the packaged .vsix; (c) it adds a runtime workspace-protocol coupling on top of the build-time coupling we already have, with no benefit — both paths read the same `kea.txt` bytes. Direct file copy is simpler and produces a smaller .vsix.

## Consequences

### Positive

- **Zero-setup UX in writing repos.** Install `vscode-papia` → cSpell extension auto-installs via `extensionDependencies` → Kriolu words stop being flagged. No terminal, no npm, no `.cspell.json` editing.
- **Works in every workspace shape.** Node project, content-only repo, virtual workspaces, untrusted workspaces, single-file mode, no-folder mode. Verified by the 50+ existing companion extensions that use the same pattern.
- **The misleading `npm i -g` error path disappears** for the primary user persona.
- **Matches a proven pattern.** This is exactly how `streetsidesoftware.code-spell-checker-russian`, `code-spell-checker-portuguese-brazilian`, and all other official CSpell language companions work. We are not inventing anything novel.
- **Clean separation of concerns.** Extension owns the editor dictionary; npm package owns the CLI dictionary. Each is the right shape for its audience.

### Negative

- **Two distribution channels for the same `kea.txt` asset** (the npm package and the bundled .vsix asset). Drift between them can produce subtle inconsistencies where a word is valid in VS Code but flagged in CI (or vice versa). Mitigations listed below.
- **+~100KB to the .vsix.** `kea.txt` is small text, but it does grow the extension package. Acceptable; current .vsix is well under any size limit.
- **Hard dependency on `streetsidesoftware.code-spell-checker` via `extensionDependencies`.** Users who actively avoid CSpell (e.g., prefer LTeX, find CSpell noisy) get it installed anyway. Acceptable because `vscode-papia` is a Kriolu-writing tool and orthography validation is core to that workflow — a user installing `vscode-papia` without wanting spell-checking is a niche case. Users can disable CSpell after install if they wish.

- **Existing vscode-papia users without CSpell will get CSpell silently installed on their next extension update.** This is a behavior change applied without prompting — VS Code resolves `extensionDependencies` automatically on extension update, not just on fresh install. For users with large non-Kriolu codebases who never opted into spell-checking, CSpell will start surfacing warnings on files unrelated to their Kriolu work until they configure or disable it. The CHANGELOG entry for this release MUST call this out explicitly so the surprise is at least documented.

### Drift mitigations

- `vscode-papia`'s esbuild build step copies `packages/cspell-kea/kea.txt` directly into `dist/` — **single source of truth at build time**, same bytes the npm package publishes. Build fails if the source file is missing.
- The bundled `cspell-ext.json` embeds the cspell-kea version string in its `description` field, so users (and bug reporters) can see at a glance which dictionary version is active in their editor.
- Umbrella release (`vX.Y.Z`) coordinates `cspell-kea` + `vscode-papia` bumps when `kea.txt` changes materially. The release skill (`release-umbrella`) is the existing enforcement point.

### Neutral

- **The existing "Set Up cSpell Integration" command stays** but is no longer the primary path. Its scope narrows to "wire the npm package + .cspell.json import for users who also want the CSpell CLI working in CI/terminal." Its bail-out toast for the no-`package.json` case can be replaced with a less misleading message ("ALUPEC: This workspace has no `package.json`. The Kriolu dictionary is already active in your editor via `vscode-papia`; this setup command only adds CLI support, which requires a Node project.").
- **`@papia/cspell-kea`'s README** gains a "if you only use VS Code, install `vscode-papia` and skip this" note. The npm setup snippet stays valid for its actual audience (CLI / CI users).
- **`extensionDependencies` changes the install UX.** First-time install of `vscode-papia` now also pulls `streetsidesoftware.code-spell-checker` automatically. Existing users who already have CSpell installed see no change. (The existing-users-without-CSpell case is classified as Negative above — silent install on update is a user-visible surprise, not a neutral fact.)

## Author's Notes

- **Shortcut**: The `registerConfig` API contract was verified via cached research and the public source code of one companion extension (`code-spell-checker-russian`), not by actually calling it locally from a vscode-papia dev build. The pattern is well-attested across 50+ extensions but hasn't been hands-on-validated in this codebase yet. Decision §4 (required fallback when `registerConfig` is unavailable) is the mitigation: even if the API shape is wrong, activation degrades gracefully instead of crashing.
- **Assumption**: Assumed the `CodeSpellCheckerExtension` interface (specifically `registerConfig`) is treated as a stable public API by the streetsidesoftware team. The research found a doc comment in the cSpell server source describing the API as intentionally public, but there's no formal semver guarantee. If the API churns, all 50+ companion extensions break together — which is some defense, but not a contract.
- **Uncertainty**: The exact deprecation path for the existing **Set Up cSpell Integration** command is not pinned. Three options: (a) keep as-is, narrow scope to Node-project users only; (b) make it a no-op toast for non-Node users that explains the dictionary is already active; (c) remove the command entirely in the next major. Decision §7 leans (a); Decision §4's fallback toast points at this command, so it can't be removed in the same release that adds the runtime API path. This should be confirmed during implementation.
