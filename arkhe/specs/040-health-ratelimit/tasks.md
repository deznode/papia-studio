# Production Health + Rate Limiter Hardening Tasks

**Spec:** 040-health-ratelimit
**Total Tasks:** 22 (17 implementation + 5 production verification post-merge)
**Estimated Effort:** ~7.5h development + ~1h production verification

---

## Wave 1 — Foundations (Parallel — No Dependencies)

### T-01: Install `@upstash/ratelimit` + `@upstash/redis`

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/package.json`, `pnpm-lock.yaml`

#### Description

Add the two new runtime deps to `packages/skrebe-web`. Pin `@upstash/ratelimit` to `^2.0.8` (verified via research as the GA release). Let `@upstash/redis` float on its latest compatible major.

#### Acceptance Criteria

- [ ] `pnpm -C packages/skrebe-web add @upstash/ratelimit @upstash/redis` succeeds
- [ ] `package.json` shows both deps under `dependencies` (not `devDependencies`)
- [ ] `pnpm-lock.yaml` updated and committed
- [ ] `pnpm build:web` passes

#### Technical Notes

Workspace install: run from repo root with `-C packages/skrebe-web` flag. Avoid `npm install` — project uses pnpm exclusively.

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && pnpm -C packages/skrebe-web list @upstash/ratelimit @upstash/redis
```

**Expected:** Both packages listed with concrete versions; `@upstash/ratelimit` is `2.x` matching `^2.0.8`.

---

### T-02: Create `lib/upstash.ts` lazy singleton client

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-01
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/upstash.ts` (new)

#### Description

Export `getRedis()` returning a lazily-constructed `@upstash/redis` client. Reads `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` at first call; throws `MissingUpstashConfig` if either is unset. Export `setRedisForTests(fake)` gated on `process.env.NODE_ENV === "test"`.

#### Acceptance Criteria

- [ ] `getRedis()` returns the same instance across calls
- [ ] First call without env vars throws an explicit `MissingUpstashConfig` error naming both required vars
- [ ] `setRedisForTests(fake)` works in test env; throws in non-test env
- [ ] File is < 50 lines

#### Technical Notes

Pattern: module-scoped `let client: Redis | undefined`. Export a typed interface (`RedisClient`) covering only the methods used (script execution + `ping`) so test fakes can implement a minimal surface. **Do NOT** import this from `proxy.ts` — Upstash construction must NOT happen on page-load paths.

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio/packages/skrebe-web && pnpm tsc --noEmit
```

**Expected:** Zero TypeScript errors; new file compiles cleanly.

---

### T-03: Extract `getClientIp` to `lib/get-client-ip.ts`

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/get-client-ip.ts` (new), `packages/skrebe-web/src/lib/rate-limit.ts` (read-only here)

#### Description

Copy `getClientIp` and `isPrivateIp` from `rate-limit.ts:96-132` into a new dedicated file. Do NOT delete `rate-limit.ts` yet (Wave 2). Update no callers in this task — just create the new file.

#### Acceptance Criteria

- [ ] `lib/get-client-ip.ts` exports `getClientIp(request: NextRequest): string`
- [ ] Implementation is byte-identical to `rate-limit.ts:96-132`
- [ ] `isPrivateIp` stays private (not exported)
- [ ] No callers updated in this task

#### Technical Notes

Direct copy from `rate-limit.ts`. Keep behavior 1:1 so the IP-parsing tests pass without modification when they migrate in T-04.

#### Verification

```bash
diff <(sed -n '96,132p' /Users/jcosta/Projects/papia-studio/packages/skrebe-web/src/lib/rate-limit.ts) <(cat /Users/jcosta/Projects/papia-studio/packages/skrebe-web/src/lib/get-client-ip.ts | grep -v '^import' | grep -v '^export function getClientIp')
```

**Expected:** Logic body identical (ignoring imports and export keyword).

---

### T-04: Migrate IP-parsing tests to `get-client-ip.test.ts`

**Type**: test
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/get-client-ip.test.ts` (new)

#### Description

Move the 5 IP-parsing cases from `rate-limit.test.ts:104-181` (fly-client-ip preferred, x-forwarded-for fallback, private-IP filtering) into a new dedicated test file. Update imports to `./get-client-ip`. Keep cases byte-identical otherwise.

