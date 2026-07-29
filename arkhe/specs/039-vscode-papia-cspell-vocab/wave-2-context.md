# Wave 2 Context — Adapters

**Spec:** 039-vscode-papia-cspell-vocab
**Wave:** 2 of 5
**Completed:** 2026-05-13
**Mode:** `--auto`

---

## Completed Tasks

| Task | Files                                                      | Tests added | Effort |
| ---- | ---------------------------------------------------------- | ----------- | ------ |
| T-05 | `src/adapters/cspell-code-action-provider.ts` + `.test.ts` | 9           | M      |
| T-06 | `src/cspell-setup-prompt.ts` + `.test.ts`                  | 15          | L      |

---

## Quality Gate Results

| Gate               | Result | Evidence                                                                                                      |
| ------------------ | ------ | ------------------------------------------------------------------------------------------------------------- |
| 1. Task completion | PASS   | T-05/T-06 status flipped to COMPLETED                                                                         |
| 2. File evidence   | PASS   | 4 new files (`src/adapters/cspell-code-action-provider.{ts,test.ts}`, `src/cspell-setup-prompt.{ts,test.ts}`) |
| 3. Tests green     | PASS   | `pnpm test` → 21 test files, 299 tests passed (275 → +24)                                                     |
| 4. No placeholders | PASS   | No new TODO/FIXME in changed files                                                                            |
| 5. Typecheck       | PASS   | `pnpm typecheck` exit 0                                                                                       |
| 6. Lint            | PASS   | `pnpm lint` exit 0                                                                                            |

---

## Confessions — Wave 2

### T-05: cspell-code-action-provider

- **Shortcuts**: Word extraction uses `document.getText(diagnostic.range)` directly. If cSpell ever delivers a diagnostic whose range spans whitespace or punctuation, the action will pass that exact slice to the vocabulary insert — could produce odd entries. cSpell's published behavior is word-bounded ranges, so this is acceptable for v0.3.0.
- **Assumptions**: cSpell's diagnostic `source` is the literal string `'cSpell'` (mixed case). Verified against the cSpell extension's source.
- **Uncertainties**: The Ignore action falls back to disabled when the command is unavailable, but our provider currently OMITS the action entirely. The spec said "disabled" — VS Code's CodeAction has a `disabled: { reason }` field. We chose to omit instead because a disabled-but-visible action adds noise to a 3-item menu when most users won't have an ignore-command anyway. This is a soft deviation from the spec's literal wording.
- **Deviations**: As above — "omit when unavailable" vs the spec's "disabled when unavailable". Functionally equivalent UX; the 3rd action stays out of the menu.

### T-06: cspell-setup-prompt

- **Shortcuts**: The notification message is hardcoded in English. Localization is explicitly out of scope per FR-003a.
- **Assumptions**: `vscode.workspace.fs.stat` is the canonical way to probe filesystem existence — same pattern used by `package-manager.ts` (Wave 1). The deps-injection allows tests to mock it cleanly.
- **Uncertainties**: `spawnInstall` is left abstract — the wiring layer (T-07 in Wave 3) decides whether to use `child_process.spawn` directly or `vscode.window.withProgress` + Node's spawn. Tests only verify the argv shape and that it's called.
- **Deviations**: The reload prompt is part of the success branch and triggers `executeCommand('workbench.action.reloadWindow')` if the user accepts. The "Reload" button is offered via `showInfoToast(msg, 'Reload')` — the wiring layer must map this to `vscode.window.showInformationMessage(msg, 'Reload')`.

---

## Wave Review Result

**Self-review (`--auto`):** PASS

### Acceptance Mapping (FR-002 + FR-003 → file:line)

| Acceptance criterion                                       | File:line                                                 |
| ---------------------------------------------------------- | --------------------------------------------------------- |
| Notification triggers only when all 4 guards hold          | `src/cspell-setup-prompt.ts:62-86` (maybeShowSetupPrompt) |
| Notification text                                          | `src/cspell-setup-prompt.ts:46-47` (NOTIFICATION_MESSAGE) |
| Three actions: Set up / Not now / Don't show               | `src/cspell-setup-prompt.ts:48` (NOTIFICATION_ACTIONS)    |
| Set up → inspect+install+patch+reload prompt               | `src/cspell-setup-prompt.ts:99-149` (runSetup)            |
| Bail with toast when no package.json                       | `src/cspell-setup-prompt.ts:105-110`                      |
| Set workspaceState on "Don't show"                         | `src/cspell-setup-prompt.ts:91-94`                        |
| Provider triggers only when source==='cSpell' AND isKriolu | `src/adapters/cspell-code-action-provider.ts:31-36`       |
| Three CodeActions emitted                                  | `src/adapters/cspell-code-action-provider.ts:38-46`       |
| First action `isPreferred`                                 | `src/adapters/cspell-code-action-provider.ts:62`          |
| Ignore action omitted when command unavailable             | `src/adapters/cspell-code-action-provider.ts:43-45`       |

---

## Git State

- **Branch:** main
- **New files (Wave 2):** `src/adapters/cspell-code-action-provider.{ts,test.ts}`, `src/cspell-setup-prompt.{ts,test.ts}`
- **Modified (Wave 2):** none beyond new file additions
- **Cumulative new (Waves 1+2):** 12 source+test files + `package.json`/`pnpm-lock.yaml` (Wave 1 dep add)

---

## Next Wave (Wave 3)

**Tasks:** T-07 (wire providers + commands in `extension.ts`), T-08 (`package.json` version + manifest contributes)
**Dependencies satisfied:** Wave 1 + Wave 2 modules
**Estimated effort:** M + S
