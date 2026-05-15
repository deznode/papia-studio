# Production Health + Rate Limiter Hardening — Component Reuse Matrix

**Spec:** 040-health-ratelimit
**Analysis Date:** 2026-05-15
**Source:** Explore agent run + research artifact `docs/30-research/fly-redis-rate-limit-2026.md`

---

## Summary

| Decision | Count | Components                                                                                                                                                  |
| -------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 5     | `local-mode.ts`, `rate-limit-config.ts`, `rate-limit-headers.ts` (via api-auth.ts), `api-auth.ts` shape, `fly.toml` health-check wiring                     |
| ENHANCE  | 2     | `api-auth.ts`, `proxy.ts` (optional pass-through; see Notes)                                                                                                |
| DELETE   | 2     | `rate-limit.ts` (Map store + sliding-window logic), `rate-limit.test.ts` (replaced)                                                                         |
| CREATE   | 4     | `lib/upstash.ts`, `lib/rate-limiters.ts`, `app/api/health/deep/route.ts`, `app/api/health/route.ts` (rewrite-as-comment-only since semantics are unchanged) |

---

## REUSE — Use Existing As-Is

### `lib/local-mode.ts`

**Location:** `packages/skrebe-web/src/lib/local-mode.ts:1-15`
**Current Purpose:** 4-condition fail-closed gate (PAPIA_LOCAL_MODE=1 + !FLY_APP_NAME + !VERCEL + NODE_ENV!=production) — bypasses auth + rate-limit on dev only.
**Why Reuse:** Load-bearing per ADR-0012 Open Question 8; defended by `api-auth.test.ts:129`. Touching invalidates the resolved ADR question. Both rate-limit layers must short-circuit when this returns true.

### `lib/rate-limit-config.ts`

**Location:** `packages/skrebe-web/src/lib/rate-limit-config.ts:7-12`
**Current Purpose:** Tier limits — anon 5 req/hr, auth 50 req/day.
**Why Reuse:** Policy is unchanged. The strict per-user/per-IP daily/hourly cap layer reads these values directly. A new constant (the burst-protection token-bucket limit) will be added here.

### `lib/rate-limit-headers.ts` (`withRateLimitHeaders` in `api-auth.ts:63`)

**Location:** Currently colocated in `packages/skrebe-web/src/lib/api-auth.ts:63-73`
**Current Purpose:** Sets X-RateLimit-\* headers on 429 responses; tested in `api-auth.test.ts:173,185`.
**Why Reuse:** Header semantics derive from `{remaining, limit, resetAt}`. `@upstash/ratelimit` returns `{success, limit, remaining, reset}` (with `reset` already in seconds) — trivial mapping. The helper function shape stays.

### `lib/api-auth.ts` orchestration shape

**Location:** `packages/skrebe-web/src/lib/api-auth.ts` (entire file)
**Current Purpose:** Combines `isLocalMode()` + Clerk `auth()` + `rateLimit()` + tier selection + 429 response shaping.
**Why Reuse:** Public API surface (`checkAuthAndRateLimit`, `withRateLimitHeaders`) stays byte-identical. Internal implementation gets two ratelimit checks instead of one Map call. BYOK bypass at callsites unchanged.

### `packages/skrebe-web/fly.toml` health-check wiring

**Location:** `packages/skrebe-web/fly.toml` (the `[[http_service.checks]]` block)
**Current Purpose:** Polls `/api/health` every 30s, 5s timeout, 10s grace.
**Why Reuse:** Endpoint and config unchanged. Per Fly's official guidance, `/api/health` stays shallow (always 200, no downstream checks). The new `/api/health/deep` is NOT wired here.

---

## ENHANCE — Extend Existing

### `lib/api-auth.ts`

