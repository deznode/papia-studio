# TROUBLESHOOTING.md

Recovery for the most common failures in this skill's workflow. Each section names a symptom, then the cause and the fix.

---

## "Tag vscode-papia-vX.Y.Z already exists locally"

**Symptom**: `scripts/release-vscode-papia.sh` aborts in `check_release_not_exists`.

**Cause**: A prior release attempt left a stale local tag — most often a dry-run or aborted run.

**Fix**:

```sh
# Confirm it's not on the remote (otherwise you'd want to investigate first)
git ls-remote --tags origin | grep vscode-papia-v<version>

# If absent on remote, delete locally and retry
git tag -d vscode-papia-v<version>
```

If the tag is _also_ on the remote and shouldn't be:

```sh
git push --delete origin vscode-papia-v<version>
git tag -d vscode-papia-v<version>
```

---

## "Release vscode-papia-vX.Y.Z already exists on GitHub"

**Symptom**: Script aborts in `check_release_not_exists` with a `gh release view` hit.

**Cause**: A prior workflow run got far enough to create the draft release.

**Fix**:

```sh
gh release delete vscode-papia-v<version> --yes
git push --delete origin vscode-papia-v<version>  # if remote tag exists
git tag -d vscode-papia-v<version>                # if local tag exists
```

Then retry.

---

## Workflow doesn't trigger after `git push origin <tag>`

**Symptom**: `wait_for_workflow` errors with "Could not find workflow run", or the script's poll loop never finds a run.

**Likely causes & fixes**:

1. **Tag pattern mismatch.** The workflow `release-vscode-papia.yml` only fires on tags matching `vscode-papia-v*`. Confirm:

   ```sh
   git for-each-ref refs/tags/vscode-papia-v<version> --format '%(refname:short)'
   ```

   Must print exactly `vscode-papia-v<version>` — not `vscode-papia-<version>` or `v<version>`.

2. **Branch protection / repo settings disabled actions.** Check Settings → Actions in the GitHub UI. Under organization-managed repos, Actions can be disabled.

3. **Tag pushed to a fork or wrong remote.** Confirm:
   ```sh
   git remote -v
   git ls-remote --tags origin | grep vscode-papia-v<version>
   ```

---

## Workflow fails on "Verify tag matches package version"

**Symptom**: GitHub Actions run errors with `Tag 'vscode-papia-vX.Y.Z' does not match expected 'vscode-papia-v<other>'`.

**Cause**: The release script bumped `package.json` but the tag was created with a different version, OR the tag was created manually before the version bump landed.

**Fix**: Re-run the script with the correct version. If the tag was already pushed with the wrong version:

```sh
git push --delete origin vscode-papia-v<wrong-version>
git tag -d vscode-papia-v<wrong-version>
./scripts/release-vscode-papia.sh <correct-version> --skip-smoke
```

---

## `pnpm -C packages/vscode-papia package` produces a stale .vsix

**Symptom**: Run B installs the .vsix but the linter reports the previous version's behavior.

**Likely causes**:

1. `text-core` or `llm-core` weren't rebuilt before packaging. The vscode-papia bundle inlines those (esbuild bundles workspace deps).
2. `dist/` from a prior build wasn't cleaned.

**Fix**:

```sh
pnpm -C packages/text-core build
pnpm -C packages/llm-core build
rm -rf packages/vscode-papia/dist
pnpm -C packages/vscode-papia package
```

The release workflow does this in the right order — local builds may not. Add to muscle memory: build deps first.

---

## Cursor CLI not found (Run C)

**Symptom**: `command -v cursor` fails.

**Action**: Skip Run C with a note. Cursor uses the same VS Code extension protocol so Run B's clean .vsix install is a strong proxy for Cursor compatibility — proceeding without Run C is acceptable for patch releases. For minor/major releases, ask the operator to install Cursor or run the smoke manually before publishing.

If Cursor is installed but the CLI isn't on PATH, on macOS the operator can fix with:

```sh
# In Cursor: Cmd+Shift+P → "Shell Command: Install 'cursor' command in PATH"
```

---

## Smoke check 14 (50-file lint <10s) is slow

**Symptom**: Workspace lint of the smoke fixture takes >10s.

**Investigate**:

1. Check `papia.alupec.lintWorkspaceConcurrency` — default is 4. If something set it to 1, that explains a 4× slowdown.
2. Check if a Kriolu detection regression is making non-Kriolu files lint by mistake — `auto` mode should skip them.
3. Check if `text-core` is being re-instantiated per file (regression from a refactor).

**Action**: This is a perf regression worth fixing before release, not bypassing. Halt smoke, file an issue, fix.

---

## `gh release edit … --notes-file -` overwrites manual notes

**Symptom**: Operator already typed release notes in the GitHub UI; the skill's prefill step overwrites them.

**Prevention**: In Phase 5, always ask before invoking `gh release edit`. Show the notes that would be applied. The operator says yes/no.

**Recovery**: The previous notes are not preserved by `gh release edit`. If the operator had typed elsewhere (e.g., a draft document), they can paste back. Otherwise, the prefilled notes from CHANGELOG are usually a fine starting point.

---

## `gh auth status` fails

**Symptom**: Any `gh` command errors with "not logged in" or 401.

**Fix**:

```sh
gh auth login
```

Use HTTPS protocol (matches the repo's `.git/config`). Authenticate against `github.com`. If the repo is on `deznode/papia-studio`, ensure the auth token has access to that org.

---

## Worktree is dirty before Phase 1

**Symptom**: `git diff --quiet` returns 1.

**Action**: Surface the dirty paths. Common scenarios:

- **In-progress feature work** unrelated to the release — operator should stash or commit before releasing.
- **Stale CHANGELOG/package.json** from a previous aborted release attempt — `git restore` them and start fresh.
- **The release script's own intermediate state** (CHANGELOG stamped but not committed) — the script will pick up where it left off if the operator confirms its prompts; but cleaner to `git restore` and re-run from Phase 1 if anything looks wrong.

---

## "What if the operator runs the script directly without the skill?"

The script is fully self-sufficient — that's intentional. The skill adds judgment + smoke orchestration on top. If the operator runs `./scripts/release-vscode-papia.sh 0.2.1` themselves and answers its prompts, that produces the same draft release. The skill's value is the CHANGELOG draft, smoke checklist, and browser handoff — not the deterministic mechanics.

---

## Recovery: aborted partway through

If the skill is interrupted (operator cancels, network drops, etc.):

| If the failure was in…    | Recovery                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 1 (pre-flight)      | No state changed. Re-invoke.                                                                                                                       |
| Phase 2 (CHANGELOG draft) | Check `git diff packages/vscode-papia/CHANGELOG.md`. If unwanted edits, `git restore` and re-run.                                                  |
| Phase 3 (build/smoke)     | The .vsix in `packages/vscode-papia/` is harmless. Smoke profiles in `/tmp/vscode-papia-smoke-*` are harmless. Re-run from Phase 3.4.              |
| Phase 4 (script)          | The script is idempotent on re-run if the tag wasn't pushed. If the tag _was_ pushed and the workflow failed, see "Workflow fails" sections above. |
| Phase 5 (draft handling)  | Re-invoke `gh release edit` / `gh release view --web`. Idempotent.                                                                                 |