#### Acceptance Criteria

- [ ] All 5 cases preserved verbatim (only imports changed)
- [ ] `pnpm -C packages/skrebe-web test get-client-ip` passes
- [ ] No flakiness — runs 10x in a loop without failure

#### Technical Notes

Cases to migrate (line ranges in source `rate-limit.test.ts`):

- 104: returns fly-client-ip when present
- 109: trims whitespace
- 114: prefers fly-client-ip over x-forwarded-for
- 122: returns rightmost non-private IP from x-forwarded-for
- 129-181: private IP filtering (10.x, 192.168.x, 172.16-31.x, ::1, 127.x)

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && pnpm -C packages/skrebe-web vitest run src/lib/get-client-ip.test.ts
```

**Expected:** 5 tests pass; exit code 0.

---

### T-05: Add Upstash entries to `.env.example`

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/.env.example`

#### Description

Append two new placeholder entries:

```
# Upstash Redis (provisioned via `fly redis create --region iad`)
UPSTASH_REDIS_REST_URL=https://your-instance.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-token-here
```

#### Acceptance Criteria

- [ ] Both env vars listed with valid-shape placeholders (NOT real values)
- [ ] Section header comment added pointing to `fly redis create --region iad`
- [ ] File stays under ~40 lines

#### Technical Notes

Placeholders must not look like real tokens (Upstash tokens are JWT-ish). Use obvious `your-token-here` style.

#### Verification

```bash
grep -E "UPSTASH_REDIS_REST_(URL|TOKEN)" /Users/jcosta/Projects/papia-studio/packages/skrebe-web/.env.example | wc -l
```

**Expected:** `2`

---

## Wave 2 — Rate-Limiter Migration (Depends on Wave 1)

### T-06: Create `lib/rate-limiters.ts` with burst + quota instances

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-01, T-02
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/rate-limiters.ts` (new), `packages/skrebe-web/src/lib/rate-limit-config.ts` (patch)

#### Description

Instantiate two `Ratelimit` instances per the plan: `burstLimiter` (IP-keyed token-bucket, 60/hr refill + capacity) and `quotaLimiters.{anon,auth}` (sliding-window). Add a `BURST_LIMIT` constant to `rate-limit-config.ts` for the burst threshold.

#### Acceptance Criteria

- [ ] `burstLimiter` uses `Ratelimit.tokenBucket(60, "1 h", 60)` with prefix `rl:burst`
- [ ] `quotaLimiters.anon` uses `Ratelimit.slidingWindow(5, "1 h")` with prefix `rl:anon`
- [ ] `quotaLimiters.auth` uses `Ratelimit.slidingWindow(50, "1 d")` with prefix `rl:auth`
- [ ] All three use the same `getRedis()` singleton
- [ ] `analytics: false` set on all three (we don't pay for Upstash analytics)
- [ ] Instances are lazily constructed so importing the module doesn't trigger Redis construction at module load

#### Technical Notes

Lazy pattern: wrap each in a getter function (`getBurstLimiter()`, `getQuotaLimiter(tier)`) or use a small `lazy()` helper. This prevents test files that import this module from triggering Upstash env-var reads.

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio/packages/skrebe-web && pnpm tsc --noEmit && grep -E "Ratelimit\.(tokenBucket|slidingWindow)" src/lib/rate-limiters.ts | wc -l
```

**Expected:** TypeScript clean; 3 algorithm calls (1 tokenBucket + 2 slidingWindow).

---

### T-07: Test `rate-limiters.ts` with fake Redis

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-06
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/rate-limiters.test.ts` (new)

#### Description

Write a new test suite that uses `setRedisForTests` to inject a fake Redis. Cover: (a) burst-bucket blocks after capacity, (b) quota sliding-window blocks at tier limit, (c) burst block returns success=false with sane `reset`, (d) quota block returns success=false with sane `reset`, (e) successive calls within capacity all succeed.

#### Acceptance Criteria

- [ ] At least 5 cases, all using `setRedisForTests`
- [ ] No real Upstash calls (verified by fake-client call recording)
- [ ] `pnpm -C packages/skrebe-web test rate-limiters` passes
- [ ] No flakiness over 10 runs

#### Technical Notes

The `@upstash/ratelimit` library executes a Lua script via the Redis client's script-execution method. Fake must implement that method to return a shape compatible with what the library expects (`[allowed, count, reset_ts]` or similar — read `@upstash/ratelimit` source if unclear).

Alternative: use the library's `MultiRegionRatelimit` test helpers if they expose a mock backend (verify in node_modules).

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && pnpm -C packages/skrebe-web vitest run src/lib/rate-limiters.test.ts
```

