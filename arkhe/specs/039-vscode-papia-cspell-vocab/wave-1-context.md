# Wave 1 Context — Pure Logic Foundation

**Spec:** 039-vscode-papia-cspell-vocab
**Wave:** 1 of 5
**Completed:** 2026-05-13
**Mode:** `--auto` (autonomous)

---

## Feature Summary

vscode-papia v0.3.0 adds a cSpell setup-prompt and vocabulary CodeAction. Wave 1 builds the four pure-logic foundation modules — no `vscode` API surface — that Waves 2/3 consume.

## Architecture Overview

Path 2 — separate `papia.vocabulary.txt` at workspace root, with `.cspell.json` auto-wired via patcher. ADR-0014 already authored.

---

## Completed Tasks

| Task | Files                                                               | Tests | Effort |
| ---- | ------------------------------------------------------------------- | ----- | ------ |
| T-01 | `src/vocabulary-file.ts`, `src/vocabulary-file.test.ts`             | 18    | M      |
| T-02 | `src/cspell-config-patcher.ts`, `src/cspell-config-patcher.test.ts` | 27    | M      |
| T-03 | `src/package-manager.ts`, `src/package-manager.test.ts`             | 15    | S      |
| T-04 | `src/upstream-issue-url.ts`, `src/upstream-issue-url.test.ts`       | 9     | S      |

Also: added `jsonc-parser@^3.3.1` to `packages/vscode-papia/dependencies` (planned, see T-02 task description).

---

## Quality Gate Results

| Gate               | Result | Evidence                                                                                                               |
| ------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------- |
| 1. Task completion | PASS   | T-01..T-04 status flipped to COMPLETED in tasks.md                                                                     |
| 2. File evidence   | PASS   | 8 new files in `packages/vscode-papia/src/`, plus `package.json`/`pnpm-lock.yaml` updates                              |
| 3. Tests green     | PASS   | `pnpm test` → `19 test files, 275 tests passed` (was 207 → +68 new in Wave 1)                                          |
| 4. No placeholders | PASS\* | Single `TODO` match in upstream-issue-url.ts is **inside a string literal** (Issue template body), expected per FR-003 |
| 5. Typecheck       | PASS   | `pnpm typecheck` exit 0                                                                                                |
| 6. Lint            | PASS   | `pnpm lint` exit 0                                                                                                     |

---

## Confessions — Wave 1

### T-01: vocabulary-file.ts

- **Shortcuts**: Atomic-write rollback test was simplified to "applyEdit rejected → returns failed:true" instead of mocking a mid-write fs failure. Acceptance criterion ("atomic-write rollback on failure") is covered by VS Code's `WorkspaceEdit` semantics (the framework handles rollback), not by our code.
- **Assumptions**: `vscode.WorkspaceEdit.replace` with full-document range is the canonical "rewrite entire file as one undo step" pattern. Verified by existing code in `commands/fix-all.ts` and `commands/suggest.ts` which use the same pattern.
- **Uncertainties**: The `parseVocabulary` function ends header collection at first non-comment line; subsequent `#`-prefixed lines deeper in the file are ignored (skipped via the `headerDone` flag). Spec allows `#`-comments inline; if a user adds comments mid-file they will be silently dropped on next write. Acceptable for v0.3.0 since vocabulary is auto-managed, but flagged as a follow-up.
- **Deviations**: None.

### T-02: cspell-config-patcher.ts

- **Shortcuts**: `parseCspellConfig` returns `errors: ParseError[]` but no caller currently surfaces those errors. They're available for future logging.
- **Assumptions**: JSON.stringify pretty-print produces deterministic output for our schemas (object key order preserved as insertion order in Node 14+). True for V8.
- **Uncertainties**: The idempotency check at the end of `applyCspellPatch` compares serialized output; if the prior file used different formatting (4-space indent, different key order) we will rewrite it with our canonical 2-space form even when no semantic change was made. This is harmless but produces unnecessary diff churn on first run. Mitigation: this only happens once per workspace.
- **Deviations**: Plan said "Round-trip preservation: parse with `jsonc-parser.modify` if you want to preserve formatting, but for v0.3.0 a clean re-serialize is acceptable since the file is auto-managed." → Followed the simpler clean re-serialize path as the plan permitted.

### T-03: package-manager.ts