**Location:** `packages/skrebe-web/src/lib/api-auth.ts`
**Current Purpose:** Single `rateLimit()` call against in-process Map.
**Enhancement Needed:** Replace single-Map call with two-layer `@upstash/ratelimit` checks.
**Why Enhance:** Public function signature (`checkAuthAndRateLimit`) and return type unchanged; we only swap the internal mechanism. Local-mode bypass preserved as first check.

**Proposed Changes:**

- Import `burstLimiter`, `quotaLimiter` from new `lib/rate-limiters.ts`
- Layer 1 (always, IP-keyed): `await burstLimiter.limit(\`ip:${ip}\`)` — token bucket, generous (e.g., 60 req/hr) for bot abuse
- Layer 2 (existing semantics, keyed by user or IP): `await quotaLimiter.{auth,anon}.limit(\`${prefix}:${id}\`)` — sliding window
- If either layer returns `success=false`, build the 429 with the SAME message shape as today
- Tier selection stays: auth → user-keyed `quotaLimiter.auth` (50/day), anon → IP-keyed `quotaLimiter.anon` (5/hr)
- `withRateLimitHeaders` stays unchanged

### `packages/skrebe-web/src/proxy.ts` (Next.js middleware, renamed in v16)

**Location:** `packages/skrebe-web/src/proxy.ts:1-41`
**Current Purpose:** skrebe.app→papia.studio 301 redirect + isLocalMode bypass + Clerk middleware delegation.
**Enhancement Needed:** None required. The two-layer rate-limit lives in `api-auth.ts`, not at the proxy layer.
**Why Not at Proxy:** Proxy matcher includes ALL non-static routes (page loads + API). We do NOT want to rate-limit page loads. Keeping rate-limit in `api-auth.ts` cleanly scopes it to the two LLM endpoints that already call it (`/api/translate`, `/api/suggest`). At our scale (Fly node, all routes share one Node process), there is no "saved invocation" benefit from middleware-level filtering.

---

## DELETE — Remove Entirely

### `lib/rate-limit.ts`

**Location:** `packages/skrebe-web/src/lib/rate-limit.ts:1-133`
**What Goes:** `MAX_STORE_SIZE`, `CLEANUP_INTERVAL_MS`, `RateLimitEntry`, `store`, `cleanupTimer`, `startCleanup()`, `rateLimit()`, `isPrivateIp()` (private).
**What Stays:** `getClientIp(request)` — moves to `lib/rate-limiters.ts` (or stays here as a one-export utility module). The IP extraction logic is unchanged and well-tested.
**Why Delete (not enhance):** Per research, `@upstash/ratelimit` v2.0.8 already implements sliding-window via Lua internally, has fixed bugs we'd otherwise inherit (e.g., v2.0.6 `EVALSHA` read-replica bug). Keeping our hand-rolled logic is reinventing the wheel.

### `lib/rate-limit.test.ts`

**Location:** `packages/skrebe-web/src/lib/rate-limit.test.ts:1-183`
**What Goes:** The 6 sliding-window cases (lines 17-95) — they tested the deleted Map logic.
**What Stays:** The 5 `getClientIp` IP-parsing cases (lines 104-181) — they test code that survives.
**Migration:** Rename file to `lib/rate-limiters.test.ts` (or `get-client-ip.test.ts`), preserve the 5 IP cases verbatim. New rate-limit behavior tested in `lib/rate-limiters.test.ts` against a fake Redis or via `@upstash/ratelimit`'s `MultiRegionRatelimit` test helpers.

---

## CREATE — Build New

### `lib/upstash.ts`

**Why New:** No existing Upstash, Vercel KV, or Redis infrastructure (confirmed via git log + package.json grep).
**Similar Components Considered:**

- `lib/storage/idb-adapter.ts` — client-side IndexedDB. Wrong scope.

**Proposed Design:**

- Lazy-singleton `Redis` client from `@upstash/redis`
- Reads `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` at first call
- Throws `MissingUpstashConfig` if either env var unset AND not in local mode
- Exports: `getRedis()` (production), `setRedisForTests(fake)` (NODE_ENV==="test" gated)
- ~30 lines incl. types

