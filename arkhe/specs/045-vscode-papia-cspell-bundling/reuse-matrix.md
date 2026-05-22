# Reuse Matrix — 045 vscode-papia cSpell Dictionary Bundling

**Phase:** 0 Discovery
**Date:** 2026-05-21

---

## Existing Surface Touched

### packages/vscode-papia/

| File                              | Role                    | Classification  | Notes                                                                                                                                                                                                                                 |
| --------------------------------- | ----------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                    | Extension manifest      | **ENHANCE**     | Add `extensionDependencies`. No version bump in scope of this PR — release skill handles that separately.                                                                                                                             |
| `esbuild.config.mjs`              | Build pipeline          | **ENHANCE**     | Add static asset copy (kea.txt + cspell-ext.json from sibling cspell-kea package into dist/). Two viable mechanisms: prebuild `cp` script vs esbuild copy plugin.                                                                     |
| `.vscodeignore`                   | .vsix packaging filter  | **REUSE** as-is | Already retains `dist/**` (no `dist` exclusion). Verify post-package via `unzip -l`.                                                                                                                                                  |
| `src/extension.ts`                | Activation entry point  | **ENHANCE**     | Add `registerConfig` wiring + fallback. Specifically: new code in `activate()` around line 424 (next to `maybeShowSetupPrompt`). Add `isRegisteredViaApi` flag wiring into `buildCspellSetupPromptDeps` at line 623.                  |
| `src/cspell-setup-prompt.ts`      | Setup prompt logic      | **ENHANCE**     | Add `isRegisteredViaApi` predicate to `SetupPromptDeps` interface. Extend the guard at line 83 to short-circuit when API registration succeeded. Update toast text in `runSetup` (line 122) to remove `npm i -g` and scope to CLI/CI. |
| `src/cspell-setup-prompt.test.ts` | Unit tests              | **ENHANCE**     | Add tests for the new `isRegisteredViaApi: true` guard path. Existing `bails install-step…with informational toast when no package.json` test (line 178) needs its expected toast text updated.                                       |
| `src/cspell-config-patcher.ts`    | `.cspell.json` patching | **REUSE** as-is | Still used by the legacy CLI/CI setup path. No changes.                                                                                                                                                                               |
| `src/package-manager.ts`          | npm/pnpm/yarn detection | **REUSE** as-is | Still used by the legacy CLI/CI setup path. No changes.                                                                                                                                                                               |

### packages/cspell-kea/

| File              | Role                       | Classification      | Notes                                                                                                                                                                                                         |
| ----------------- | -------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kea.txt`         | Dictionary content (26 KB) | **REUSE** as-is     | Source of truth. vscode-papia bundles a copy at build time. Same bytes both channels publish.                                                                                                                 |
| `cspell-ext.json` | Dictionary registration    | **REUSE** structure | vscode-papia bundles its own slim copy in dist/. The npm package's copy is unchanged. Version stamp in description field (ADR Decision §5) requires the bundled copy be edited at build time, not the source. |
| `package.json`    | npm package metadata       | **REUSE** as-is     | Unchanged. Still publishes the same artifact for CLI/CI consumers.                                                                                                                                            |
| `README.md`       | Documentation              | **ENHANCE**         | Add a "if you only use VS Code, install vscode-papia and skip this" callout at the top (ADR Consequences §Neutral).                                                                                           |

---

## Integration Points

### 1. cSpell Extension API access

- **Where**: `vscode.extensions.getExtension('streetsidesoftware.code-spell-checker')`
- **Existing usage**: `extension.ts:634` already calls this in `hasCspellExtension()` for the setup-prompt deps. Pattern is established.
- **New usage**: Activation will call `.activate()` on the returned extension and invoke `.registerConfig()` on its API. Different shape from the existing presence check.

### 2. Output channel logging

- **Where**: `outputChannel` in `extension.ts:54` (`vscode.window.createOutputChannel("ALUPEC")`)
- **Existing usage**: Available throughout activation, threaded into setup-prompt deps as `log`.
- **New usage**: Required by ADR §4 fallback — log warning when `registerConfig` is unavailable.

### 3. Build pipeline asset copy

- **Where**: `packages/vscode-papia/esbuild.config.mjs` and/or `packages/vscode-papia/package.json` scripts
- **Existing usage**: esbuild bundles `src/extension.ts` → `dist/extension.js`. No static asset handling today.
- **New usage**: Copy `kea.txt` + write a stamped `cspell-ext.json` into `dist/` before/during build.

### 4. cspell-kea version stamping

- **Where**: `packages/cspell-kea/package.json` (read at vscode-papia build time)
- **Existing usage**: Just metadata for npm publish.
- **New usage**: vscode-papia's build reads `version` field to stamp into bundled `cspell-ext.json` description.

---

## Similar Components Considered

| Component                                     | Why considered                                                 | Decision                                                                                                                                                                                                                                  |
| --------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `applyCspellPatch` (cspell-config-patcher.ts) | Existing path that writes `.cspell.json` for Node projects     | **Keep separate.** Continues to serve the legacy CLI/CI flow. Activation API does not go through this code.                                                                                                                               |
| `workspaceState` (in `maybeShowSetupPrompt`)  | Existing persistence for "Don't show in this workspace" choice | **Do NOT extend.** ADR §6 explicitly forbids using `workspaceState` for the `isRegisteredViaApi` flag — would survive across sessions and silently suppress prompts after cSpell uninstall. Use session-scoped in-memory boolean instead. |
| `runInstall` (extension.ts:710)               | npm install spawner for `@papia/cspell-kea`                    | **Keep as-is.** Only invoked from the legacy CLI/CI setup command, not from activation.                                                                                                                                                   |

---

## Key Files for Phase 2 Architecture

Order roughly matches the wave plan in Phase 3:

1. `packages/vscode-papia/package.json` — `extensionDependencies` line
2. `packages/cspell-kea/package.json` — version stamping source
3. `packages/vscode-papia/esbuild.config.mjs` — asset copy mechanism
4. `packages/vscode-papia/.vscodeignore` — post-package verification target
5. `packages/vscode-papia/src/extension.ts` (lines 50-100 activation, 410-425 cspell wiring, 623-708 deps builder) — registerConfig call site and `isRegisteredViaApi` flag plumbing
6. `packages/vscode-papia/src/cspell-setup-prompt.ts` (lines 9-41 interface, 67-101 maybeShowSetupPrompt, 113-160 runSetup) — guard extension and toast rewording
7. `packages/vscode-papia/src/cspell-setup-prompt.test.ts` — test updates for new guard + new toast text
8. `packages/cspell-kea/README.md` — VS-Code-user redirect callout

---

## Bundle Size Reality Check

- `kea.txt` is **26 KB** (per `wc -c`), not the ~100 KB the ADR estimated.
- `dist/extension.js` already runs over the 500 KB soft limit (dominated by alupec-wordlist.json + zod locales per `esbuild.config.mjs:33-37`).
- Adding ~26 KB to `dist/` is well under any threshold.
- Updated bundle-size warning copy is not required.

---

## ADR Alignment

ADR-0016 already serves as the architecture decision document. Phase 2's `plan.md` will **reference ADR-0016 by section** (§1-§7) rather than re-deriving design. No conflicts found between the existing code and the ADR's claims (e.g., `vsce package --no-dependencies` is indeed already in use at `package.json:166`).
