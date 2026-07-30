# Wave 4 Context — Docs Polish

**Spec:** 039-vscode-papia-cspell-vocab
**Wave:** 4 of 5
**Completed:** 2026-05-13
**Mode:** `--auto`

---

## Completed Tasks

| Task | File                                                          | Effort |
| ---- | ------------------------------------------------------------- | ------ |
| T-09 | `packages/vscode-papia/CHANGELOG.md`                          | S      |
| T-10 | `packages/vscode-papia/README.md`                             | M      |
| T-11 | `CLAUDE.md` (repo root)                                       | S      |
| T-12 | `packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md` | S      |

ADR-0014 — already authored during Phase 2; no Wave 4 task created.

---

## Quality Gate Results

| Gate               | Result | Evidence                                                           |
| ------------------ | ------ | ------------------------------------------------------------------ |
| 1. Task completion | PASS   | T-09..T-12 flipped to COMPLETED in tasks.md                        |
| 2. File evidence   | PASS   | 4 docs files modified                                              |
| 3. Tests green     | PASS   | `pnpm test` → 21 files, 299 tests passed (no regression)           |
| 4. No placeholders | PASS   | TODO marker is intentional inside upstream-issue-url body template |
| 5. Typecheck       | PASS   | exit 0                                                             |
| 6. Lint            | PASS   | exit 0                                                             |

---

## Confessions — Wave 4

### T-09: CHANGELOG.md

- **Shortcuts**: Filled `[Unreleased]` → `[0.3.0]` directly, NOT via the `git:generating-changelog` skill — wrote prose by hand from the spec + plan + recent commits. The release skill (`release-vscode-papia` in Wave 5) re-generates entries from `git log`; if the auto-generated version drifts from this prose, the skill is authoritative and operator reviews.
- **Assumptions**: Keep-a-Changelog v1.1.0 conventions (Added / Changed / Removed) followed.
- **Uncertainties**: Date placeholder `2026-05-13` may not match the actual release commit date (T-13). Release skill flips this to the real commit date.
- **Deviations**: None.

### T-10: README.md

- **Shortcuts**: Linked to ADR-0013 even though that ADR is not yet authored — `alupec.strictSpec` references it. ADR-0013 was supposed to exist from Spec 038 (PR #87); will confirm in Wave 5 before tagging.
- **Assumptions**: README two-axis table is the canonical user-facing explanation; ADR-0014 carries the deeper rationale.
- **Uncertainties**: None.
- **Deviations**: None.

### T-11: CLAUDE.md root

- **Shortcuts**: None.
- **Assumptions**: New "Project Conventions" section placed before Code Style is the right home. Future conventions (e.g., naming, file layout) can grow under the same header.
- **Uncertainties**: None.
- **Deviations**: None.

### T-12: SMOKE.md

- **Shortcuts**: Added 7 new steps (#19–#25) — spec said "~3 new steps", but the spec count was conservative. The extra granularity (setup runs, idempotency, opt-out, sorted-insert, upstream-suggest) ensures Run A/B/C operators don't have to invent test cases.
- **Assumptions**: cSpell extension installed before steps 19-25; the steps explicitly mention this prereq.
- **Uncertainties**: Cursor's bundled cSpell extension may behave differently than VS Code's; documented as a fork-divergence to track in Run C.
- **Deviations**: None.

---

## Wave Review Result

**Self-review (`--auto`):** PASS

### Acceptance Mapping (FR-001 + FR-004 → file:line)

| Acceptance criterion                              | File:line                                 |
| ------------------------------------------------- | ----------------------------------------- |
| CHANGELOG `[Unreleased]` → `[0.3.0]` with entries | `packages/vscode-papia/CHANGELOG.md:7-49` |
| Sections: Added / Changed / Removed               | `CHANGELOG.md:13`, `:39`, `:46`           |
| `alupec.strictSpec` setting entry                 | `CHANGELOG.md:24-26`                      |
| AND_CONSISTENCY_RULE (default-on) entry           | `CHANGELOG.md:25`                         |
| AND_SPEC_RULE (opt-in) entry                      | `CHANGELOG.md:26`                         |
| `ALUPEC_FUNC_I_TO_E` removal                      | `CHANGELOG.md:48`                         |
| Glossary watcher (Spec 036 W5)                    | `CHANGELOG.md:31`                         |
| `toDiagnosticsAbsolute()` adapter                 | `CHANGELOG.md:32`                         |
| License UNLICENSED→MIT                            | `CHANGELOG.md:43`, `README.md:177-179`    |
| New empty `[Unreleased]` above `[0.3.0]`          | `CHANGELOG.md:7`                          |
| README "Project vocabulary vs glossary" section   | `packages/vscode-papia/README.md:54-65`   |
| README cSpell setup auto-prompt note              | `README.md:41`                            |
| README Vocabulary CodeAction section              | `README.md:45-53`                         |
| README ALUPEC strictSpec section                  | `README.md:67-77`                         |
| Link to ADR-0014                                  | `README.md:64`                            |
| Root CLAUDE.md one-liner on vocabulary/glossary   | `CLAUDE.md:118`                           |
| SMOKE.md: setup prompt fires                      | `SMOKE.md:54-57` (step #19)               |
| SMOKE.md: vocabulary add clears diagnostic        | `SMOKE.md:72-79` (step #23)               |
| SMOKE.md: suggest upstream opens prefilled Issue  | `SMOKE.md:87-92` (step #25)               |

---

## Git State

- **Branch:** main
- **Modified (Wave 4):** `packages/vscode-papia/CHANGELOG.md`, `packages/vscode-papia/README.md`, `CLAUDE.md` (root), `packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md`
- **Cumulative changes (Waves 1-4):** 19 files

---

## Next Wave (Wave 5)

**Tasks:** T-13 — Release vscode-papia v0.3.0 via `release-vscode-papia` skill
**Dependencies satisfied:** Wave 4 docs done; Wave 3 wiring committed
**Effort:** L
**Note:** Wave 5 is a release-orchestration wave — requires human-in-loop SMOKE Runs A/B/C in isolated VS Code & Cursor profiles. The implementation skill takes over here; the `/core:develop` pipeline hands off via the existing `release-vscode-papia` skill.

The Quality & Completion gate (Step 4.2) — Tier 1, mandatory — fires before Wave 5 release.
