# ADR-0012 Phase 2 (P0): VS Code Extension (vscode-papia) Specification

**Spec ID:** 031-adr0012-phase2-vscode  
**Status:** Complete  
**Created:** 2026-05-01  
**Completed:** 2026-05-03  
**Branch:** feat/031-adr0012-phase2-vscode  
**Worktree:** .worktrees/031-vscode-papia

---

## Summary

Build `vscode-papia`: a VS Code/Cursor extension delivering inline ALUPEC linting and quick-fix code actions to translators working in Markdown files. V0 is sideload-only (`.vsix` via GitHub Releases), with LLM-backed `suggest` actions powered by a new `@papia/llm-core` package extraction. Engine fixes apply directly; LLM suggestions use the `@google/generative-ai` SDK (lighter bundle than Vercel AI SDK; skrebe-web continues to use Vercel AI SDK independently for its own routes).

---

## Scope (V0)

**In Scope:**

- Extension entry point: imports `@papia/text-core` directly
- Inline ALUPEC diagnostics (squiggles) in `.md` / `.mdx` files
- Quick-fix code actions:
  - `applyFix()` for all ALUPECLinter rules (diacritic cleanup, digraph corrections, mas/porque calques, …)
  - LLM-backed `suggest` action (calls `@papia/llm-core` with glossary-aware context)
- Status bar: lint count + active dialect + config-source indicator
- Command palette: "ALUPEC: Lint", "ALUPEC: Fix", "ALUPEC: Suggest", etc.
- Activation events: `onLanguage:markdown` lazy load (explicit support for `.md`, `.mdx`)
- Diagnostics: debounced-on-type (300ms) or on-save (configurable)
- Distribution: `.vsix` file artifact in GitHub Releases (manual sideload)
- Testing: Vitest unit tests + manual Extension Development Host smoke

**Out of Scope (Deferred to P1+):**

- LSP server (P3)
- Multi-file _fix_ commands (P2) — workspace-wide WorkspaceEdit with undo grouping; v0 includes read-only workspace lint via FR-7 only
- Settings UI panel in extension (P1+) — v0 uses standard VS Code `contributes.configuration`
- `.papia.json` sidecar persistence (v0 uses LSP-style in-memory diagnostics only; lazy-create lands in P1)
- Marketplace publish (defer to post-v0 release)

---

## Requirements

### Functional Requirements

**FR-1: Diagnostic Integration**

- Load `@papia/text-core/ALUPECLinter` on activation
- Create VS Code `DiagnosticCollection` per open editor
- Lint on document open, on save, and debounced during edit (300ms default, configurable)
- Emit `Diagnostic` objects with:
  - `range`: exact character position of violation
  - `message`: violation description (e.g., "ç forbidden in ALUPEC, use c instead")
  - `severity`: Error or Warning (per linter rule)
  - `code`: rule identifier (e.g., "alupec/forbidden-chars")
  - `source`: "alupec"

**FR-2: Code Actions**

- Quick-fix action (lightbulb) for each diagnostic:
  - Engine-based fixes: Call `applyFix(text, violation)` and apply text edit
  - LLM-backed suggest: Call `@papia/llm-core/suggest()` with:
    - Word or phrase at cursor
    - Document source language (English, parsed from frontmatter or config)
    - Target language: Kriolu (from dialect config)
    - Active glossary (from resolved `papia.config.json`)
    - Returns: list of suggestions as code actions
- Fix preview: show the text change before applying

**FR-3: Status Bar**

- Display:
  - Lint count: "3 errors, 1 warning"
  - Active dialect: e.g., "(Brava dialect)"
  - Config source: "from papia.config.json" or "(default)"
- Click to open diagnostic panel
- Update on file change

**FR-4: Command Palette**

- Expose commands:
  - `alupec.lint` — Lint active editor
  - `alupec.lintWorkspace` — Lint all `.md`/`.mdx` files in workspace (read-only; see FR-7)
  - `alupec.fix` — Apply all fixable diagnostics in active editor
  - `alupec.suggest` — Suggest corrections for selection (if LLM-backed)
  - `alupec.selectDialect` — Switch active dialect (general / sotavento / barlavento)
  - `alupec.openConfig` — Open `papia.config.json` in editor (or create if missing)

**FR-5: Configuration**

- Consume `@papia/text-core/config` resolver:
  - **Auto-discover:** Search workspace root for `papia.config.json` (primary)
  - **Override:** User can set `alupec.configPath` in VS Code settings to load from custom location
  - **Env var fallback:** `PAPIA_DIALECT`, `PAPIA_AI_PROVIDER`, `PAPIA_API_KEY` override config file
  - **OS keychain:** API key resolution via text-core resolver (env > config-file > keychain > default)
- Extension settings (via `contributes.configuration`):
  - `alupec.configPath`: Custom path to `papia.config.json` (optional; overrides auto-discover)
  - `alupec.debounceMs`: Diagnostic debounce in milliseconds (default: 300, minimum: 100)
  - `alupec.treatWarningsAsErrors`: Boolean (default: false)
  - `alupec.enableLLMSuggest`: Boolean (default: true)
  - `alupec.dialect`: Fallback dialect if config unresolvable. Enum `"general" | "sotavento" | "barlavento"` (matches `DialectPreference` in `@papia/text-core`); default `"general"`
  - `alupec.lintWorkspaceConcurrency`: Parallel file count for workspace lint (default: 4, range: 1–16)

**FR-6: Activation**