### `lib/rate-limiters.ts`

**Why New:** Houses the two `Ratelimit` instances + `getClientIp` re-export.
**Similar Components Considered:** None — replaces deleted `rate-limit.ts`.

**Proposed Design:**

```ts
// burstLimiter: IP-keyed token bucket for abuse protection (always-on)
export const burstLimiter = new Ratelimit({
  redis: getRedis(),
  limiter: Ratelimit.tokenBucket(60, "1 h", 60), // 60/hr refill, 60 capacity
  prefix: "rl:burst",
});

// quotaLimiters: tier-specific sliding window for strict caps
export const quotaLimiters = {
  anon: new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(5, "1 h"),
    prefix: "rl:anon",
  }),
  auth: new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(50, "1 d"),
    prefix: "rl:auth",
  }),
};

export { getClientIp } from "./get-client-ip"; // moved out of deleted rate-limit.ts
```

- Lazy-instantiate the limiter instances (test injection via setRedisForTests)
- Burst-bucket capacity intentionally generous: it should never trigger for legit users; it catches bots that hammer a single IP

### `app/api/health/route.ts` (semantic rewrite, file already exists)

**Why "New":** Current file is 5 lines returning `{status:"ok"}`. Per research, this is correct for Fly's `[[http_service.checks]]` — KEEP it shallow. The only change is to add a comment explaining why: this endpoint is intentionally a no-op gated only on process-alive.
**Proposed Design:**

- Body returns `{status: "ok", uptime_seconds: <number>}` — adds uptime for ops visibility but no external calls
- Adds an inline comment citing the research artifact + Fly docs link
- ~10 lines

### `app/api/health/deep/route.ts` (new file)

**Why New:** Per user decision, add a separate deep-probe route for ops visibility (NOT wired to Fly checks).
**Similar Components Considered:** None.

**Proposed Design:**

- GET handler returns `{status, checks: {clerk_env, gemini_env, upstash_env, upstash_reachable, uptime_seconds}, version, timestamp}`
- HTTP 200 if all env set + Upstash reachable; 503 otherwise
- 10s in-memory cache on Upstash reachability check
- 2s timeout wrapper around `redis.ping()` via `Promise.race`
- ~80 lines incl. types and comments
- **Not consumed by Fly** — exists for manual ops use, future external monitoring (UptimeRobot, Grafana Cloud, etc.)

---

## Integration Points

| Existing Component                              | Integration Type                                          | Notes                                                              |
| ----------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| `app/api/translate/route.ts:43`                 | Calls `checkAuthAndRateLimit()`                           | No edit needed; await chain unchanged                              |
| `app/api/suggest/route.ts:72`                   | Calls `checkAuthAndRateLimit()`                           | No edit needed                                                     |
| `[[http_service.checks]]` in `fly.toml`         | Polls `/api/health` every 30s                             | No edit needed; endpoint stays shallow per Fly guidance            |
| Lefthook commit-msg hook                        | Conventional Commits (commit-scope must be in scope-enum) | Use `feat(skrebe)` / `feat(skrebe-web)`                            |
| `pnpm test:web`                                 | Vitest config at `packages/skrebe-web/vitest.config.ts`   | Inject fake Redis via `setRedisForTests` in beforeEach             |
| `.env.example`                                  | Public template                                           | Add UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN placeholders |
| `RELEASING.md`                                  | Per-package release runbook                               | Add note: `fly redis create --region iad` + `fly secrets set`      |
| `docs/PROJECT-STATUS.md` Risk Register          | Close two Medium rows                                     | Update during Phase 5                                              |
| `arkhe/roadmap/next-actions.md`                 | Move item #1 to Recently Closed                           | Update during Phase 5                                              |
| `docs/30-research/fly-redis-rate-limit-2026.md` | Research artifact backing this design                     | Cited in plan.md "Research References"                             |
