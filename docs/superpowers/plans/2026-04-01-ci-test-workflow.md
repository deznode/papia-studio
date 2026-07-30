# CI Test Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add GitHub Actions CI that runs lint + unit tests on every PR and push to main.

**Architecture:** Single `ci.yml` workflow with 3 parallel jobs (lint, test-js, test-python). Reusable composite action for Node+pnpm setup. Path-based triggers skip docs-only changes.

**Tech Stack:** GitHub Actions, pnpm 10.33.0, Node 24, Python 3.11, uv, Vitest, pytest, ESLint, Ruff

**Spec:** `docs/superpowers/specs/2026-04-01-ci-test-workflow-design.md`

---

### Task 1: Add `packageManager` field to root `package.json`

**Files:**

- Modify: `package.json:24-27`

- [ ] **Step 1: Add `packageManager` field**

In `package.json`, add the `packageManager` field after `engines`:

```json
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=9.0.0"
  },
  "packageManager": "pnpm@10.33.0",
```

- [ ] **Step 2: Verify pnpm still works**

Run: `pnpm install`
Expected: Installs successfully. The `packageManager` field is now the single source of truth for pnpm version in CI.

- [ ] **Step 3: Commit**

```bash
git add package.json
git commit -m "chore: pin pnpm version via packageManager field"
```

---

### Task 2: Create composite action `.github/actions/setup-node-pnpm/action.yml`

**Files:**

- Create: `.github/actions/setup-node-pnpm/action.yml`

- [ ] **Step 1: Create the directory**

Run: `mkdir -p .github/actions/setup-node-pnpm`

- [ ] **Step 2: Write the composite action**

Create `.github/actions/setup-node-pnpm/action.yml`:

```yaml
name: "Setup Node & pnpm"
description: "Configure Node.js and pnpm with caching for Papia Studio"

inputs:
  node-version-file:
    description: "File containing Node.js version"
    required: false
    default: ".nvmrc"
  install-dependencies:
    description: "Whether to run pnpm install"
    required: false
    default: "true"

runs:
  using: "composite"
  steps:
    - name: Setup pnpm
      uses: pnpm/action-setup@v4

    - name: Setup Node.js
      uses: actions/setup-node@v4
      with:
        node-version-file: ${{ inputs.node-version-file }}

    - name: Get pnpm store directory
      id: pnpm-cache
      shell: bash
      run: echo "STORE_PATH=$(pnpm store path --silent)" >> $GITHUB_OUTPUT

    - name: Setup pnpm cache
      uses: actions/cache@v4
      with:
        path: ${{ steps.pnpm-cache.outputs.STORE_PATH }}
        key: ${{ runner.os }}-pnpm-store-${{ hashFiles('**/pnpm-lock.yaml') }}
        restore-keys: ${{ runner.os }}-pnpm-store-

    - name: Install dependencies
      if: inputs.install-dependencies == 'true'
      shell: bash
      run: pnpm install --frozen-lockfile
```

- [ ] **Step 3: Commit**

```bash
git add .github/actions/setup-node-pnpm/action.yml
git commit -m "ci: add reusable setup-node-pnpm composite action"
```

---

### Task 3: Create `.github/workflows/ci.yml`

**Files:**

- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Write the CI workflow**

Create `.github/workflows/ci.yml`:

```yaml
name: CI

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

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint:
    name: Lint
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node & pnpm
        uses: ./.github/actions/setup-node-pnpm

      - name: Setup uv
        uses: astral-sh/setup-uv@v8
        with:
          enable-cache: true
          python-version: "3.11"

      - name: Run ESLint and Ruff
        run: |
          pnpm lint &
          pid1=$!
          uv run ruff check . &
          pid2=$!
          wait $pid1 || exit_code=1
          wait $pid2 || exit_code=1
          exit ${exit_code:-0}

  test-js:
    name: Test (JavaScript)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node & pnpm
        uses: ./.github/actions/setup-node-pnpm

      - name: Run unit tests
        run: |
          pnpm test:core
          pnpm test:web

  test-python:
    name: Test (Python)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup uv
        uses: astral-sh/setup-uv@v8
        with:
          enable-cache: true
          python-version: "3.11"

      - name: Install dependencies
        run: uv sync

      - name: Run pytest
        working-directory: packages/inference
        run: uv run pytest
```

- [ ] **Step 2: Validate YAML syntax**

Run: `python3 -c "import yaml; yaml.safe_load(open('.github/workflows/ci.yml'))"`
Expected: No errors (valid YAML).

If `pyyaml` is not available, run: `uv run --with pyyaml python3 -c "import yaml; yaml.safe_load(open('.github/workflows/ci.yml'))"`

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add CI workflow with lint and unit tests"
```

---

### Task 4: Verify all tests pass locally

This task validates that the commands used in CI actually work.

- [ ] **Step 1: Run lint commands**

Run: `pnpm lint`
Expected: ESLint passes across all packages with no errors.

Run: `uv run ruff check .`
Expected: Ruff passes with no errors.

- [ ] **Step 2: Run JS unit tests**

Run: `pnpm test:core`
Expected: All text-core Vitest tests pass.

Run: `pnpm test:web`
Expected: All skrebe-web Vitest tests pass.

- [ ] **Step 3: Run Python unit tests**

Run: `cd packages/inference && uv run pytest`
Expected: All inference pytest tests pass (19 tests).

- [ ] **Step 4: Note any failures**

If any tests fail, fix them before pushing. CI should be green on the first run.

---

### Task 5: Push and verify CI runs

**Important:** Tasks 1-3 should be committed on a feature branch, not `main`. Create the branch before starting Task 1: `git checkout -b feat/ci-workflow`

- [ ] **Step 1: Push and create PR**

```bash
git push -u origin feat/ci-workflow
gh pr create --title "ci: add CI workflow for lint and unit tests" --body "$(cat <<'EOF'
## Summary
- Add GitHub Actions CI workflow with 3 parallel jobs: lint, test-js, test-python
- Create reusable composite action for Node + pnpm setup with caching
- Pin pnpm version via `packageManager` field in package.json

## What runs on every PR
- **Lint:** ESLint + Ruff (parallel)
- **Test JS:** text-core + skrebe-web Vitest (630+ tests)
- **Test Python:** inference pytest (19 tests)

## Not included (intentional)
- E2E tests (needs dev server + Playwright browsers)
- LLM regression tests (needs API key secrets)
- Next.js build verification (needs env var secrets)

## Test plan
- [ ] CI workflow triggers on this PR
- [ ] All 3 jobs (lint, test-js, test-python) pass
- [ ] Verify docs-only commits don't re-trigger workflow
EOF
)"
```

- [ ] **Step 2: Monitor CI run**

Run: `gh pr checks` or check the Actions tab on GitHub.
Expected: All 3 jobs pass — lint, test-js, test-python.

- [ ] **Step 3: Verify paths-ignore works**

After CI passes, if you want to confirm docs-only changes are skipped, push a docs-only commit to the PR branch and verify the workflow is not triggered. This is optional — the `paths-ignore` config is standard and well-tested.

- [ ] **Step 4: Merge PR**

Once CI is green:

```bash
gh pr merge --squash
```
