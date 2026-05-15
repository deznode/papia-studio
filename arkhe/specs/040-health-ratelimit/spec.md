# Production Health + Rate Limiter Hardening Specification

**ID:** 040-health-ratelimit
**Created:** 2026-05-15
**Completed:** 2026-05-15
**Status:** Complete

---

## Overview

Migrate the Skrebe production rate limiter from a cold-start-fragile in-process `Map` to Upstash Redis (provisioned via `fly redis create --region iad`) using the official `@upstash/ratelimit` library, and add a dedicated `/api/health/deep` route for ops visibility while keeping the Fly-polled `/api/health` shallow per Fly's official guidance.

---

## Requirements

### FR-001: Rate limiter survives Fly.io cold starts

**Description:** Rate-limit counts MUST persist across machine restarts. With `min_machines_running = 0`, the limiter cannot rely on in-process memory.

**Acceptance Criteria:**

- [ ] In-process `Map` store in `rate-limit.ts` is deleted (file deleted; `getClientIp` extracted to a separate utility module)
- [ ] Rate-limit checks are made against Upstash Redis using `@upstash/ratelimit` v2.x
- [ ] Manual verification: hit `/api/translate` 5x as anonymous, force a Fly cold start (`fly scale count 0; fly scale count 1`), 6th request from same IP still 429s
- [ ] Public API of `checkAuthAndRateLimit()` and `withRateLimitHeaders()` in `api-auth.ts` is unchanged

### FR-002: Two-layer defense-in-depth rate limiting

**Description:** Apply both an IP-keyed token-bucket (abuse protection, always-on) and a tier-specific sliding-window (strict quota, existing semantics).

**Acceptance Criteria:**

- [ ] IP-keyed token-bucket (burst layer) is checked FIRST on every rate-limited request. Generous bucket (60 req/hr refill, 60 capacity) — only triggers on bot/abuse traffic
- [ ] Tier-specific sliding-window (quota layer) is checked SECOND: anon → 5 req/hr by IP, auth → 50 req/day by user ID
- [ ] Limits in `rate-limit-config.ts` (anon 5/hr, auth 50/day) MUST stay unchanged for the quota layer; the new burst-layer limit is a separate constant
- [ ] If EITHER layer returns blocked, return 429 with the SAME response body/header shape as today
- [ ] BYOK paths in `/api/translate` and `/api/suggest` continue to bypass both layers (unchanged)

### FR-003: Local-mode bypass and BYOK pattern preserved

**Description:** The 4-condition fail-closed gate in `local-mode.ts` and the BYOK rate-limit bypass at the route layer MUST continue to work unchanged.

**Acceptance Criteria:**

- [ ] `api-auth.test.ts:117` (returns null in local mode) still passes
- [ ] `api-auth.test.ts:129` (does NOT honor `PAPIA_LOCAL_MODE` when `FLY_APP_NAME` set) still passes
- [ ] `/api/translate` and `/api/suggest` BYOK paths still skip `checkAuthAndRateLimit` entirely
- [ ] `pnpm dev:web` (which sets `PAPIA_LOCAL_MODE=1`) requires NO Upstash env vars to start

### FR-004: `/api/health` stays shallow per Fly's guidance

**Description:** The Fly-polled health endpoint MUST NOT call Redis or any downstream service. Per Fly docs and the research artifact, a transient Upstash blip from a deep-probe health check would take the machine out of rotation and cause flapping.

**Acceptance Criteria:**

- [ ] `/api/health` returns 200 + `{status: "ok", uptime_seconds: <number>}` unconditionally as long as the Node process can respond
- [ ] `/api/health` makes ZERO downstream calls (no Clerk, no Gemini, no Upstash, no DB)
- [ ] An inline comment in `app/api/health/route.ts` cites the Fly docs guidance and the research artifact path
- [ ] `fly.toml`'s `[[http_service.checks]]` block remains unchanged (path, interval, timeout, grace_period)

### FR-005: `/api/health/deep` provides ops visibility (off-band)

**Description:** A separate route surfaces downstream-credential and Upstash-reachability state for manual ops and future external monitoring. NOT wired to Fly's auto-rotation.

**Acceptance Criteria:**

- [ ] GET `/api/health/deep` returns 200 only when all of: `CLERK_SECRET_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` are set AND `redis.ping()` succeeds within 2s
- [ ] Returns 503 if any env var is missing OR Upstash PING fails / times out
- [ ] Response body: `{ status, checks: {clerk_env, gemini_env, upstash_env, upstash_reachable, uptime_seconds}, version, timestamp }`
- [ ] Upstash reachability result is cached in-process for 10 seconds (test: second call within window does not invoke `redis.ping()`)
- [ ] Endpoint is NOT rate-limited (matches `/api/health` policy — both are infra introspection)
- [ ] `fly.toml` is NOT modified to reference this endpoint (decision per user 2026-05-15)

### FR-006: Documentation and risk-register closure

**Description:** Project documentation reflects the new dependency and the carried risk-register entries are closed.

**Acceptance Criteria:**

- [ ] `.env.example` includes `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` placeholders
- [ ] `RELEASING.md` mentions `fly redis create --region iad` + `fly secrets set` as one-time pre-deploy steps
- [ ] `docs/PROJECT-STATUS.md` Risk Register: both Medium rows ("/api/health is a static no-op" and "Rate limiter is in-process Map only") move to Resolved with the deploy date
- [ ] `arkhe/roadmap/next-actions.md` item #1 moves from Active to Recently Closed with closure summary
- [ ] Root `CHANGELOG.md` has one bullet under `[Unreleased]` describing the change
- [ ] Research artifact `docs/30-research/fly-redis-rate-limit-2026.md` is referenced from `plan.md` "Research References"

---

## Constraints

### Performance

- Each rate-limited request makes 2 Upstash calls (burst-bucket + quota-window). At free-tier 10k commands/day, this caps protected traffic at ~5k/day — far above our current ~50-500/day estimate
- `/api/health/deep` p99 < 2.5s under normal conditions (2s Upstash timeout + slack)
- Upstash provisioned in `iad` (same region as Fly app) for ~1ms intra-region RTT
- `/api/health` is always synchronous and < 5ms (no I/O)

### Security

- Upstash credentials MUST be set via `fly secrets set` (never committed)
- `/api/health/deep` MUST NOT echo env-var VALUES, only their presence (`true`/`false`)
- Both `/api/health` and `/api/health/deep` MUST NOT be rate-limited
- Local-mode fail-closed gate MUST remain load-bearing per ADR-0012 Q8
- Upstash REST URL/token in `.env.local` MUST NOT be committed; `.env.example` shows placeholders only

### Compatibility

- Public API of `checkAuthAndRateLimit()` and `withRateLimitHeaders()` MUST stay unchanged
- 429 response body shape (`"Daily limit reached..."` / `"Demo limit reached..."`) MUST stay byte-identical for the quota layer; burst-layer 429 may use a distinct message (`"Too many requests from this IP"`) — that's a NEW response, not a regression
- `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After` headers MUST be present on all 429 responses
- BYOK opt-out behavior at `/api/translate` and `/api/suggest` MUST be preserved

### Dependencies

- New runtime deps: `@upstash/ratelimit` (v2.x), `@upstash/redis` (latest)
- External infrastructure: one Upstash Redis instance, provisioned via `fly redis create --region iad`
- Fly secrets: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (set by `fly redis create` automatically, but verify)
