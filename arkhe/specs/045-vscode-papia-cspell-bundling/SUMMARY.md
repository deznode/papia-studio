# Spec 045 — vscode-papia cSpell Dictionary Bundling: SUMMARY

**Spec:** 045-vscode-papia-cspell-bundling
**Status:** Complete — merged to `main` as commit `f54eee8` via [PR #101](https://github.com/deznode/papia-studio/pull/101) on 2026-05-21
**Ships in:** `vscode-papia@0.3.2` (release pending T-09 smoke test)
**Architecture:** [ADR-0016](../../../docs/adr/0016-bundle-kriolu-dictionary-via-cspell-extension-api.md) (Accepted 2026-05-21)

---

## Outcome

The Cape Verdean Kriolu cSpell dictionary now ships **bundled inside the `vscode-papia` .vsix** and is registered with `streetsidesoftware.code-spell-checker` via its public `registerConfig()` extension API at activation. Installing `vscode-papia` in any workspace — including writing-only workspaces with no `package.json` — auto-registers the dictionary with zero terminal commands, zero npm installs, and zero workspace file mutations.

**Coverage caveat:** the bundled `@papia/cspell-kea` wordlist is partial today (3267 entries) and intentionally so — it's the curated subset that's been linguistically vetted so far, and it expands with each `cspell-kea` release. Words in the wordlist stop being flagged in the editor; words not yet in it will still be flagged until the next bundled snapshot. The release ceremony refreshes the snapshot on every `vscode-papia` build, so consumers automatically pick up coverage growth as soon as a new `cspell-kea` is published and a `vscode-papia` is cut.

Concretely, the primary failure mode this spec closes:

- **Before:** Opening `/Users/jcosta/Projects/skola.dev/skola-research` (markdown content repo, no `package.json`) and running **ALUPEC: Set Up cSpell Integration** showed a misleading toast suggesting `npm i -g @papia/cspell-kea`. The global install doesn't actually wire the dictionary because cSpell resolves `"import"` entries through local Node module resolution, not the global path. Re-running the command after a global install reproduced the same error.
- **After:** No setup command needed. Activation calls `wireCspellKea` which registers the bundled dictionary against the cSpell extension API. Words in the bundled wordlist stop being flagged immediately. The legacy command stays in the manifest, rescoped to `ALUPEC: Set Up cSpell for CLI/CI` for users who also want CSpell working in CI/terminal.

---

## What was built

All work landed in PR #101 (alongside spec 044's findConfigUp walk-up). The spec 045-attributable surface:

**New files:**

- `packages/vscode-papia/scripts/bundle-cspell-kea.mjs` — 40-line ESM build script. Reads `packages/cspell-kea/package.json` for the version stamp, copies `kea.txt` and writes a slim `cspell-ext.json` into `packages/vscode-papia/dist/`. Runs from the `prebuild` and `prepackage` npm scripts so both `pnpm build` and `pnpm package` refresh the bundle.
- `packages/vscode-papia/src/cspell-api-wiring.ts` — `wireCspellKea` helper (~96 lines). The activation-time integration point with `streetsidesoftware.code-spell-checker`. Defensive against every failure mode the API exposes (see "Fallback contract" below).
- `packages/vscode-papia/src/cspell-api-wiring.test.ts` — 6 unit tests covering each fallback branch.
- `arkhe/specs/045-vscode-papia-cspell-bundling/{spec,plan,tasks,reuse-matrix,wave-1-context,SUMMARY}.md` — spec artifacts.

**Modified:**

- `packages/vscode-papia/package.json` — added `"extensionDependencies": ["streetsidesoftware.code-spell-checker"]`, added `prebuild`/`prepackage` scripts wiring the bundle step, retitled the legacy command to `ALUPEC: Set Up cSpell for CLI/CI`.
- `packages/vscode-papia/.vscodeignore` — excluded `scripts/**` so the build tool doesn't ship inside the .vsix.
- `packages/vscode-papia/src/extension.ts` — imports `wireCspellKea`, declares a module-level `isRegisteredViaApi: boolean` flag (intentionally session-scoped — see §"Session-scoped flag rationale"), calls `wireCspellKea({...})` from `activate()`, and exposes the flag predicate to the setup-prompt's deps object.
- `packages/vscode-papia/src/cspell-setup-prompt.ts` — added an early-return guard reading `isRegisteredViaApi`, reworded the notification message, reworded the no-`package.json` bail toast (dropped the misleading `npm i -g` advice), and reworded the reload-prompt toast for the new CLI/CI scope.
- `packages/vscode-papia/src/cspell-setup-prompt.test.ts` — test cases for the new guard branch and updated toast text.

**Dictionary version stamped:** the bundled `cspell-ext.json` cites `@papia/cspell-kea@2.0.2` in its `description` field, so users and bug reports can see which dictionary is active at a glance.

---

## Architecture decisions

### Why the `registerConfig` API path

ADR-0016 §3 frames the choice. The `streetsidesoftware.code-spell-checker` extension exposes a public extension API — `registerConfig(absolutePath: string)` — that ~50 official companion language extensions (`code-spell-checker-russian`, `code-spell-checker-portuguese-brazilian`, etc.) use to register their dictionaries. It requires zero workspace files, works in virtual + untrusted + no-folder workspaces, and is the proven pattern across the cSpell ecosystem. The alternative — auto-scaffolding a `package.json` into a content repo to make `npm install @papia/cspell-kea` work — was rejected because it writes Node infrastructure (lockfile, `node_modules`, `.gitignore` tweaks) into a writer's content repo for state that's actually the extension's responsibility.

Research supporting the choice: [docs/30-research/cspell-vscode-dict-arch.md](../../../docs/30-research/cspell-vscode-dict-arch.md) (Tier 2 promoted from cache).

### Build mechanism: prebuild npm script

ADR-0016 §2 considered (a) an esbuild copy plugin vs. (b) a prebuild npm script. Picked (b) at the Phase 2c gate during planning: simplest implementation, no esbuild config churn, easy to read in `package.json`. The script reads `packages/cspell-kea/package.json` for the version field at build time, so the bundled `cspell-ext.json` is always stamped against the currently-published cspell-kea version with no manual sync step.

### Fallback contract

ADR-0016 §4 and plan.md spell out: `wireCspellKea` **must not throw under any condition**. Five branches handled, in order:

1. cSpell extension missing despite `extensionDependencies` (possible in offline installs) → log to ALUPEC channel, no toast.
2. `getExtension().activate()` rejects → log + one-time fallback toast.
3. Returned API object's `registerConfig` is not a function (future cSpell major dropped the API) → log + one-time fallback toast.
4. `registerConfig(...)` throws synchronously → log + one-time fallback toast.
5. Success → log `Kriolu dictionary registered with cSpell` and set `isRegisteredViaApi = true`.

The one-time fallback toast key is `'alupec.cspellApiFallbackToastShown'` and is stored in `workspaceState` (different concern from the session-scoped flag below — this is about not nagging the same user repeatedly across activations of the same workspace).

### Session-scoped flag rationale

The `isRegisteredViaApi` flag that gates the setup prompt is intentionally a **module-level `let`** in `extension.ts`, NOT `workspaceState` or `globalState`. ADR-0016 §6 captures the why: persistent storage would survive across sessions and silently keep suppressing the setup prompt even after the user uninstalls the cSpell extension or `registerConfig` starts failing. Session-scoped means: each activation re-derives the flag from whether the current activation's `wireCspellKea` call succeeded. If cSpell goes away, the flag goes false at the next activation, and the prompt becomes available again.

---

## What's intentionally NOT in this spec

- **`@papia/cspell-kea` on npm stays published.** The npm package is the source of truth for CLI/CI consumers (GitHub Actions running `cspell`, JetBrains cSpell plugin, terminal users). The extension and the npm package serve different surfaces; both continue to exist. The package's README will gain a "VS Code users, install vscode-papia and skip this" pointer in a follow-up.
- **Legacy `ALUPEC: Set Up cSpell Integration` command was not removed.** It stays in the manifest, rescoped via title/description/toasts to `ALUPEC: Set Up cSpell for CLI/CI`. Rationale: the fallback toast (§4 branches 2–4) points users at the manual setup as a recovery path; removing the command in the same release as adding the API path would orphan that recovery.
- **No migration of existing workspace `.cspell.json` entries.** If a user previously ran the old setup command, their `.cspell.json` still contains the `@papia/cspell-kea` import. The bundled API path simply takes precedence; cSpell deduplicates dictionary entries internally. No automatic cleanup performed.
- **vscode-papia version was NOT bumped by spec 045 directly.** The 0.3.1 → 0.3.2 bump happened as part of spec 044's walk-up work; both specs ship together in 0.3.2. The release ceremony (skill `release-vscode-papia`) owns the tag + marketplace publish.
- **Dictionary content expansion is out of scope.** Spec 045 ships the wiring + delivery mechanism, not a comprehensive wordlist. The current 3267-entry wordlist is partial — T-09 smoke-testing against `skola-research` surfaced concrete gaps (e.g., `kuze`, `pamodi`, `splika`, `linguajen`, `identifika`, `undi`, `kompriendi`, `karrera`, `tene`, `ferramenta` — all common Kriolu function/content words missing from the source `alupec-wordlist.json`). Each future `cspell-kea` release ships through this same wiring without code changes in `vscode-papia`. Glossary integration with cSpell (so `papia.glossary.json` `must`-entries also pass cSpell automatically) is a separate larger piece tracked outside this spec.

---

## Behavior change with user impact

**`extensionDependencies` triggers a silent install of `streetsidesoftware.code-spell-checker` on update**, not just on fresh install. Existing vscode-papia users who do NOT currently have cSpell installed will see cSpell appear in their extensions list automatically after updating to 0.3.2. No prompt is shown — this is VS Code's standard behavior for declared extension dependencies. For users with large non-Kriolu codebases who never opted into spell-checking, cSpell will start surfacing warnings on unrelated files until they configure or disable it. The 0.3.2 CHANGELOG entry calls this out explicitly under "Notes for existing users."

Users can disable cSpell after install; `vscode-papia` falls back gracefully and Kriolu words go back to being cSpell-flagged.

---

## Wave-by-wave outcomes

| Wave | Tasks            | Outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1   | T-01             | Shipped. `scripts/bundle-cspell-kea.mjs` + `prebuild`/`prepackage` npm scripts.                                                                                                                                                                                                                                                                                                                                                                                           |
| W2   | T-02, T-03       | Shipped. `extensionDependencies` + `wireCspellKea` + activation wiring.                                                                                                                                                                                                                                                                                                                                                                                                   |
| W3   | T-04, T-05       | Shipped. Session-scoped `isRegisteredViaApi` guard + legacy command title/toasts reworded.                                                                                                                                                                                                                                                                                                                                                                                |
| W4   | T-06, T-07, T-08 | Shipped. Unit tests for `wireCspellKea` (6 tests) and updated setup-prompt tests. `vsce package` verified `dist/{kea.txt, cspell-ext.json}` ship inside the .vsix (193 KB).                                                                                                                                                                                                                                                                                               |
| W5   | T-09             | **PENDING-USER.** Manual smoke test in `skola.dev/skola-research` is the gate for cutting the 0.3.2 release. Procedure: build .vsix on `main`, sideload into a clean VS Code profile (no cSpell pre-installed), open the skola-research workspace, verify cSpell auto-installs, no `npm i -g` toast, Kriolu words pass, ALUPEC channel logs `Kriolu dictionary registered with cSpell`, and the rescoped legacy command's toast references CLI/CI rather than `npm i -g`. |

Spec status flips to fully Complete once T-09 passes and `vscode-papia-v0.3.2` is cut + published.

---

## Cross-references

- **ADR:** [docs/adr/0016-bundle-kriolu-dictionary-via-cspell-extension-api.md](../../../docs/adr/0016-bundle-kriolu-dictionary-via-cspell-extension-api.md)
- **Research:** [docs/30-research/cspell-vscode-dict-arch.md](../../../docs/30-research/cspell-vscode-dict-arch.md)
- **Spec artifacts:** [spec.md](./spec.md), [plan.md](./plan.md), [tasks.md](./tasks.md), [reuse-matrix.md](./reuse-matrix.md), [wave-1-context.md](./wave-1-context.md)
- **PR:** [#101](https://github.com/deznode/papia-studio/pull/101) — `feat(vscode-papia): bundle cspell-kea dictionary via registerConfig (spec 045)`
- **Companion spec in same PR:** spec 044 (vscode-papia walk-up) — [arkhe/specs/044-vscode-papia-rebrand/](../044-vscode-papia-rebrand/)
- **Follow-up tracked elsewhere:** kriolu-proofread skill bump in skola.dev/skola-claude-plugins (PR2 referenced in #101 commit history); glossary parity (#100); `@papia/cspell-kea` README "VS Code users skip this" note.
