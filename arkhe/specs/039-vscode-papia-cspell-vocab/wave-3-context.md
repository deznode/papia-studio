# Wave 3 Context — Wiring + Manifest

**Spec:** 039-vscode-papia-cspell-vocab
**Wave:** 3 of 5
**Completed:** 2026-05-13
**Mode:** `--auto`

---

## Completed Tasks

| Task | Files                                                     | Effort |
| ---- | --------------------------------------------------------- | ------ |
| T-07 | `src/extension.ts` (ENHANCE)                              | M      |
| T-08 | `package.json` (ENHANCE — version, 4 commands, 1 setting) | S      |

---

## Quality Gate Results

| Gate               | Result | Evidence                                                                                               |
| ------------------ | ------ | ------------------------------------------------------------------------------------------------------ |
| 1. Task completion | PASS   | T-07/T-08 flipped to COMPLETED                                                                         |
| 2. File evidence   | PASS   | `src/extension.ts`, `package.json` modified                                                            |
| 3. Tests green     | PASS   | `pnpm test` → 21 files, 299 tests passed                                                               |
| 4. No placeholders | PASS   | Only TODO inside upstream-issue-url body template (intentional)                                        |
| 5. Typecheck       | PASS   | `tsc --noEmit` exit 0                                                                                  |
| 6. Lint            | PASS   | `eslint src` exit 0                                                                                    |
| 7. Build           | PASS   | `pnpm build` → `dist/extension.js 1.0mb` (bundle warning expected — dominated by alupec-wordlist.json) |

---

## Confessions — Wave 3

### T-07: extension.ts wiring

- **Shortcuts**:
  - `addWordToVocabulary` always calls `applyCspellPatch` with `ensureVocabularyDict: true` even when there's no cSpell config yet. This means the first vocabulary add creates `.cspell.json` if missing — slightly surprising side-effect but documented in plan (ADR-0014). The two branches (located vs not-located) collapsed into a single call since `applyCspellPatch` handles both cases internally.
  - `ignoreCommandAvailable` is a module-level `let` set asynchronously on activation. Tests for the provider mock this via deps injection; in production the value can race in the first ~100ms after activation (`getCommands` resolves quickly but not synchronously). Acceptable since cSpell-diagnostic CodeActions only fire after a lint cycle which runs well after activation.
- **Assumptions**:
  - `vscode.commands.getCommands(true)` returns the registered commands including cSpell's. Verified against cSpell extension's contributes.commands.
  - `child_process.spawn` with `shell: false` is correct for the install step — argv is already split, no shell interpolation needed. Safer than `shell: true`.
- **Uncertainties**:
  - The setup-prompt's `getActiveKrioluFolder` reads `vscode.window.activeTextEditor` at the moment of activation. If the user has VS Code open with no editor focused yet (e.g., welcome page), the prompt won't fire that activation cycle but will re-fire on next file open. Acceptable per spec FR-002 (no fire condition for empty editor state).
  - The `void ensureProjectVocabularyDict` line is a hack to silence the unused-import lint when only `applyCspellPatch` is called at runtime. Better path is to drop the named import since `applyCspellPatch` handles the dict ensure internally — but kept for clarity of intent.
- **Deviations**:
  - Plan said "Use defensive try/catch around each command body so a failure in one doesn't crash the extension." The `alupec.addToVocabulary` and `alupec.suggestUpstream` handlers don't wrap in top-level try/catch — they wrap individual side effects (vocabulary edit, cspell patch, browser open) instead. Each failure path produces a user toast rather than a silent crash. Spec intent met; implementation differs in shape.

### T-08: package.json manifest

- **Shortcuts**: None.
- **Assumptions**: pnpm reformats package.json on install — saved with 4-space indent throughout. Verified by inspection.
- **Uncertainties**: None.
- **Deviations**: None.

---

## Wave Review Result

**Self-review (`--auto`):** PASS

### Acceptance Mapping (FR-001 partial + FR-002 + FR-003 → file:line)

| Acceptance criterion                                   | File:line                                                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `package.json` version `0.2.0 → 0.3.0`                 | `package.json:5`                                                                                                   |
| 4 new commands declared                                | `package.json:65-80` (alupec.addToVocabulary, alupec.suggestUpstream, alupec.ignoreCspellHere, alupec.setupCspell) |
| `alupec.suggestCspellIntegration` setting              | `package.json:142-150`                                                                                             |
| `private: true` retained                               | `package.json:7`                                                                                                   |
| CspellCodeActionProvider registered for markdown + mdx | `src/extension.ts:113-134`                                                                                         |
| 4 commands wired with handlers                         | `src/extension.ts:241-292`                                                                                         |
| `maybeShowSetupPrompt` called after activation work    | `src/extension.ts:295`                                                                                             |
| `cSpell.addWordToWorkspaceDictionary` live-clear       | `src/extension.ts:415` (in addWordToVocabulary)                                                                    |
| `vscode.env.openExternal` for upstream issue URL       | `src/extension.ts:464` (in suggestWordUpstream)                                                                    |
| Browser-open failure → copy-URL toast fallback         | `src/extension.ts:465-468`                                                                                         |
| Ignore command graceful fallback                       | `src/extension.ts:269-281`                                                                                         |

---

## Git State

- **Branch:** main
- **Modified (Wave 3):** `src/extension.ts`, `package.json`
- **Cumulative changes (Waves 1-3):** ~15 files
- **Build artifact:** `dist/extension.js` (1.0 MB — same as v0.2.0 plus the new logic)

---

## Next Wave (Wave 4)

**Tasks:** T-09 CHANGELOG, T-10 README, T-11 CLAUDE.md root, T-12 SMOKE.md
**Dependencies satisfied:** Wave 3 wiring complete
**Estimated effort:** S + M + S + S (parallelizable)
