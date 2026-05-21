# WORKFLOW.md — Phase-by-phase runbook

Detailed instructions Claude follows when this skill is invoked. Run from the repo root (`/Users/jcosta/Projects/papia-studio` or wherever the user's checkout lives — verify with `git rev-parse --show-toplevel`).

---

## Phase 1 — Pre-flight & version proposal

### 1.1 Sync tags from remote

```sh
git fetch --tags --quiet
```

### 1.2 Find the last per-package tag

```sh
LAST_TAG=$(git describe --tags --match 'vscode-papia-v*' --abbrev=0 2>/dev/null || echo "")
```

If `LAST_TAG` is empty, this is the first release — fall back to using `git log` from the beginning of `packages/vscode-papia/`.

### 1.3 List commits in the build closure

The vscode-papia bundle includes `@papia/text-core` and `@papia/llm-core`, so changes there affect the released artifact. Include them.

```sh
git log "${LAST_TAG}..HEAD" \
  --pretty=format:'%h %s' \
  -- packages/vscode-papia/ packages/text-core/ packages/llm-core/
```

If the result is empty, **stop and report**: "No commits since `${LAST_TAG}` touching the vscode-papia build closure. Nothing to release." Don't proceed to Phase 2.

### 1.4 Categorize by Conventional Commits

Walk each commit subject and bucket it:

| Prefix                                                      | CHANGELOG section                 | Notes                                                                                                |
| ----------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `feat:` / `feat(scope):`                                    | **Added**                         |                                                                                                      |
| `fix:` / `fix(scope):`                                      | **Fixed**                         |                                                                                                      |
| `refactor:`, `perf:`, `chore(<code-scope>):`                | **Changed**                       | Internal-only refactors that have no user-visible effect can be omitted at the operator's discretion |
| `BREAKING CHANGE:` footer, `feat!:` / `fix!:`               | **Breaking** (and bumps to major) |                                                                                                      |
| `docs:`, `test:`, `chore(deps):`, `style:`, `ci:`, `build:` | omit                              | Not user-facing                                                                                      |

If you cannot confidently categorize a commit, surface it to the operator and ask.

### 1.5 Propose a semver bump

Read the current version from `packages/vscode-papia/package.json`:

```sh
CURRENT=$(node -p "require('./packages/vscode-papia/package.json').version")
```

Apply this rule:

- Any **Breaking** entry → bump major (`X.0.0`)
- Else any `feat:` → bump minor (`0.X.0`)
- Else (only fix/refactor/perf) → bump patch (`0.0.X`)

While `vscode-papia` is pre-1.0, breaking changes conventionally bump minor instead of major. Surface this to the operator if a breaking change is detected — let them decide.

#### 1.5a Reconcile against `package.json`

`packages/vscode-papia/package.json#version` may already be **ahead** of `LAST_TAG` (e.g., bumped manually during a prior planning pass — current state has `0.2.0` in `package.json` while the last published tag is `vscode-papia-v0.1.0`). Compare and decide:

- `CURRENT` equals the bump suggestion → fine, the proposed version is what `package.json` already declares; tell the operator we'll re-tag the existing version.
- `CURRENT` is greater than `LAST_TAG` but lower than the bump suggestion → likely a stale interim bump; surface both numbers and ask which the operator wants to ship.
- `CURRENT` is greater than the bump suggestion → unusual; ask the operator before proceeding (someone already bumped past where the commits suggest).

The release script (`scripts/release-vscode-papia.sh`) is idempotent — if the requested version equals `CURRENT`, it skips the `package.json` write step instead of erroring. Phase 4 still works either way.

### 1.6 Worktree and branch checks

```sh
git diff --quiet || echo "WORKTREE_DIRTY"
BRANCH=$(git rev-parse --abbrev-ref HEAD)
```

- If worktree is dirty: warn and ask whether to stash/commit before proceeding.
- If `BRANCH` is not `main`: warn but don't block (per the original `/discuss` — release from a feature branch is allowed; the tag triggers the workflow regardless).

### 1.7 Present findings

Show the operator:

- Last tag, current version, proposed version
- Categorized commit list
- Branch + dirty status

Then ask: "Proceed to Phase 2 with version X.Y.Z?" Wait for confirmation.

---

## Phase 2 — CHANGELOG drafting

### 2.1 Read the file

```sh
cat packages/vscode-papia/CHANGELOG.md
```

### 2.2 Decide path

Three cases, in priority order:

1. **`## [<target-version>]` already exists** (e.g., a prior planning pass populated `## [0.2.0] — 2026-05-03` directly without going through `[Unreleased]`) → **do not draft** under `[Unreleased]`. Drafting now would produce a duplicate of the same version. Instead:
   - Read the existing section's bullets.
   - Show them to the operator and ask: "Reuse this section as-is, or revise?"
   - If revise: edit the existing `## [<target-version>]` block in place. Skip the `[Unreleased]` rename step in Phase 4 (the script's awk transform is idempotent — it no-ops when the target section already exists).
2. **`## [Unreleased]` has content** → **review only**, skip drafting. Confirm the wording with the operator.
3. **`## [Unreleased]` is empty** (no content between it and the next `## [` header) → **draft it** from Phase 1's categorized commits.

### 2.3 Drafting (when needed)

Compose Keep-a-Changelog sections in this order: **Breaking, Added, Changed, Deprecated, Removed, Fixed, Security**. Skip empty sections.

Style rules:

- One bullet per commit, written as a user-facing description (not a copy-paste of the commit subject).
- Keep voice consistent with the existing `[0.1.0]` and `[0.2.0]` entries (terse, present tense, no "this commit", no commit hashes).
- Reference issue/PR numbers in parens when present in the commit body: `(#NN)`.

### 2.4 Operator review gate

Present the draft as a code block. Ask:

> "Edit any of these entries before I write to `packages/vscode-papia/CHANGELOG.md`?"

Iterate until the operator confirms. **Only then** apply the edit (use the Edit tool to replace the empty `## [Unreleased]` block with the populated one).

### 2.5 Do NOT stamp the version yet

Leave the body under `## [Unreleased]`. The release script's idempotent `[Unreleased] → [X.Y.Z] — YYYY-MM-DD` transform fires in Phase 4. Stamping here would cause the script to skip with "CHANGELOG already has [X.Y.Z] entry" which is fine, but the date would be set by _us_ rather than the script. Leaving it as `[Unreleased]` keeps the script as the single source of truth for the date.

---

## Phase 3 — Build & Smoke

### 3.1 Build the .vsix

```sh
pnpm -C packages/vscode-papia package
```

This runs the `package` script from `packages/vscode-papia/package.json:107` which:

1. Runs esbuild in production mode
2. Calls `vsce package --no-dependencies --out vscode-papia-${npm_package_version}.vsix`

The output filename uses the _current_ `package.json` version — at this point still the previous version (e.g., `vscode-papia-0.2.0.vsix`). That's fine — we install this same artifact in Run B/C and the script will bump the version after smoke passes. The published .vsix in step 5 is built fresh by the GitHub workflow from the bumped version, not from this local file.

Confirm the file exists:

```sh
ls -lh packages/vscode-papia/vscode-papia-*.vsix | tail -1
VSIX=$(ls -t packages/vscode-papia/vscode-papia-*.vsix | head -1)
```

### 3.2 Plan the smoke runs

Ask the operator which runs to perform:

- **Run A — Extension Dev Host** (recommended; fastest)
- **Run B — Clean .vsix install** (recommended; catches packaging bugs)
- **Run C — Cursor** (recommended for marketplace parity; requires `cursor` CLI on PATH)

Default if operator says "all": A + B + C. If they say "minimal": A only.

### 3.3 Plant a TodoWrite checklist

For each selected run, create one todo per check from `SMOKE.md`. There are 14 distinct verification points — organize them as `Run A: 1 — squiggle latency`, `Run A: 2 — hover tooltip`, etc. Mark each as the operator confirms pass.

The 14 points are:

| #   | Check                                                                                                                        | Notes                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| 1   | Squiggle latency (<500ms)                                                                                                    | Open `sample.md`      |
| 2   | Hover tooltip shows rule + ALUPEC code                                                                                       |                       |
| 3   | Lightbulb shows engine `Fix:` (and `Suggest replacement…` if API key set)                                                    | `Cmd/Ctrl+.`          |
| 4   | Apply engine fix clears squiggle                                                                                             |                       |
| 5   | Suggest QuickPick appears; mid-cancel safe                                                                                   |                       |
| 6   | `ALUPEC: Lint Workspace` populates Problems panel; mid-cancel safe                                                           |                       |
| 7   | Toggling `papia.alupec.enableLLMSuggest=false` hides Suggest                                                                 |                       |
| 8   | `ALUPEC: Select Dialect` re-evaluates within 500ms                                                                           |                       |
| 9   | Status bar shows `Papia $(error) N $(warning) M` (tooltip mentions both `Papia` brand and `ALUPEC orthography lint` purpose) |                       |
| 10  | Click status bar → opens Problems panel                                                                                      |                       |
| 11  | Status bar hides on `.json` files                                                                                            |                       |
| 12  | Status bar reappears on `.md`                                                                                                |                       |
| 13  | Developer Tools console clean (`Help → Toggle Developer Tools`)                                                              |                       |
| 14  | 50-file workspace lint completes <10s                                                                                        | Default concurrency=4 |

### 3.4 Run A — Extension Dev Host

Use the explicit `code` invocation — it dispatches relative to the current working directory, which is the repo root in this skill:

```sh
code \
  --extensionDevelopmentPath="$PWD/packages/vscode-papia" \
  "$PWD/packages/vscode-papia/src/__tests__/fixtures/smoke/sample.md" &
```

> Why not `pnpm -C packages/vscode-papia dev:host …`? The `-C` flag changes pnpm's working directory before running the script, which breaks any relative path passed as an argument (the script resolves the path against the package dir, not the repo root). Passing absolute `$PWD/…` paths to `code` directly avoids the trap.

Walk the operator through checks 1–14. After each, ask "pass?" and update the todo. If they report a failure, halt the phase and ask whether to (a) re-run after fix, (b) abort the release.

### 3.5 Run B — Clean .vsix install

```sh
PROFILE=/tmp/vscode-papia-smoke-B
EXTDIR=/tmp/vscode-papia-smoke-B-ext
rm -rf "$PROFILE" "$EXTDIR"  # clean slate
code --user-data-dir "$PROFILE" \
     --extensions-dir "$EXTDIR" \
     --install-extension "$VSIX" \
     packages/vscode-papia/src/__tests__/fixtures/smoke/
```

The `--install-extension` returns synchronously after install; the folder open keeps the window in the foreground. Walk through checks 1–14 again.

### 3.6 Run C — Cursor

```sh
if ! command -v cursor >/dev/null 2>&1; then
  echo "Cursor CLI not found; skipping Run C with note for the operator"
fi

cursor --install-extension "$VSIX"
cursor packages/vscode-papia/src/__tests__/fixtures/smoke/
```

Cursor's CLI does not support `--user-data-dir` consistently; skip clean-profile isolation here. Walk checks 1–14. Note any divergences for the release notes.

### 3.7 Acceptance gate

When all selected runs are green, summarize:

> "Smoke complete: Run A (14/14), Run B (14/14), Run C (14/14 with note: <…>). Proceed to Phase 4?"

---

## Phase 4 — Release script invocation

### 4.1 Invoke

```sh
./scripts/release-vscode-papia.sh <version> --skip-smoke
```

`--skip-smoke` is correct here because the skill just drove smoke explicitly. The script's other prompts (commit/push confirmation) remain in effect — let the operator answer them via the running shell.

### 4.2 Watch for failure modes

The script handles its own failure paths:

- Tag/release already exists → script aborts; report to operator
- Workflow fails → script prints cleanup hint (delete tag locally + remote)
- Network failure during push → script aborts; operator can retry

Don't try to recover failures inside the skill — let the script handle them and report. If the operator needs to retry, re-invoke the script.

### 4.3 Capture the tag for Phase 5

```sh
TAG="vscode-papia-v<version>"
```

---

## Phase 5 — Draft handling

### 5.1 Extract the CHANGELOG section

Pull the lines between `## [<version>]` and the next `## [` header from the now-stamped `packages/vscode-papia/CHANGELOG.md`:

```sh
awk -v ver="<version>" '
    /^## \[/ {
        if (in_section) exit
        if ($0 ~ "^## \\[" ver "\\]") { in_section = 1; next }
    }
    in_section { print }
' packages/vscode-papia/CHANGELOG.md > /tmp/release-notes-<version>.md
```

Trim leading/trailing blank lines. If the section is empty (shouldn't happen post-Phase 2 but guard anyway), skip prefill.

### 5.2 Offer prefill

Show the extracted notes to the operator:

> "I can prefill the draft release notes with this content (overwriting the auto-generated commit list). Proceed?"

If yes:

```sh
gh release edit "$TAG" --notes-file /tmp/release-notes-<version>.md
```

If no, leave the auto-generated notes — the operator can edit in the browser.

### 5.3 Open the draft

```sh
gh release view "$TAG" --web
```

This opens the default browser to the draft release page using `open` / `xdg-open` under the hood.

### 5.4 Hand off

> "Draft is open in your browser. Edit notes if needed, then click **Publish release**. The .vsix is already attached. Done?"

Wait for the operator to confirm publish (or to come back later). Do not auto-publish.

---

## Phase 6 — Post-publish hygiene (optional)

The project has a pattern (see completed todo #597) of updating `next-actions.md` and `PROJECT-STATUS.md` after each release. Pending todos #579 and #580 track this for the next release.

Offer:

> "Want me to draft updates for `next-actions.md` and `PROJECT-STATUS.md` reflecting the v<version> release?"

If yes, read both files, propose edits, and apply with the Edit tool after operator approval.

If no, mark the skill complete.

---

## Cleanup

If anything in Phases 3–5 left state behind:

```sh
rm -f /tmp/release-notes-*.md
# Smoke profiles are intentionally retained for post-mortem inspection;
# operator can delete /tmp/vscode-papia-smoke-* manually when ready.
```
