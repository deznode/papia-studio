# EXAMPLES.md — Worked release scenarios

Concrete walk-throughs for the most common release shapes. Each shows what the operator says, what Claude does, and what should land.

---

## Example 1 — Patch release (current state, 0.2.0 → 0.2.1)

The state at the time this skill was created: post-`vscode-papia-v0.2.0` there are two commits — one `fix:` and one `refactor:` — and the `[Unreleased]` section is empty.

### Operator

> "release vscode-papia"

### Phase 1

Claude runs:

```sh
git fetch --tags
git describe --tags --match 'vscode-papia-v*' --abbrev=0
# → vscode-papia-v0.2.0

git log vscode-papia-v0.2.0..HEAD --pretty=format:'%h %s' \
  -- packages/vscode-papia/ packages/text-core/ packages/llm-core/
# → b3db62b fix(vscode-papia): clear stale diagnostics for skipped non-Kriolu files
# → 35cf57e refactor(vscode-papia): simplify Kriolu detection utilities and call sites
```

Categorization:

- `b3db62b` (`fix:`) → **Fixed**
- `35cf57e` (`refactor:`) → **Changed** (operator may opt to omit since it's internal-only)

Bump suggestion: **patch → 0.2.1** (no `feat:`, no breaking).

Claude reports findings and asks for confirmation.

### Phase 2

`[Unreleased]` is empty. Claude drafts:

```markdown
## [Unreleased]

### Fixed

- ALUPEC diagnostics now clear when a document transitions from Kriolu to
  non-Kriolu (e.g., language frontmatter removed). Previously the squiggles
  remained until the file was reopened.

### Changed

- Internal refactor of Kriolu detection utilities and their call sites.
  No user-facing behavior change.
```

Operator reviews, accepts as-is. Claude writes via Edit tool.

### Phase 3

Operator opts for **Run A only** to keep the iteration tight (it's a small patch). Claude:

1. Runs `pnpm -C packages/vscode-papia package` → produces `vscode-papia-0.2.0.vsix`.
2. Plants 14 todos for Run A.
3. Runs `pnpm -C packages/vscode-papia dev:host packages/vscode-papia/src/__tests__/fixtures/smoke/sample.md &`.
4. Walks operator through checks 1–14, marks each todo as confirmed.

All 14 pass.

### Phase 4

```sh
./scripts/release-vscode-papia.sh 0.2.1 --skip-smoke
```

Script bumps `package.json` → `0.2.1`, stamps CHANGELOG with em-dash and today's date, prompts for commit/push, tags `vscode-papia-v0.2.1`, pushes the tag, polls the workflow, and reports the draft URL.

### Phase 5

Claude extracts the `## [0.2.1]` section, prefills via `gh release edit "vscode-papia-v0.2.1" --notes-file -`, then opens the draft with `gh release view "vscode-papia-v0.2.1" --web`.

Operator clicks Publish in the browser. Done.

### Phase 6

Claude offers to update `next-actions.md` and `PROJECT-STATUS.md` (todos #579, #580). Operator agrees → small edits land.

---

## Example 2 — Minor release with new features (0.2.x → 0.3.0)

Imagine three commits since `vscode-papia-v0.2.1`:

```
abc1234 feat(vscode-papia): add ALUPEC: Quick Fix All in Workspace command
def5678 feat(vscode-papia): surface lint progress in status bar tooltip
9876543 fix(vscode-papia): debounce tooltip updates to avoid jitter
```

### Phase 1

- 2× `feat:` → bump to **minor: 0.3.0**.
- 1× `fix:` → goes into Fixed.

### Phase 2

Drafted CHANGELOG body:

```markdown
## [Unreleased]

### Added

- New command `ALUPEC: Quick Fix All in Workspace` to apply engine-level
  fixes across all Kriolu Markdown files at once.
- Status bar tooltip now shows lint progress while `ALUPEC: Lint Workspace`
  is running.

### Fixed

- Status bar tooltip jitter when many edits arrive in quick succession.
```

Operator tweaks the wording slightly and confirms.

### Phase 3

For a feature-bearing release, run **A + B + C** to validate parity across the dev host, the packaged .vsix, and Cursor. 42 todos. Walk through all of them.

### Phase 4–5

Same as Example 1 but with version `0.3.0`.

---

## Example 3 — Failed smoke recovery

### Phase 3

Run B, check 6 (`ALUPEC: Lint Workspace`): operator reports the Problems panel stays empty even though `sample.md` has known violations.

Claude:

1. Halts the phase.
2. Marks todo `Run B: 6 — workspace lint` as failed.
3. Surfaces the failure: "Run B check 6 failed. Lint Workspace doesn't populate Problems. Likely cause: extension activation race in clean-profile mode (see `vscode_status_bar_activation_race` in user memory). Investigate, fix, then re-run smoke."

Operator investigates, finds the bug, commits a fix on the same branch.

### Recovery path

Operator: "rerun the smoke"

Claude:

1. Re-runs `pnpm -C packages/vscode-papia package` (regenerates the .vsix from current source).
2. Resets the Run B todos to pending.
3. Re-spawns the clean-profile VS Code with the fresh .vsix.
4. Walks checks 1–14 again.

If green this time, proceed to Phase 4. The new fix commit will be picked up by the script (it commits the CHANGELOG/version-bump on top of whatever's on HEAD).

### Note on CHANGELOG

The post-fix commit should be added to `[Unreleased]` before Phase 4 fires. Claude offers to update the draft to include the new fix entry. If the operator wanted the fix folded into one of the existing bullets, they edit and re-confirm.

---

## Example 4 — Breaking change (pre-1.0)

A breaking commit lands:

```
12abcde feat(vscode-papia)!: rename `papia.alupec.detectKriolu=auto` default to require explicit Kriolu marker
```

### Phase 1

- `feat!:` is breaking.
- Pre-1.0 convention: bump **minor**, not major. Claude surfaces this:
  > "Breaking change detected. Pre-1.0 convention is to bump minor (0.x.0) rather than major. Suggested: 0.3.0. Override?"
- Operator chooses 0.3.0.

### Phase 2

The CHANGELOG draft includes a **Breaking** section first:

```markdown
## [Unreleased]

### Breaking

- `papia.alupec.detectKriolu` default no longer falls back to "treat all .md as
  Kriolu" — files must now have a Kriolu marker (filename, frontmatter, or
  workspace setting). To restore prior behavior, set
  `"papia.alupec.detectKriolu": "always"`.
```

### Phases 3–5

Standard. The release notes prefilled in Phase 5 will lead with the Breaking section, which is exactly what users skim first.

---

## Example 5 — Dry run on a throwaway tag

To test the workflow plumbing end-to-end without minting a real release, mirror the `RELEASING.md:50` pattern:

### Operator

> "test the release workflow with a throwaway tag"

### Phase 1–4

Claude follows the normal flow but with version `99.0.0` on a temp branch (`git checkout -b release-dryrun`). The script will produce `vscode-papia-v99.0.0`, the workflow will fire, and a draft release will be created.

### Cleanup (after verifying the draft looks right)

```sh
gh release delete vscode-papia-v99.0.0 --yes
git push --delete origin vscode-papia-v99.0.0
git tag -d vscode-papia-v99.0.0
git checkout main
git branch -D release-dryrun
```

This pattern was used successfully for the original v0.1.0 dry-run (see todo #592).