**Expected:** All cases pass; no `Error: UPSTASH_REDIS_REST_URL` errors in output.

---

### T-08: Refactor `api-auth.ts` to two-layer

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-06
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/api-auth.ts`

#### Description

Replace the single `rateLimit(key, limit, windowMs)` call at `api-auth.ts:26` with two sequential `@upstash/ratelimit` checks: burstLimiter first (IP-keyed), then quotaLimiter for the appropriate tier. Preserve the existing 429 message shapes for the quota layer. Burst-layer 429 uses message `"Too many requests from this IP. Please retry in {N} seconds."`. Keep `withRateLimitHeaders` unchanged.

#### Acceptance Criteria

- [ ] `isLocalMode()` check stays as the first short-circuit
- [ ] Tier selection logic (`userId ? auth : anon`) stays identical
- [ ] 429 response headers (`Retry-After`, `X-RateLimit-*`) are present on both burst and quota 429s
- [ ] Public `checkAuthAndRateLimit` signature unchanged
- [ ] No more import of `rateLimit` or `getClientIp` from `lib/rate-limit` (they now come from `lib/get-client-ip` and `lib/rate-limiters`)

#### Technical Notes

The library's return shape is `{success, limit, remaining, reset}` where `reset` is a UNIX-ms timestamp (NOT seconds). Map to the existing `resetAt` (UNIX-ms) and `retryAfterSeconds` (`Math.ceil((reset - Date.now()) / 1000)`).

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && pnpm -C packages/skrebe-web tsc --noEmit && grep -E "from .@/lib/rate-limit\b" packages/skrebe-web/src/lib/api-auth.ts | wc -l
```

**Expected:** TypeScript clean; zero imports remaining from the old `rate-limit` module.

---

### T-09: Patch `api-auth.test.ts` to mock new limiters

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-08
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/api-auth.test.ts`

#### Description

Update the existing 9 cases to mock the new `@upstash/ratelimit` surface. Preserve the load-bearing test at line 129 (PAPIA_LOCAL_MODE NOT honored when FLY_APP_NAME set) — this protects ADR-0012 Q8.

#### Acceptance Criteria

- [ ] All 9 existing cases pass with the new mock shape
- [ ] The ADR-0012 Q8 defense-in-depth case (line 129) still verifies behavior
- [ ] BYOK bypass test still passes
- [ ] Add 1 new case: blocked-by-burst-bucket returns 429 with the IP-burst message (distinct from quota message)

#### Technical Notes

Mock `getRedis()` to return a fake whose script-execution method always returns "allowed" for non-blocked cases and "blocked" for blocked cases. Or stub `burstLimiter.limit` / `quotaLimiters.X.limit` directly at the module boundary (vitest `vi.mock`).

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && pnpm -C packages/skrebe-web vitest run src/lib/api-auth.test.ts
```

**Expected:** 10 cases pass (9 existing + 1 new).

---

### T-10: Delete `lib/rate-limit.ts` and `lib/rate-limit.test.ts`

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-04, T-08
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/rate-limit.ts` (delete), `packages/skrebe-web/src/lib/rate-limit.test.ts` (delete)

#### Description

Remove both files. The IP-parsing logic now lives in `lib/get-client-ip.ts` (T-03) with tests at `lib/get-client-ip.test.ts` (T-04). The sliding-window logic is replaced by `@upstash/ratelimit`. Do a final grep to confirm no stale imports.

#### Acceptance Criteria

- [ ] `rm packages/skrebe-web/src/lib/rate-limit.ts packages/skrebe-web/src/lib/rate-limit.test.ts` succeeds
- [ ] Repo-wide grep for `from "@/lib/rate-limit"` returns ZERO matches (excluding the deleted files themselves)
- [ ] `pnpm -C packages/skrebe-web test` passes (no orphaned imports)

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && grep -rE "from \"@/lib/rate-limit\"" packages/skrebe-web/src --include="*.ts" --include="*.tsx" 2>/dev/null | grep -v rate-limit-config | grep -v rate-limit-headers | wc -l
```

