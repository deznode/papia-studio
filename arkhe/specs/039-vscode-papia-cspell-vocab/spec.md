# vscode-papia v0.3.0 — cSpell UX + Vocabulary CodeAction

**ID:** 039-vscode-papia-cspell-vocab
**Created:** 2026-05-13
**Status:** Complete (released as `vscode-papia-v0.3.0` on 2026-05-14; draft GitHub Release prefilled, sideload `.vsix` attached)

---

## Overview

vscode-papia v0.3.0 release that absorbs PR #87 (spec 038 — ALUPEC "and" rule), introduces a one-time setup prompt to wire `@papia/cspell-kea` into a workspace's `.cspell.json`, and adds a CodeAction on `cSpell` unknown-word diagnostics that lets users add Kriolu words to a project vocabulary file or suggest them upstream to the canonical wordlist.

---

## Context

The third-party `streetsidesoftware.code-spell-checker` extension flags valid Kriolu words as misspelled when no Kriolu dictionary is wired up. `@papia/cspell-kea@2.0.0` (published 2026-05-13) provides one, but users must manually wire it into `.cspell.json` — a discoverability gap. Even with `cspell-kea` wired, the canonical wordlist has substantial coverage gaps (17/18 sampled words from real content missing). Some missing words are domain-specific (e.g., `Sintaxi`, `programasun` in a Python-in-Kriolu course); others are general Kriolu that need a fluent reviewer before entering `@papia/text-core`.

This release closes the UX loop end-to-end: a user opening a `.kea.mdx` file with cSpell installed but no dictionary gets a one-click setup; when they still hit unknown words, a CodeAction routes each one to the right durable home (project vocabulary file for domain terms, GitHub Issue for upstream candidates).

Architecture decision for monolingual vocabulary storage was settled via `/core:think` to **Path 2**: a separate `papia.vocabulary.txt` at workspace root, NOT extending the locked `papia.glossary.json` v1.0 schema. Translation glossary stays _normative_; vocabulary is _descriptive_.

---

## Requirements

### FR-001: CHANGELOG fill and version bump for PR #87

**Description:** Document PR #87 (spec 038) changes in the empty `[Unreleased]` CHANGELOG section, then bump `package.json` version `0.2.0 → 0.3.0`.
**Acceptance Criteria:**

- [ ] CHANGELOG `[Unreleased]` section becomes `[0.3.0] — 2026-MM-DD` with entries for: new `alupec.strictSpec` setting, new `AND_CONSISTENCY_RULE` (default-on), new opt-in `AND_SPEC_RULE`, deletion of `ALUPEC_FUNC_I_TO_E`, `toDiagnosticsAbsolute()` adapter addition, `lintText()` options expansion (glossary/source/policy), Spec 036 W5 glossary watcher, License UNLICENSED→MIT.
- [ ] `package.json` version field updated to `0.3.0`.
- [ ] New `[Unreleased]` placeholder section created above `[0.3.0]`.

### FR-002: Setup-Prompt Feature (Feature A)

**Description:** On first activation in a Kriolu workspace where `streetsidesoftware.code-spell-checker` is installed and `@papia/cspell-kea` is not wired, show a one-time info notification offering to wire it up.
**Acceptance Criteria:**

- [ ] Notification triggers only when ALL conditions hold: (a) Kriolu file detected per existing `kriolu-detection.ts`, (b) `streetsidesoftware.code-spell-checker` extension installed (`vscode.extensions.getExtension('streetsidesoftware.code-spell-checker')` returns a value), (c) workspace has no `.cspell.json` OR existing one doesn't import `@papia/cspell-kea/cspell-ext.json`, (d) workspace state key `alupec.setupPromptDone` is unset.
- [ ] Notification text: _"Silence cSpell false positives on Kriolu words? Wire @papia/cspell-kea into your workspace's .cspell.json."_
- [ ] Notification offers three actions: `[Set up]`, `[Not now]`, `[Don't show in this workspace]`.
- [ ] `[Set up]` inspects the workspace and acts:
  - If `@papia/cspell-kea` in `node_modules` AND `.cspell.json` exists → append import line idempotently.
  - If in `node_modules` AND no `.cspell.json` → create `.cspell.json` from template with import line.
  - If not in `node_modules` AND `package.json` exists → append to `devDependencies`, detect package manager (pnpm/yarn/npm) from lockfile, run install command, then continue wire-up.
  - If no `package.json` → bail with informational message: _"No package.json found. Run `npm i -g @papia/cspell-kea` (or equivalent) and re-run setup."_.