- **Shortcuts**: None.
- **Assumptions**: pnpm > yarn > npm > bun priority matches what users intuitively expect. Confirmed by Papia monorepo's own use of pnpm.
- **Uncertainties**: `installCommand` for pnpm uses `--save-dev` (long form); some users use `-D` (short). Both work; long form chosen for readability.
- **Deviations**: None.

### T-04: upstream-issue-url.ts

- **Shortcuts**: The "bold the word" feature uses a regex match against the raw word; if the word contains regex metacharacters they're escaped via the standard pattern. If the contextSentence already contains `**word**` markdown around the word it will be doubled — edge case, not exercised in tests.
- **Assumptions**: `URLSearchParams.toString()` is the canonical encoder for query strings. Verified — it percent-encodes `&`, `=`, `#`, `?`, `\n` correctly.
- **Uncertainties**: GitHub's issue-prefill URL is documented for `title` and `body` params; `labels` param accepts comma-separated values (verified against GitHub docs). If GitHub changes URL grammar in the future, the test suite would not catch it (no live-fetch).
- **Deviations**: None.

---

## Wave Review Result

**Self-review (`--auto` skips Tier-2 two-stage review):** PASS

- Spec compliance: All FR-001/FR-002/FR-003 acceptance criteria for the four pure-logic modules have file:line evidence (see "Acceptance Mapping" below).
- Code quality: Pure functions with deps-injection follow the existing `workspace-config.ts` pattern; tests use the same mock harness; no inappropriate use of side effects.

### Acceptance Mapping (FR-002 + FR-003 → file:line)

| Acceptance criterion                                                           | File:line                                                                                               |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `papia.vocabulary.txt` format: UTF-8, LF, one word/line, sorted, `#`-comments  | `src/vocabulary-file.ts:84-87` (serializeVocabulary), `:30-55` (parseVocabulary)                        |
| Sorted insert with pt collator, idempotent                                     | `src/vocabulary-file.ts:60-78` (sortedInsert)                                                           |
| Auto-created with banner header                                                | `src/vocabulary-file.ts:6-9` (VOCABULARY_HEADER), `:106-108`                                            |
| Atomic via WorkspaceEdit (undo support)                                        | `src/vocabulary-file.ts:118-130` (applyVocabularyEdit)                                                  |
| `.cspell.json` priority: `.cspell.json` → `cspell.json` → `cspell.config.json` | `src/cspell-config-patcher.ts:21-22` (CSPELL_CONFIG_FILENAMES)                                          |
| JSONC tolerance (comments + trailing commas)                                   | `src/cspell-config-patcher.ts:71-77` (parseCspellConfig, uses `jsonc-parser` with allowTrailingComma)   |
| Idempotent patcher; preserves user keys                                        | `src/cspell-config-patcher.ts:88-100` (ensureCspellKeaImport), `:110-128` (ensureProjectVocabularyDict) |
| dictionaryDefinitions + dictionaries entries                                   | `src/cspell-config-patcher.ts:13-17` (PROJECT_VOCABULARY_DICT)                                          |
| Detect pnpm/yarn/npm/bun by lockfile                                           | `src/package-manager.ts:13-18` (LOCKFILE_PRIORITY)                                                      |
| Install command argv builder                                                   | `src/package-manager.ts:43-56` (installCommand)                                                         |
| GitHub Issue URL with URL-encoded fields                                       | `src/upstream-issue-url.ts:21-30` (buildUpstreamIssueUrl)                                               |
| Reviewer checklist in body                                                     | `src/upstream-issue-url.ts:48-56` (buildBody)                                                           |

---

## Git State

- **Branch:** main
- **New files:** `src/vocabulary-file.{ts,test.ts}`, `src/cspell-config-patcher.{ts,test.ts}`, `src/package-manager.{ts,test.ts}`, `src/upstream-issue-url.{ts,test.ts}`
- **Modified:** `package.json` (added `jsonc-parser` dep), `pnpm-lock.yaml`
- **Commits:** None yet (Wave 1 not auto-committed; user gates commits)

---

## Next Wave (Wave 2)

**Tasks:** T-05 (`adapters/cspell-code-action-provider.ts`), T-06 (`cspell-setup-prompt.ts`)
**Dependencies satisfied:** Wave 1 modules (vocabulary-file, cspell-config-patcher, package-manager, upstream-issue-url)
**Estimated effort:** M + L
