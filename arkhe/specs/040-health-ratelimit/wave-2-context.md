# Wave 2 Context — Rate-Limiter Migration

**Spec:** 040-health-ratelimit
**Wave:** 2 of 5
**Branch:** `feat/040-health-ratelimit` (worktree: `.worktrees/040-health-ratelimit/`)

---

## Summary

Migrated the rate limiter off the in-process `Map` to `@upstash/ratelimit` v2 + Upstash Redis. Added two-layer defense: an IP-keyed token-bucket burst limiter (60 refill/hr, 60 capacity) checked FIRST, then a tier-specific sliding-window quota limiter (anon 5/hr by IP, auth 50/day by user ID) checked SECOND. Deleted the old `lib/rate-limit.ts` + `lib/rate-limit.test.ts` (IP-parsing already lives in `lib/get-client-ip.ts` since Wave 1). `api-auth.ts` public API is byte-identical; only the internal limiter mechanism changed.

## Completed Tasks

| Task | Title                                             | Files                                                                      |
| ---- | ------------------------------------------------- | -------------------------------------------------------------------------- |
| T-06 | Create `lib/rate-limiters.ts` (burst + quota)     | `packages/skrebe-web/src/lib/rate-limiters.ts` (60 LOC, lazy getters)      |
|      |                                                   | `packages/skrebe-web/src/lib/rate-limit-config.ts` (+ `BURST_LIMIT` const) |
| T-07 | Test `rate-limiters.ts` with fake Redis           | `packages/skrebe-web/src/lib/rate-limiters.test.ts` (9 cases)              |
| T-08 | Refactor `api-auth.ts` to two-layer               | `packages/skrebe-web/src/lib/api-auth.ts` (burst then quota check)         |
| T-09 | Patch `api-auth.test.ts` for new mock surface     | `packages/skrebe-web/src/lib/api-auth.test.ts` (10 cases, +1 burst-429)    |
| T-10 | Delete `lib/rate-limit.ts` + `rate-limit.test.ts` | (both deleted; 132 + 182 LOC removed)                                      |
| T-11 | Gate Wave 2 — tests + lint + typecheck            | (verification only)                                                        |

## Quality Gate Evidence

| Gate                 | Status | Evidence                                                                                                                                                   |
| -------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task completion      | PASS   | T-06 through T-11 Status fields flipped to COMPLETED in `tasks.md`                                                                                         |
| File evidence        | PASS   | `git diff --stat`: 6 files (4 modified, 2 added, 2 deleted). Matches task `Files` metadata.                                                                |
| Tests green          | PASS   | `pnpm test:web` -> `Test Files 47 passed (47), Tests 587 passed (587)` (3.25s). New: 9 rate-limiters cases + 1 burst-429 api-auth case. Deleted: 18 cases. |
| No placeholders      | PASS   | `grep TODO\|FIXME\|NotImplementedError` on changed files -> exit 1 (zero matches)                                                                          |
| Acceptance criteria  | PASS   | T-06 algo calls verified (tokenBucket + 2x slidingWindow = 3 in source); T-08 zero `@/lib/rate-limit` imports remain; T-10 grep clean                      |
| Confessions recorded | PASS   | This file                                                                                                                                                  |
| Lint                 | PASS   | `pnpm lint` -> 0 errors, 14 pre-existing warnings (unused `_*` vars in unrelated files)                                                                    |
| Typecheck            | PASS   | `pnpm typecheck` -> clean                                                                                                                                  |

## Confessions — Wave 2

### T-06: Create `lib/rate-limiters.ts` (burst + quota Ratelimit instances)

- **Shortcuts**: None.
- **Assumptions**: The `Ratelimit` instance caches the `redis` arg at construction time. So between test cases that swap `setRedisForTests(fake)`, the cached limiter would otherwise hold the previous fake. I exported a test-only `resetLimitersForTests()` helper to flush the cache; tests call it in `beforeEach`/`afterEach`. Production callers never need to reset.
- **Uncertainties**: Plan said "wrap each in a getter function (`getBurstLimiter()`, `getQuotaLimiter(tier)`) or use a small `lazy()` helper" — I chose the explicit-getters path because the per-tier branching for quota is clearer that way than a generic `lazy<T>` wrapper. Three module-scoped `let` slots is more LOC than a `Map<key, instance>` cache but reads better.
- **Deviations**: Added `BURST_LIMIT` to `rate-limit-config.ts` as a frozen object (`{refillTokens, interval, capacity}`) rather than a bare number — keeps it parallel with the existing `RATE_LIMIT_CONFIG` structure and lets `rate-limiters.ts` reference the fields by name instead of magic numbers.

### T-07: Test `rate-limiters.ts` with fake Redis

- **Shortcuts**: None.
- **Assumptions**: `@upstash/ratelimit` reaches the fake via `evalsha(sha, keys, args)` (verified by inspecting `dist/index.mjs:147` — `safeEval` calls `ctx.redis.evalsha(...)` and only falls back to the plain script-load path on `NOSCRIPT` error, which my fake never throws). Return shapes verified directly from library source:
  - `tokenBucket.limit` -> `[remaining, reset, effectiveLimit]` (line 1661–1663)
  - `slidingWindow.limit` -> `[remainingTokens, effectiveLimit]` (line 1573–1574)
  - `success = remaining >= 0` (so I script `-1` for blocked).
- **Uncertainties**: I cast the fake `evalsha` as `RedisClient["evalsha"]` because the upstream generic signature `<TArgs extends unknown[], TData = unknown>` is awkward to implement straight. The cast is contained inside `makeFakeRedis` (one place, behind the helper) — call sites just use `fake.client`.
- **Deviations**: Spec said "at least 5 cases" — I wrote 9 (3 burst + 4 quota + 1 mixed + 1 lazy-construction sanity). Strictly additive; spec floor is met.

