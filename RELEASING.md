# Releasing

This monorepo uses **two parallel release schemes**. Pick the one that matches what you're shipping.

| Scheme | Tag pattern | Workflow | Artifact | Notes source |
|---|---|---|---|---|
| **Umbrella narrative** | `vX.Y.Z` | `release.yml` (manual) | none | root `CHANGELOG.md` |
| **Per-package artifact** | `<package>-vX.Y.Z` | `release-<package>.yml` (push-on-tag) | shippable build | per-package `CHANGELOG.md` |

The two are independent. Umbrella tag versions and per-package versions don't have to agree — they describe different things.

## What ships, what doesn't

| Package | Distribution | Release scheme |
|---|---|---|
| `vscode-papia` | Public sideload `.vsix` via GitHub Releases | Per-package — `vscode-papia-vX.Y.Z` |
| `text-cli` | Public npm — [`@papia/text-cli`](https://www.npmjs.com/package/@papia/text-cli) | Per-package — `text-cli-vX.Y.Z` (currently manual; workflow to follow) |
| `skrebe-web` | Continuous deploy to Fly.io (`scripts/deploy-skrebe.sh`) | None — `git rev-parse HEAD` is what's running |
| `text-core` | Internal workspace package (`private: true`) | None |
| `llm-core` | Internal workspace package (`private: true`) | None |
| `inference` (Python) | Internal — runs locally | None |
| `data-pipeline` (Python) | Internal scripts | None |
| `desktop` | Deprioritized (ADR-0007), excluded from workspace | None |

The umbrella `vX.Y.Z` tag is a **project state snapshot** that aggregates work across packages — useful for narrative milestones, retrospectives, and changelog roll-ups.

## Cutting an umbrella release (`vX.Y.Z`)

1. Make sure `[Unreleased]` in the root `CHANGELOG.md` has accumulated everything you want to release.
2. Replace `## [Unreleased]` with `## [X.Y.Z] - YYYY-MM-DD` and add a fresh empty `## [Unreleased]` above it.
3. Commit + push to `main`.
4. Trigger the workflow:
   ```sh
   gh workflow run release.yml -f version=X.Y.Z
   ```
5. The workflow validates the CHANGELOG entry, extracts the section, creates the tag, and publishes the GitHub release with those notes. No artifacts are attached — the release IS the changelog.

Helper scripts live at `.github/workflows/scripts/`:
- `validate-changelog.sh` — fails if `## [X.Y.Z]` doesn't exist
- `extract-release-notes.sh` — pulls the section between `## [X.Y.Z]` and the next `## [`
- `create-github-release.sh` — runs `gh release create`

## Cutting a per-package release (`vscode-papia-vX.Y.Z`)

Walked through end-to-end at [`arkhe/specs/031-adr0012-phase2-vscode/wave-5-context.md`](arkhe/specs/031-adr0012-phase2-vscode/wave-5-context.md). Summary:

1. Bump `packages/vscode-papia/package.json` `version` to `X.Y.Z`.
2. Replace `## [Unreleased]` in `packages/vscode-papia/CHANGELOG.md` with `## [X.Y.Z] - YYYY-MM-DD` and add a fresh `## [Unreleased]` above it.
3. Commit + push to `main`.
4. Run the manual smoke (`packages/vscode-papia/src/__tests__/fixtures/smoke/SMOKE.md`) — Run A (Extension Development Host), Run B (clean `.vsix` install), Run C (Cursor).
5. Optionally dry-run the workflow with a throwaway tag like `vscode-papia-v0.0.0-test` on a temp branch (delete after).
6. Tag and push:
   ```sh
   git tag vscode-papia-vX.Y.Z
   git push origin vscode-papia-vX.Y.Z
   ```
7. The workflow builds `text-core` → `llm-core` → `vscode-papia`, packages the `.vsix`, verifies size <2 MB, and creates a **draft** GitHub release with the `.vsix` attached.
8. Edit the auto-generated release notes (first run will include every commit in the monorepo — replace with a polished version drawn from the per-package CHANGELOG).
9. Publish the release via the GitHub UI.

The workflow's tag-vs-`package.json` version check (`release-vscode-papia.yml:42-51`) fails fast if the tag and `version` don't match — a misnamed tag won't ship publicly.

## Adding a new per-package release track

When a new artifact becomes shippable (e.g., the planned `skrebe-cli` from ADR-0012 P1):

1. Copy `.github/workflows/release-vscode-papia.yml` to `.github/workflows/release-<name>.yml`.
2. Update the tag pattern (`<name>-v*`), the build steps (`pnpm -C packages/<name> build`), and the artifact path.
3. Add `packages/<name>/CHANGELOG.md` following the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.
4. Document the new track in this file's **What ships, what doesn't** table.
5. Cut the first release following the per-package flow above.

## Internal packages

`text-core`, `llm-core`, `inference`, `data-pipeline` are `private: true` workspace packages with no external publish path. Their `package.json` `version` field is unused outside the monorepo — leave it as-is. If/when one of them gets published to npm or PyPI, follow the **Adding a new per-package release track** section.

## `@papia/text-cli` npm release (manual, v0.1.0)

The first npm publish of `@papia/text-cli` is intentionally manual — we'll mirror it into a `release-text-cli.yml` workflow once the steps are validated end-to-end.

```bash
# 1. Confirm logged in to npm with the @papia org owner account
npm whoami
npm org ls @papia                     # confirms membership

# 2. Build a clean bundle
pnpm -C packages/text-cli build       # tsup inlines @papia/* deps
pnpm -C packages/text-cli test        # 79 unit + smoke (run from root: pnpm -r test --filter @papia/text-cli)

# 3. Dry-run pack to see exactly what will be published
pnpm -C packages/text-cli pack --dry-run

# 4. Publish (publishConfig.access=public is set in package.json)
pnpm -C packages/text-cli publish --access public --otp <2FA-code>

# 5. Smoke-test from a throwaway dir
mkdir /tmp/papia-smoke && cd /tmp/papia-smoke
npm install @papia/text-cli
npx papia --version                   # → 0.1.0
echo "kabu verde" | npx papia lint    # exits 1 with a kw→k diagnostic

# 6. Tag in git (matches existing per-package convention)
git tag text-cli-v0.1.0
git push origin text-cli-v0.1.0
```

**One-time `@papia` scope claim:** create the org at <https://www.npmjs.com/org/create>, enable 2FA on the owner account, then `npm org set @papia <username> developer` for any additional maintainers.

**License posture:** MIT (text-cli + bundled `text-core` and `llm-core`). LICENSE files in each package; `"license": "MIT"` in each `package.json`. text-core and llm-core remain `"private": true`.

**TODO — when `papia-studio` repo flips public:** restore `repository`, `bugs`, and `homepage` fields in `packages/text-cli/package.json` and `packages/cspell-kea/package.json`, and re-link ADR-0012 (and ADR-0013, the spec 038 "and" rule design) in `packages/text-cli/README.md`. All stripped pre-publish to avoid 404s from npm against the private repo.

## `@papia/cspell-kea` npm release (manual, v2.0.0)

Same posture as `text-cli` — manual end-to-end first, mirror into a `release-cspell-kea.yml` workflow once validated.

```bash
# 1. Confirm logged in to npm with the @papia org owner account
npm whoami
npm org ls @papia

# 2. Regenerate the dictionary to catch any wordlist drift
pnpm -C packages/text-core build:cspell-dict
git diff packages/cspell-kea/kea.txt    # commit if changed before tagging

# 3. Dry-run pack to see exactly what will be published
pnpm -C packages/cspell-kea pack --dry-run

# 4. Publish (publishConfig.access=public is set in package.json)
pnpm -C packages/cspell-kea publish --access public --otp <2FA-code>

# 5. Smoke-test from a throwaway dir
mkdir /tmp/cspell-kea-smoke && cd /tmp/cspell-kea-smoke
npm install @papia/cspell-kea
cat node_modules/@papia/cspell-kea/cspell-ext.json    # has `kea` dict pointer
head -5 node_modules/@papia/cspell-kea/kea.txt        # has the header

# 6. Tag in git (per-package convention)
git tag cspell-kea-v2.0.0
git push origin cspell-kea-v2.0.0
```

The package ships only `kea.txt`, `cspell-ext.json`, `README.md`, `CHANGELOG.md`, and `LICENSE` (per `files` in `package.json`) — no build step required.

## Eval CI (LLM regression watch)

The `Eval` workflow (`.github/workflows/eval.yml`) runs the existing `pnpm eval` harness against the pinned baseline (`arkhe/eval/gemini-2.5-flash-baseline.json`) so prompt, wordlist, and translation regressions surface automatically. Spec: [`arkhe/specs/033-eval-ci-integration/`](arkhe/specs/033-eval-ci-integration/).

### Triggers

| Trigger | Why |
|---|---|
| `schedule: '0 9 * * 1'` (Mon 09:00 UTC) | Drift detection — catches model-side or wordlist-side regressions between PR-triggered runs. |
| `workflow_dispatch` | On-demand pre-release sanity check from the Actions UI. |
| `pull_request` (path-filtered) | Active-change detection — runs when prompts, wordlist, runner, baseline, or `gemini.ts` change. Path list lives in `eval.yml` and should be reviewed during quarterly housekeeping. |

The job runs in **standalone mode** (`EVAL_STANDALONE=1`) — `runner.ts` calls Gemini directly via `@papia/llm-core` rather than booting a Next.js dev server. Locally, omit `EVAL_STANDALONE` to use the HTTP path against `localhost:3001` (`pnpm dev:web`); set `EVAL_STANDALONE=1 PAPIA_API_KEY=…` to reproduce the CI path.

Fork PRs are skipped (no `PAPIA_API_KEY` access) — the `if:` guard on the `eval` job leaves the status check as "skipped", not "failed", so fork PRs aren't blocked.

### Inspecting a failed run

1. Open the failed run in the Actions tab; the `Run eval` step exit code identifies the failure mode.
2. Download the `eval-results-<event>-<run-id>` artifact (90-day retention). It contains:
   - `arkhe/eval/runs/<model>-<timestamp>.json` — full snapshot (per-pair scores, model output, eval metadata)
   - `arkhe/eval/runs/<model>-<timestamp>.diff.md` — rendered Markdown diff vs baseline (only present when regressions exist)
3. On a PR, the diff Markdown is also posted as a sticky comment with header `eval-regression` (single comment per PR; upserted across runs).

### Updating the baseline

CI never runs `--update-baseline`. Baseline updates are explicit local commits by a developer after a deliberate prompt or wordlist change:

```bash
pnpm -C packages/skrebe-web eval --update-baseline
git add arkhe/eval/gemini-2.5-flash-baseline.json
# Commit with explicit justification — what changed in the prompt/wordlist
# and why the new pass rate is acceptable.
git commit -m "eval: update baseline — <reason>"
```

Open a PR for review — a baseline update is a deliberate decision, not maintenance noise.

### Operator setup (one-time)

The workflow requires the repo secret `PAPIA_API_KEY`:

```bash
gh secret set PAPIA_API_KEY --repo deznode/papia-studio
gh secret list --repo deznode/papia-studio | grep PAPIA_API_KEY
```

The "Verify API key present" step in `eval.yml` fails loudly with a `::error::` annotation if the secret is missing.
