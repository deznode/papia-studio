# Papia Studio (vscode-papia)

**Papia Studio** is a VS Code & Cursor extension for working with **Cape Verdean Kriolu** (Kabuverdianu). It hosts the ALUPEC orthography linter for `.md` and `.mdx` files using the same engine that powers Skrebe (`@papia/text-core`), and offers quick-fix code actions plus an LLM-backed "Suggest replacement" command. The extension is the home for upcoming sibling features (Translation Memory, glossary tooling, ASR integration) — ALUPEC linting is the first.

> **v0 — sideload only.** Distributed as a `.vsix` from GitHub Releases; not
> published to the Marketplace yet.

> **Upgrading from v0.3.x?** v0.4.0 is a clean-break rebrand to "Papia Studio".
> All `alupec.*` settings and command IDs were renamed to `papia.*` (orthography
> settings nest under `papia.alupec.*`). See the
> [`[0.4.0]` Breaking Changes section in CHANGELOG.md](./CHANGELOG.md#040---unreleased)
> for the full rename tables, the one-time `keybindings.json` and settings
> reconfiguration steps, and the cSpell-setup prompt note.

## Features

- Inline diagnostics on Kriolu Markdown/MDX files (debounced 300ms while typing). The extension is silent on non-Kriolu docs by default — see [Detection](#detection).
- Quick-fix code actions:
  - **Engine fixes** — deterministic replacements (e.g., `ç → s`, `ãn → an`).
  - **LLM Suggest** — context-aware replacements via Google Gemini (opt-in).
- `ALUPEC: Lint Workspace` command — bulk lint every detected Kriolu file.
- `ALUPEC: Fix All in Active File` — apply every engine fix as one undo step.
- Compact status bar: `Papia $(check)` when clean, `Papia $(error) N $(warning) M` with issues. Hidden for non-Kriolu docs.
- Per-workspace dialect picker (general / sotavento / barlavento).
- Reads optional `papia.config.json` for project-level dialect, glossary, API key.

## Detection

Since v0.2.0 the extension only lints Markdown/MDX files it identifies as Kriolu. A document is treated as Kriolu when **any** of the following is true:

| Signal                                   | Example                                 |
| ---------------------------------------- | --------------------------------------- |
| Filename ends in `.kea.md` or `.kea.mdx` | `intro.kea.md`, `lesson-01.kea.mdx`     |
| Filename equals `kea.md` or `kea.mdx`    | `lessons/01-intro/kea.mdx`              |
| YAML frontmatter has `language: kea`     | `---\nlanguage: kea\n---`               |
| YAML frontmatter has `lang: kea` (alias) | `---\nlang: kea\n---`                   |
| `papia.alupec.detectKriolu: "always"`    | every `.md`/`.mdx` is treated as Kriolu |

Files with no marker produce no diagnostics — useful for repos that mix Kriolu content with English READMEs and architecture docs.

To restore the v0.1.0 behavior of linting every Markdown/MDX file in a Kriolu-only workspace, set `"papia.alupec.detectKriolu": "always"`.

## CSpell coexistence

If you use [`streetsidesoftware.code-spell-checker`](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker), valid Kriolu words will be flagged as misspelled because CSpell has no Kriolu dictionary. The companion package [`@papia/cspell-kea`](../cspell-kea/README.md) (shipped from this monorepo) provides one, generated from the ALUPEC wordlist.

> **Automatic setup (v0.3.0+):** Papia Studio automatically offers to wire `@papia/cspell-kea` into your workspace when you open a Kriolu file with cSpell installed but the dictionary isn't imported yet. Pick `[Set up]` and the extension installs it as a devDep + patches your `.cspell.json` (idempotent). See `papia.alupec.suggestCspellIntegration` to opt out, or run `ALUPEC: Set Up cSpell for CLI/CI` to trigger it manually. Manual wiring instructions below for advanced users.

Manual wiring — add to your `.cspell.json`:

```jsonc
{
  "import": ["@papia/cspell-kea/cspell-ext.json"],
  "overrides": [
    { "filename": "**/{*.kea,kea}.{md,mdx}", "dictionaries": ["kea"] },
  ],
}
```

The dictionary covers ~3000 entries from `@papia/text-core`. Proper nouns, neologisms, and unverified dialect words may still flag — use the Vocabulary CodeAction (below) to add them to a project vocabulary file.

## Vocabulary CodeAction (v0.3.0+)

When cSpell flags a Kriolu word on a Kriolu-detected file, the lightbulb menu offers three actions:

| Action                            | Effect                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Add to project vocabulary**     | Sorted-inserts the word into `papia.vocabulary.txt` at the workspace root (auto-created on first use). Live-clears the diagnostic via `cSpell.addWordToWorkspaceDictionary`. The word becomes recognized for everyone working in this repo.                                                                                              |
| **Suggest for Kriolu dictionary** | Does the local add (so your editor stays quiet), then opens a prefilled GitHub Issue against [`deznode/papia-studio`](https://github.com/deznode/papia-studio/issues) with the word, surrounding context, and source file. A Kriolu-fluent reviewer evaluates the suggestion for inclusion in the canonical `@papia/text-core` wordlist. |
| **Ignore here only**              | Delegates to cSpell's `addIgnoreWordToDocumentDictionary` when available. Useful for one-off proper nouns.                                                                                                                                                                                                                               |

The vocabulary file `papia.vocabulary.txt` is plain text — one word per line, sorted case-insensitive, `#`-prefixed comments allowed. Commit it to your repo so contributors share the same recognized terms.

## Project vocabulary vs glossary

Papia Studio uses **two distinct files** for two different concerns. Don't conflate them:

|                  | `papia.glossary.json`                                                 | `papia.vocabulary.txt`                                                      |
| ---------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Purpose**      | Translation policy (normative)                                        | Recognized terms (descriptive)                                              |
| **Schema**       | Strict JSON v1.0 (Zod-validated)                                      | Plain text, sorted lines                                                    |
| **Entry shape**  | `{ source, targets[], policy: 'must'\|'should'\|'avoid' }`            | Single Kriolu word                                                          |
| **Who reads it** | ALUPEC linter (enforces translation rules); Skrebe translation editor | cSpell (silences false positives); future text-cli                          |
| **Lifecycle**    | Curated; edited deliberately                                          | Grows organically as users add words via CodeAction                         |
| **Spec**         | Spec 036 v1.0 (locked 2026-05-12)                                     | Spec 039 / [ADR-0014](../../docs/adr/0014-papia-vocabulary-architecture.md) |

If a vocabulary word should be policy ("always translate `world` → `mundu`"), promote it to a glossary entry. The reverse direction (glossary → vocabulary) is automatic since glossary terms are already accepted.

## ALUPEC strictSpec mode (v0.3.0+)

The `papia.alupec.strictSpec` setting (default `false`) opts into spec-strict nudges for the ALUPEC "and" conjunction. When enabled:

- The `AND_SPEC_RULE` surfaces info-level suggestions to prefer `ku` for noun-phrase coordination.
- `e` as "and" is hard-flagged (it collides with the copula `é`/`e` = "is").

The default-on `AND_CONSISTENCY_RULE` (no opt-in needed) flags inconsistent use of `i`/`y` for clause-level "and" within a single document.

Per [ADR-0013](../../docs/adr/0013-alupec-and-conjunction-design.md), the canonical "and" forms in ALUPEC are `ku` (NP-level) and `i`/`y` (clause-level). Never `e`. When `papia.config.json` declares `alupec.strictSpec`, the file value wins.

## Install (sideload)

1. Download the latest `vscode-papia-<version>.vsix` from the
   [Releases page](https://github.com/deznode/papia-studio/releases).
2. Install from the command line:

   ```sh
   code --install-extension vscode-papia-<version>.vsix
   # or for Cursor:
   cursor --install-extension vscode-papia-<version>.vsix
   ```

3. Reload the window (`Developer: Reload Window`).

To uninstall: `code --uninstall-extension joaquimscosta.vscode-papia`.

## Settings

Search "Papia Studio" in VS Code Settings UI, or edit `settings.json`. The
trust-gated `papia.configPath` lives at the root; the eight orthography settings
are nested under `papia.alupec.*`:

| Setting                                 | Type    | Default     | Description                                                                                       |
| --------------------------------------- | ------- | ----------- | ------------------------------------------------------------------------------------------------- |
| `papia.configPath`                      | string  | `""`        | Custom path to `papia.config.json`. Empty = auto-discover at workspace root.                      |
| `papia.alupec.debounceMs`               | number  | `300`       | Debounce delay (ms) before re-linting on type. Min 100.                                           |
| `papia.alupec.treatWarningsAsErrors`    | boolean | `false`     | Promote linter warnings to errors.                                                                |
| `papia.alupec.enableLLMSuggest`         | boolean | `true`      | Enable LLM-backed `Suggest replacement` actions (requires API key).                               |
| `papia.alupec.dialect`                  | enum    | `"general"` | Fallback dialect when `papia.config.json` is absent. One of `general`, `sotavento`, `barlavento`. |
| `papia.alupec.lintWorkspaceConcurrency` | number  | `4`         | Files linted in parallel by `ALUPEC: Lint Workspace`. Range 1-16.                                 |
| `papia.alupec.detectKriolu`             | enum    | `"auto"`    | Kriolu detection mode. One of `auto`, `always`, `never`. See [Detection](#detection).             |
| `papia.alupec.strictSpec`               | boolean | `false`     | Opt in to spec-strict ALUPEC "and" conjunction nudges (ADR-0013).                                 |
| `papia.alupec.suggestCspellIntegration` | enum    | `"auto"`    | Setup-prompt for `@papia/cspell-kea`. `"never"` disables.                                         |

Example `settings.json`:

```json
{
  "papia.alupec.dialect": "sotavento",
  "papia.alupec.enableLLMSuggest": true,
  "papia.alupec.lintWorkspaceConcurrency": 8
}
```

## Commands

Orthography commands appear in the Command Palette (`Cmd/Ctrl+Shift+P`) under
the **ALUPEC** category. The single non-orthography command (`Papia: Open
papia.config.json`) lives under the **Papia** category.

| Command                                      | Underlying ID            | What it does                                                                                                      |
| -------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `ALUPEC: Lint Active File`                   | `papia.lint`             | Manually re-lint the focused `.md`/`.mdx` editor.                                                                 |
| `ALUPEC: Lint Workspace`                     | `papia.lintWorkspace`    | Lint every `.md`/`.mdx` in the workspace. Diagnostics persist in the Problems panel.                              |
| `ALUPEC: Fix All in Active File`             | `papia.fix`              | Apply every engine fix in the focused editor as a single undo step.                                               |
| `ALUPEC: Suggest Replacement`                | `papia.suggest`          | Trigger the LLM `suggest` flow at the cursor. Surfaced as a code-action lightbulb.                                |
| `ALUPEC: Select Dialect`                     | `papia.selectDialect`    | Pick a dialect (general/sotavento/barlavento) and persist to user or workspace settings.                          |
| `Papia: Open papia.config.json`              | `papia.openConfig`       | Open the workspace `papia.config.json` (scaffolds a default one if missing).                                      |
| `ALUPEC: Add Word to Project Vocabulary`     | `papia.addToVocabulary`  | (v0.3.0) Sorted-insert a Kriolu word into `papia.vocabulary.txt`. Surfaced as a CodeAction on cSpell diagnostics. |
| `ALUPEC: Suggest Word for Kriolu Dictionary` | `papia.suggestUpstream`  | (v0.3.0) Add locally + open a prefilled GitHub Issue for upstream wordlist review. Surfaced as a CodeAction.      |
| `ALUPEC: Ignore cSpell Word Here`            | `papia.ignoreCspellHere` | (v0.3.0) Delegate to cSpell's per-document ignore command.                                                        |
| `ALUPEC: Set Up cSpell for CLI/CI`           | `papia.setupCspell`      | (v0.3.0) Manually trigger the cSpell setup-prompt flow (install `@papia/cspell-kea` + patch `.cspell.json`).      |

## Configuration: `papia.config.json`

Drop a `papia.config.json` at your workspace root for per-project settings.
The same schema is consumed by Skrebe and the future CLI.

```json
{
  "version": 1,
  "aiProvider": "google",
  "aiModel": "gemini-3.1-flash-lite",
  "apiKey": { "envVar": "GOOGLE_GENERATIVE_AI_API_KEY" }
}
```

> The schema is strict — unknown keys cause the file to be rejected and
> `apiKey` resolution silently falls back to defaults. Dialect preference
> is not a `papia.config.json` field; set it via the `papia.alupec.dialect`
> VS Code setting (or the `ALUPEC: Select Dialect` command).

### API key resolution

The extension resolves the LLM API key in this order (first hit wins):

1. `apiKey.envVar` — read from the named env var (recommended).
2. `apiKey.literal` — inline string (only for ad-hoc local testing; never commit).
3. `apiKey` — VS Code keychain entry (future).

Set the env var before launching VS Code so the extension host inherits it:

```sh
export GOOGLE_GENERATIVE_AI_API_KEY=...
code .
```

If no key is set, `ALUPEC: Suggest Replacement` shows an error toast — engine fixes
still work without a key.

## Known limitations (v0)

- **No Marketplace listing.** Sideload only.
- **No Language Server Protocol.** Linting runs in the extension host; very
  large workspaces (10k+ files) may benefit from a future LSP move.
- **No `.papia.json` sidecar/AST awareness.** Lint operates on raw Markdown text
  with code fences and frontmatter excluded.
- **Single LLM provider.** Only Google Gemini is wired; other providers need
  `@papia/llm-core` to register them.
- **Cursor compatibility:** verified to load and lint correctly. Marketplace
  publishing is independent.

## Development

This package lives inside the `papia-studio` monorepo.

```sh
pnpm install
pnpm -C packages/vscode-papia build         # esbuild → dist/extension.js
pnpm -C packages/vscode-papia test          # vitest
pnpm -C packages/vscode-papia typecheck     # tsc --noEmit
pnpm -C packages/vscode-papia package       # build + .vsix
```

To launch the Extension Development Host:

```sh
pnpm -C packages/vscode-papia build
pnpm -C packages/vscode-papia dev:host
```

…or open `packages/vscode-papia/` in VS Code and press `F5`.

## License

MIT — see the [`LICENSE`](./LICENSE) file.
