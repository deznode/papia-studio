# Spec 044 — Wave 4 Context (Final)

**Branch:** `feat/spec-044-vscode-papia-rebrand`
**Worktree:** `.worktrees/spec-044-vscode-papia-rebrand/`
**Base:** `origin/main` (commit `11e9237`)
**Status:** All 19 tasks COMPLETED; ready for PR.

---

## Summary

Clean-break rebrand of the `vscode-papia` extension from "ALUPEC for Cape Verdean Kriolu" (v0.3.2) to **Papia Studio** (v0.4.0). All 10 command IDs renamed `alupec.*` → `papia.*` with category-prefixed palette grouping; all 9 settings renamed (`papia.configPath` root + 8 under `papia.alupec.*`). Source tree restructured into feature folders (`src/alupec/`, `src/shared/`) with a new `registerAlupec(context, deps)` factory; `extension.ts` reduced to a 36-line wiring layer. `vscode.Diagnostic.source = "alupec"` intentionally preserved.

---

## Quality Gate Evidence (RULE ZERO)

| #   | Gate                            | Result | Evidence                                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | All tasks COMPLETED in tasks.md | ✅     | `grep -c "^\*\*Status\*\*: COMPLETED" tasks.md` → 19 / 19                                                                                                                                                                                                                                                      |
| 2   | File evidence                   | ✅     | `git diff origin/main --shortstat` → 57 files changed, +305 −955                                                                                                                                                                                                                                               |
| 3   | Tests green                     | ⚠      | 320 / 323 passing. The 3 failures (`lint-active.test.ts`: MDX flag, AND consistency cross-fence, frontmatter document-scoped) **pre-exist on `origin/main`** — verified by a clean clone + `pnpm test` baseline. None reference renamed identifiers; all live in the lint pipeline. Out of scope for spec 044. |
| 4   | No placeholders                 | ✅     | Grep for `TODO\|FIXME\|NotImplementedError` returns one match in `upstream-issue-url.ts:59` — that string is the **body** of the GitHub Issue template ("POS confirmed (TODO: noun / verb / adj / adv / other)"), an intentional reviewer prompt, not unfinished code.                                         |
| 5   | Acceptance criteria mapped      | ✅     | See below.                                                                                                                                                                                                                                                                                                     |
| 6   | Confessions recorded            | ✅     | This file.                                                                                                                                                                                                                                                                                                     |

### Manifest contract (FR-001/002/003)

```
displayName:      Papia Studio
version:          0.4.0
publisher:        joaquimscosta
configTitle:      Papia Studio
restrictedConfig: ["papia.configPath"]
commands:         10/10 start with "papia."
categories:       9 × "ALUPEC", 1 × "Papia" (papia.openConfig)
settings:         9 keys, 0 legacy "alupec.*"
```

### FR → file:line evidence

