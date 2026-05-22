---
name: release-umbrella
description: >-
  Shape the root CHANGELOG.md `[Unreleased]` section into public-facing release
  notes before cutting an umbrella `vX.Y.Z` tag. The GitHub release body is a
  verbatim copy of the CHANGELOG section (`release.yml` runs
  `extract-release-notes.sh` and pipes the output straight to `gh release
  create`), so the prose in the file IS what ships. MUST BE USED whenever the
  user asks to cut, ship, tag, or release an umbrella `vX.Y.Z` version (NOT
  per-package releases like vscode-papia / text-cli — those have
  their own skills/workflows). Also use when the user mentions "umbrella
  release", "monorepo release", "project release", "next vX.Y.Z", "cut a
  release", or asks why the GitHub release notes look like a wall of text.
allowed-tools: Read, Grep, Glob, Bash, Write, Edit, TodoWrite
---

# Release umbrella `vX.Y.Z`

Shape `[Unreleased]` in the root `CHANGELOG.md` into release notes a public reader can scan in 30 seconds. The pipeline does **not** reformat — `release.yml` extracts the section verbatim and publishes it as the GitHub release body. Whatever's in the file is what ships.

Authoritative source for the mechanical flow this skill operates on: `RELEASING.md` (root, _Cutting an umbrella release_) and `.github/workflows/scripts/extract-release-notes.sh`.

## When to use

The user wants to cut a root-level `vX.Y.Z` tag. They might say:

- "cut v0.13.0" / "ship the umbrella release"
- "release the project" / "next vX.Y.Z"
- "why do our release notes look like a wall of text" (use this skill to fix `[Unreleased]` before they cut)

Do **not** invoke for per-package releases — `vscode-papia-vX.Y.Z` has `release-vscode-papia`; `text-cli-vX.Y.Z` flows through its own tag-triggered workflow. `cspell-kea` no longer has a release flow (sunset 2026-05-22, ADR-0018) — never cut a `cspell-kea-v*` tag.

## The convention

### Audience

Treat the reader as a public Papia Studio user, an external contributor browsing GitHub Releases, or a future you who didn't watch the work happen. They don't have the PR context, they don't care about `**Run A (5)**` smoke labels, and they don't want to read a postmortem to find out what changed.

### Length budget

| Element                           | Budget                                        |
| --------------------------------- | --------------------------------------------- |
| Lead sentence of a bullet         | ≤ 35 words                                    |
| Total bullet (lead + sub-bullets) | ≤ ~80 words if flat, unlimited if structured  |
| Nested sub-bullets                | Use when a change has ≥ 2 discrete sub-points |
| Semicolon-chained sub-clauses     | Never — break into nested bullets instead     |

If you can't compress the lead to one sentence, the entry is wearing too many hats. Split it.

`#### Package` sub-headers (see _Structure_ below) are structural, not prose — they don't count toward any bullet budget.

### Structure

Group entries under each Keep-a-Changelog section by **subdomain**, not as a flat bullet list. The reader should be able to skip to the part of the system they care about.

Hierarchy:

```text
## [X.Y.Z] - YYYY-MM-DD

### Added
#### @papia/<package>          ← one per affected publishable package
- ...bullets...
#### Project-wide              ← cross-cutting / umbrella concerns
- ...bullets...
#### Documentation             ← doc-only entries (rare in Added)
- ...bullets...

### Fixed
#### @papia/<package>
- ...

### Changed
#### Project-wide
- ...
```

Sub-header guide:

- **`#### @papia/<package>`** — anything that lives in `packages/<pkg>/` and ships under that package. Use the npm scope (`@papia/text-cli`) for npm packages, the artifact name (`vscode-papia`) for sideload ones.
- **`#### Project-wide`** — cross-cutting work that doesn't belong to one package: license changes, brand-mark refreshes, CI / OIDC publish setup, repo-level tooling (lefthook, prettier, commitlint), monorepo-wide deps.
- **`#### Documentation`** — used only when the section is doc-only (e.g., a `### Documentation` block with no shipped code).

A section is allowed to have just one `####` sub-header — don't omit it for brevity, the consistency is what makes the convention scannable.

### What to include

- **What shipped** (user-visible outcome, not engineering steps).
- **Why a reader cares** (one clause).
- **Primary entry point**: PR number, spec number, or version label.
- **One link to deeper docs** when the change has a per-package CHANGELOG, ADR, or design doc.

### What to exclude

- Commit SHAs in the lead. `git log` is the source of truth. SHAs are fine inside per-package CHANGELOGs, not the umbrella one.
- Smoke-blocker postmortems (`**Run A (5)**`, `**Run B step 25 (2)**`, "esbuild mainFields", "`%23%23` corruption").
- Internal test counts (`300/300 tests`, `613/613 text-core`).
- Per-bullet refactor passes ("Refactor pass (`abc1234`): extracted X, consolidated Y").
- LOC stats ("-30 LOC", "1320 L").
- Internal scaffolding renames (`apple-touch-icon.png` → `apple-icon.png`) unless the rename has user-visible effect.
- No-op canary releases. A per-package version that exists only to validate a release pipeline doesn't need a user-facing line.

