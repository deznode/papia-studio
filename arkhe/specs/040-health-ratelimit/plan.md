# Production Health + Rate Limiter Hardening Implementation Plan

**Spec:** 040-health-ratelimit
**Created:** 2026-05-15
**Architecture:** `@upstash/ratelimit` v2 over Fly-provisioned Upstash Redis (intra-region), two-layer (burst + quota), shallow `/api/health` + off-band `/api/health/deep`

---

## Overview

Replace the in-process `Map` rate limiter with the official `@upstash/ratelimit` library backed by Upstash Redis provisioned via Fly (`fly redis create --region iad` — one network hop from the app). Apply two layers per protected request: an IP-keyed token-bucket for abuse protection (always-on) plus the existing tier-specific sliding-window quota (anon 5/hr by IP, auth 50/day by user). Keep the Fly-polled `/api/health` deliberately shallow per Fly's official guidance, and add a separate off-band `/api/health/deep` route for ops visibility.

Selected over the alternatives because:

- `@upstash/ratelimit` v2.0.8 (released 2026-01-12) is the canonical library, already wraps Lua scripts internally, and shipped fixes for issues we'd otherwise inherit (e.g., v2.0.6 fixed `EVALSHA`-on-read-replicas silent-failure)
- Fly-provisioned Upstash gives sub-millisecond intra-region RTT vs ~80-150ms cross-network — categorically different from "Upstash from Vercel" or "Upstash from local dev"
- Two-layer defense protects against IP-rotation abuse (Layer 1) while enforcing per-user quotas (Layer 2)
- Shallow `/api/health` follows Fly's explicit guidance: deep checks belong in deploy gates or off-band probes, not in `[[http_service.checks]]` (a transient Upstash blip would otherwise take the machine out of rotation)

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/src/
├── lib/
│   ├── upstash.ts                  [NEW] lazy-singleton Redis client + test injection
│   ├── rate-limiters.ts            [NEW] Ratelimit instances (burst + quota tiers)
│   ├── get-client-ip.ts            [NEW] extracted from deleted rate-limit.ts
│   ├── rate-limit.ts               [DELETE] Map store + sliding-window logic
│   ├── rate-limit.test.ts          [DELETE] (5 IP tests migrate to get-client-ip.test.ts)
│   ├── get-client-ip.test.ts       [NEW] 5 preserved IP-parsing cases
│   ├── rate-limiters.test.ts       [NEW] new tests for two-layer behavior
│   ├── rate-limit-config.ts        [PATCH] add BURST_LIMIT constant
│   ├── api-auth.ts                 [PATCH] two-layer check, async signature already in place
│   ├── api-auth.test.ts            [PATCH] mocks updated for ratelimit library
│   └── local-mode.ts               [REUSE] load-bearing per ADR-0012 Q8
├── proxy.ts                        [REUSE] no edit — proxy matcher covers page loads too
└── app/api/
    ├── health/route.ts             [PATCH] add uptime + comment citing Fly guidance
    ├── health/deep/route.ts        [NEW] env + Upstash PING + 10s cache + 2s timeout
    ├── translate/route.ts          [NO CHANGE]
    └── suggest/route.ts            [NO CHANGE]
```

### Data Flow

**Rate-limit path (auth'd user POST /api/translate):**

```
Browser → /api/translate
       → route.ts (BYOK check, skip if true)
       → checkAuthAndRateLimit() in api-auth.ts
         → isLocalMode() ? return null (Upstash never touched)
         → await auth() (Clerk)
         → ip = getClientIp(request)
         → // Layer 1: burst protection (always-on, IP-keyed)
         → burst = await burstLimiter.limit(ip)
         → if !burst.success: return 429 "Too many requests from this IP"
         → // Layer 2: tier quota (existing semantics)
         → key = userId ? "user:"+userId : "ip:"+ip
         → tierLimiter = userId ? quotaLimiters.auth : quotaLimiters.anon
         → quota = await tierLimiter.limit(key)
         → if !quota.success: return 429 with existing tier message
         → return {userId, remaining, limit, resetAt}
       → response back to Browser