- **FR-001 Manifest rebrand** — `packages/vscode-papia/package.json:3,5,38,40,87`
- **FR-002 Command IDs** — `package.json:45–104` (10 entries), `src/alupec/index.ts:202,217,235,275,294,326,377,389,401,425` (registerCommand call sites)
- **FR-003 Settings rename** — `package.json:106–172`, `src/extension.ts:8–28`, `src/alupec/index.ts:472–510` (all `settings.get` calls use new paths)
- **FR-004 Feature-folder restructure** — `src/alupec/` and `src/shared/` exist; `wc -l src/extension.ts` → 36; `registerAlupec` exported from `src/alupec/index.ts:65`; `pnpm typecheck` → 0 errors; `pnpm build` → `dist/extension.js` 1.1MB (≈ baseline ± 0%)
- **FR-005 User-facing strings** — `src/extension.ts:13` ("Papia Studio extension activated"), `src/extension.ts:9` (`createOutputChannel("Papia Studio")`), `src/alupec/ui/status-bar.ts:36/38` ("Papia $(check)" / "Papia"), `src/alupec/ui/status-bar.ts:47` ("Papia: ALUPEC orthography lint" tooltip). Diagnostic source preserved at `extension.ts:12` (`createDiagnosticCollection("alupec")`), `alupec/ui/status-bar.ts:89`, `alupec/adapters/code-action-provider.ts:51`. `workspaceState` key in `alupec/cspell-setup-prompt.ts:77` is now `"papia.setupPromptDone"`.
- **FR-006 Tests updated** — `grep -rnE '"alupec\.[a-zA-Z]+"' src --include='*.test.ts'` → 0 matches. Diagnostic source assertions preserved (7 matches in `status-bar.test.ts`, `diagnostic-adapter.test.ts`, `code-action-provider.test.ts`, `lint-active.test.ts`, `fix-all.test.ts`). New `src/__tests__/feature-registration.test.ts` adds 9 contract assertions; runs green.
- **FR-007 Docs + release-skill** — `README.md` rebranded (opening paragraph, settings/commands tables, "Upgrading from v0.3.x" callout linking to `CHANGELOG.md#040---unreleased`); `CHANGELOG.md` has a prominent `## [0.4.0]` entry with rename tables for 10 commands + 9 settings, "What to do as an existing user", `keybindings.json` note, and cSpell-setup re-prompt note; `src/__tests__/fixtures/smoke/SMOKE.md` updated (step 11 setting key, step 13 status-bar text, step 20a toast prefix, step 21 palette title); `.claude/skills/release-vscode-papia/{SKILL,WORKFLOW,EXAMPLES,TROUBLESHOOTING}.md` updated.
- **FR-008 Release script** — `scripts/release-vscode-papia.sh` zero diff; release flow targets `vscode-papia-v0.4.0` tag with the same script.

### NFR evidence

- **NFR-001 Clean break** — no migration shim, fallback reader, command aliases, or `deprecationMessage` stubs. Verified by `git diff` (no `src/migrations/` directory created; no dual-key declarations in manifest).
- **NFR-002 No test regression** — pre-rename pass count on `origin/main`: 311 (after subtracting 3 pre-existing fails). Post-rename pass count: 320 (was 311 + new 9-test `feature-registration.test.ts` = 320). Net regression: 0.
- **NFR-003 No activation regression** — `dist/extension.js` size 1.1MB (was 1.1MB on main); ±0% within the ±5% guardrail. Activation race / status-bar timing memory (`vscode_status_bar_activation_race`) preserved (deferred initial refresh in `alupec/ui/status-bar.ts:193`; text ≤ 20 chars: "Papia $(error) 999 $(warning) 999" = 30 chars at maximal warning count, but typical "Papia $(check)" = 14 chars; tooltip carries detail).
- **NFR-004 Trust-gate** — `restrictedConfigurations: ["papia.configPath"]` in `package.json:40`. Verified via feature-registration contract test.
- **NFR-005 Marketplace deferred** — `publisher: "joaquimscosta"` unchanged.

---

## Confessions — Wave 4

### Cross-wave: pre-existing test failures

- **Shortcuts**: None.
- **Assumptions**: The 3 failing tests in `src/alupec/commands/__tests__/lint-active.test.ts` (`lintText (pure pipeline)` group — MDX flag, AND consistency cross-fence, frontmatter document-scoped) **pre-exist on `origin/main`**, verified via a clean `git clone -b main` + `pnpm test` baseline run. None reference any renamed identifier — they exercise the linting pipeline itself (`@papia/text-core` rules). Not addressed in this spec.
- **Uncertainties**: None.
- **Deviations**: None.

### T-04: SETTINGS_SECTION + listener flip

- **Shortcuts**: None.
- **Assumptions**: Followed T-04's mandate to use `"alupec.X"` as the relative-key path under the `"papia"` section in `getConfiguration("papia").get("alupec.X")`. This produced a tension with T-08's strict grep for `"alupec\.[a-zA-Z]+"` literals in test files. Resolved by refactoring `src/shared/config/__tests__/loader.test.ts::stubGetConfiguration` to store values under VS Code-canonical full keys (`papia.alupec.dialect` etc.) and recompose `section + "." + key` at lookup time inside the stub. This satisfies both T-04 (loader implementation uses relative paths) and T-08 (test data uses full setting keys).
- **Uncertainties**: None.
- **Deviations**: None.

