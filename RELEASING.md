# Releasing

This monorepo uses **two parallel release schemes**. Pick the one that matches what you're shipping.

| Scheme                   | Tag pattern        | Workflow                              | Artifact        | Notes source               |
| ------------------------ | ------------------ | ------------------------------------- | --------------- | -------------------------- |
| **Umbrella narrative**   | `vX.Y.Z`           | `release.yml` (manual)                | none            | root `CHANGELOG.md`        |
| **Per-package artifact** | `<package>-vX.Y.Z` | `release-<package>.yml` (push-on-tag) | shippable build | per-package `CHANGELOG.md` |

The two are independent. Umbrella tag versions and per-package versions don't have to agree — they describe different things.

## What ships, what doesn't

| Package                  | Distribution                                                                                                                                                                                                                                                                                           | Release scheme                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `vscode-papia`           | Public sideload `.vsix` via GitHub Releases                                                                                                                                                                                                                                                            | Per-package — `vscode-papia-vX.Y.Z`                |
| `text-cli`               | Public npm — [`@papia/text-cli`](https://www.npmjs.com/package/@papia/text-cli)                                                                                                                                                                                                                        | Per-package — `text-cli-vX.Y.Z`                    |
| `cspell-kea`             | **Sunset** ([ADR-0018](docs/adr/0018-sunset-cspell-kea-npm-publication.md)) — npm `2.0.2` frozen; source stays as `vscode-papia` build input                                                                                                                                                           | None                                               |
| `skrebe-web`             | Continuous deploy to Fly.io (`scripts/deploy-skrebe.sh`)                                                                                                                                                                                                                                               | None — `git rev-parse HEAD` is what's running      |
| `skrebe-editor`          | **npm publish deferred** (spec 051 / ADR-0024) — consumed in-workspace by `skrebe-web` today. CHANGELOG is staged at `0.1.0`; the standalone npm track is blocked on its `@papia/text-core` + `@papia/llm-core` deps being private, and is parked until the bundle-vs-publish-deps strategy is chosen. | Per-package — `skrebe-editor-vX.Y.Z` (not yet cut) |
| `text-core`              | Internal workspace package (`private: true`)                                                                                                                                                                                                                                                           | None                                               |
| `llm-core`               | Internal workspace package (`private: true`)                                                                                                                                                                                                                                                           | None                                               |
| `inference` (Python)     | Internal — runs locally                                                                                                                                                                                                                                                                                | None                                               |
| `data-pipeline` (Python) | Internal scripts                                                                                                                                                                                                                                                                                       | None                                               |
| `desktop`                | Deprioritized (ADR-0007), excluded from workspace                                                                                                                                                                                                                                                      | None                                               |

The umbrella `vX.Y.Z` tag is a **project state snapshot** that aggregates work across packages — useful for narrative milestones, retrospectives, and changelog roll-ups.

## Cutting an umbrella release (`vX.Y.Z`)

1. Make sure `[Unreleased]` in the root `CHANGELOG.md` has accumulated everything you want to release. Before promoting it, invoke the `release-umbrella` skill — it shapes the section for a public reader (the GitHub release body is a verbatim copy of this section, so what's in the file is what ships).
2. Replace `## [Unreleased]` with `## [X.Y.Z] - YYYY-MM-DD` and add a fresh empty `## [Unreleased]` above it.
3. Commit + push to `main`.
4. Trigger the workflow:
   ```sh
   gh workflow run release.yml -f version=X.Y.Z
   ```
5. The workflow validates the CHANGELOG entry, extracts the section, creates the tag, and publishes the GitHub release with those notes. No artifacts are attached — the release IS the changelog.

**Conventions:** Group entries inside each `### Added / Fixed / Changed` block by subdomain — `#### @papia/<package>` for per-package work, `#### Project-wide` for cross-cutting concerns (license, CI, brand), `#### Documentation` for doc-only blocks. The `release-umbrella` skill (`.claude/skills/release-umbrella/SKILL.md`) is the authoritative source. See v0.12.0 in the root CHANGELOG for a worked example.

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
7. The workflow builds `text-core` → `llm-core` → `vscode-papia`, packages the `.vsix`, verifies size <2 MB, extracts the `## [X.Y.Z]` section from `packages/vscode-papia/CHANGELOG.md`, and creates a **draft** GitHub release with the `.vsix` attached and the CHANGELOG section as the body.
8. Eyeball the draft release body — it should match what you wrote in the per-package CHANGELOG. If the section is missing or malformed, the `Extract per-package release notes` step fails the workflow loudly (re-run after fixing the CHANGELOG).
9. Publish the release via the GitHub UI.

The workflow's tag-vs-`package.json` version check (`release-vscode-papia.yml:42-51`) fails fast if the tag and `version` don't match — a misnamed tag won't ship publicly.

## One-time per-environment setup — Upstash Redis for rate limiter

The Skrebe rate limiter persists to Upstash Redis (see [ADR-0015](docs/adr/0015-upstash-redis-rate-limiting.md)). Each Fly app environment needs its own Upstash instance provisioned **once**, not per release.

Provision the instance in the same region as the Fly app (`iad` for current production) so the rate-limit calls are intra-region and sub-millisecond:

```sh
fly redis create --region iad
```

`fly redis create` automatically sets `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` on the app's secrets. Verify both are present (digests only — values are never echoed):

```sh
fly secrets list | grep UPSTASH
```

If somehow missing, set them manually using the URL + token from the Upstash console:

```sh
fly secrets set UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=...
```

After provisioning, hit `/api/health/deep` once to confirm reachability — `upstash_env: true` + `upstash_reachable: true` indicates the new instance is wired up correctly.

This is a **one-time per environment** step. Subsequent deploys reuse the existing Upstash instance and secrets — do not re-run `fly redis create` on every release.

## Pre-release audit (run first, every time)

Before opening any release session, run:

```sh
pnpm release:audit
```

This walks every publishable package (`text-cli`, `vscode-papia`) and reports: local `package.json` version vs. what's actually published (npm registry or GitHub Releases), whether the matching git tag exists, and any source commits in the package since the last tag. Exit code 0 = clean, 1 = drift.

Read the table top-to-bottom; if anything is red, fix it before starting the release. Common failures and their fix:

- `npm: behind local` → the local version was bumped but the matching git tag was never pushed. Push the tag (the CI workflow publishes).
- `tag MISSING` → version was bumped but no tag created. Tag and push.
- `drift: N commit(s)` → source changes landed after the last publish. Either bump version + retag, or treat the drift as still-to-ship work.

The audit is read-only — safe to run whenever.

## Cutting a per-package npm release (`text-cli`)

1. Bump `packages/text-cli/package.json` `version` to `X.Y.Z`.
2. Replace `## [Unreleased]` in `packages/text-cli/CHANGELOG.md` with `## [X.Y.Z] — YYYY-MM-DD` (em-dash, not hyphen) and add a fresh `## [Unreleased]` above it.
3. Commit + push to `main`.
4. Tag and push:
   ```sh
   git tag text-cli-vX.Y.Z
   git push origin text-cli-vX.Y.Z
   ```
5. The workflow (`release-text-cli.yml`) verifies the tag matches `package.json`, runs the test suite, publishes to npm, extracts the `## [X.Y.Z]` section from `packages/text-cli/CHANGELOG.md`, and creates a **draft** GitHub Release using that section as the body.
6. Eyeball the draft release body in the GitHub UI — it should match what you wrote in the per-package CHANGELOG — then publish. If the workflow's `Extract per-package release notes` step failed, fix the CHANGELOG section and re-tag.

Verify with `npm view @papia/text-cli version` returning `X.Y.Z`.

**TODO — when `papia-studio` repo flips public:** restore `repository`, `bugs`, and `homepage` fields in `packages/text-cli/package.json`, and re-link ADR-0012 (and ADR-0013, the spec 038 "and" rule design) in `packages/text-cli/README.md`. All stripped pre-publish to avoid 404s from npm against the private repo.

> `@papia/cspell-kea` was previously released through this same flow — sunset 2026-05-22 per [ADR-0018](docs/adr/0018-sunset-cspell-kea-npm-publication.md). Source directory stays as the `vscode-papia` build input; the npm publication channel is closed. No further `cspell-kea-v*` tags will be cut.

## Adding a new per-package release track

When a new artifact becomes shippable (e.g., the planned `skrebe-cli` from ADR-0012 P1):

1. Copy an existing workflow as the starting template:
   - For **npm-published packages**: `.github/workflows/release-text-cli.yml` (build via prepack, test, publish to npm, draft GH release).
   - For **non-npm artifacts** (VS Code extensions, binaries, etc.): `.github/workflows/release-vscode-papia.yml` (build, package artifact, draft GH release with file attached).
2. Update the tag pattern (`<name>-v*`), the build/test steps, and the artifact path.
3. Add `packages/<name>/CHANGELOG.md` following the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.
4. Add the package to the `PACKAGES` array in `scripts/release-audit.sh` (channel `npm` or `gh-release`).
5. Document the new track in this file's **What ships, what doesn't** table.
6. Cut the first release following the per-package flow above.

## Internal packages

`text-core`, `llm-core`, `inference`, `data-pipeline` are `private: true` workspace packages with no external publish path. Their `package.json` `version` field is unused outside the monorepo — leave it as-is. If/when one of them gets published to npm or PyPI, follow the **Adding a new per-package release track** section.

## npm Trusted Publishing (OIDC)

Both npm-publishing workflows authenticate to npm via [Trusted Publishing](https://docs.npmjs.com/trusted-publishers), not a long-lived `NPM_TOKEN`. The workflow exchanges its GitHub Actions OIDC identity for a short-lived publish credential at runtime — no secret to leak, rotate, or revoke.

**Provenance is currently disabled** because npm rejects provenance attestations from private source repos (`422 Unprocessable Entity — Unsupported GitHub Actions source repository visibility: "private"`). The publish itself works fine via OIDC; only the signed-attestation feature is gated on the repo flipping public. When `deznode/papia-studio` becomes public, add `--provenance` back to the `pnpm publish` line in `release-text-cli.yml` — see the NOTE comment in that file. After that, downstream consumers can verify with `npm view <pkg>@<version> --json | jq .dist.attestations`.

### One-time setup (per package)

For the npm package, configure the trusted publisher on the npm side:

1. Sign in to <https://www.npmjs.com> with the `@papia` org owner account.
2. Navigate to the package settings:
   - `@papia/text-cli` → <https://www.npmjs.com/package/@papia/text-cli/access>
3. Scroll to **Publishing access** → **Trusted Publisher** → **Add Publisher**.
4. Fill in:
   - **Publisher**: `GitHub Actions`
   - **Organization or user**: `deznode`
   - **Repository**: `papia-studio`
   - **Workflow filename**: `release-text-cli.yml`
   - **Environment name**: leave empty (we don't use GitHub Environments)
5. Save. The package is now linked to that specific workflow file in that specific repo. Nothing else (other workflows, forks, manual `npm publish`) can publish on its behalf.

> `@papia/cspell-kea` previously had a trusted-publisher entry pointed at `release-cspell-kea.yml`. With the workflow file deleted ([ADR-0018](docs/adr/0018-sunset-cspell-kea-npm-publication.md)), the npm-side entry is dormant — it grants no access because no workflow exists to use it. Leaving it in place is harmless; removing via the same UI is cleaner.

### What this replaces

Before: an `NPM_TOKEN` repo secret held a long-lived npm Automation token with `Bypass 2FA` checked. Risk: full publish access if the secret leaks.

After: no secret at all. The workflow's `permissions: id-token: write` block triggers GitHub Actions to mint a short-lived OIDC token per run; npm verifies it matches the trusted-publisher config and authorises that single publish. The credential never touches `~/.npmrc`, never persists past the workflow run.

### Rotation

None required. The OIDC token is generated and expires per workflow run.

If you ever need to **revoke** publish access (e.g., a maintainer leaves and we want to lock down ad-hoc publishes), the Trusted Publisher config is the single source of truth — delete the publisher entry on npm and no automated route exists until you re-add it.

### Verifying a publisher works

After adding the publisher config on npm, push a low-risk patch tag (e.g., bump a CHANGELOG comma → `<pkg>-vX.Y.Z+1`). Watch the workflow run — the `Publish to npm (Trusted Publishing + provenance)` step is the canary. Failure modes:

- `403 Forbidden — OIDC: invalid token` → the trusted publisher config doesn't match (wrong repo, branch, workflow filename, or no environment specified on npm side).
- `npm WARN provenance: ...` followed by success → publisher works, but the `--provenance` flag failed; check `permissions: id-token: write` is in the workflow file.
- Step succeeds → run `npm view @papia/<pkg> version` to confirm the new version is live; the attestation appears in `npm view @papia/<pkg> dist`.

## License + npm posture

**License:** MIT for the npm-published `text-cli` and its bundled `text-core` / `llm-core` deps. LICENSE files in each package; `"license": "MIT"` in each `package.json`. `text-core` and `llm-core` remain `"private": true`. `cspell-kea` also carries MIT — its frozen `2.0.2` tarball stays installable on npm; see [ADR-0018](docs/adr/0018-sunset-cspell-kea-npm-publication.md).

**`@papia` scope claim** (already done; documented for the next maintainer): created the org at <https://www.npmjs.com/org/create>, enabled 2FA on the owner account. Add additional maintainers with `npm org set @papia <username> developer`.

**Pre-publish stripping:** `repository`, `bugs`, and `homepage` fields are deliberately absent from `packages/text-cli/package.json` while `deznode/papia-studio` is still a private repo — those fields would render as 404 links on npmjs.com. Restore them when the repo flips public (also re-link ADR-0012 and ADR-0013 in `packages/text-cli/README.md`). `packages/cspell-kea/package.json` is now `private: true` and won't be re-published, so its lack of these fields is permanent.

## Eval CI (LLM regression watch)

The `Eval` workflow (`.github/workflows/eval.yml`) runs the existing `pnpm eval` harness against the pinned baseline (`arkhe/eval/<model>-baseline.json`, currently `gemini-3.1-flash-lite-baseline.json`) so prompt, wordlist, and translation regressions surface automatically. Spec: [`arkhe/specs/033-eval-ci-integration/`](arkhe/specs/033-eval-ci-integration/).

### Triggers

| Trigger                                 | Why                                                                                                                                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schedule: '0 9 * * 1'` (Mon 09:00 UTC) | Drift detection — catches model-side or wordlist-side regressions between PR-triggered runs.                                                                                        |
| `workflow_dispatch`                     | On-demand pre-release sanity check from the Actions UI.                                                                                                                             |
| `pull_request` (path-filtered)          | Active-change detection — runs when prompts, wordlist, runner, baseline, or `gemini.ts` change. Path list lives in `eval.yml` and should be reviewed during quarterly housekeeping. |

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
git add arkhe/eval/gemini-3.1-flash-lite-baseline.json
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
