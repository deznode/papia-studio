---
name: release-vscode-papia
description: >-
  Orchestrate the vscode-papia per-package release end-to-end: draft CHANGELOG
  entries from commits since the last vscode-papia-v* tag, walk the operator
  through SMOKE.md Runs A/B/C in isolated VS Code & Cursor profiles, invoke
  scripts/release-vscode-papia.sh, prefill draft release notes, and open the
  draft for human publish. MUST BE USED whenever the user asks to release,
  ship, cut, publish, or tag a new version of vscode-papia / Papia Studio
  (formerly the ALUPEC extension) / the .vsix — even if they don't say
  "release" explicitly. Also
  use when the user mentions "vscode-papia version", "next vsix", or asks
  what's left to ship for the extension.
allowed-tools: Read, Grep, Glob, Bash, Write, Edit, TodoWrite
---

# Release vscode-papia

Drive the per-package release of the `vscode-papia` VS Code extension end-to-end. Wraps the deterministic mechanics already in `scripts/release-vscode-papia.sh` and adds the operator-facing parts the script can't do: judgment, smoke-test orchestration, draft-notes prefill, and browser handoff.

Authoritative source for the manual flow this skill replaces: `RELEASING.md` (root) + `packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md`.

## When to use

The user wants to release a new `.vsix`. They might say:

- "release vscode-papia 0.2.1" / "ship the extension"
- "cut a vscode release"
- "what's needed to release the extension"
- "create the next vsix"

Do **not** invoke for the umbrella project release (`vX.Y.Z` tag). That's a separate flow driven by `scripts/release.sh`.

## Phases

Execute these phases in order. Each phase has a detailed runbook in `WORKFLOW.md` — read that file before starting Phase 1.

| #   | Phase                           | What Claude does                                                                                                                                                   | Operator gate                                     |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| 1   | Pre-flight & version proposal   | Find last `vscode-papia-v*` tag, list relevant commits, categorize by Conventional Commits prefix, propose semver bump                                             | Confirm the proposed version                      |
| 2   | CHANGELOG drafting              | Read `packages/vscode-papia/CHANGELOG.md`, draft `[Unreleased]` body from commits if empty, otherwise present existing body for review                             | Approve or edit the draft                         |
| 3   | Build & Smoke                   | `pnpm -C packages/vscode-papia package`, then orchestrate Run A (dev host), Run B (clean install), Run C (Cursor) — each with a 14-check TodoWrite checklist       | Confirm each check passes                         |
| 4   | Release script                  | Invoke `./scripts/release-vscode-papia.sh <version> --skip-smoke` (the skill just drove smoke explicitly); stream output                                           | Confirm commit/push/tag prompts inside the script |
| 5   | Draft handling                  | Extract the new `[X.Y.Z]` CHANGELOG section, offer to prefill the draft via `gh release edit … --notes-file -`, then `gh release view … --web` to open the browser | Hand-edit if needed and click Publish             |
| 6   | Post-publish hygiene (optional) | Offer to update `next-actions.md` and `PROJECT-STATUS.md` per the project's existing pattern                                                                       | Approve or skip                                   |

## Key invariants

- **Never auto-publish.** The draft stays a draft. Final publish is a human click. (Decision recorded in the original `/discuss` for the release script — option 3A.)
- **Never bypass the smoke test silently.** If the operator declines smoke, surface a loud warning before invoking the script with `--skip-smoke`.
- **Match existing CHANGELOG style:** em-dash between version and date (`## [0.2.0] — 2026-05-03`), Keep-a-Changelog sections (Added / Changed / Fixed / Deprecated / Removed / Security / Breaking).
- **Tag format:** `vscode-papia-vX.Y.Z` (the workflow `release-vscode-papia.yml` only fires on this pattern; the workflow itself validates that the tag matches `package.json` version).

## Files this skill reads or invokes

- **Read**: `packages/vscode-papia/CHANGELOG.md`, `packages/vscode-papia/package.json`, `packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md`, `RELEASING.md`.
- **Invoke**: `scripts/release-vscode-papia.sh`, `pnpm -C packages/vscode-papia package`, `pnpm -C packages/vscode-papia dev:host`, `code`, `cursor`, `gh release …`, `git`.
- **Write**: only `packages/vscode-papia/CHANGELOG.md` (the `[Unreleased]` body) — and only with explicit operator confirmation.

## Progressive disclosure

- **Level 1** (this file) — what the skill does and when to invoke it.
- **Level 2** — `WORKFLOW.md`: phase-by-phase runbook with exact commands.
- **Level 3** — `EXAMPLES.md`: worked examples (patch release, minor release, recovery from failed smoke).
- **Level 4** — `TROUBLESHOOTING.md`: common failures and recovery.

Always read `WORKFLOW.md` before executing. Read `EXAMPLES.md` if the operator's intent matches a known scenario. Read `TROUBLESHOOTING.md` only when something breaks.
