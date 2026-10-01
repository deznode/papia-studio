# Changelog

All notable changes to the `vscode-papia` extension are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] — 2026-09-30

Minor release: a spelling-variant rule with one-click fixes, the `prefer` glossary policy, and a current Gemini model for Suggest. **Two breaking changes:** VS Code 1.90 or later is now required, and in `.md` files text inside `{…}` is checked again.

### Breaking

- **Requires VS Code 1.90 or later** (was 1.85). A bundled dependency needs the newer runtime. On older VS Code, the extension stays on 0.5.0.
- **In `.md` files, text inside `{…}` is checked again.** Before, any `{…}` span was skipped, which hid real errors. Now every ALUPEC rule runs there, including the error-level ones, so a clean document can show new red squiggles. **`.mdx` files are unchanged:** `{…}` expressions there are still skipped.

### Added

- **Non-standard spellings are flagged, with a one-click fix** (`ALUPEC_VARIANT_CORRECTION`, warning). The lightbulb offers `Fix: X → Y`, and **ALUPEC: Fix All in Active File** applies it. Examples: `tchobe → txobe`, `trabaja → trabadja`, `kasa → kaza`, `fla-m → flam`, and a stray final accent on verbs (`mandá → manda`). The fix keeps your capitalisation (`Kasa → Kaza`).
- **`prefer` glossary policy** in `papia.glossary.json`: flags a disfavored Kriolu form (warning), and the lightbulb replaces it with the preferred form (`targets[0]`).

### Changed

- **`mas` is no longer auto-fixed to `ma`.** `mas` is correct Kriolu for "more"; it only means "but" through Portuguese interference. The warning stays, now asking whether "but" was meant, but the `Fix:` action and Fix All no longer rewrite it. **Suggest replacement** is still offered.
- **`kaza` is the standard spelling for "house"** (it was the other way round), and it is also recorded as the verb "to marry", so `El ka kaza ku el` is not flagged.
- **`flam` ("tell me") is standard, not `fla-m`.** `fram` is also accepted. `xinga` is no longer treated as a misspelling of `xingua`. As a result, the bundled spelling dictionary no longer includes `xinga`, so cSpell marks it as an unknown word.
- **A preverbal `nunka` without `ka` is now a warning, not an error.**
- **Suggest replacement defaults to `gemini-3.1-flash-lite`** (was `gemini-2.5-flash`). Google now serves the Gemini 2.5 family only to accounts that used it before, so with a new API key the old default could fail.
- **Papia: Open papia.config.json** writes `"aiModel": "gemini-3.1-flash-lite"` into a new `papia.config.json`. Existing files are not changed; if yours names `gemini-2.5-flash` and suggestions fail, change it to `gemini-3.1-flash-lite`.

### Fixed

- **A `papia.glossary.json` that uses `prefer` now loads.** In 0.5.0 the whole file failed validation and was ignored, with only a message in the Output panel. Its `must` and `avoid` entries were ignored with it, so they start working now too.
- **Fewer false positives in negation checks:** `ka atxa` ("doesn't find") and `ka kaza` ("doesn't marry") are no longer flagged; `Nunka skexi…` and `Sen instala nada` are clean; and a negative word inside a parenthetical list such as `(vazi, zeru, nada)` is not flagged.
- **`papia.vocabulary.txt` now matches words with accents**, so listing such a word silences findings on it.

## [0.5.0] — 2026-06-09

ALUPEC pipeline now consumes `papia.vocabulary.txt` for `userWords` suppression (ADR-0025) — parity with `@papia/text-cli` 0.4.0.

### Added