- [ ] Confirmation toast on success: _"✓ cspell-kea wired. Reload window for cSpell to pick up the dictionary?"_ with `[Reload]` button that runs `workbench.action.reloadWindow`.
- [ ] New setting `alupec.suggestCspellIntegration: "auto" | "never"` (default `"auto"`) acts as kill switch — when `"never"`, the notification never fires.
- [ ] `[Don't show in this workspace]` sets `alupec.setupPromptDone` in `context.workspaceState` to `true`.
- [ ] Workspace-untrusted handling: file edits proceed, but the package-install step is gated until workspace trust is granted (existing pattern from extension's `capabilities.untrustedWorkspaces`).
- [ ] Patching `.cspell.json` is idempotent — re-running the action on an already-wired workspace is a no-op (no duplicate imports, no whitespace churn beyond what JSON pretty-print produces).
- [ ] `.cspell.json` patcher preserves all user-set keys; only adds the `import` array entry (creating the array if absent).

### FR-003: Vocabulary CodeAction (Feature B)

**Description:** Register a `CodeActionProvider` for `cSpell`-sourced unknown-word diagnostics on Kriolu-detected files. Offer three actions: add to project vocabulary, suggest for upstream Kriolu dictionary, or ignore here only.
**Acceptance Criteria:**

- [ ] Provider triggers ONLY when: (a) file is Kriolu-detected per `kriolu-detection.ts`, (b) diagnostic `source === 'cSpell'`.
- [ ] Three CodeActions surface in the lightbulb menu for matching diagnostics:
  - **"Add to project vocabulary"** — performs sorted-insert of the flagged word into `papia.vocabulary.txt` at workspace root; auto-manages `.cspell.json` `dictionaryDefinitions` + `dictionaries` to reference the file; invokes `vscode.commands.executeCommand('cSpell.addWordToWorkspaceDictionary', word)` so the cSpell diagnostic clears immediately (no reload). One write target (vocabulary file + cSpell-trigger).
  - **"Suggest for Kriolu dictionary"** — performs the same vocabulary-write as "Add to project vocabulary" (so the local diagnostic clears immediately), AND opens a prefilled GitHub Issue URL against `deznode/papia-studio` (issue body populated with: word, surrounding-sentence context, source file path relative to workspace, suggested POS field as TODO, reviewer checklist for Kriolu-fluent verification). No PR fork/branch flow. Manual cleanup post-merge is in scope; future "Promote to upstream" CodeAction (v0.4+) per ADR-0014 will reconcile.
  - **"Ignore here only"** — delegates to cSpell extension's existing `cSpell.addIgnoreWordToDocumentDictionary` command if available; falls back to a graceful no-op + info-toast if the command isn't registered.
- [ ] `papia.vocabulary.txt` format: plain text, UTF-8, LF line endings, one Kriolu word per line, sorted case-insensitive using a locale-aware (pt) collator, `#`-prefixed comments allowed (cSpell-compatible), trailing newline.
- [ ] `papia.vocabulary.txt` auto-created on first "Add to project vocabulary" action with a banner comment: `# Papia project vocabulary — Kriolu words recognized in this project. See ADR-0014.`
- [ ] Sorted-insert is stable: repeat inserts of the same word are no-ops; duplicates never produced.
- [ ] `.cspell.json` patcher (shared with Feature A) auto-registers the vocabulary file via:
  ```json
  "dictionaryDefinitions": [
    { "name": "papia-project", "path": "./papia.vocabulary.txt", "addWords": true }
  ],
  "dictionaries": ["papia-project"]
  ```
- [ ] CodeAction surfaces only when at least one of the three sub-actions is applicable (e.g., "Ignore here only" disabled if cSpell command unavailable).

### FR-003a: Edge-case behaviors (clarifications from Phase 1 gap scan)

**Description:** Resolutions for behaviors not explicitly stated in FR-002 / FR-003 above.
**Acceptance Criteria:**

- [ ] **Setup prompt `[Not now]`**: dismisses notification without setting `workspaceState['alupec.setupPromptDone']`. Re-fires on next workspace open / file activation. (`[Don't show in this workspace]` is the durable opt-out.)
- [ ] **CSpell config file priority order**: `.cspell.json` → `cspell.json` → `cspell.config.json`. YAML/JS config formats out of scope (bail with informational message if only those exist; user keeps manual setup).
- [ ] **JSONC tolerance**: `.cspell.json` may contain comments and trailing commas — parser must be JSONC-tolerant (e.g., `jsonc-parser` package).
- [ ] **Multi-root workspaces**: All workspace-root file operations target `vscode.workspace.workspaceFolders[0]` only (consistent with existing glossary watcher behavior, Spec 036 W5). Explicit non-goal for v0.3.0 to handle multiple roots.
- [ ] **CodeAction on word that is NOT a cSpell diagnostic**: Provider's `provideCodeActions` filters `context.diagnostics` for `source === 'cSpell'`; if none match, returns empty array → no lightbulb menu surface. No crash on adjacent unrelated diagnostics.
- [ ] **Vocabulary entry removal**: Out of scope. User edits `papia.vocabulary.txt` manually; cSpell picks up changes via its own dictionary watcher. Future "Remove from vocabulary" CodeAction in v0.4+.
- [ ] **Localization**: Notification text, CodeAction titles, and toast messages are English-only. No string-table extraction in v0.3.0 (matches existing v0.2.0 extension).
- [ ] **Performance**: All UI-blocking work avoided; async fs APIs used; no measured `<Nms` gate (engineering guideline, not acceptance criterion).
- [ ] **GitHub Issue target**: URL points to `https://github.com/deznode/papia-studio/issues/new` regardless of repo visibility. Pre-flip (repo currently private) the URL is reachable for the repo owner; post-flip (roadmap action #3) external contributors can also reach it.
- [ ] **`Suggest upstream` UX semantics**: word is committed locally first (so editor stays quiet), then Issue URL opens. If browser open fails (e.g., no default browser available), the local write is NOT rolled back; user gets an info toast with the URL to copy manually.

### FR-004: Release and CHANGELOG completeness

**Description:** v0.3.0 ships as sideload-only `.vsix` via the existing release-vscode-papia skill; SMOKE.md Runs A/B/C green; Marketplace publish deferred.
**Acceptance Criteria:**

- [ ] CHANGELOG `[0.3.0]` section includes ALL feature entries (FR-001, FR-002, FR-003) plus prior PR #87 changes.
- [ ] `release-vscode-papia` skill executes Runs A/B/C with new smoke evidence saved (TBD location).
- [ ] `vscode-papia-0.3.0.vsix` artifact built and attached to a draft GitHub Release.
- [ ] Draft release notes prefilled.
- [ ] `package.json` `private: true` retained (Marketplace publish gated on roadmap action #3 — repo public flip).

---

## Constraints

### Performance

- Setup-prompt check on activation must complete in <50ms p95 (cheap `fs.stat` + extension lookup + workspaceState read). Don't block UI thread.
- Vocabulary file write must be atomic — write to temp file + rename, or use VS Code `WorkspaceEdit` (preferred for undo support).
- CodeAction provider must respond in <100ms p95 (matches existing AlupecCodeActionProvider SLA).

### Security

- `.cspell.json` and `papia.vocabulary.txt` are user content; never read or echo their contents to logs.
- Workspace-untrusted: package-install step gated; file edits proceed (existing capabilities pattern).
- GitHub Issue URL builder must escape URL-special chars in the prefilled body (word, context, file path) to prevent issue-template injection.

### Compatibility

- Backward compatible with `vscode-papia@0.2.0` workspaces — no breaking config changes; `alupec.suggestCspellIntegration` defaults to `"auto"` (new behavior), users can opt out via `"never"`.
- VS Code minimum engine stays `^1.85.0`.
- Works in both VS Code and Cursor (existing SMOKE Run C compatibility).
- `papia.vocabulary.txt` is a NEW file format; no migration needed.
- `.cspell.json` patcher must preserve all existing user keys.

### Dependencies

- Third-party extension: `streetsidesoftware.code-spell-checker` — extension required for FR-002 trigger AND FR-003 live-clear; not bundled as a hard dep, extension activation graceful when absent (the corresponding feature simply doesn't fire).
- Workspace package: `@papia/cspell-kea@^2.0.0` — required at workspace install time for Feature A wire-up; verified on npm (published 2026-05-13).
- No new runtime deps in `vscode-papia/package.json` — all logic stays in our codebase.

---

## Out of Scope (deferred)

- "Promote to translation entry" CodeAction that upgrades a vocabulary entry into a `papia.glossary.json` entry — spec'd in ADR-0014 but NOT implemented in v0.3.0.
- Skrebe web app reading `papia.vocabulary.txt` — roadmap commitment in ADR-0014 but NOT implemented here.
- Marketplace publish — gated on roadmap action #3 (flip `deznode/papia-studio` public).
- Wordlist expansion of `@papia/text-core` ALUPEC wordlist — separate workstream; upstream Issues created via FR-003 feed it but no bulk additions in v0.3.0.
- PR-creation flow for upstream suggestions — only the GitHub Issue URL is built; users author full PRs manually.
- Auto-update notifications when `@papia/cspell-kea` has a new version — separate v0.x feature.

---

_Requirements ready for Phase 2 architecture design._