### T-08: Refactor `api-auth.ts` to two-layer

- **Shortcuts**: None.
- **Assumptions**: For 429 headers, the burst-layer response exposes `burst.limit` (60) / `burst.remaining` (0) — not the quota tier's numbers. This matches the principle "the layer that blocked you owns the headers" and is what a caller sees when retrying: they want the _burst_ reset, not the quota reset. The spec said headers must be "present on both burst and quota 429s" and didn't prescribe which numbers; this is the principled choice.
- **Uncertainties**: `retryAfterSeconds = Math.max(0, Math.ceil((reset - Date.now()) / 1000))` — added the `Math.max(0, ...)` floor because if a test scripts a `reset` value in the past (due to fake timers or stale fixtures), a negative `Retry-After` would be nonsensical to clients. Library's reset is generally in the future, so this is defensive.
- **Deviations**: Burst-layer 429 message wording: spec said `"Too many requests from this IP. Please retry in {N} seconds."` — I used exactly that template with the computed `retryAfterSeconds`.

### T-09: Patch `api-auth.test.ts` to mock new limiters

- **Shortcuts**: None.
- **Assumptions**: Vitest's `vi.mock` hoisting requires the mocked functions to be declared in a way that's safe to reference inside the mock factory. I declared `burstLimit` / `quotaAnonLimit` / `quotaAuthLimit` as bare `vi.fn()` at module scope BEFORE the `vi.mock` call. Vitest's docs say mock factories can close over hoisted variables; this pattern is idiomatic for vitest mocks that need to be inspected after each call.
- **Uncertainties**: I changed the `Retry-After` header assertion from a literal `"3600"` to `Number(...) > 0`. The old test used a stubbed-out `retryAfterSeconds: 3600` field on the legacy `RateLimitResult`. The new flow computes `retryAfterSeconds` from `(reset - Date.now()) / 1000` so the exact value depends on the test runtime clock. Asserting "header present + positive" is the strongest assertion that's still stable.
- **Deviations**: Added one new case (burst-429), matching spec criterion. The original 9 cases all preserved including the ADR-0012 Q8 defense-in-depth case (now line 154 — shifted from old line 129 by the new case + reformatting, but verifies identical behavior).

### T-10: Delete `lib/rate-limit.ts` and `lib/rate-limit.test.ts`

- **Shortcuts**: None.
- **Assumptions**: No callers outside `api-auth.{ts,test.ts}` (verified by `grep -rE 'from "@/lib/rate-limit"' packages/skrebe-web/src` -> only the two `api-auth` files matched, both updated in T-08/T-09 before deletion).
- **Uncertainties**: None.
- **Deviations**: None.

### T-11: Gate Wave 2 — `pnpm test:web` + `pnpm lint` green

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: Also ran `pnpm typecheck` (clean) — spec only required test + lint, but a TS-only regression would slip past those.

## Self-Review (Wave 2)

Two-stage agent review skipped under `--auto`. Inline review pass:

**Spec compliance** — all Wave 2 acceptance criteria met:

- FR-001 (limiter survives cold starts): `rate-limiters.ts` uses `getRedis()` which talks to Upstash; no in-process `Map` remains. Cold-start verification deferred to Wave 5 (T-25).
- FR-002 (two-layer): `api-auth.ts:checkAuthAndRateLimit` checks burst FIRST (line 24) and quota SECOND (line 53). Burst short-circuit verified by the new `quotaAnonLimit/quotaAuthLimit not called when burst blocks` case in `api-auth.test.ts`.
- FR-003 (local-mode + BYOK preserved): `isLocalMode()` is still the first short-circuit (api-auth.ts:18). ADR-0012 Q8 defense-in-depth test still passes.
- 429 response shape: `Retry-After`, `X-RateLimit-{Limit,Remaining,Reset}` headers all present on both burst and quota 429s (verified in tests).

**Code quality** — confessed weak spots are bounded:

- `resetLimitersForTests` is test-only (NODE_ENV=test gate). Symmetrical with `setRedisForTests`.
- Type-cast in the fake Redis helper is contained inside `makeFakeRedis`; call sites are clean.
- Header-value choice for burst-429 (expose burst values, not quota values) is principled and matches the layer that blocked.

No outstanding action items. Approve with notes.

## Next Wave: Wave 3 — Health Endpoint Changes

| Task | Title                                                         | Effort |
| ---- | ------------------------------------------------------------- | ------ |
| T-12 | Patch `/api/health` — shallow + uptime + Fly-guidance comment | S      |
| T-13 | Test `/api/health` shallow behavior                           | S      |
| T-14 | Create `/api/health/deep` route                               | M      |
| T-15 | Test `/api/health/deep`                                       | M      |
| T-16 | Manual local verification                                     | S      |

**Critical dependencies entering Wave 3:** T-14 needs T-02 (done). T-12/T-13 have no Wave 2 dependency.

## Git State

- **Branch:** `feat/040-health-ratelimit`
- **Last commit:** `<wave-2-commit>` — filled at commit time
- **Diff vs `main`:** 6 files (`tasks.md`, `api-auth.ts`, `api-auth.test.ts`, `rate-limit-config.ts`, +2 new `rate-limiters.{ts,test.ts}`, -2 deleted `rate-limit.{ts,test.ts}`)

## Resume Instructions

```bash
/core:develop @arkhe/specs/040-health-ratelimit/
```