- **ALUPEC pipeline now reads `papia.vocabulary.txt` for `userWords` suppression** (ADR-0025). Brand / technical / foreign tokens listed in the workspace's `papia.vocabulary.txt` no longer trip ALUPEC orthography rules (`C_HARD`, `C_SOFT`, `Q`, digraphs, …) when edited in VS Code — mirroring CLI behavior for parity. The existing CodeAction that _writes_ to `papia.vocabulary.txt` (spec 039) needs no changes; a single insert now silences both cSpell and ALUPEC for that token.
- **`createWorkspaceVocabularyWatcher` + `loadWorkspaceVocabulary`** in `shared/workspace-config.ts`. Mirrors the glossary watcher pattern: load once at activation, watch for create / change / delete, debounce-relint on update.
- `LintTextOptions.userWords?: UserWordEntry[]` threaded through `lintText()`, `runLintWorkspace()`, and the manual `papia.lint` command.

### Changed

- `src/alupec/vocabulary-file.ts` now re-exports `parseVocabulary` / `serializeVocabulary` / `sortedInsert` / `sortWords` / `VOCABULARY_FILENAME` / `VOCABULARY_HEADER` from `@papia/text-core` instead of carrying its own copy. The VS Code–specific `applyVocabularyEdit` writer stays here. Public surface unchanged for any consumer that imports these symbols by name.

## [0.4.0] — 2026-05-21

**Papia Studio rebrand.** The extension is now branded as **Papia Studio** — the home for upcoming sibling features (Translation Memory, glossary tooling, ASR integration) alongside ALUPEC orthography linting. This is a clean-break prerelease minor: every `alupec.*` command ID and setting key was renamed in one shot, with no migration shim. The semantic diagnostic source label (`source: "alupec"`) is intentionally preserved — that's the rule system, not the product name.

### Breaking Changes

All command IDs and configuration keys were renamed in lockstep with the rebrand. Read this section before upgrading.

#### Command IDs renamed (10 commands)

The palette display now uses VS Code's `category` field instead of the old embedded `"ALUPEC: "` title prefix. Orthography commands appear under the **ALUPEC** category; the lone `Papia: Open papia.config.json` is under the **Papia** category. The palette text you see in `Cmd/Ctrl+Shift+P` is unchanged (still "ALUPEC: Lint Active File", etc.), but the underlying command IDs all moved from `alupec.*` to `papia.*`:

| Old command ID            | New command ID           | Palette category |
| ------------------------- | ------------------------ | ---------------- |
| `alupec.lint`             | `papia.lint`             | ALUPEC           |
| `alupec.lintWorkspace`    | `papia.lintWorkspace`    | ALUPEC           |
| `alupec.fix`              | `papia.fix`              | ALUPEC           |
| `alupec.suggest`          | `papia.suggest`          | ALUPEC           |
| `alupec.selectDialect`    | `papia.selectDialect`    | ALUPEC           |
| `alupec.addToVocabulary`  | `papia.addToVocabulary`  | ALUPEC           |
| `alupec.suggestUpstream`  | `papia.suggestUpstream`  | ALUPEC           |
| `alupec.ignoreCspellHere` | `papia.ignoreCspellHere` | ALUPEC           |
| `alupec.setupCspell`      | `papia.setupCspell`      | ALUPEC           |
| `alupec.openConfig`       | `papia.openConfig`       | Papia            |

#### Setting keys renamed (9 settings)

`configPath` is the only root-level extension setting; the eight orthography settings nest under `papia.alupec.*`. Old `alupec.*` keys are removed entirely from the manifest (no `deprecationMessage` stubs):

| Old setting key                   | New setting key                         |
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

#### What to do as an existing user

After installing v0.4.0:

1. **Re-set any `alupec.*` settings.** Existing `alupec.*` entries in your user-scope `settings.json` or workspace-scope `.vscode/settings.json` are silently ignored — the extension no longer reads them. Copy the values to the new keys (`papia.configPath` at the root, `papia.alupec.*` for the orthography settings). The `papia.config.json` schema is unchanged, so project-level config files keep working.
2. **Update custom keybindings.** Any `keybindings.json` entries that reference `"command": "alupec.X"` will fall silent — VS Code won't auto-rewrite them. Search-and-replace `alupec.` → `papia.` in those entries; the rest of the binding (key, when clause, args) stays the same.
3. **Expect the cSpell setup prompt once more.** The `workspaceState` key tracking "dismissed the cSpell-setup prompt" was renamed to `papia.setupPromptDone`, so a previously-dismissed prompt may re-appear on first open of an existing workspace. Dismiss it once and it stays gone.