**Expected:** `0`

---

### T-11: Gate Wave 2 — `pnpm test:web` + `pnpm lint` green

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-07, T-08, T-09, T-10
**Wave**: 2
**Files**: (verification only)

#### Description

Run the full skrebe-web test suite and lint. Both must be green before Wave 3 starts.

#### Acceptance Criteria

- [ ] `pnpm test:web` exits 0
- [ ] `pnpm lint` exits 0 for skrebe-web

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && pnpm test:web && pnpm -C packages/skrebe-web lint
```

**Expected:** Both commands exit 0.

---

## Wave 3 — Health Endpoint Changes (Parallel with Wave 2 final tasks)

### T-12: Patch `/api/health` — shallow + uptime + Fly-guidance comment

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/api/health/route.ts`

#### Description

Replace `return NextResponse.json({status:"ok"})` with `return NextResponse.json({status:"ok", uptime_seconds: <process.uptime()>})`. Add an inline comment citing the research artifact path and the Fly docs guidance about shallow health checks.

#### Acceptance Criteria

- [ ] Returns 200 with `{status:"ok", uptime_seconds: <number>}` (number type)
- [ ] Makes ZERO downstream calls
- [ ] Inline comment references `docs/30-research/fly-redis-rate-limit-2026.md` and `fly.io/docs/reference/health-checks/`
- [ ] File stays < 20 lines

#### Verification

```bash
grep -E "(uptime_seconds|fly-redis-rate-limit-2026)" /Users/jcosta/Projects/papia-studio/packages/skrebe-web/src/app/api/health/route.ts | wc -l
```

**Expected:** `>= 2`

---

### T-13: Test `/api/health` shallow behavior

**Type**: test
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-12
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/api/health/health.test.ts` (new)

#### Description

Verify the shallow endpoint: returns 200 with `status:"ok"` and a numeric `uptime_seconds`. No mock of Upstash or anything — the test must demonstrate that the handler has no external deps.

#### Acceptance Criteria

- [ ] 1 case minimum: GET returns 200 + correct body shape
- [ ] 1 case: `uptime_seconds` is `number` and `>= 0`
- [ ] Tests run WITHOUT any Upstash env vars set (verifies zero-deps)

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && env -u UPSTASH_REDIS_REST_URL -u UPSTASH_REDIS_REST_TOKEN pnpm -C packages/skrebe-web vitest run src/app/api/health/health.test.ts
```

**Expected:** Tests pass without Upstash env vars.

---

### T-14: Create `/api/health/deep` route

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-02
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/api/health/deep/route.ts` (new)

#### Description

GET handler that:

1. Checks `CLERK_SECRET_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` env vars are set
2. If any env missing → 503 + check breakdown
3. If all env set → race `getRedis().ping()` against a 2s timeout. On success → 200. On timeout/error → 503.
4. Cache the Upstash reachability check in module memory for 10 seconds

#### Acceptance Criteria

- [ ] Returns 200 + full body when all env set + Upstash reachable
- [ ] Returns 503 when any env missing (test 4 cases — one per missing var)
- [ ] Returns 503 when Upstash PING times out
- [ ] Cache: 2 calls within 10s only invoke `redis.ping()` once
- [ ] Body shape: `{ status, checks: {clerk_env, gemini_env, upstash_env, upstash_reachable, uptime_seconds}, version, timestamp }`
- [ ] `version` field: read `process.env.FLY_IMAGE_REF` if set, else `"dev"`
- [ ] Inline comment: "NOT wired to `[[http_service.checks]]` — see docs/30-research/fly-redis-rate-limit-2026.md"

#### Technical Notes

Timeout pattern:

```ts
const timeout = (ms) =>
  new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));
const reachable = await Promise.race([getRedis().ping(), timeout(2000)])
  .then(() => true)
  .catch(() => false);
```

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio/packages/skrebe-web && pnpm tsc --noEmit
```

**Expected:** TypeScript clean.

---

### T-15: Test `/api/health/deep`

