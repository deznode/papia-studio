# Eval CI Integration Implementation Plan

**Spec:** 033-eval-ci-integration
**Status:** Phase 3 complete — awaiting implementation
**Created:** 2026-05-04

---

## Overview

Add a separate `eval.yml` workflow that runs the existing eval harness against the pinned baseline on three triggers (weekly cron + workflow_dispatch + path-filtered PR), with two small code changes to enable standalone (no-dev-server) operation:

1. **`@papia/llm-core`**: extend `GeminiProviderOptions` with optional `topK` so the existing `temperature: 0` invariant can be paired with `topK: 1` (currently only available via the `X-Eval-Run` header path through the route).
2. **`packages/skrebe-web/src/eval/runner.ts`**: branch on `EVAL_STANDALONE=1` env var. When set, the runner imports and calls `createGeminiProvider(...).generate(systemPrompt, userPrompt)` directly. When unset, the runner uses the existing HTTP path against `localhost:3001`.

The cwd-anchor in `baseline.ts`/`snapshot.ts` is satisfied by `working-directory: packages/skrebe-web` in the workflow step (Q-4 decision, Phase 1) — no code change there.

---

## Architecture: Standalone-mode Toggle

This is the one architectural choice with real trade-offs. Three candidates considered:

| Approach                                | Toggle              | Pros                                                                           | Cons                                                                                                                        |
| --------------------------------------- | ------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| **A: Env var (chosen)**                 | `EVAL_STANDALONE=1` | Zero CLI surface change; explicit; deterministic; CI sets it once at job level | Magic string; needs documentation                                                                                           |
| B: CLI flag                             | `--standalone`      | Discoverable in flag list                                                      | Adds CLI surface; redundant with `PAPIA_API_KEY` env requirement                                                            |
| C: Implicit on `PAPIA_API_KEY` presence | (none)              | Zero new surface                                                               | **Breaks local dev**: `.env.local` typically has the key for `next dev`, so default `pnpm eval` would silently switch modes |

**Decision: Approach A.** The runner reads `process.env.EVAL_STANDALONE === '1'`. Workflow sets it explicitly:

```yaml
env:
  EVAL_STANDALONE: "1"
  PAPIA_API_KEY: ${{ secrets.PAPIA_API_KEY }}
```

Local dev keeps the existing `pnpm eval` behavior (HTTP against `localhost:3001`) — useful when iterating on the route handler too. Standalone mode is opt-in, deterministic, and discoverable via the conditional in `runner.ts`.

---

## Component Changes

### Component 1: `gemini.ts` topK extension (FR-003)

**File:** `packages/llm-core/src/providers/gemini.ts`

**Change:** Add `topK?: number` to `GeminiProviderOptions` (lines 8-11). Pass through to `generationConfig` (line 46).

```diff
 export interface GeminiProviderOptions {
   modelId?: string;
   temperature?: number;
+  topK?: number;
 }

 // ... in createGeminiProvider:
   const generationConfig = {
     temperature: options.temperature ?? 0.3,
+    ...(options.topK !== undefined && { topK: options.topK }),
   };
```

**Test:** Add `gemini.test.ts` (or extend existing) asserting `topK` reaches `generationConfig` when provided, and is omitted when not.

### Component 2: `runner.ts` standalone branch (FR-002)

**File:** `packages/skrebe-web/src/eval/runner.ts`

**Change:** `callTranslate` (lines 118-141) branches on `EVAL_STANDALONE`:

```ts
async function callTranslate(text: string): Promise<TranslateResponse> {
  if (process.env.EVAL_STANDALONE === "1") {
    return callStandalone(text);
  }
  return callHttp(text); // existing implementation, renamed
}

async function callStandalone(text: string): Promise<TranslateResponse> {
  const apiKey = process.env.PAPIA_API_KEY;
  if (!apiKey) {
    console.error("EVAL_STANDALONE=1 but PAPIA_API_KEY is unset");
    process.exit(2);
  }
  const provider = createGeminiProvider(apiKey, "gemini-2.5-flash", {
    temperature: 0,
    topK: 1,
  });
  const translation = await provider.generate(
    buildTranslateSystemPrompt("Sotavento"),
    buildTranslateUserPrompt(text, { glossary: [], userWords: [] })
  );
  return { translation, provider: "google", model: "gemini-2.5-flash" };
}
```

**Output schema unchanged** — downstream baseline diff/snapshot logic untouched.

