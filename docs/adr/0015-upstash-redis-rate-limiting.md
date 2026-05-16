# ADR-0015: Upstash Redis Rate Limiting via `@upstash/ratelimit`

**Date:** 2026-05-15
**Status:** Accepted
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/040-health-ratelimit/](../../arkhe/specs/040-health-ratelimit/)
**Related ADRs:** ADR-0009 (Shared IPv4 on Fly.io), ADR-0012 (IDE-First Platform Architecture — Q8 local-mode bypass)
**Related research:** [`docs/30-research/fly-redis-rate-limit-2026.md`](../30-research/fly-redis-rate-limit-2026.md)

## Context

The Skrebe production stack on Fly.io ran a rate limiter that was a module-scoped `Map<string, RateLimitEntry>` in `packages/skrebe-web/src/lib/rate-limit.ts`. Two Medium-severity risks had been on the PROJECT-STATUS risk register since at least 2026-04-27:

1. **Rate limiter wiped on every cold start.** Fly's `min_machines_running = 0` means the Node process exits when there's no traffic; the next request boots a fresh process with an empty `Map`. The advertised 50 req/day cap for authenticated users (`auth` tier) and 5 req/hr cap for anonymous users (`anon` tier) was therefore not actually enforced across machine restarts — an attacker hitting the demo could trigger a cold start cycle to reset their counter on demand.

2. **`/api/health` is a static no-op.** The endpoint returned `{status: "ok"}` regardless of downstream state. Fly's `[[http_service.checks]]` polled this every 30s, so the machine stayed in rotation even when Clerk auth, Gemini, or any future stateful dep was broken.

The risks compounded each other: even if a deeper health check existed, the rate limiter's cold-start gap would cause the deeper check to see fresh state and report healthy on every boot.

Spec [040-health-ratelimit](../../arkhe/specs/040-health-ratelimit/spec.md) addresses both. Research at [`docs/30-research/fly-redis-rate-limit-2026.md`](../30-research/fly-redis-rate-limit-2026.md) (commissioned 2026-05-15 via the `core:deep-research` skill) surveyed the 2025-2026 landscape and confirmed `@upstash/ratelimit` v2 over Fly-provisioned Upstash Redis as the standard answer.

## Decision

Migrate the Skrebe rate limiter to `@upstash/ratelimit` v2.x backed by Upstash Redis provisioned via `fly redis create --region iad`. Apply **two layers** per protected request:

1. **Layer 1 — Burst (IP-keyed token-bucket).** `Ratelimit.tokenBucket(60, "1 h", 60)` keyed by client IP, prefix `rl:burst`. Always-on abuse protection.
2. **Layer 2 — Quota (tier-specific sliding-window).** `Ratelimit.slidingWindow(5, "1 h")` for anon (keyed by IP, prefix `rl:anon`); `Ratelimit.slidingWindow(50, "1 d")` for auth (keyed by Clerk user ID, prefix `rl:auth`). Existing tier semantics preserved verbatim.

Layer 1 short-circuits before Layer 2. Either layer blocking returns 429 with `X-RateLimit-*` + `Retry-After` headers. `analytics: false` everywhere — we do not pay for Upstash analytics.

Split the health endpoint into two routes per Fly's official health-check guidance:

- **`/api/health` stays shallow.** Polled by `fly.toml`'s `[[http_service.checks]]`. Returns `{status: "ok", uptime_seconds: N}` with zero downstream calls. A transient Upstash blip MUST NOT take the machine out of rotation.
- **`/api/health/deep` is off-band.** Returns env-var presence (Clerk, Gemini, Upstash) + Upstash PING reachability (2s timeout, 10s in-memory cache). 200 when fully healthy, 503 with full check breakdown otherwise. NOT wired to `fly.toml` per user decision 2026-05-15.

Implementation lives at `packages/skrebe-web/src/lib/{upstash.ts, rate-limiters.ts, get-client-ip.ts}` and `packages/skrebe-web/src/app/api/health/{route.ts, deep/route.ts}`. Old `lib/rate-limit.ts` deleted.

## Alternatives Considered

1. **Hand-rolled Lua over `@upstash/redis`.** The original spec drafted this. Rejected per research: `@upstash/ratelimit` v2.x already wraps Lua scripts internally and shipped fixes for issues we'd otherwise inherit (notably v2.0.6 fixed an `EVALSHA`-on-read-replicas silent-failure regression in July 2025). The marginal contract-preservation argument isn't worth re-implementing solved problems.

2. **`@upstash/ratelimit` single-layer (no burst).** Rejected. Two-layer defense is cheap (2 Upstash calls per protected request instead of 1, well under free-tier 10k commands/day at our traffic). Single-layer would catch per-user quota abuse but leak IP-rotation abuse — a class that becomes easier when free LLM endpoints are involved.