```

**Health-check paths:**

```
Fly poller (every 30s) → /api/health
                       → return 200 {status:"ok", uptime_seconds: N} — no I/O

Manual ops curl → /api/health/deep
              → check env-var presence (sync, in-memory)
              → if reachability cache fresh (<10s) use cached value
              → else Promise.race([getRedis().ping(), timeout(2000)])
                 → set cache
              → 200 if all_env_set && upstash_reachable, else 503
              → return JSON with full check breakdown
```

### Key Files

| File                                                   | Purpose                                                                      |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `packages/skrebe-web/src/lib/upstash.ts`               | Lazy `@upstash/redis` client; `getRedis()`, `setRedisForTests(fake)`         |
| `packages/skrebe-web/src/lib/rate-limiters.ts`         | `burstLimiter` (token-bucket) + `quotaLimiters.{anon,auth}` (sliding window) |
| `packages/skrebe-web/src/lib/get-client-ip.ts`         | Extracted from deleted `rate-limit.ts`; trusts `fly-client-ip` header        |
| `packages/skrebe-web/src/lib/api-auth.ts`              | Orchestrates isLocalMode → auth → burst limit → quota limit → 429 shaping    |
| `packages/skrebe-web/src/app/api/health/route.ts`      | Shallow `{status:"ok", uptime_seconds}`; cites Fly guidance in comment       |
| `packages/skrebe-web/src/app/api/health/deep/route.ts` | Off-band probe: env + Upstash PING, cached 10s, 2s timeout, 200/503          |
| `packages/skrebe-web/.env.example`                     | Add Upstash placeholders                                                     |
| `RELEASING.md`                                         | One-time `fly redis create --region iad` + `fly secrets set` note            |
| `docs/PROJECT-STATUS.md`                               | Move two Medium risks to Resolved                                            |
| `arkhe/roadmap/next-actions.md`                        | Move item #1 to Recently Closed                                              |
| `CHANGELOG.md`                                         | One `[Unreleased]` bullet under Skrebe                                       |

### Rate-limiter configuration (`lib/rate-limiters.ts`)

```ts
import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "./upstash";

// Layer 1: IP-keyed token bucket for abuse protection.
// Generous capacity — should only block bots/scripts hammering a single IP.
export const burstLimiter = new Ratelimit({
  redis: getRedis(),
  limiter: Ratelimit.tokenBucket(60, "1 h", 60), // 60 refill/hr, 60 capacity
  prefix: "rl:burst",
  analytics: false,
});

