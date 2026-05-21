# vscode-papia cSpell Dictionary Bundling — Implementation Plan

**Spec:** 045-vscode-papia-cspell-bundling
**Status:** In Progress (Phase 2 complete)
**Created:** 2026-05-21
**ADR:** [ADR-0016](../../../docs/adr/0016-bundle-kriolu-dictionary-via-cspell-extension-api.md) (Proposed → Accepted on PR merge)
**Reuse Matrix:** [reuse-matrix.md](./reuse-matrix.md)

---

## Architecture Reference

The Decision (§1-§7) in ADR-0016 IS the architecture for this work. This plan does NOT re-derive — it lifts ADR sections into wave-sized chunks and pins implementation specifics (file paths, exact line numbers, test deltas) that the ADR intentionally left for the implementor.

Read ADR-0016 §1-§7 first. Then read this plan.

---

## Selected Build Mechanism

**Prebuild npm script** (ADR §2 option a, user-confirmed at Phase 2c gate).

Rationale:

- Zero new devDependencies.
- One Node script holds both the file copy AND the version-stamping logic in one place — readable.
- The version stamp (FR-005) requires reading `packages/cspell-kea/package.json` regardless of mechanism; doing it in a sibling script avoids esbuild plugin awkwardness.
- esbuild copy plugin would have needed a separate write step for the stamped JSON anyway, so the "cleaner" option was never actually clean.

The script lives at `packages/vscode-papia/scripts/bundle-cspell-kea.mjs` (~30 lines).

---

## Component Map

```
┌──────────────────────────────────────────────────────────────────┐
│ packages/cspell-kea/                                             │
│   ├── kea.txt              (26 KB, source of truth)              │
│   ├── cspell-ext.json      (npm-package config, untouched)       │
│   └── package.json         (version source for stamping)         │
└────────────────┬─────────────────────────────────────────────────┘
                 │ read at vscode-papia build time
                 ▼
┌──────────────────────────────────────────────────────────────────┐
│ packages/vscode-papia/                                           │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ scripts/bundle-cspell-kea.mjs (NEW)                        │  │
│  │   - reads ../cspell-kea/package.json (version)             │  │
│  │   - copies ../cspell-kea/kea.txt → dist/kea.txt            │  │
│  │   - writes dist/cspell-ext.json (stamped description)      │  │
│  └────────────────────────────────────────────────────────────┘  │
│                          │                                       │
│                          │ wired via prebuild npm script         │
│                          ▼                                       │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ package.json scripts (MODIFIED)                            │  │
│  │   - prebuild: runs bundle-cspell-kea.mjs                   │  │
│  │   - watch: runs prebuild once, then esbuild --watch        │  │
│  └────────────────────────────────────────────────────────────┘  │
│                          │                                       │
│                          ▼                                       │
│  dist/                                                           │
│   ├── extension.js         (existing — unchanged)                │
│   ├── kea.txt              (NEW — copied from cspell-kea)        │
│   └── cspell-ext.json      (NEW — stamped at build time)         │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ src/extension.ts (MODIFIED)                                │  │
│  │   ~line 51 activate():                                     │  │
│  │     - call wireCspellKea(context) helper                   │  │
│  │     - returns success boolean → sets module-level flag     │  │
│  │   ~line 623 buildCspellSetupPromptDeps():                  │  │
│  │     - add isRegisteredViaApi: () => isRegisteredViaApi    │  │
│  └────────────────────────────────────────────────────────────┘  │
│                          │                                       │
│                          ▼                                       │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ src/cspell-setup-prompt.ts (MODIFIED)                      │  │
│  │   line 9-41 SetupPromptDeps:                               │  │
│  │     + isRegisteredViaApi: () => boolean                    │  │
│  │   line 67-101 maybeShowSetupPrompt:                        │  │
│  │     + early return if deps.isRegisteredViaApi()            │  │
│  │   line 113-160 runSetup (bail toast at 122):               │  │
│  │     - replace `npm i -g` text with CLI/CI-scoped wording   │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ package.json contributes.commands (MODIFIED)               │  │
│  │   line 78-81: retitle "ALUPEC: Set Up cSpell Integration"  │  │
│  │     → "ALUPEC: Set Up cSpell for CLI/CI"                   │  │
│  │ package.json (top-level): + extensionDependencies          │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

---

## Data Flow: Activation

```
extension.activate(context)
    │
    ├─► outputChannel = createOutputChannel("ALUPEC")
    │
    ├─► wireCspellKea(context, outputChannel)
    │     │
    │     ├─► cspellExt = vscode.extensions.getExtension(
    │     │     'streetsidesoftware.code-spell-checker')
    │     │
    │     ├─► if !cspellExt:
    │     │     log("cSpell extension not present — skipping registerConfig")
    │     │     return false  // fallback toast deferred to setup prompt path
    │     │
    │     ├─► api = await cspellExt.activate()
    │     │
    │     ├─► if typeof api?.registerConfig !== 'function':
    │     │     log("cSpell API does not expose registerConfig()")
    │     │     showOneTimeToast(context, FALLBACK_MESSAGE)
    │     │     return false
    │     │
    │     ├─► try:
    │     │     await api.registerConfig(
    │     │       context.asAbsolutePath('dist/cspell-ext.json'))
    │     │     log("Kriolu dictionary registered with cSpell")
    │     │     return true
    │     │   catch (err):
    │     │     log(`registerConfig failed: ${describeError(err)}`)
    │     │     showOneTimeToast(context, FALLBACK_MESSAGE)
    │     │     return false
    │
    ├─► isRegisteredViaApi = result   // module-level let
    │
    └─► ... (rest of existing activation continues regardless)
