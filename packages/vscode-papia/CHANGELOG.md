# Changelog

All notable changes to the `vscode-papia` extension are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.2] — 2026-05-20

Walk-up `papia.config.json` discovery parity with `@papia/text-cli` ([#94](https://github.com/deznode/papia-studio/issues/94)).

### Fixed

- **The extension now walks up from the workspace folder looking for `papia.config.json`,** matching the CLI's discovery behavior. Previously, the extension only checked `<workspaceFolder>/papia.config.json` — so opening a subdirectory as your workspace silently fell through to the settings-defaults branch even when an ancestor config existed. Real-world break: a `skola-research/topics/<slug>/` workspace with the config at `skola-research/papia.config.json` saw the CLI apply `strictSpec: true` while the extension applied `strictSpec: false` on the same files. The walk-up uses the shared `findConfigUp` helper now living in `@papia/text-core@0.2.0`. The explicit `alupec.configPath` override still bypasses walk-up entirely.
- **`$HOME` cap is now platform-aware.** Replaced the raw `startsWith(homedir + sep)` check with `path.relative`, which is case-insensitive on Windows and case-sensitive on POSIX. Without this, Windows workspaces could see `os.homedir()` (`C:\Users\me`) and `workspaceFolder.uri.fsPath` (`c:\Users\me\proj`) disagree only in drive-letter casing, causing valid in-home configs to be silently rejected and the extension to fall back to settings defaults.

### Changed

- **Walk-up is capped at `$HOME` and skipped in untrusted workspaces.** Tighter than the CLI (which walks to filesystem root) because the extension activates on language events — a planted `papia.config.json` above `$HOME` would otherwise inherit into every workspace. Untrusted workspaces fall through to settings defaults; trusting the workspace reactivates walk-up. The `alupec.configPath` description has been updated to reflect the new semantics.
- **Activation log now includes the resolved config path** when `source=config-file`, so it's easy to see _which_ config the extension picked up when it lives above the workspace folder.
- **Config auto-reloads on workspace trust grant.** The extension now listens for `vscode.workspace.onDidGrantWorkspaceTrust` and re-runs `loadConfig`, so granting trust to a previously-untrusted workspace immediately picks up an ancestor `papia.config.json` without a manual window reload. (Trust revocation isn't symmetric: VS Code reloads the extension host on revoke, which re-activates us with `isTrusted=false`.)
- **First `node:fs` call introduced in the extension's production code** (`existsSync` inside `findConfigUp`). All other file I/O still goes through `vscode.workspace.fs`. This pins the extension to the workspace side of Remote-SSH / dev-containers (already implicit) and forecloses future web-host (`vscode.dev`) support until a `browser` field is added. Documented in the JSDoc of the relocated `walk-up.ts`.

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