// Layer 2: tier-specific sliding-window quota (existing semantics).
export const quotaLimiters = {
  anon: new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(5, "1 h"),
    prefix: "rl:anon",
    analytics: false,
  }),
  auth: new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(50, "1 d"),
    prefix: "rl:auth",
    analytics: false,
  }),
};
```

### Why no proxy.ts changes

The `proxy.ts` (Next.js 16 middleware) matcher covers ALL non-static routes including page loads. Rate-limiting page loads is undesirable (users navigating the marketing site shouldn't tick a quota). Keeping the rate-limit logic in `api-auth.ts` cleanly scopes it to the two LLM endpoints that already call it. On a Fly Node process where all routes share one runtime, there's no "saved function invocation" benefit from doing this in middleware.

---

## Implementation Phases

### Wave 1: Foundation (no observable change)

- `pnpm add @upstash/ratelimit @upstash/redis` in `packages/skrebe-web`
- Create `lib/upstash.ts` (lazy singleton + test injection)
- Create `lib/get-client-ip.ts` (extract from `rate-limit.ts`)
- Create `lib/get-client-ip.test.ts` (preserve 5 IP-parsing cases from `rate-limit.test.ts`)
- Add `.env.example` entries
- Existing tests continue to pass (consumers still use old `rate-limit.ts`)

### Wave 2: Rate-limiter migration

- Create `lib/rate-limiters.ts` with `burstLimiter` + `quotaLimiters`
- Create `lib/rate-limiters.test.ts` (new test suite — two-layer behavior, blocked-by-burst vs blocked-by-quota, fake-Redis injection)
- Patch `lib/api-auth.ts`: replace single `rateLimit()` call with two-layer `burstLimiter` + `quotaLimiters.{anon,auth}` checks
- Patch `lib/api-auth.test.ts`: update mocks (no more `rateLimit` function; mock `burstLimiter.limit` / `quotaLimiters.{x}.limit` returning `{success, limit, remaining, reset}`)
- Delete `lib/rate-limit.ts` and `lib/rate-limit.test.ts`
- `pnpm test:web` green; all 9 `api-auth.test.ts` cases preserved (incl. ADR-0012 Q8 defense-in-depth case)

### Wave 3: Health endpoint changes

- Patch `app/api/health/route.ts`: keep shallow, add `uptime_seconds`, add inline comment citing Fly guidance + research artifact path
- Add `app/api/health/health.test.ts`: shallow-200 test, uptime increments
- Create `app/api/health/deep/route.ts`: env-checks + Upstash PING (Promise.race with 2s timeout) + 10s in-memory cache
- Add `app/api/health/deep/deep.test.ts`: 200 case (all OK), 503 case per missing env, 503 case per Upstash unreachable, cache-hit-within-10s case
- Manual local verification with real Upstash + Clerk + Gemini env vars

### Wave 4: Docs + closure

- Draft `docs/adr/0015-upstash-redis-rate-limiting.md` — new-service decision, alternatives, trade-offs (Accepted status on merge)
- `.env.example` Upstash entries
- `RELEASING.md` Upstash provisioning note (`fly redis create --region iad` + verify `fly secrets list`)
- `docs/PROJECT-STATUS.md` risk register: move two rows from Open Medium to Resolved (with deploy date)
- `arkhe/roadmap/next-actions.md`: move item #1 to "Recently Closed (cleared 2026-MM-DD)" with closure summary
- `CHANGELOG.md` `[Unreleased]` bullet
- Cross-link from `plan.md` (this file) to `docs/30-research/fly-redis-rate-limit-2026.md` and `docs/adr/0015-...`

### Wave 5: Production verification

- `fly redis create --region iad` (one-off; verify secrets auto-set via `fly secrets list`)
- `fly deploy`
- Probe `/api/health` from outside (expect 200, no Upstash dep)
- Probe `/api/health/deep` from outside (expect 200, full check breakdown)
- Force cold-start cycle (`fly scale count 0; fly scale count 1`) and verify rate-limit persistence: hit `/api/translate` 5x anon, restart, 6th still 429s
- Watch `fly logs` for any Upstash latency spikes during normal traffic

---

## Dependencies & Risks

### Dependencies

- `@upstash/ratelimit` v2.x (npm) — actively maintained, last release 2026-01-12
- `@upstash/redis` (npm) — HTTP-based, ESM, no native bindings
- One Upstash Redis instance provisioned via `fly redis create --region iad`
- No changes to existing deps (`@clerk/nextjs`, `ai` SDK, Dexie)

### Risks

| Risk                                              | Mitigation                                                                                                                                                                                                                                               |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Upstash command quota exhaustion (free 10k/day)   | Each protected request makes 2 Upstash calls; at current traffic (~50-500 protected req/day) we use ~100-1000 commands/day. `/api/health` does ZERO Upstash calls; `/api/health/deep` caches 10s. Total stays under 2k/day.                              |
| Burst-bucket false positives on legit users       | Bucket is generous (60/hr per IP). Legit users hitting both LLM endpoints heavily would hit the 5/hr or 50/day quota layer first. If a real user trips burst, raise the constant.                                                                        |
| Library upgrade churn                             | Pin `@upstash/ratelimit` to a known good version (^2.0.8) in `package.json`. Renovate/Dependabot can manage patches.                                                                                                                                     |
| Local dev breaks without Upstash                  | `isLocalMode()` short-circuits before any Upstash construction. `pnpm dev:web` keeps working with no Upstash env vars.                                                                                                                                   |
| Forgetting `fly secrets set` before deploy        | `fly redis create` sets the secrets automatically. We verify via `fly secrets list` in the runbook. If somehow missed, `/api/health/deep` returns 503 (visible signal), and protected endpoints throw `MissingUpstashConfig` on first hit (clear error). |
| Region drift (Upstash provisioned in non-`iad`)   | `fly redis create --region iad` is in RELEASING.md. Add a brief "verify region" step.                                                                                                                                                                    |
| Deep-probe cache stale during real Upstash outage | 10s cache means an outage takes up to 10s to surface on `/api/health/deep`. Acceptable for an off-band probe (Fly checks are unaffected).                                                                                                                |

---

## Decision Rationale

**Selected Approach:** `@upstash/ratelimit` library + Fly-provisioned Upstash + two-layer (burst + quota) in `api-auth.ts` + shallow `/api/health` + off-band `/api/health/deep`

**Alternatives Considered:**

1. **Hand-rolled Lua over `@upstash/redis`** (the original plan) — Rejected per research: `@upstash/ratelimit` v2.x already wraps Lua internally and has fixed bugs (`EVALSHA` v2.0.6) that we'd otherwise inherit. The marginal test-contract preservation isn't worth re-implementing solved problems.
2. **`@upstash/ratelimit` single-layer (no burst)** — Rejected. Two-layer defense-in-depth is cheap (2 Upstash calls instead of 1), and protects against IP-rotation abuse that a single user-keyed quota wouldn't catch.
3. **Deep-probe in `/api/health` directly** (the original plan) — Rejected per research: Fly's explicit guidance is to keep `[[http_service.checks]]` shallow. A transient Upstash blip would otherwise repeatedly remove the machine from rotation.
4. **Wire `/api/health/deep` to `[[services.machine_checks]]`** — Deferred. User chose to keep deep-probe off-band only (not part of deploy gating). Easy to add later if deploy-failure incidents motivate it.
5. **Vercel KV** — Tied to Vercel; we're on Fly.
6. **Cloudflare Durable Objects** — Cross-network from Fly; eliminates the intra-region advantage.
7. **Accept + document the risk** — Defensible at current scale, but the risk has been carried 18 days and this implementation is ~1 day of work. Closing it is cheaper than re-deciding next month.
8. **Move rate-limit into `proxy.ts` middleware** — Rejected: proxy matcher covers page loads too; we'd accidentally rate-limit marketing-site navigation. Keeping it in `api-auth.ts` cleanly scopes to API.
9. **Live Clerk + Gemini probes in `/api/health/deep`** — Skipped for now. Env-var presence is the failure mode we actually care about (missing secrets). Live probes add cost (Gemini tokens) and bring in external network failures.

**Key Factors:**

- Active library maintenance (released ~4 months ago, 30 contributors)
- Fly's official health-check guidance is unambiguous
- Two-layer is the documented 2025-2026 pattern for LLM endpoints
- Intra-region Upstash on Fly is a categorical latency win
- Implementation is ~1 day; risk has been carried 18 days; closing it pays off the carried cost

---

## Research References

**Topic:** Fly.io Redis + rate-limit best practices (2025-2026)
**Cache:** `~/.claude/plugins/research/entries/fly-redis-rate-limit-2026` (Tier 1, 30-day TTL)
**Promoted:** `docs/30-research/fly-redis-rate-limit-2026.md` (Tier 2, version controlled)
**Key Findings:**

- `@upstash/ratelimit` v2.0.8 (2026-01-12) is the canonical library; ships sliding-window, fixed-window, token-bucket as first-class algorithms; fixed `EVALSHA`-on-replicas in v2.0.6 (July 2025)
- Fly's Upstash integration is formalized at `fly.io/docs/upstash/redis/`; `fly redis create --region iad` puts Redis one network hop from the app
- Fly health-check guidance: `[[http_service.checks]]` must stay shallow; deep checks belong in `[[services.machine_checks]]` (deploy gate) or off-band routes (ops visibility)
- Token-bucket recommended for burst-tolerant limits; sliding-window log for strict per-user daily caps
- Nothing in 2025-2026 landscape (Vercel KV, Cloudflare DO, Turso, D1, Neon) displaces Upstash + `@upstash/ratelimit` for Fly.io stacks

**Source:** core:deep-research skill (2026-05-15)
