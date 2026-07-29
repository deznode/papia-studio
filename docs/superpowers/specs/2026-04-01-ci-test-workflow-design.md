# CI Test Workflow — Design Spec

**Date:** 2026-04-01
**Status:** Approved
**Scope:** GitHub Actions CI for lint + unit tests on PRs and pushes to main

## Context

Papia Studio has 630+ passing unit tests (Vitest + pytest) across 3 packages but no automated CI gate. The only existing workflow is `release.yml` (manual GitHub Release creation). Regressions can merge to main undetected.

## Design

### Architecture: Single workflow, 3 parallel jobs

```
ci.yml
  ├── lint         (ESLint + Ruff in parallel)
  ├── test-js      (text-core + skrebe-web Vitest)
  └── test-python  (inference pytest)
```

All jobs run independently in parallel. No job dependencies between them.

### Triggers

```yaml
on:
  push:
    branches: [main]
    paths-ignore:
      - "**/*.md"
      - "**/README*"
      - "docs/**"
  pull_request:
    branches: [main]
    paths-ignore:
      - "**/*.md"
      - "**/README*"
      - "docs/**"
```

Concurrency control cancels in-progress runs on the same branch:

```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```

### Composite Action: `.github/actions/setup-node-pnpm/action.yml`

Reusable action following the pattern from the nosilha project:

1. `pnpm/action-setup@v4` — reads version from `packageManager` field
2. `actions/setup-node@v4` — reads version from `.nvmrc`
3. Cache pnpm store by `pnpm-lock.yaml` hash
4. `pnpm install --frozen-lockfile`

Inputs:

- `node-version` (default: reads `.nvmrc`)
- `install-dependencies` (default: `true`)

### Job 1: `lint`

**Needs:** Node + pnpm + Python + uv
**Steps:**

1. Checkout
2. Setup Node + pnpm (composite action)
3. Setup uv (`astral-sh/setup-uv@v8`, `enable-cache: true`, `python-version: "3.11"`)
4. Run ESLint and Ruff in parallel with proper exit code propagation:
   ```bash
   pnpm lint &
   pid1=$!
   uv run ruff check . &
   pid2=$!
   wait $pid1 || exit_code=1
   wait $pid2 || exit_code=1
   exit ${exit_code:-0}
   ```

### Job 2: `test-js`

**Needs:** Node + pnpm only
**Steps:**

1. Checkout
2. Setup Node + pnpm (composite action) — `postinstall` runs `pnpm build:core`
3. Run tests sequentially:
   ```bash
   pnpm test:core
   pnpm test:web
   ```

Sequential because `test:web` imports from `@papia/text-core` which must be built first (handled by `postinstall` during `pnpm install`).

### Job 3: `test-python`

**Needs:** Python + uv only (no Node)
**Steps:**

1. Checkout
2. Setup uv (`astral-sh/setup-uv@v8`, `enable-cache: true`, `python-version: "3.11"`)
3. Install and test:
   ```bash
   uv sync
   cd packages/inference && uv run pytest
   ```

### Project Change: `packageManager` field

Add to root `package.json`:

```json
"packageManager": "pnpm@10.33.0"
```

This is the single source of truth for pnpm version, used by both `pnpm/action-setup` in CI and `corepack` locally.

## Out of Scope

- E2E tests (Playwright — needs dev server + browser install)
- LLM regression tests (needs API keys as secrets)
- Next.js build verification (needs `NEXT_PUBLIC_*` env vars)
- Security scanning (Trivy — future reusable workflow)
- Deploy jobs (handled by existing `release.yml` + `scripts/deploy-skrebe.sh`)

## Caching Strategy

| Cache       | Key                                       | Action                                 |
| ----------- | ----------------------------------------- | -------------------------------------- |
| pnpm store  | `runner.os + hashFiles('pnpm-lock.yaml')` | `actions/cache@v4` in composite action |
| uv packages | Automatic via `astral-sh/setup-uv`        | `enable-cache: true`                   |

## Files to Create/Modify

| File                                         | Action                              |
| -------------------------------------------- | ----------------------------------- |
| `.github/workflows/ci.yml`                   | Create — main CI workflow           |
| `.github/actions/setup-node-pnpm/action.yml` | Create — composite action           |
| `package.json`                               | Modify — add `packageManager` field |

## Success Criteria

- All 3 jobs pass on current `main` branch
- PRs to main automatically trigger the workflow
- Docs-only changes do not trigger the workflow
- Workflow completes in under 3 minutes