**Test:** `runner.eval.test.ts` (or new `runner.standalone.test.ts`) — for at least 3 golden pairs, assert that standalone-mode output matches HTTP-mode output exactly under `temperature: 0 + topK: 1`. **Risk mitigation for**: standalone vs HTTP output divergence (spec.md Risk #1).

### Component 3: `eval.yml` workflow (FR-001 + FR-004..007)

**File:** `.github/workflows/eval.yml` (NEW)

```yaml
name: Eval

on:
  schedule:
    - cron: "0 9 * * 1" # Mondays 09:00 UTC
  workflow_dispatch: {}
  pull_request:
    paths:
      - "packages/text-core/src/alupec/**"
      - "packages/skrebe-web/src/services/translate*"
      - "packages/skrebe-web/src/lib/translate-prompt.ts"
      - "packages/skrebe-web/src/eval/**"
      - "packages/skrebe-web/eval/**"
      - "packages/skrebe-web/e2e/llm-regression/**"
      - "packages/llm-core/src/prompts/translate-prompt.ts"
      - "packages/llm-core/src/providers/gemini.ts"
      - "arkhe/eval/**"

concurrency:
  group: eval-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read
  pull-requests: write

jobs:
  eval:
    name: Eval against baseline
    # Skip on fork PRs (no API key access). FR-007.
    if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    timeout-minutes: 10
    env:
      EVAL_STANDALONE: "1"
      PAPIA_API_KEY: ${{ secrets.PAPIA_API_KEY }}
    steps:
      - uses: actions/checkout@v6

      - name: Setup Node & pnpm
        uses: ./.github/actions/setup-node-pnpm

      - name: Verify API key present
        run: |
          if [ -z "${PAPIA_API_KEY}" ]; then
            echo "::error::PAPIA_API_KEY secret is not configured"
            exit 1
          fi

      - name: Build text-core
        run: pnpm build:core

      - name: Run eval
        id: eval
        working-directory: packages/skrebe-web
        run: pnpm eval --repeat=3
        # Continue so we can upload artifacts and post comment even on regression
        continue-on-error: true

      - name: Locate diff artifact
        id: diff
        run: |
          DIFF_FILE=$(find arkhe/eval/runs -maxdepth 1 -name '*.diff.md' -type f | head -1 || true)
          SNAPSHOT_FILE=$(find arkhe/eval/runs -maxdepth 1 -name '*.json' -type f | head -1 || true)
          echo "diff=${DIFF_FILE}" >> "$GITHUB_OUTPUT"
          echo "snapshot=${SNAPSHOT_FILE}" >> "$GITHUB_OUTPUT"
          if [ -n "${DIFF_FILE}" ]; then
            echo "regressed=true" >> "$GITHUB_OUTPUT"
          else
            echo "regressed=false" >> "$GITHUB_OUTPUT"
          fi

      - name: Upload eval artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: eval-results-${{ github.event_name }}-${{ github.run_id }}
          path: |
            arkhe/eval/runs/*.json
            arkhe/eval/runs/*.diff.md
          retention-days: 90
          if-no-files-found: warn

      - name: Post regression comment
        if: |
          github.event_name == 'pull_request' &&
          steps.diff.outputs.regressed == 'true' &&
          steps.diff.outputs.diff != ''
        uses: marocchino/sticky-pull-request-comment@v2
        with:
          header: eval-regression
          path: ${{ steps.diff.outputs.diff }}

      - name: Fail on regression
        if: steps.eval.outcome == 'failure'
        run: |
          echo "::error::Eval regressed against baseline. See uploaded artifact for details."
          exit 1
```

### Component 4: README badge (FR-008)

Add to `README.md` (next to existing badges or in a new "Status" section):

```markdown
[![Eval](https://github.com/joaquimscosta/papia-studio/actions/workflows/eval.yml/badge.svg?branch=main)](https://github.com/joaquimscosta/papia-studio/actions/workflows/eval.yml)
```

### Component 5: Documentation (FR-009)

**Option chosen**: Add a section to existing `RELEASING.md` (rather than creating a new doc file) — eval CI is closely tied to the release decision-making process.

Section content:

- Trigger matrix and rationale (1 paragraph; cross-link to spec 033)
- How to inspect eval failures (artifact location + diff Markdown structure)
- Baseline update protocol: `pnpm -C packages/skrebe-web eval --update-baseline` locally, commit `arkhe/eval/gemini-2.5-flash-baseline.json` with explicit justification, push to a PR for review

### Component 6: Smoke verification (FR-010)

**Not a code component** — a verification protocol executed in Phase 4 wave 4:

1. Create branch `feat/eval-ci-smoke`
2. Trigger workflow_dispatch from Actions UI; verify clean run, exit 0, artifact uploaded
3. Perturb the prompt (e.g., delete a glossary line in `translate-prompt.ts`) on the same branch; verify run fails, diff comment posted, artifact contains diff Markdown
4. Restore prompt; verify next run is clean
5. Delete branch

---

## Data Flow

```
[ PR / weekly cron / workflow_dispatch ]
                │
                ▼
   ┌──────────────────────────────────┐
   │ eval.yml job                      │
   │   env: EVAL_STANDALONE=1          │
   │        PAPIA_API_KEY=secret       │
   └──────────────┬───────────────────┘
                  │ pnpm eval --repeat=3
                  ▼
   ┌──────────────────────────────────┐
   │ runner.ts                         │
   │   callTranslate → callStandalone  │
   │     ├─ buildTranslateSystemPrompt │
   │     ├─ buildTranslateUserPrompt   │
   │     └─ createGeminiProvider       │
   │         { temp: 0, topK: 1 }      │
   │         .generate()               │
   │   → score → diff vs baseline      │
   │   → write snapshot + diff.md      │
   │   → process.exit(0|1|2)           │
   └──────────────┬───────────────────┘
                  │ exit code + filesystem
                  ▼
   ┌──────────────────────────────────┐
   │ workflow steps                    │
   │   find *.diff.md → regressed?     │
   │   actions/upload-artifact (90d)   │
   │   if regressed && PR: sticky-     │
   │     comment with diff body        │
   │   if eval failed: exit 1 → FAIL   │
   └──────────────────────────────────┘
```

---

## Implementation Phases (preview — formalized in Phase 3)

- **Wave 1**: `gemini.ts` topK extension + unit test (FR-003). Smallest, unblocks runner.
- **Wave 2**: `runner.ts` standalone branch + parity test (FR-002). Depends on W1.
- **Wave 3**: `eval.yml` workflow + README badge + RELEASING.md section (FR-001, FR-004..009). Depends on W2.
- **Wave 4**: Smoke verification on throwaway branch (FR-010). Depends on W3 merged-or-pushed-to-target-branch.

---

## Risks & Mitigations (from spec.md, refined)

| Risk                                                                             | Mitigation in this plan                                                                                                 |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Standalone vs HTTP output divergence                                             | W2 parity test (3+ golden pairs); W4 smoke compares standalone snapshot to baseline (which was generated via HTTP path) |
| `topK: 1` semantics differ between `@google/generative-ai` SDK and Vercel AI SDK | W1 unit test asserts `topK` reaches `generationConfig`; W2 parity test catches any behavioral divergence                |
| Path filter false negatives                                                      | `workflow_dispatch` escape hatch; weekly cron catches drift; quarterly housekeeping audit of path list                  |
| Sticky comment action upgrade breaking                                           | Pin `@v2` and review before bumping; `header: eval-regression` lookup is stable in v2.x                                 |
| Forgotten `PAPIA_API_KEY` secret                                                 | "Verify API key present" step fails loudly with `::error::` annotation                                                  |
| Concurrent runs on same branch                                                   | `concurrency.cancel-in-progress: true`                                                                                  |

---

## Conditional Escalation Triggers

Reviewed against [GATES.md](../../arkhe-claude-plugins/plugins/core/skills/sdlc-develop/GATES.md) escalation triggers:

| Trigger                                        | Hit?                                 |
| ---------------------------------------------- | ------------------------------------ |
| Database schema changes                        | No                                   |
| Security implementation (JWT/OAuth/encryption) | No                                   |
| Breaking API changes                           | No                                   |
| New service/module creation                    | No (extending existing modules only) |
| Multi-service architecture decisions           | No                                   |
| Performance-critical algorithm changes         | No                                   |

**No RFC required.** Spec + plan in `arkhe/specs/033-eval-ci-integration/` are sufficient.

---

## Out-of-Scope (deferred)

- Multi-model baseline matrix (only gemini-2.5-flash today)
- Modal Sotavento variant evaluation
- Automatic baseline drift correction
- Production rate-limiter + `/api/health` hardening (next-actions #1, separate work)
- ADR-0012 P1 CLI — Stage 4 of the multi-session arc
- LINT-002 MWE-aware linter — Stage 3