**Type**: test
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-14
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/api/health/deep/deep.test.ts` (new)

#### Description

At least 5 cases: (a) 200 when all OK, (b) 503 when CLERK_SECRET_KEY missing, (c) 503 when GOOGLE_GENERATIVE_AI_API_KEY missing, (d) 503 when Upstash unreachable (fake throws), (e) cache: two calls within 10s → fake `ping()` called once.

#### Acceptance Criteria

- [ ] 5+ cases all passing
- [ ] Cache verification uses a call-counter on the fake
- [ ] No flakiness over 10 runs

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && pnpm -C packages/skrebe-web vitest run src/app/api/health/deep/deep.test.ts
```

**Expected:** Tests pass.

---

### T-16: Manual local verification (Wave 3 gate)

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: DEFERRED
**Dependencies**: T-11, T-15
**Wave**: 3
**Files**: (verification only)

#### Description

With real Upstash env vars in `.env.local` (provision a free Upstash via web console for dev — DIFFERENT from the prod instance), bring up `pnpm dev:web` and manually probe both endpoints. Confirm rate-limit enforced and persisted across restart.

#### Acceptance Criteria

- [ ] `curl localhost:3001/api/health` → 200 + `{status:"ok", uptime_seconds:<n>}`
- [ ] `curl localhost:3001/api/health/deep` → 200 + full check breakdown
- [ ] Unset `UPSTASH_REDIS_REST_URL`, restart, hit `/api/health/deep` → 503
- [ ] With `PAPIA_LOCAL_MODE=` unset, hit `/api/translate` 6 times as anon → 6th returns 429 with quota-tier message
- [ ] Restart server, 7th request from same IP still returns 429 (state persisted in Upstash)

#### Verification

Manual — record session output in PR description.

---

## Wave 4 — Documentation + Risk Closure (Depends on Wave 2 + 3)

### T-17: Draft ADR-0015 — Upstash Redis adoption

**Type**: task
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-08 (architecture proven by passing tests)
**Wave**: 4
**Files**: `docs/adr/0015-upstash-redis-rate-limiting.md` (new), `docs/adr/README.md` (index update if it exists)

#### Description

Use the project's ADR template to document: context (in-process Map cold-start risk), decision (`@upstash/ratelimit` v2 + Fly-provisioned Upstash + two-layer + shallow Fly check), alternatives (hand-rolled Lua, Vercel KV, Cloudflare DO, accept-and-document), consequences (free-tier headroom; new runtime dep; on-prem option gone). Status: Accepted.

#### Acceptance Criteria

- [ ] ADR file created using existing ADR template style (see ADR-0013, ADR-0014 as references)
- [ ] Cross-links to `docs/30-research/fly-redis-rate-limit-2026.md` and `arkhe/specs/040-health-ratelimit/plan.md`
- [ ] Marked `Status: Accepted` with today's date
- [ ] ADR index (`docs/adr/README.md` if exists) updated

#### Verification

```bash
ls /Users/jcosta/Projects/papia-studio/docs/adr/0015-*.md
```

**Expected:** One file matched.

---

### T-18: Update `RELEASING.md` with Upstash provisioning

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 4
**Files**: `RELEASING.md`

#### Description

Add a "One-time setup" or "Pre-deploy" section noting:

1. `fly redis create --region iad` (run once per environment)
2. Verify secrets set: `fly secrets list | grep UPSTASH`
3. If missing, manually set via `fly secrets set UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=...`

#### Acceptance Criteria

- [ ] Section added in a logical location (likely under "First deploy" or "Pre-deploy checklist")
- [ ] Commands quoted verbatim, copy-pasteable
- [ ] Note that this is a one-time-per-environment step (not per-release)

#### Verification

```bash
grep -E "fly redis create" /Users/jcosta/Projects/papia-studio/RELEASING.md
```

**Expected:** At least one match.

---

### T-19: Close risk-register entries in `PROJECT-STATUS.md`

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-11 (implementation must work first)
**Wave**: 4
**Files**: `docs/PROJECT-STATUS.md`

#### Description

Move both rows from Open Medium to a Resolved (or similar) section: "/api/health is a static no-op" and "Rate limiter is in-process Map only". Annotate with the closure date and the spec/ADR references.

#### Acceptance Criteria

- [ ] Both rows removed from active Risk Register section
- [ ] Both listed in a "Resolved" section with date `2026-05-15` (or actual close date) + reference to spec 040 + ADR-0015
- [ ] Original closure rationale preserved (e.g., "Resolved via Upstash migration + shallow health check")