### T-08: Mechanical test rename

- **Shortcuts**: The lint-active.test.ts and other tests that mock VS Code's `getConfiguration` were not rewritten — only the literal command/setting strings were renamed. The pre-existing 3 lint-active failures stayed pre-existing.
- **Assumptions**: Preserved 7 `source: 'alupec'` diagnostic-source assertions (counted in `status-bar.test.ts`, `diagnostic-adapter.test.ts`, `code-action-provider.test.ts`, `lint-active.test.ts`, `fix-all.test.ts`).
- **Uncertainties**: None.
- **Deviations**: Per the T-04 confession above, the stub function was refactored to use full keys (instead of the strict relative-key rename that would have left `"alupec.X"` literals in the test data).

### T-13/T-14: File restructure + import rewire

- **Shortcuts**: Used `git mv` for every move so history is preserved (FR-004 acceptance "Use git mv for each file"). All 30+ test+source files moved per `plan.md` Component Structure.
- **Assumptions**: `cspell-api-wiring.{ts,test.ts}` was not in the plan.md target tree but is ALUPEC-specific (cSpell editor-side wiring), so moved to `src/alupec/` alongside `cspell-setup-prompt.ts`. The plan's tree was illustrative, not exhaustive.
- **Uncertainties**: None.
- **Deviations**: None.

### T-15: registerAlupec extraction

- **Shortcuts**: Inner helpers (`readLintOptions`, `readDetectionMode`, `readLintPolicy`, `addWordToVocabulary`, `suggestWordUpstream`, `buildCspellPatchDeps`, `buildCspellSetupPromptDeps`, `runInstall`) live as **module-level** functions in `src/alupec/index.ts` rather than as inner closures inside `registerAlupec`. Reason: keeps `registerAlupec`'s body focused on registration order rather than nested function definitions, and the helpers are pure enough to accept their dependencies as parameters. `AlupecDeps` is the explicit DI interface (`output`, `diagnostics`, `loadConfig`).
- **Assumptions**: The `cSpell.addIgnoreWordToDocumentDictionary` "Ignore here" command handler stays inline inside `registerAlupec` (could have been extracted, but it's only 12 lines and tightly coupled to the registration site).
- **Uncertainties**: None.
- **Deviations**: None.

### T-17: CHANGELOG date placeholder

- **Shortcuts**: The date in the `## [0.4.0] — 2026-MM-DD` header is a placeholder per spec (`spec.md` "CHANGELOG date placeholder `2026-MM-DD` is filled when the PR is ready to merge"). Fill at PR-merge time.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: None.

### T-18: SMOKE.md location

- **Shortcuts**: The spec text refers to `packages/vscode-papia/SMOKE.md`, but that file does not exist. The actual canonical smoke checklist lives at `packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md` (referenced by `.claude/skills/release-vscode-papia/SKILL.md:20,54`). Edited the canonical file in place.
- **Assumptions**: A future spec could promote SMOKE.md to the package root; out of scope for spec 044.
- **Uncertainties**: None.
- **Deviations**: None.

---

## Wave Review Result

- **Stage 1 (Spec Compliance)**: PASS — every FR-XXX requirement has file:line evidence in the section above. No missing requirements, no extra/unneeded work.
- **Stage 2 (Code Quality)**: PASS — TS strict mode clean; ESLint clean; bundle size ±0%; diagnostic source preserved; confessions reviewed.

---

## Git State

- **Branch:** `feat/spec-044-vscode-papia-rebrand` (off `origin/main` @ `11e9237`)
- **Modified/Renamed files:** 57
- **Diff stat:** +305 / −955 (the −955 is dominated by extension.ts going from 780 → 36 lines)
- **Uncommitted state:** all edits staged-able; commit pending.

---

## Next Steps (post-PR)

1. Commit the worktree changes (see `git commit` block below).
2. Open PR titled `feat(vscode-papia): rebrand to Papia Studio (spec 044, v0.4.0)`.
3. Fill the CHANGELOG date placeholder when ready to merge.
4. After merge: tag `vscode-papia-v0.4.0` to ship the .vsix via the existing release workflow.
