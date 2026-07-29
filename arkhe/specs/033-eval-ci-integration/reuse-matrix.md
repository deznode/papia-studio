# Reuse Matrix — Eval CI Integration

**Spec:** 033-eval-ci-integration
**Generated:** 2026-05-04 (Phase 0 — code-explorer analysis)

Source: `core:code-explorer` agent walkthrough of `packages/skrebe-web/src/eval/`, `packages/llm-core/src/`, `packages/skrebe-web/src/app/api/translate/route.ts`.

---

## Classification Summary

| Component            | File                                                 | Class       | Notes                                                                                                             |
| -------------------- | ---------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------- |
| Eval runner entry    | `packages/skrebe-web/src/eval/runner.ts`             | **ENHANCE** | Add `--api-url` / standalone mode, optional `--baseline-dir` / `--output-dir`; exit codes already correct (0/1/2) |
| Baseline I/O         | `packages/skrebe-web/src/eval/baseline.ts`           | **REUSE**   | Cwd-relative via `resolveRepoPath`; Phase 1 Q-4 picked `working-directory:` pin in workflow → no code change      |
| Diff renderer        | `packages/skrebe-web/src/eval/diff.ts`               | **REUSE**   | Pure rendering, no I/O                                                                                            |
| Score logic          | `packages/skrebe-web/src/eval/score.ts`              | **REUSE**   | Pure scoring                                                                                                      |
| Snapshot writer      | `packages/skrebe-web/src/eval/snapshot.ts`           | **REUSE**   | Same — workflow pins `working-directory: packages/skrebe-web`, anchor stays correct                               |
| Types                | `packages/skrebe-web/src/eval/types.ts`              | **REUSE**   | Pure type defs                                                                                                    |
| ALUPEC scoring       | `packages/text-core/src/eval/alupec-score.ts`        | **REUSE**   | Pure algorithm                                                                                                    |
| Translate prompt     | `packages/llm-core/src/prompts/translate-prompt.ts`  | **REUSE**   | Already Next.js-free; ready for direct import                                                                     |
| Gemini provider      | `packages/llm-core/src/providers/gemini.ts`          | **ENHANCE** | Add `topK` to `GeminiProviderOptions` for parity with `X-Eval-Run` header path                                    |
| Translate route      | `packages/skrebe-web/src/app/api/translate/route.ts` | **REUSE**   | Production path; standalone eval bypasses it                                                                      |
| `eval.yml` workflow  | `.github/workflows/eval.yml`                         | **CREATE**  | Does not exist                                                                                                    |
| Existing CI workflow | `.github/workflows/ci.yml`                           | **REUSE**   | Eval lives in its own file (separate trigger matrix, separate concerns)                                           |
| Release helpers      | `.github/workflows/scripts/*.sh`                     | **REUSE**   | Not touched by this work                                                                                          |

---

## Production Call Chain (current)

```
runner.ts:callTranslate (runner.ts:118-141)
  → POST http://localhost:3001/api/translate  (hard-coded API_URL at runner.ts:42)
       Headers: X-Eval-Run: 1
       Body: { text, variant: "Sotavento", glossary: [], userWords: [] }
    → route.ts:POST (packages/skrebe-web/src/app/api/translate/route.ts)
       - reads X-Eval-Run header (route.ts:84) → flips temperature 0.3 → 0, adds topK: 1
       - getModel(request) → google(defaultModelId) via @ai-sdk/google
       - buildTranslateSystemPrompt(variant)
       - buildTranslateUserPrompt(text, opts)
       - generateText({ model, system, prompt, temperature, topK })
```

## Standalone Refactor Seam

The route handler does four things eval doesn't need: body parsing, auth/rate-limit, provider dispatch from headers, response wrapping. The natural seam is **between `callTranslate` and the route**.

Standalone shape (target):

```ts
const provider = createGeminiProvider(apiKey, "gemini-2.5-flash", {
  temperature: 0,
  topK: 1, // ← ENHANCE needed: gemini.ts:8-11 GeminiProviderOptions doesn't expose topK yet
});
const output = await provider.generate(
  buildTranslateSystemPrompt("Sotavento"),
  buildTranslateUserPrompt(text)
);
```

**Imports needed (all already exported, no Next.js coupling):**

- `@papia/llm-core/prompts` → `buildTranslateSystemPrompt`, `buildTranslateUserPrompt`
- `@papia/llm-core/providers` → `createGeminiProvider`