#### Verification

```bash
grep -E "(Static no-op|in-process Map)" /Users/jcosta/Projects/papia-studio/docs/PROJECT-STATUS.md
```

**Expected:** Matches found in a Resolved section (not the active Risk Register).

---

### T-20: Move roadmap item #1 to Recently Closed

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-19
**Wave**: 4
**Files**: `arkhe/roadmap/next-actions.md`

#### Description

Move "Harden production health endpoint + rate limiter" from "Recommended Next Actions" to a "Recently Closed" section with a short closure summary referencing spec 040 + ADR-0015 + the research artifact.

#### Acceptance Criteria

- [ ] Item #1 removed from Recommended list
- [ ] One paragraph closure note in Recently Closed section
- [ ] Closure note mentions: `@upstash/ratelimit` v2, Fly-provisioned Upstash, two-layer, shallow `/api/health` + off-band `/api/health/deep`, ADR-0015

---

### T-21: Add `CHANGELOG.md` `[Unreleased]` bullet

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 4
**Files**: `CHANGELOG.md`

#### Description

Add one bullet under `[Unreleased]` → `### Skrebe` (or appropriate section per the file's existing structure): something like:

> Hardened rate limiting and observability: migrated rate limiter from in-process Map to Upstash Redis via `@upstash/ratelimit` (survives Fly.io cold starts), added two-layer defense (IP token-bucket + tier sliding-window), kept `/api/health` shallow per Fly guidance and added off-band `/api/health/deep` for ops visibility. See ADR-0015.

#### Acceptance Criteria

- [ ] One bullet added; conventional changelog style
- [ ] Mentions Upstash, two-layer, ADR-0015

---

## Wave 5 — Production Verification (After Merge)

### T-22: Provision Upstash in `iad` via Fly

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: PR merged
**Wave**: 5
**Files**: (infrastructure)

#### Description

Run `fly redis create --region iad` from a machine with `flyctl` authenticated to the deznode org. Confirm Upstash secrets auto-set on `skrebe` app.

#### Acceptance Criteria

- [ ] `fly redis create --region iad` succeeds
- [ ] `fly secrets list` shows `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (digests, not values)

---

### T-23: `fly deploy` skrebe

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-22
**Wave**: 5
**Files**: (deployment)

#### Description

`fly deploy --app skrebe`. Watch logs for Upstash client init + first rate-limit calls.

#### Acceptance Criteria

- [ ] Deploy succeeds; new machine becomes healthy
- [ ] `fly logs` shows no `MissingUpstashConfig` errors

---

### T-24: Probe `/api/health` + `/api/health/deep` from outside

**Type**: test
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-23
**Wave**: 5
**Files**: (verification)

#### Description

From a non-Fly machine, curl both endpoints.

#### Acceptance Criteria

- [ ] `curl https://papia.studio/api/health` → 200 + `{status:"ok", uptime_seconds:<n>}`
- [ ] `curl https://papia.studio/api/health/deep` → 200 + full check breakdown (all true)

#### Verification

```bash
curl -s -w "\nHTTP %{http_code}\n" https://papia.studio/api/health && curl -s -w "\nHTTP %{http_code}\n" https://papia.studio/api/health/deep
```

**Expected:** Both return HTTP 200 with expected JSON shapes.

---

### T-25: Cold-start persistence verification

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-23
**Wave**: 5
**Files**: (verification)

#### Description

Verify rate-limit persists across Fly cold starts.

#### Acceptance Criteria

- [ ] Hit `/api/translate` 5x from a single anon IP (use a small script with 1s sleeps)
- [ ] 5th request succeeds (or 4th — depending on burst-vs-quota interaction)
- [ ] Force cold start: `fly scale count 0 --app skrebe` then `fly scale count 1 --app skrebe`
- [ ] 6th request from same IP returns 429 (state read from Upstash, not local Map)

---

### T-26: 24h log monitoring

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED (initial scan PASS; passive 24h watch ongoing)
**Dependencies**: T-23
**Wave**: 5
**Files**: (monitoring)

#### Description

Periodically check `fly logs` over 24h post-deploy for any unexpected Upstash errors, latency spikes, or burst-limiter false positives.

#### Acceptance Criteria

- [x] No `MissingUpstashConfig` errors (initial scan 2026-05-15 18:25 UTC — none)
- [x] No persistent Upstash timeout patterns (initial scan — none; `upstash_reachable: true` on `/api/health/deep`)
- [x] No reports of legit users hitting the 60/hr burst limit (no user reports; T-25 verified the limit fires at the configured 5/hr anon threshold, well below the 60/hr burst ceiling)

#### Notes

The initial post-deploy scan is clean for all three criteria. The 24h passive watch is ongoing — see `wave-5-context.md` for the `fly logs --since 24h | grep -iE ...` re-check command. Re-open this task if any criterion fires within the 24h window.

Pre-existing scale-to-zero health-check noise (`servicecheck-00-http-3000 failed` during auto-stop windows) is unrelated to this spec and not in scope.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph W1[Wave 1 - Foundations]
        T01[T-01: install deps]
        T02[T-02: upstash.ts]
        T03[T-03: extract get-client-ip.ts]
        T04[T-04: migrate IP tests]
        T05[T-05: .env.example]
    end

    subgraph W2[Wave 2 - Rate-limiter migration]
        T06[T-06: rate-limiters.ts]
        T07[T-07: test rate-limiters]
        T08[T-08: refactor api-auth]
        T09[T-09: patch api-auth tests]
        T10[T-10: delete old rate-limit]
        T11[T-11: gate test:web + lint]
    end

    subgraph W3[Wave 3 - Health endpoints]
        T12[T-12: patch /api/health]
        T13[T-13: test /api/health]
        T14[T-14: /api/health/deep route]
        T15[T-15: test /api/health/deep]
        T16[T-16: manual local verify]
    end

    subgraph W4[Wave 4 - Docs + closure]
        T17[T-17: ADR-0015]
        T18[T-18: RELEASING.md]
        T19[T-19: close risks]
        T20[T-20: roadmap]
        T21[T-21: CHANGELOG]
    end

    subgraph W5[Wave 5 - Production verify]
        T22[T-22: fly redis create]
        T23[T-23: fly deploy]
        T24[T-24: probe endpoints]
        T25[T-25: cold-start persist]
        T26[T-26: 24h logs]
    end

    T01 --> T02
    T01 --> T06
    T02 --> T06
    T02 --> T14
    T03 --> T04
    T04 --> T10
    T06 --> T07
    T06 --> T08
    T08 --> T09
    T08 --> T10
    T07 --> T11
    T08 --> T11
    T09 --> T11
    T10 --> T11
    T11 --> T16
    T12 --> T13
    T14 --> T15
    T15 --> T16
    T08 --> T17
    T11 --> T19
    T19 --> T20
    T11 --> T22
    T15 --> T22
    T22 --> T23
    T23 --> T24
    T23 --> T25
    T23 --> T26
```

---

## Summary

| Wave                        | Tasks                              | Effort                 | Dependencies                                |
| --------------------------- | ---------------------------------- | ---------------------- | ------------------------------------------- |
| 1 — Foundations             | T-01, T-02, T-03, T-04, T-05       | S/S/S/S/S              | none (T-02 needs T-01; T-04 needs T-03)     |
| 2 — Rate-limiter migration  | T-06, T-07, T-08, T-09, T-10, T-11 | M/M/M/M/S/S            | Wave 1                                      |
| 3 — Health endpoints        | T-12, T-13, T-14, T-15, T-16       | S/S/M/M/S              | T-02 (T-14), parallel with Wave 2 otherwise |
| 4 — Docs + closure          | T-17, T-18, T-19, T-20, T-21       | M/S/S/S/S              | Wave 2 (T-19 needs T-11); T-17 needs T-08   |
| 5 — Production verification | T-22, T-23, T-24, T-25, T-26       | S/S/S/S/S              | Merged PR                                   |
| **Total**                   | 22 tasks                           | ~8.5h dev + ~1h verify |                                             |

**Critical path:** T-01 → T-02 → T-06 → T-08 → T-11 → T-19 → (PR merge) → T-22 → T-23 → T-25

**Parallelization opportunities:** Wave 3 (health endpoints) can run alongside Wave 2 since T-12/T-13 have no dependency on Wave 2 work. Wave 4 docs tasks (T-18, T-21) have no dependencies and can be drafted at any time after architecture approval.
