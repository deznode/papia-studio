---
title: "Fly.io Redis + Rate-Limit Best Practices (2025-2026)"
version: "1.0.0"
status: Published
created: 2026-05-15
last_updated: 2026-05-15
slug: fly-redis-rate-limit-2026
aliases: ["fly-upstash-2026", "nextjs-rate-limit-2026"]
tags: ["fly.io", "upstash", "redis", "rate-limit", "nextjs", "health-checks"]
promoted_at: 2026-05-15T15:17:00.570142Z
last_refreshed: 2026-05-15T15:16:54.164781+00:00
sources: []
---

<!-- AUTO-GENERATED: Start -->

# Fly.io Redis + Rate-Limit Best Practices (2025-2026)

**Research date:** 2026-05-15
**Context:** Next.js 16 on Fly.io with `min_machines_running = 0`, planning to add Redis-backed rate-limit. Should we hand-roll a sliding-window Lua script over `@upstash/redis`, or use `@upstash/ratelimit`? Anything new in the landscape?

---

## Top 3 Actionable Findings

**1. Stop considering hand-rolled Lua — `@upstash/ratelimit` v2.0.8 is actively maintained and ships sliding-window, fixed-window, and token-bucket as first-class algorithms.** The library already wraps Lua scripts internally (it switched from `EVALSHA` to `EVAL` in v2.0.6, July 2025, specifically to fix read-replica safety). Rolling your own Lua script today means duplicating tested-and-fixed logic for zero benefit. The library is at 2K GitHub stars, 30 contributors, latest release 2026-01-12.

**2. For LLM-style endpoints with daily quotas (50 req/day) plus burst-prone anon traffic (5 req/hr), use two algorithms layered:** token-bucket in middleware for burst protection, sliding-window log at the route level for the strict daily quota. 2025-2026 consensus: token-bucket is the right default for LLM endpoints (allows natural human bursts), but strict per-user daily caps are better served by sliding-window because it prevents boundary doubling (50 reqs at 23:59 + 50 reqs at 00:01 = 100 in 2 minutes under fixed-window).

**3. Fly's Upstash integration means your Redis lives at one network hop from your app — not across the internet.** Fly docs: "Traffic is automatically routed to the nearest replica... one network hop away at most." For an `iad` app, provision the Upstash primary in `iad` too via `fly redis create --region iad`. You will NOT have the 80-150ms external-Redis overhead that drives people toward Cloudflare Durable Objects.

---

## Fly.io Redis/KV Options

**Upstash is the only managed KV option on Fly, and it's been formalized, not deprecated.** The docs URL `fly.io/docs/reference/redis/` 301-redirects to `fly.io/docs/upstash/redis/` — treating it as a named integration rather than a generic Redis guide. There is no native Fly KV product. `fly redis create` provisions an Upstash instance inside your Fly org with a private IPv6 address.

Adjacent: Fly Postgres is being superseded by **Fly MPG** (Managed Postgres), announced January 2025 and live at `fly.io/docs/mpg`. Available in `iad`. Irrelevant for rate limiting.

Sources: `fly.io/docs/upstash/redis/`, `fly.io/docs/database-storage-guides/`, `fly.io/docs/mpg`

## `@upstash/ratelimit` Library State

- Current version: **2.0.8**, released **2026-01-12**
- Repo: `github.com/upstash/ratelimit-js`, 2K stars, 63 total releases, last push 2026-03
- GA stage, Upstash Professional Support
- Algorithms:
  - `Ratelimit.slidingWindow(n, "window")` — sliding window log
  - `Ratelimit.fixedWindow(n, "window")` — fixed window
  - `Ratelimit.tokenBucket(refillRate, interval, maxTokens)` — token bucket
  - `Ratelimit.cachedFixedWindow` — in-memory cache layer on top of fixed window
- Notable 2025 fix: v2.0.6 (July 2025) switched from `EVALSHA`/`SCRIPTLOAD` to plain `EVAL` because `EVALSHA` failed silently on read replicas that hadn't loaded the script

**Verdict:** Rolling your own Lua today reinvents the wheel and inherits solved problems.

Sources: npmjs.com/package/@upstash/ratelimit, github.com/upstash/ratelimit-js/releases

## Vercel KV / Cloudflare KV / Durable Objects

For Fly `iad`:

- **Vercel KV** is Upstash under the hood with Vercel's pricing wrapper. Irrelevant when on Fly.
- **Cloudflare Durable Objects** sub-5ms inside CF, but cross-network from Fly. Plumbing complexity not worth it at sub-10k req/day.
- **Cloudflare Workers Rate Limiting API** built-in for CF Workers workloads; irrelevant for Next.js on Fly.
- **Pricing at sub-10k req/day:** Upstash free tier covers 10k commands/day. At 50 req/day per user, free tier covers a long runway.

**No credible alternative has displaced Upstash + `@upstash/ratelimit` for the Fly.io use case in 2025-2026.**

Sources: developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit

## Next.js App Router Rate-Limiting Patterns

Canonical 2025-2026 pattern is **middleware-first, route-handler-second**:

1. `middleware.ts`: global IP-keyed rate limit, edge-compatible, blocks before function invocation (saves serverless costs). `@upstash/ratelimit` + `@upstash/redis` works in both Edge Runtime and Node runtime (Next.js 15.5 stabilized Node runtime for middleware).
2. Route handlers: user-ID-keyed limits for authenticated endpoints where you have session context.

**Gotcha:** Do not use module-scoped in-memory state for rate limiting in Next.js middleware on Fly with `min_machines_running = 0`. Every 2025-2026 source flags this explicitly.

Sources: vercel.com/kb/guide/add-rate-limiting-vercel (2026-02), nextjslaunchpad.com/article/nextjs-rate-limiting (2026-03), Next.js docs v15.5 changelog

## Algorithm Choice — 2025-2026 Consensus

| Limit type                                      | Recommended algorithm          | Why                                                                   |
| ----------------------------------------------- | ------------------------------ | --------------------------------------------------------------------- |
| Anon 5 req/hr (IP-keyed, abuse prevention)      | Token bucket OR sliding window | Both work; token bucket allows natural burst behavior                 |
| Auth 50 req/day (user-keyed, quota enforcement) | **Sliding window log**         | Prevents window-boundary doubling; daily windows have low memory cost |

Fixed-window is **dangerous** for per-day quota limits (boundary doubling). At a 50 req/day cap, sliding window log per user stores at most 50 timestamps — negligible memory.

Sources: backendbytes.com/articles/rate-limiter-algorithms (2026-02), markaicode.com/llm-rate-limiting (2026-03)

## Fly.io Health Check Best Practices

Fly does not use Kubernetes liveness/readiness terminology. Practical mapping:

- **`[[http_service.checks]]`** = readiness-equivalent. Runs continuously at the proxy level; if it fails, the machine is removed from rotation. Affects live traffic routing. Keep this endpoint **shallow** — verify the process is alive and can respond to HTTP. Do NOT call Redis or any downstream from here, because a transient Redis blip would take your machine out of rotation.
- **`[[services.machine_checks]]`** = deployment health gate. Runs only during `rolling`/`canary` deploys; CAN verify downstream connectivity. Fail here → deployment rolls back.

Fly troubleshooting docs explicit recommendation: "Use a dedicated `/healthz` endpoint that **always** returns 200." The word "always" is load-bearing — no external dependencies.

For `min_machines_running = 0` (scale-to-zero), add a `grace_period` so newly woken machines have time to initialize:

```toml
[[http_service.checks]]
  grace_period = "10s"
  interval = "30s"
  method = "GET"
  timeout = "5s"
  path = "/healthz"
```

Sources: fly.io/docs/reference/health-checks/, fly.io/docs/getting-started/troubleshooting/, community.fly.io/t/clarifying-the-types-of-health-checks/20379

## Alternatives Considered (and Rejected)

- **Turso/libSQL** — No atomic Lua-style primitives; lose atomicity guarantees Redis `EVAL` gives.
- **Cloudflare D1** — Same atomicity problem; CF-stack only.
- **Neon serverless Postgres** — `SELECT ... FOR UPDATE` ~5-10ms vs ~1ms for Redis. Adds complexity for no gain.
- **`@vercel/firewall` + Vercel WAF** — Vercel-only product; not applicable on Fly.

**Bottom line:** Nothing in the 2025-2026 landscape changes the calculus on Fly. Upstash Redis + `@upstash/ratelimit` is the correct, current, actively maintained answer.

---

## Recommended Implementation Path (for the spec being planned)

1. `fly redis create --region iad` — provision Upstash Redis in the app's region
2. `pnpm add @upstash/ratelimit @upstash/redis` (in `packages/skrebe-web`)
3. In `middleware.ts`: IP-keyed token bucket for anon (5 req/hr), using `Ratelimit.tokenBucket`
4. In route handler (after Clerk auth resolves user ID): user-keyed `Ratelimit.slidingWindow` for daily quota (50 req/day)
5. `/api/health` returns 200 immediately, no Redis call (Fly readiness probe)
6. Optional: separate `/api/health/deep` or `[[services.machine_checks]]` for deploy-time downstream verification
7. Existing JS `Map`-based logic in `rate-limit.ts` can be deleted — return contract maps cleanly onto `@upstash/ratelimit`'s `{ success, limit, remaining, reset }`

## Sources

- fly.io/docs/upstash/redis/
- fly.io/docs/reference/health-checks/
- fly.io/docs/getting-started/troubleshooting/
- fly.io/docs/mpg
- community.fly.io/t/clarifying-the-types-of-health-checks/20379
- github.com/upstash/ratelimit-js/releases
- npmjs.com/package/@upstash/ratelimit
- vercel.com/kb/guide/add-rate-limiting-vercel (2026-02)
- nextjslaunchpad.com/article/nextjs-rate-limiting (2026-03)
- backendbytes.com/articles/rate-limiter-algorithms (2026-02)
- markaicode.com/llm-rate-limiting (2026-03)
- developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit

<!-- AUTO-GENERATED: End -->

<!-- TEAM-NOTES: Start -->

## Team Context

_Add project-specific notes, implementation references, and team knowledge here._

<!-- TEAM-NOTES: End -->