#### Source code restructure (internal)

`packages/vscode-papia/src/` was reorganized into feature folders to make room for sibling features. The top-level `extension.ts` is now a ~50-line DI wiring layer that creates the shared output channel + diagnostic collection and calls `registerAlupec(context, deps)` (exported from `src/alupec/index.ts`). Shared infrastructure (config loader, workspace-config watcher, utility functions) moved under `src/shared/`. This has no user-visible effect — the bundle still emits a single `dist/extension.js` of the same size, and the diagnostic source label is preserved.

### Changed

- `displayName` is now **Papia Studio** (was "ALUPEC for Cape Verdean Kriolu"). The Settings UI search box recognizes "Papia Studio" as well as "ALUPEC".
- The output channel is now **"Papia Studio"** (was "ALUPEC"). The activation log line is `"Papia Studio extension activated"`.
- Status bar text is now `Papia $(check)` / `Papia $(error) N $(warning) M` (was `ALUPEC …`). The tooltip still mentions the underlying "ALUPEC orthography lint" purpose so the lint origin is discoverable.
- Toast and error messages now prefix with `Papia:` or `Papia Studio:` instead of `ALUPEC:`.

### Internal

- **Feature-folder restructure** under `src/`: `alupec/` (ALUPEC-specific commands, adapters, status bar, cSpell wiring), `shared/` (config loader, workspace config watcher, utils, the shared `papia.openConfig` command). All ALUPEC contributions are now registered via a `registerAlupec(context, deps)` factory in `src/alupec/index.ts`, with `extension.ts` reduced to a 36-line wiring entry point.
- **New manifest contract test** (`src/__tests__/feature-registration.test.ts`) — asserts the 10 `papia.*` command IDs are present, no legacy `alupec.*` commands or settings remain, `papia.configPath` is trust-gated via `restrictedConfigurations`, and the diagnostic source `"alupec"` is still set in `extension.ts`. Catches regressions if a future change accidentally re-introduces a legacy ID.

### Preserved (intentionally not renamed)

- **Diagnostic source label `"alupec"`** stays as the semantic identifier of the rule system. The `vscode.languages.createDiagnosticCollection("alupec")` call in `extension.ts`, the `d.source === "alupec"` filter in the status bar, and the diagnostic-source assertions in the test suite are unchanged. The product (Papia Studio) hosts the ALUPEC linter; the label correctly identifies the linter, not the product.
- **`scripts/release-vscode-papia.sh`** — the release script is tag-driven (`vscode-papia-v*`) and reads the version from `package.json` at runtime, so the rename is invisible to it. v0.4.0 ships under the existing `vscode-papia-v0.4.0` tag.
- **`papia.config.json` schema** — the on-disk project config format is unchanged. Files using `alupec: { strictSpec: ... }` keep working without edits.

## [0.3.3] — 2026-05-21

### Fixed