3. **Deep probe wired into `/api/health` directly.** Rejected per Fly's explicit guidance. `[[http_service.checks]]` must stay shallow; deep checks belong in `[[services.machine_checks]]` (deploy gate) or off-band routes (ops visibility). A transient Upstash blip in a deep-probed `/api/health` would repeatedly remove the machine from rotation, creating self-inflicted brownouts.

4. **Wire `/api/health/deep` to `[[services.machine_checks]]`.** Deferred. User chose to keep deep-probe off-band only and not part of deploy gating. Easy to add later if deploy-failure incidents motivate it.

5. **Vercel KV.** Tied to Vercel; we're on Fly.

6. **Cloudflare Durable Objects.** Cross-network from Fly; eliminates the intra-region latency advantage. Adds a second cloud account / billing surface.

7. **Move rate-limit into `proxy.ts` middleware.** Rejected: the Next.js 16 middleware matcher covers page loads too — we'd accidentally rate-limit marketing-site navigation. Keeping it in `api-auth.ts` cleanly scopes to the two LLM endpoints that already call it.

8. **Accept + document the risk.** Defensible at current scale (~50-500 protected req/day), but the risk has been carried 18 days and the implementation is ~1 day of work. Closing it is cheaper than re-deciding next month.

9. **Live Clerk + Gemini probes in `/api/health/deep`.** Skipped for v1. Env-var presence is the failure mode we actually care about (missing secrets). Live probes add token cost (Gemini) and bring in external network failures that would mask Upstash issues.

## Consequences

### Positive

- **Rate-limit state survives cold starts.** The advertised 50 req/day / 5 req/hr caps are now actually enforced. Verified live in production via Wave 5 cold-start cycle (T-25).
- **Defense-in-depth.** Burst layer protects against IP-rotation abuse; quota layer enforces per-tier fairness. Library code (`@upstash/ratelimit`) is more battle-tested than a hand-rolled Lua script would be.
- **Fly-recommended posture.** Shallow `/api/health` + off-band `/api/health/deep` matches the explicit pattern in Fly's docs. Future stateful deps (DB, queues) can light up additional booleans in the deep check without touching the rotation-affecting shallow check.
- **Intra-region latency.** Upstash provisioned in `iad` is one network hop from the app — sub-millisecond RTT for the two `EVALSHA` calls per protected request. Cross-region would have been 80-150ms and unusable for the burst layer.
- **Free-tier headroom.** At ~50-500 protected req/day, we use ~100-1000 Upstash commands/day. Free tier is 10k/day. Headroom is ~10-100×.

### Negative

- **New runtime dependency.** `@upstash/ratelimit` and `@upstash/redis` are now production-critical. Pinned `@upstash/ratelimit` to `^2.0.8`. Renovate/Dependabot can manage patches.
- **External infrastructure dependency.** Upstash Redis going down means the rate limiter is unreachable. Both limiters are constructed with `timeout: 1000` (ms), so in that scenario:
  - `.limit()` fails open after 1s and returns `{ success: true }` — protected endpoints stay reachable. Burst + quota tiers are abuse defense, not billing; bounded availability beats strict enforcement during an Upstash outage. Worst case under sustained outage: 1s of added latency per protected request plus a temporarily uncapped quota window.
  - `/api/health` keeps returning 200 (correct — local Node process is fine).
  - `/api/health/deep` returns 503 with `upstash_reachable: false` (the off-band signal makes the incident visible to ops without taking the machine out of rotation).
- **On-prem path closed.** If we ever need to move the rate limiter entirely off cloud infrastructure, we'd need to either swap to a different Redis or hand-roll again. Not a near-term concern.
- **Burst-layer false positives possible.** Bucket is generous (60/hr per IP, 60 capacity). Real users hitting both `/api/translate` and `/api/suggest` heavily would hit the tighter 5/hr or 50/day quota layer first. If a real user trips burst, raise the constant in `rate-limit-config.ts`.

### Neutral

- **Two distinct 429 messages.** Burst-layer 429: `"Too many requests from this IP. Please retry in {N} seconds."`. Quota-layer 429: existing `"Demo limit reached..."` / `"Daily limit reached..."`. Clients receive `Retry-After` + `X-RateLimit-*` headers on both — the body differs to make the layer source diagnosable from the user-visible error.
- **`fly.toml` unchanged.** `[[http_service.checks]]` block kept as-is. Adding `/api/health/deep` to `[[services.machine_checks]]` (deploy-gate semantics) is deferred — easy to add later.
- **Free Upstash for local dev.** Developers can provision a free Upstash via the web console for `.env.local` if they want to exercise the production code path. `pnpm dev:web` sets `PAPIA_LOCAL_MODE=1` which short-circuits before any Upstash construction, so Upstash env vars are NOT required for local dev. ADR-0012 Q8 (`PAPIA_LOCAL_MODE` defense-in-depth) is preserved verbatim.
