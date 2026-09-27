# AI Model Catalog — June 2026 refresh

**Status:** current as of 2026-06-15 · **REVIEW BY 2026-09-15**
**Owner artifact:** `packages/skrebe-web/src/lib/ai-providers.ts` (`PROVIDER_CONFIGS`)

This note records the model catalog Skrebe ships, why each default was chosen, and
the deprecation deadlines that force the next refresh. It exists because model IDs
are hardcoded literals with no built-in expiry — without a review cadence they
drift silently until a provider shuts a model down.

## Why this refresh happened

The prior catalog (Gemini 2.5 family, Claude Sonnet 4.6 / Haiku 4.5, GPT-4.1
family) was a generation behind, and the **server-funded default**
`gemini-2.5-flash` has a hard shutdown date.

> ⚠️ **Gemini 2.5 family shuts down 2026-10-16** — `gemini-2.5-flash`,
> `gemini-2.5-flash-lite`, `gemini-2.5-pro`. After that date the free/server
> tier breaks for every non-BYOK user unless the default has moved off 2.5.

> **Update 2026-09-27:** Google withdrew that shutdown. Its
> [deprecations page](https://ai.google.dev/gemini-api/docs/deprecations) now
> lists the 2.5 models with "No shutdown date announced", but says access is
> limited "to users who have actively used them in the past". A 2.5 default is
> therefore still wrong: it fails for anyone starting with a new API key. The
> CLI and VS Code extension (`@papia/llm-core`'s `DEFAULT_GEMINI_MODEL`, and the
> `papia.config.json` template) had been left on `gemini-2.5-flash` and were
> moved to `gemini-3.1-flash-lite` that day. The next date to track is
> **`gemini-3.1-flash-lite`'s shutdown on 2027-05-07** (Google's replacement:
> `gemini-3.5-flash-lite`).

## Current catalog

### Google (`@ai-sdk/google`) — `hasServerKey: true`

| Model ID                | Tier       | In/Out $/1M   | Role                      |
| ----------------------- | ---------- | ------------- | ------------------------- |
| `gemini-3.1-flash-lite` | fast/cheap | $0.25 / $1.50 | **server-funded default** |
| `gemini-3.5-flash`      | balanced   | $1.50 / $9.00 | quality option            |

`gemini-3.1-pro-preview` exists but is preview-only as of 2026-06 — add when GA.

### Anthropic (`@ai-sdk/anthropic`) — BYOK-only

| Model ID                    | Tier                   | In/Out $/1M |
| --------------------------- | ---------------------- | ----------- |
| `claude-opus-4-8`           | flagship               | $5 / $25    |
| `claude-sonnet-4-6`         | balanced (**default**) | $3 / $15    |
| `claude-haiku-4-5-20251001` | fast/cheap             | $1 / $5     |

`claude-fable-5` ($10 / $50) is GA but premium + capacity-limited — intentionally
omitted from the offered list.

### OpenAI (`@ai-sdk/openai`) — BYOK-only

| Model ID       | Tier                   | In/Out $/1M   |
| -------------- | ---------------------- | ------------- |
| `gpt-5.5`      | flagship (reasoning)   | $5 / $30      |
| `gpt-4.1`      | balanced (**default**) | $2 / $8       |
| `gpt-4.1-mini` | fast/cheap             | $0.40 / $1.60 |

GPT-4.1 chosen as default over GPT-5.x: no reasoning latency, cheaper output,
strong instruction-following — a better fit for short translation/proofread calls.

## How the Google default was chosen (eval-gated)

The server-funded default is **forced** onto all non-BYOK traffic
(`model-factory.ts`), so the choice changes both quality and cost for every free
user. Picked via the live eval harness (`pnpm eval`, standalone mode, 20 golden
pairs, temp 0 / topK 1):

| Model                         | Mean ALUPEC | Pass      | Wall time |
| ----------------------------- | ----------- | --------- | --------- |
| gemini-2.5-flash _(retiring)_ | 99.30       | 19/20     | 41.4s     |
| gemini-3.5-flash              | 99.30       | 19/20     | 72.8s     |
| **gemini-3.1-flash-lite**     | **99.30**   | **19/20** | **17.5s** |

Quality tied across all three (same single hard failure, gp-004). `flash-lite`
wins on cost (~6× cheaper than 3.5-flash, cheaper than the retiring 2.5-flash)
and speed (~4× faster). Baseline committed at
`arkhe/eval/gemini-3.1-flash-lite-baseline.json`.

**Caveat:** 20 pairs, single repeat, ALUPEC orthography score only. If full
translation-quality regressions surface in the field, re-run with the proofread
harness (`pnpm eval:proofread`) and reconsider promoting `gemini-3.5-flash`.

## Refresh procedure (do this before 2026-09-15)

1. List live models per provider (e.g. `GET /v1beta/models` for Gemini) and
   confirm/replace IDs in `PROVIDER_CONFIGS`.
2. For any change to the Google `defaultModel`, A/B candidates:
   `EVAL_STANDALONE=1 PAPIA_API_KEY=$GEMINI_API_KEY EVAL_MODEL=<id> pnpm eval`.
3. Update the `REVIEW BY` date in `ai-providers.ts` and this doc.
4. Update the unit-test default assertions in `src/lib/model-factory.test.ts`.

## Deferred (out of scope for this refresh)

- **Server-tier lock** — non-BYOK users can only use the Google default; Anthropic
  and OpenAI require BYOK. Revisit as a product/policy question.
- **Config split** — web `AppSettings` (localStorage) vs `papia.config.json`
  (CLI/vscode) have separate model sources of truth.