```

**Key invariant:** `wireCspellKea` MUST NOT throw. All failure modes return `false` and log. Kriolu linting never depends on cSpell being wired.

---

## Implementation Phases (preview — full breakdown in Phase 3 tasks.md)

| Wave   | Focus                              | Files                                                                                                             | Risk                                                             |
| ------ | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **W1** | Build wiring                       | `scripts/bundle-cspell-kea.mjs`, `package.json` scripts                                                           | Low — pure file copy + JSON write                                |
| **W2** | Manifest + activation              | `package.json` extensionDependencies, `extension.ts` `wireCspellKea` helper + call, `extension.ts` fallback toast | Medium — extensionDependencies has user-visible install behavior |
| **W3** | Guard fix + setup prompt rewording | `cspell-setup-prompt.ts` interface + maybeShowSetupPrompt guard + runSetup toast text, `extension.ts` deps wiring | Medium — touches existing test surface                           |
| **W4** | Tests + packaging verification     | `cspell-setup-prompt.test.ts` updates, `unzip -l` smoke test on built .vsix                                       | Low                                                              |
| **W5** | Docs + manual validation           | `cspell-kea/README.md` callout, manual smoke test in `skola-research`                                             | Low                                                              |

Waves can ship as one PR. No need to split.

---

## Required Fallback Contract (FR-004)

The `wireCspellKea` helper enforces ADR §4 verbatim:

| Trigger                                                               | Action                                                                                                              |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| cSpell extension not installed                                        | Log + return false. **Do NOT** show toast (the setup prompt path will handle messaging via `hasCspellExtension()`). |
| cSpell extension installed but `api.registerConfig` is not a function | Log warning + show one-time per-workspace toast pointing at legacy command + return false                           |
| `api.registerConfig(path)` throws                                     | Log warning + show one-time per-workspace toast + return false                                                      |
| Success                                                               | Log success + return true                                                                                           |

**Toast text (FALLBACK_MESSAGE):**

> `ALUPEC: Could not auto-wire the Kriolu dictionary into cSpell (extension API unavailable). Run "ALUPEC: Set Up cSpell for CLI/CI" if you also want CLI support, or report this at <issues URL>.`

**One-time toast persistence:** use `workspaceState` with key `'alupec.cspellApiFallbackToastShown'` so the toast doesn't re-fire on every activation. This IS workspaceState-appropriate because it persists a user-visible suppression — distinct from the `isRegisteredViaApi` flag which MUST be session-scoped (different concern; ADR §6 forbids workspaceState for the success flag specifically).

---

## Test Coverage Plan

| Layer                          | Existing                                                | New                                                                                                                                                             |
| ------------------------------ | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cspell-setup-prompt.test.ts`  | 11 tests covering guards + notification flow + runSetup | + 2 tests: `isRegisteredViaApi: true` short-circuits prompt; updated assertion for new bail toast text                                                          |
| `extension.ts` `wireCspellKea` | none (new code)                                         | Unit test against mock `vscode.extensions.getExtension` — success, missing-ext, missing-api, throw-on-register cases                                            |
| Bundling                       | none (new build step)                                   | Smoke test: post-build, `dist/kea.txt` matches `packages/cspell-kea/kea.txt` byte-for-byte; `dist/cspell-ext.json` parses and has version string in description |
| Manual                         | `pnpm package` smoke                                    | + `unzip -l vscode-papia-*.vsix \| grep -E 'kea\.txt\|cspell-ext\.json'` shows both inside .vsix                                                                |