- **`workspaceContains` activation glob now matches `papia.config.json` at any depth.** The 0.3.2 manifest declared `workspaceContains:papia.config.json`, which per VS Code's relative-glob semantics only matches at the workspace root — so a `.mdx`-only workspace with the config under a subdirectory wouldn't activate the extension in a clean profile (the documented intent of the new activation event). Changed to `workspaceContains:**/papia.config.json` to match the recursive convention used by other config-driven extensions (ESLint, Prettier). The 0.3.2 CHANGELOG entry already promised "at any depth"; this hotfix makes the manifest match that promise. Caught by Codex on PR [#102](https://github.com/deznode/papia-studio/pull/102).

## [0.3.2] — 2026-05-21

Two themes land together in this release:

1. **Bundled Cape Verdean Kriolu cSpell dictionary via the cSpell extension API** ([#101](https://github.com/deznode/papia-studio/pull/101), [ADR-0016](../../docs/adr/0016-bundle-kriolu-dictionary-via-cspell-extension-api.md)) — the `@papia/cspell-kea` Kriolu wordlist is now auto-registered with `streetsidesoftware.code-spell-checker` on activation in any workspace, including writing-only workspaces with no `package.json`. The bundled wordlist currently ships 3267 entries; coverage will expand with each `@papia/cspell-kea` release, and the bundled snapshot refreshes on every `vscode-papia` build. Words covered by the wordlist stop being flagged in the editor; words not yet in it will still be flagged until the next dictionary update.
2. **Walk-up `papia.config.json` discovery parity with `@papia/text-cli`** ([#94](https://github.com/deznode/papia-studio/issues/94)) — opening a subdirectory as your workspace now picks up an ancestor config, matching CLI behavior.

### Added

- **Bundled `@papia/cspell-kea@2.0.2` dictionary inside the .vsix** at `extension/dist/{kea.txt, cspell-ext.json}` (3267-entry Cape Verdean Kriolu wordlist — partial coverage today, expanding over time). New `scripts/bundle-cspell-kea.mjs` runs from the `prebuild` and `prepackage` npm scripts, so `pnpm build` and `pnpm package` both refresh the bundle from the canonical npm package source on every build. The bundled `cspell-ext.json` uses `languageSettings` with `languageId: "*"` to enable the `kea` dictionary across all file types (top-level `dictionaries` doesn't reliably auto-enable when a config is registered via `registerConfig()` — matches the pattern used by official cSpell companion language extensions). No more "install `@papia/cspell-kea` as a workspace devDep" prerequisite to get Kriolu spell-checking in the editor.
- **`wireCspellKea` activation helper** registers the bundled dictionary with `streetsidesoftware.code-spell-checker` via its public `registerConfig()` extension API on every activation. This is now the **primary** integration path; the legacy `npm install + .cspell.json` patch flow is rescoped to CLI/CI consumers (below). The helper is gracefully defensive: if cSpell is absent, fails to activate, doesn't expose `registerConfig`, or `registerConfig` throws, it logs to the ALUPEC output channel and (in the API-broken cases) shows a one-time fallback toast. It will never throw out of activation.
- **`extensionDependencies: ["streetsidesoftware.code-spell-checker"]`** added to the extension manifest, so installing `vscode-papia` now auto-installs cSpell. See **Notes for existing users** below — this has user-visible behavior change semantics on update.
- **New `workspaceContains:papia.config.json` activation event** — `vscode-papia` now activates whenever a workspace contains a `papia.config.json` at any depth, in addition to the existing `onLanguage:markdown` / `onLanguage:mdx` triggers. This closes a real gap: in a clean VS Code profile without an MDX language extension installed, `.mdx` files open as Plain Text and the existing `onLanguage:mdx` event never fires — meaning a `.mdx`-only Kriolu writing workspace (e.g., `skola-research`) would otherwise never activate the extension and never register the bundled dictionary. The `papia.config.json` marker keeps activation targeted to actual Kriolu workspaces; we don't activate on every workspace.
- **New activation log line `Kriolu dictionary registered with cSpell`** in the ALUPEC output channel when `wireCspellKea` succeeds. Useful diagnostic when verifying the API path is working vs. the toast fallback path.

### Fixed

- **The extension now walks up from the workspace folder looking for `papia.config.json`,** matching the CLI's discovery behavior. Previously, the extension only checked `<workspaceFolder>/papia.config.json` — so opening a subdirectory as your workspace silently fell through to the settings-defaults branch even when an ancestor config existed. Real-world break: a `skola-research/topics/<slug>/` workspace with the config at `skola-research/papia.config.json` saw the CLI apply `strictSpec: true` while the extension applied `strictSpec: false` on the same files. The walk-up uses the shared `findConfigUp` helper now living in `@papia/text-core@0.2.0`. The explicit `alupec.configPath` override still bypasses walk-up entirely.
- **`$HOME` cap is now platform-aware.** Replaced the raw `startsWith(homedir + sep)` check with `path.relative`, which is case-insensitive on Windows and case-sensitive on POSIX. Without this, Windows workspaces could see `os.homedir()` (`C:\Users\me`) and `workspaceFolder.uri.fsPath` (`c:\Users\me\proj`) disagree only in drive-letter casing, causing valid in-home configs to be silently rejected and the extension to fall back to settings defaults.
- **No more misleading `npm i -g @papia/cspell-kea` toast in writing-only workspaces.** The setup-prompt's no-`package.json` bail used to suggest a global npm install, which doesn't actually wire the dictionary into cSpell. The toast is now rescoped to "this command is for CLI/CI integration; the extension already loads the dictionary for editing."

### Changed

- **Legacy command `ALUPEC: Set Up cSpell Integration` rescoped to `ALUPEC: Set Up cSpell for CLI/CI`.** With the bundled-via-API path live, the npm-install + `.cspell.json` patch flow is only relevant for CLI/CI consumers (GitHub Actions running `cspell`, pre-commit hooks, etc.). The command stays in the manifest with the new title; existing workspaces that previously ran it continue to work.
- **Setup-prompt notification is suppressed when the bundled-via-API path succeeded.** Added a session-scoped `isRegisteredViaApi` flag (module-level `let` in `extension.ts`, intentionally **not** workspace/global state so prompt suppression doesn't persist after a user uninstalls cSpell). When the flag is true, `maybeShowSetupPrompt` early-returns and the notification text reflects the CLI/CI purpose if the user opens the command palette manually.
- **Walk-up is capped at `$HOME` and skipped in untrusted workspaces.** Tighter than the CLI (which walks to filesystem root) because the extension activates on language events — a planted `papia.config.json` above `$HOME` would otherwise inherit into every workspace. Untrusted workspaces fall through to settings defaults; trusting the workspace reactivates walk-up. The `alupec.configPath` description has been updated to reflect the new semantics.
- **Activation log now includes the resolved config path** when `source=config-file`, so it's easy to see _which_ config the extension picked up when it lives above the workspace folder.
- **Config auto-reloads on workspace trust grant.** The extension now listens for `vscode.workspace.onDidGrantWorkspaceTrust` and re-runs `loadConfig`, so granting trust to a previously-untrusted workspace immediately picks up an ancestor `papia.config.json` without a manual window reload. (Trust revocation isn't symmetric: VS Code reloads the extension host on revoke, which re-activates us with `isTrusted=false`.)
- **First `node:fs` call introduced in the extension's production code** (`existsSync` inside `findConfigUp`). All other file I/O still goes through `vscode.workspace.fs`. This pins the extension to the workspace side of Remote-SSH / dev-containers (already implicit) and forecloses future web-host (`vscode.dev`) support until a `browser` field is added. Documented in the JSDoc of the relocated `walk-up.ts`.

### Notes for existing users

- **One-time silent cSpell install on update.** Because the manifest now declares `extensionDependencies: ["streetsidesoftware.code-spell-checker"]`, VS Code will install the cSpell extension automatically the first time you update to this version if it isn't already present. No prompt is shown; this is VS Code's standard behavior for declared extension dependencies. To opt out, you can disable cSpell after the install — `vscode-papia` falls back gracefully (with a one-time fallback toast keyed `alupec.cspellApiFallbackToastShown`) and Kriolu words will go back to being cSpell-flagged.
- **`@papia/cspell-kea` on npm is unchanged.** The npm package stays published on the same cadence and is the source of truth for the bundled dictionary. It remains the recommended path for CLI/CI consumers (the rescoped legacy command will still wire it into a workspace `.cspell.json`).

### Known limitations

- **Glossary parity is out of scope.** `papia.glossary.json` discovery still uses the old workspace-root-only path at `src/workspace-config.ts:35`. Tracked as a separate follow-up issue — the glossary case has an extra `FileSystemWatcher(RelativePattern(folder, ...))` wrinkle that needs its own design.
- **The walked-up config is not auto-reloaded on edit.** Window reload required, as before. Same as 0.3.1 — walk-up doesn't regress this but makes it more visible.

## [0.3.1] — 2026-05-16

K-Txeka extension mark + DIGRAPH skip-mask awareness.

### Added

- **Marketplace icon** — extension now ships with the K-Txeka mark (the Skrebe K + gold diamond signature + gold checkmark). Shows in the VS Code Extensions sidebar list, the marketplace listing's big tile, and sideload installs.

### Fixed

- **False-positive DIGRAPH\_\* lint hits inside code blocks and HTML.** The `DIGRAPH_TX / DJ / LH / NH` rule family now uses the shared skip mask (fenced code, inline code, HTML tags, JSX expressions, YAML frontmatter), matching the behavior the function-word rules already had. On a representative cheatsheet, `ALUPEC_DIGRAPH_TX` false positives drop from 7 hits to 1.

## [0.3.0] — 2026-05-14

cSpell UX + Vocabulary CodeAction (specs 038, 039) + housekeeping from PR #87 + Spec 036 W5.

### Added

- **Setup-prompt feature (Spec 039 Feature A)** — On first activation in a Kriolu workspace where `streetsidesoftware.code-spell-checker` is installed but `@papia/cspell-kea` is not wired, a one-time notification offers to install the dictionary as a dev dep and patch `.cspell.json` for you. Three actions: `[Set up]`, `[Not now]`, `[Don't show in this workspace]`. New command `ALUPEC: Set Up cSpell Integration` re-runs it on demand.
- **Vocabulary CodeAction feature (Spec 039 Feature B)** — Lightbulb menu on cSpell-flagged Kriolu words offers three actions:
  - **Add to project vocabulary** — sorted-inserts the word into `papia.vocabulary.txt` (workspace root) and live-clears the diagnostic via `cSpell.addWordToWorkspaceDictionary`.
  - **Suggest for Kriolu dictionary** — does the local add, then opens a prefilled GitHub Issue against `deznode/papia-studio` for upstream wordlist review.
  - **Ignore here only** — delegates to cSpell's `addIgnoreWordToDocumentDictionary` when available; graceful fallback otherwise.
- **New file format: `papia.vocabulary.txt`** — plain-text, UTF-8, LF, sorted case-insensitive via pt collator, `#`-comments allowed (cSpell-compatible). Per-project, version-controlled. See [ADR-0014](../../docs/adr/0014-papia-vocabulary-architecture.md) for the rationale.
- **New setting `alupec.suggestCspellIntegration`** — `"auto" | "never"` (default `"auto"`). Kill switch for the setup-prompt notification.
- **New setting `alupec.strictSpec`** (Spec 038 / ADR-0013) — `false` by default. Opt in to spec-strict ALUPEC "and" conjunction nudges (info-level suggestions to prefer `ku` for noun-phrase coordination; hard flag on `e` as "and").
- **New rule `AND_CONSISTENCY_RULE`** (default-on, consistency-first) — Flags inconsistent use of `i` / `y` for clause-level "and" within a document; no autofix. Replaces the harmful `ALUPEC_FUNC_I_TO_E` autofix.
- **New rule `AND_SPEC_RULE`** (opt-in via `alupec.strictSpec`) — Surfaces the spec-canonical nudge for "and".
- **Glossary watcher (Spec 036 W5)** — `papia.glossary.json` hot-reloads via `FileSystemWatcher`; lint cycle re-runs on each change.
- **`toDiagnosticsAbsolute()` adapter** — Renders document-scoped Annotations into VS Code Diagnostics with absolute ranges, enabling per-document rules to coexist with whole-file rules.
- **4 new commands** — `alupec.addToVocabulary`, `alupec.suggestUpstream`, `alupec.ignoreCspellHere`, `alupec.setupCspell`.

### Changed

- `lintText()` options expanded to accept `glossary`, `source`, and `policy` — required for document-scoped rules and glossary-aware enforcement.
- `AND_CONSISTENCY_RULE` replaces the prior `ALUPEC_FUNC_I_TO_E` autofix (consistency-first, no autofix). Per ADR-0013, the old autofix was harmful (wrong-direction normalization).
- License `UNLICENSED` → `MIT`. The repo monorepo carries a `LICENSE` file and the extension's package.json declares `"license": "MIT"`.

### Removed

- `ALUPEC_FUNC_I_TO_E` autofix — wrong-direction rule that pushed `e` over `i`/`y`. Per ADR-0013, the canonical "and" forms are `ku` (NP-level) and `i`/`y` (clause-level); never `e` (which is the copula). The rule was harmful and is gone.

## [0.2.0] — 2026-05-03

Kriolu detection gate (spec 032).

### Breaking

- Linting is now scoped to documents marked as Kriolu. By default the extension is **silent** on Markdown/MDX files with no Kriolu marker, so users editing English/Portuguese docs in mixed-language repos no longer see ALUPEC diagnostics.
- A document is treated as Kriolu when **any** of the following is true:
  - filename matches `*.kea.{md,mdx}` or `kea.{md,mdx}` (e.g., `intro.kea.md`, `kea.mdx`),
  - YAML frontmatter contains `language: kea` (alias: `lang: kea`),
  - the new setting `alupec.detectKriolu` is `"always"`.
- **Migration:** to restore v0.1.0 behavior in a Kriolu-only workspace, set `"alupec.detectKriolu": "always"` in workspace settings. Alternatively, add `language: kea` frontmatter to existing files or rename them to `*.kea.{md,mdx}`.

### Added

- New setting `alupec.detectKriolu`: `"auto" | "always" | "never"` (default `"auto"`). Controls how the extension decides whether to lint a document.
- `ALUPEC: Lint Workspace` summary now reports the count of files skipped because they were not detected as Kriolu (e.g., `Linted 12/30 Kriolu files, 18 skipped non-Kriolu`).
- Companion workspace package `@papia/cspell-kea` ships a CSpell-compatible Kriolu dictionary generated from the `@papia/text-core` ALUPEC wordlist. Add it to your `.cspell.json` to silence false positives from `streetsidesoftware.code-spell-checker` on Kriolu prose.

### Changed

- The status bar item is now hidden for Markdown/MDX documents that aren't detected as Kriolu in `auto` mode (instead of showing zero-count counts).

### Fixed

- `ALUPEC: Suggest Replacement` now drift-guards the apply step: if the document text at the original range no longer matches the flagged word when the user picks a suggestion, the edit is skipped and a hint is surfaced. Previously a racing edit (e.g. another quick-fix applied during the LLM call) could land the picked replacement at a stale offset and corrupt unrelated content.

## [0.1.0] — 2026-05-03

Initial sideload release (ADR-0012 Phase 2).

### Added

- Inline ALUPEC linting on `.md` and `.mdx` files (debounced 300ms).
- Quick-fix code actions:
  - Engine-level fixes (deterministic replacements).
  - LLM-backed `Suggest Replacement` (Google Gemini, opt-in).
- Commands:
  - `ALUPEC: Lint Active File`
  - `ALUPEC: Lint Workspace` (FR-7, parallel with cancellation).
  - `ALUPEC: Fix All in Active File` (atomic undo).
  - `ALUPEC: Suggest Replacement`.
  - `ALUPEC: Select Dialect`.
  - `ALUPEC: Open papia.config.json`.
- Status bar (compact): `ALUPEC $(check)` when clean / `ALUPEC $(error) N $(warning) M` with issues, for `.md`/`.mdx` editors. Full counts, dialect, and config source surface in the hover tooltip.
- Settings: `alupec.{configPath, debounceMs, treatWarningsAsErrors, enableLLMSuggest, dialect, lintWorkspaceConcurrency}`.
- `papia.config.json` discovery (workspace root) + override path setting.
- API-key resolution via env var or config file.

### Notes

- Sideload only via `.vsix` from GitHub Releases. Not on Marketplace.
- License: `UNLICENSED`. Source available via the repository; the VSIX is sideload-only and the parent monorepo carries no LICENSE file. `vsce` emits an informational `LICENSE not found` warning on package — accepted for v0.
- Bundled with esbuild (`format: cjs`, `target: node18`); `vscode` API external.