- Lazy activation on `onLanguage:markdown`, `onLanguage:mdx`
- Works in Cursor (shares VS Code internals)
- No requirement for Electron or Node IPC

**FR-7: Workspace Lint (Read-Only)**

- Command: `alupec.lintWorkspace` — Lint all `.md` and `.mdx` files in the workspace
- Discovery: `vscode.workspace.findFiles("**/*.{md,mdx}", "**/{node_modules,.git,dist,build,.next}/**")`
- Concurrency: process up to N files in parallel (N=4 default; configurable via `alupec.lintWorkspaceConcurrency`)
- Diagnostics: populate `DiagnosticCollection` per file; surfaces in VS Code Problems panel with all results aggregated
- Progress: `vscode.window.withProgress({ location: Notification, cancellable: true })` — show file count, current file, support cancellation
- No fixes applied — read-only surface for "show me all problems in this project"
- Acceptance:
  - [ ] Running command on a 50-file workspace completes in <10s (with default concurrency)
  - [ ] Cancellation stops mid-run cleanly (no partial state, no orphan listeners)
  - [ ] Files matching `node_modules/`, `.git/`, `dist/`, `build/`, `.next/` are skipped
  - [ ] Diagnostics aggregate in Problems panel, navigable via "Go to Next Problem"
  - [ ] Per-file diagnostics persist after the command completes (do not auto-clear)

### Non-Functional Requirements

**NFR-1: Performance**

- Lint latency: <500ms for typical 5KB Markdown file (debounced)
- Diagnostic update: <100ms for UI responsiveness
- No main-thread blocking

**NFR-2: Error Handling**

- Config resolution failure: log warning, fall back to defaults
- LLM API call timeout: show "Suggest unavailable" gracefully, don't block diagnostics
- Extension crash: recover silently on next keystroke

**NFR-3: Dependencies**

- Core: `@papia/text-core` (already exists; zero breaking changes)
- LLM: `@papia/llm-core` (new, extracted from skrebe-web)
- UI: VS Code API (built-in, no npm packages for UI)
- Build: esbuild (fast bundling), `@vscode/vsce` (v0 sideload only, no publish)

---

## Decisions (Locked)

- **Package location:** `packages/vscode-papia` (inside pnpm monorepo)
- **Distribution:** Sideload `.vsix` via GitHub Releases (defer Marketplace publish to post-v0)
- **Quick-fix scope:** Engine fixes + LLM-backed `suggest` (not engine fixes only)
- **LLM home:** New `@papia/llm-core` package (separate from text-core)
- **Diagnostic timing:** Debounced-on-type (300ms) — squiggles appear as user types
- **LLM backend:** Google Gemini (Recommended; reuse skrebe-web prompt engineering)
- **Config discovery:** Auto-discover `papia.config.json` from workspace root; user can override via `alupec.configPath` setting
- **Activation:** Lazy `onLanguage:markdown,mdx` with command palette support
- **Status bar:** Lint count + dialect + config source indicator

---

## Integration Points

| Component           | Integration                                 | Notes                                        |
| ------------------- | ------------------------------------------- | -------------------------------------------- |
| `@papia/text-core`  | Direct import; ALUPECLinter + config schema | No breaking changes; v0 API stable           |
| `@papia/llm-core`   | New package; suggest + prompt builders      | Extracted from skrebe-web `api/translate`    |
| `papia.config.json` | Config resolution via text-core resolver    | `env > config-file > OS-keychain` precedence |
| skrebe-web          | Independent consumers                       | Extension is orthogonal; no shared state     |

---

## Phase 1 Status

✅ **Phase 0 complete:** Existing implementations mapped (see `reuse-matrix.md`)  
✅ **Phase 1 complete:** Requirements finalized 2026-05-02; FR-1 through FR-7 + NFR-1 through NFR-3 locked  
⏭️ **Next:** Phase 2 — Architecture design

---

## v0.2 Addendum — Kriolu Scoping (Spec 032)

**Status:** Implemented 2026-05-03. See [spec 032](../032-vscode-papia-kriolu-detection/spec.md).

The v0.1.0 release linted **every** Markdown/MDX file unconditionally, which produced noise for users editing English/Portuguese docs in mixed-language repos and conflicted with the popular `streetsidesoftware.code-spell-checker` extension.

v0.2.0 narrows the lint scope to documents identified as Kriolu and ships a CSpell-compatible dictionary so both extensions can coexist.

### Detection rules

A document is treated as Kriolu when **any** of:

1. Filename matches `*.kea.{md,mdx}` or equals `kea.{md,mdx}` (e.g., `intro.kea.md`, `lessons/01-intro/kea.mdx`).
2. YAML frontmatter contains `language: kea` (alias: `lang: kea`).
3. New setting `alupec.detectKriolu` is `"always"` (legacy v0.1.0 lint scope).

The default is `"auto"` (rules 1 + 2). `"never"` disables linting entirely.

### Status bar update

The status bar item is now hidden for Markdown/MDX documents that aren't Kriolu in `auto` mode, replacing the previous behavior of showing zero-count counts.

### CSpell coexistence

A new sibling workspace package `@papia/cspell-kea` ships a CSpell-compatible dictionary (~3265 entries) generated from the `@papia/text-core` ALUPEC wordlist. Users add it to `.cspell.json` to silence false positives.

### Migration

To restore v0.1.0 behavior in a Kriolu-only workspace, set `"alupec.detectKriolu": "always"` in workspace settings. To opt files in to the new gating, either rename them to `*.kea.{md,mdx}` or add `language: kea` frontmatter.