Note: `wireCspellKea` tests will need a fresh test file (e.g., `extension-cspell-wire.test.ts`) — `extension.test.ts` doesn't exist today because `extension.ts` activation is awkward to test end-to-end. Pull `wireCspellKea` into its own module (`src/cspell-api-wiring.ts`) so it's testable in isolation. This is the only refactor in scope.

---

## Trade-offs (Decision Captured)

| Considered                                                       | Chosen                                                                | Reason                                                                                                                                                                                                         |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inline `wireCspellKea` in `extension.ts` activate()              | Extract to `src/cspell-api-wiring.ts`                                 | Testability — activate() already 700+ lines, hard to mock                                                                                                                                                      |
| Run `bundle-cspell-kea.mjs` from esbuild plugin                  | Run as npm `prebuild` script                                          | Simpler, no devDep, version-stamping fits naturally                                                                                                                                                            |
| Use `cSpell.customDictionaries` setting (write to settings.json) | Use `registerConfig` API                                              | ADR Decision §3; settings.json writes are non-portable + array-overwrite footguns (research §Anti-patterns)                                                                                                    |
| Single `dist/cspell-ext.json` for both extension + npm package   | Slim bundled copy distinct from `packages/cspell-kea/cspell-ext.json` | npm package's config uses `"id": "papia-cspell-kea"`; bundled copy uses `"papia-cspell-kea-bundled"` to make the source visible if both somehow get registered (defense against double-registration confusion) |
| Bump vscode-papia version as part of this spec                   | Defer to release-vscode-papia skill                                   | Version bumps + CHANGELOG happen at ship time, not feature time                                                                                                                                                |

---

## Risks & Mitigations

| Risk                                                                                                                     | Likelihood | Mitigation                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------ |
| `registerConfig` API removed in future cSpell major                                                                      | Low        | FR-004 fallback ensures graceful degrade; 50+ companion extensions break together → not silent         |
| Users dislike forced cSpell install                                                                                      | Low-Med    | CHANGELOG callout (FR-001 AC); accepted in ADR Consequences §Negative                                  |
| Watch mode prebuild forgotten                                                                                            | Low        | `watch` script chains `pnpm prebuild` before `esbuild --watch` (preview confirmed at Phase 2c gate)    |
| `dist/cspell-ext.json` path resolution differs between dev (`code --extensionDevelopmentPath=$PWD`) and packaged install | Low        | `context.asAbsolutePath('dist/cspell-ext.json')` resolves correctly in both modes per VS Code API docs |
| ESLint/prettier hooks reformat the .mjs script and break it                                                              | Low        | Hooks run on staged files; script is plain ESM, no exotic syntax                                       |

---

## Out of Scope (Reaffirmed from spec.md)

- vscode-papia version bump (release skill owns this)
- `@papia/cspell-kea` README VS-Code-user callout (nice-to-have; defer to follow-up if it slips)
- Removing the `alupec.suggestCspellIntegration` setting
- Any changes to `packages/vscode-papia/src/{config/loader.ts, extension.ts}` beyond the activation block (the other diffs in those files are pre-existing WIP from spec 044)