**Note**: The provider implementation in `gemini.ts` uses `@google/generative-ai` directly (NOT Vercel AI SDK), so adding `topK` is a small `generationConfig` extension at gemini.ts:46 — no SDK migration involved.

---

## Cwd Anchor Risk

`resolveRepoPath()` (snapshot.ts:10-12):

```ts
export function resolveRepoPath(...segments: string[]): string {
  return resolve(process.cwd(), "..", "..", ...segments);
}
```

This anchors all baseline/snapshot paths to `<cwd>/../../arkhe/eval/`. Confirmed by memory note `eval_cli_cwd_assumption.md`: `pnpm eval` MUST run from `packages/skrebe-web/`.

**CI implications:**

- Workflow step needs `working-directory: packages/skrebe-web` OR
- ENHANCE `resolveRepoPath` to accept an env-var override (`EVAL_REPO_ROOT`)

The simpler path is `working-directory:` discipline (no code change). The robust path is the env-var override (works regardless of how the runner is invoked). Decision deferred to Phase 2 architecture.

---

## Existing CLI Flags

| Flag                | Default | Effect                                                                               |
| ------------------- | ------- | ------------------------------------------------------------------------------------ |
| `--repeat=N`        | 3       | LLM calls per pair, majority-vote aggregation                                        |
| `--update-baseline` | false   | Overwrite baseline; TTY prompt for confirmation                                      |
| `--write-baseline`  | false   | Write if absent; suppress prompt for `--update-baseline` in non-interactive contexts |

**Missing for CI**: `--api-url`, `--baseline-path`, `--model`, `--output-dir`. Phase 2 will decide which to add. Most likely just an env-var-driven standalone mode toggle, no new CLI surface.

---

## Exit Code Semantics (already correct)

| Condition                                | Exit |
| ---------------------------------------- | ---- |
| No baseline + `--write-baseline` not set | 0    |
| Baseline written                         | 0    |
| No regressions                           | 0    |
| Regressions detected                     | 1    |
| Server unreachable (current path)        | 2    |
| Unexpected error                         | 1    |

GitHub Actions inherits these directly. No interpretation layer needed.

---

## Output Artifacts (already structured)

| Artifact         | Path                                           | When                                               |
| ---------------- | ---------------------------------------------- | -------------------------------------------------- |
| Per-run snapshot | `arkhe/eval/runs/<model>-<ISO-timestamp>.json` | Always                                             |
| Regression diff  | `<snapshot-path>.diff.md`                      | Only when `hasRegressions`                         |
| Baseline         | `arkhe/eval/<model>-baseline.json`             | Only with `--write-baseline` / `--update-baseline` |

`actions/upload-artifact` should pick up `arkhe/eval/runs/**` (with appropriate retention).

---

## Integration Points Identified

1. **`.github/workflows/eval.yml`** — new file, three-trigger matrix
2. **`packages/llm-core/src/providers/gemini.ts`** — add `topK` to `GeminiProviderOptions`
3. **`packages/skrebe-web/src/eval/runner.ts`** — branch `callTranslate` on standalone vs HTTP mode (env var or flag)
4. **`packages/skrebe-web/src/eval/snapshot.ts` + `baseline.ts`** — optional `EVAL_REPO_ROOT` override (only if Phase 2 picks the env-var path over `working-directory:` discipline)
5. **Repo secrets** — verify `PAPIA_API_KEY` exists (`gh secret list`)
6. **`README.md` / `RELEASING.md`** — document the new workflow + status badge

---

## Files for Phase 2 Review (load on demand)

Critical:

- `packages/skrebe-web/src/eval/runner.ts` (lines 42, 59-68, 118-141, 184-259, 288, 294, 342)
- `packages/llm-core/src/providers/gemini.ts` (lines 8-11, 46)
- `packages/skrebe-web/src/app/api/translate/route.ts` (lines 81-94)
- `.github/workflows/ci.yml` (existing patterns to mirror)
- `.github/workflows/release.yml` (secrets/permissions patterns)

Supporting:

- `packages/skrebe-web/src/eval/baseline.ts` (regression definition: lines 87-105)
- `packages/skrebe-web/src/eval/snapshot.ts` (lines 10-12, 29-37)
- `packages/llm-core/src/prompts/translate-prompt.ts` (verify export surface)