### Cross-link pattern

When a change is also recorded in a per-package CHANGELOG, the umbrella entry references it instead of duplicating:

```md
- **`@papia/vscode-papia@0.3.0` — cspell vocabulary integration** ([#88](../../pull/88)):
  workspace-root `papia.vocabulary.txt` + quick fixes for unknown Kriolu words, auto-patching `.cspell.json` to activate the bundled dictionary. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#030---2026-05-14).
```

Per-package CHANGELOGs that carry detail:

- `packages/vscode-papia/CHANGELOG.md`
- `packages/text-cli/CHANGELOG.md`

### Shape exemplars (in-tree)

| Shape                   | Where                                                                           | Why                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Good — copy this**    | `CHANGELOG.md` v0.12.0 (full section, post-2026-05-15 backfill)                 | Two-level structure: `### Added → #### @papia/<pkg>` → bullets. Cross-cutting work under `#### Project-wide`. Easy to scan.    |
| **Good — copy this**    | `CHANGELOG.md` v0.12.0 _Skrebe Deep-Link Contract — Waves A/B/C_                | Short lead, three nested wave sub-bullets, one _Non-goals deferred_ line. Lives under `#### @papia/text-core`. Scannable.      |
| **Good — copy this**    | `CHANGELOG.md` v0.11.0 _ASR → Skrebe handoff_                                   | One paragraph (~60 words), clear what shipped, who it's for, and where the data lands. No SHAs, no postmortem. (Pre-grouping.) |
| **Bad — don't do this** | `CHANGELOG.md` v0.12.0 (pre-refactor) _cspell vocabulary integration_ lead      | 700+ words in one bullet, embedded smoke postmortem, semicolon chains, byte-stat tail. Refactored 2026-05-15.                  |
| **Bad — don't do this** | A `### Added` section with a flat bullet list and no `#### Package` sub-headers | Forces the reader to scan every bullet to find what touches the package they care about. The structure is the headline.        |

## Phases

| #   | Phase               | What Claude does                                                                                                                                                                                                                                                                                                 | Operator gate               |
| --- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | Read `[Unreleased]` | Open `CHANGELOG.md`, identify entries that exceed the budget (lead > 35 words, paragraph prose without nested bullets, contains smoke-blocker postmortems or SHA chains)                                                                                                                                         | None — present the list     |
| 2   | Propose rewrites    | For each over-budget entry, draft a public-audience replacement following the _What to include_ / _What to exclude_ rules above, and regroup the section under `#### @papia/<pkg>` / `#### Project-wide` / `#### Documentation` sub-headers per _Structure_. Cross-link to per-package CHANGELOG when applicable | Approve / edit each rewrite |
| 3   | Apply edits         | Edit `CHANGELOG.md` in place. Leave the _Skrebe Deep-Link Contract_-style entries untouched — they're already the right shape                                                                                                                                                                                    | None                        |
| 4   | Preview             | Run `bash .github/workflows/scripts/extract-release-notes.sh <version>` (after the operator promotes `[Unreleased]` → `[X.Y.Z]`) and print the output. Eyeball: every lead bullet ≤ ~35 words, no buried `**Section**` sub-headings inside paragraphs, sub-points expressed as nested `-` bullets                | Approve the preview         |
| 5   | Hand off            | Tell the operator the section is publication-ready. They run `gh workflow run release.yml -f version=X.Y.Z` per `RELEASING.md:34-36`                                                                                                                                                                             | None                        |

## Retroactive editing of an already-published release

If the user wants to fix an already-published release body (e.g., `v0.12.0` was cut before this skill existed):

1. Refactor the corresponding `## [X.Y.Z]` section in `CHANGELOG.md` in place.
2. Commit + push.
3. Re-extract and re-publish the body — the tag stays:

```sh
bash .github/workflows/scripts/extract-release-notes.sh X.Y.Z
gh release edit vX.Y.Z --repo deznode/papia-studio --notes-file release_notes.md
```

(`extract-release-notes.sh` writes `release_notes.md` in the working directory.)

## Key invariants

- **Don't touch `release.yml` or the workflow scripts.** The pass-through architecture is correct. The fix is always upstream in the prose.
- **Don't rewrite per-package CHANGELOGs.** They follow their own Keep-a-Changelog style and serve as the _details_ link from the umbrella entries.
- **Don't drop section headers.** `### Added` / `### Changed` / `### Fixed` are part of the Keep-a-Changelog contract this file claims (`CHANGELOG.md:5`).
- **Don't strip cross-package context that _is_ user-facing.** "MIT relicense" matters to readers. "fixed a callback-ref-in-render lint warning" does not.

## Files this skill reads or invokes

- **Read**: `CHANGELOG.md` (root), `RELEASING.md`, `packages/*/CHANGELOG.md` (for cross-link targets), `.github/workflows/scripts/extract-release-notes.sh`.
- **Invoke**: `bash .github/workflows/scripts/extract-release-notes.sh <version>`, `gh release edit` (only for retroactive fixes).
- **Write**: only `CHANGELOG.md` — and only with explicit operator confirmation on each entry rewrite.
