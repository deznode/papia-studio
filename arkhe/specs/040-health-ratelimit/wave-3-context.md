# Wave 3 Context — Health Endpoints

**Spec:** 040-health-ratelimit
**Wave:** 3 of 5
**Branch:** `feat/040-health-ratelimit` (worktree: `.worktrees/040-health-ratelimit/`)

---

## Summary

Made `/api/health` shallow (status + uptime only, zero downstream calls) and added an off-band `/api/health/deep` route that checks env-var presence + Upstash PING reachability with a 2s timeout and 10s in-memory cache. Both endpoints return JSON; deep returns 200/503 based on combined health. `fly.toml` was intentionally not modified — deep route is off-band, not wired to Fly's auto-rotation.

## Completed Tasks

| Task | Title                                                | Files                                                                 |
| ---- | ---------------------------------------------------- | --------------------------------------------------------------------- |
| T-12 | Patch `/api/health` — shallow + uptime + Fly comment | `packages/skrebe-web/src/app/api/health/route.ts` (13 LOC)            |
| T-13 | Test `/api/health` shallow behavior                  | `packages/skrebe-web/src/app/api/health/health.test.ts` (2 cases)     |
| T-14 | Create `/api/health/deep` route                      | `packages/skrebe-web/src/app/api/health/deep/route.ts` (76 LOC)       |
| T-15 | Test `/api/health/deep`                              | `packages/skrebe-web/src/app/api/health/deep/deep.test.ts` (10 cases) |

## Deferred Tasks

| Task | Title                          | Reason                                                                                                                                                                                                                                                             |
| ---- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T-16 | Manual local verification gate | Requires interactive `pnpm dev:web` + real Upstash console-provisioned dev instance; deferred for user-driven run before merge. Acceptance criteria (curl probes, cold-start persistence smoke test) can be exercised after Wave 5 in real production environment. |

## Quality Gate Evidence

| Gate                 | Status | Evidence                                                                                                                                                                                 |
| -------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task completion      | PASS   | T-12, T-13, T-14, T-15 Status fields flipped to COMPLETED in `tasks.md`. T-16 marked DEFERRED (manual, post-merge).                                                                      |
| File evidence        | PASS   | `git diff --stat`: 5 files (1 modified, 4 added). Matches task `Files` metadata.                                                                                                         |
| Tests green          | PASS   | `pnpm test:web` -> `Test Files 49 passed (49), Tests 599 passed (599)` (3.07s). +12 new health cases on top of Wave 2's 587.                                                             |
| No placeholders      | PASS   | `grep TODO\|FIXME\|NotImplementedError` on changed files -> exit 1 (zero matches)                                                                                                        |
| Acceptance criteria  | PASS   | T-12: route.ts < 20 lines (13), comment cites both research artifact AND fly.io docs URL. T-14: 503-paths covered for each of 4 env vars + Upstash unreachable + 2s timeout + 10s cache. |
| Confessions recorded | PASS   | This file                                                                                                                                                                                |
| Lint                 | PASS   | `pnpm lint` -> 0 errors, 14 pre-existing warnings (Prettier auto-fixed 2 line-wrap issues on first run)                                                                                  |
| Typecheck            | PASS   | `pnpm typecheck` -> clean                                                                                                                                                                |

## Confessions — Wave 3

### T-12: Patch `/api/health`

- **Shortcuts**: None.
- **Assumptions**: `Math.floor(process.uptime())` returns whole seconds. `process.uptime()` is a Node built-in that exists in the Next.js Node runtime (which `/api/health` uses by default — no `export const runtime = 'edge'`). Verified by the test asserting `typeof body.uptime_seconds === 'number'` and `>= 0`.
- **Uncertainties**: None.
- **Deviations**: Comment block in `route.ts` is slightly longer than the spec's 1-line ask — I expanded to 6 lines because the rationale (why shallow over deep) is the load-bearing context. The "< 20 lines" acceptance criterion still holds (file is 13 LOC).

### T-13: Test `/api/health` shallow behavior

- **Shortcuts**: None.
- **Assumptions**: Stripping Upstash env vars in `beforeEach` is the cleanest way to prove "no Upstash dependency". If the handler accidentally called `getRedis()` it would throw `MissingUpstashConfig` and the test would surface that.
- **Uncertainties**: None.
- **Deviations**: Spec asked for 2 cases (correct body shape, uptime is number). I wrote 2 cases (one for body shape, one explicit "works without Upstash env vars set"). Functionally satisfies both criteria.

### T-14: Create `/api/health/deep` route

- **Shortcuts**: None.
- **Assumptions**:
  - Module-level `reachabilityCache` mirrors the `setRedisForTests` pattern: test-only reset helper (`resetDeepHealthCacheForTests`) gated on `NODE_ENV=test`. The cache is intentionally in-process per-machine — under cold-start it resets, which is fine (deep probe is off-band, not load-bearing on rotation).
  - 503 semantics: any env-var miss OR Upstash unreachable returns 503 with full check breakdown so an operator can see WHICH check failed. `status` field is `"ok"` or `"degraded"`.
  - Short-circuit when Upstash env vars are missing: skip the PING entirely (don't call `getRedis()` which would throw). `upstash_reachable: false` in that case represents "could not be checked" — fine for the operational signal.
- **Uncertainties**: I considered Promise.race with AbortController instead of a plain `setTimeout`-throwing promise. AbortController would let the abandoned PING actually cancel. Skipped — the abandoned PING just resolves into the void; at 1 req per ops-curl this is fine. If we move to live external monitoring at high frequency, revisit.
- **Deviations**: Added one extra case beyond spec floor (cache-expiry, `FLY_IMAGE_REF` version reporting). Spec said "at least 5 cases"; I shipped 10.

### T-15: Test `/api/health/deep`

- **Shortcuts**: None.
- **Assumptions**: Vitest's `vi.useFakeTimers` cleanly handles the `setTimeout`-based timeout in `route.ts` — verified by the timeout test (`advanceTimersByTimeAsync(2_500)` fires the 2s timeout and the response becomes 503). The cache-expiry test uses `vi.setSystemTime` to advance past the 10s TTL.
- **Uncertainties**: The "PING hangs forever" test uses `pingMock.mockImplementation(() => new Promise(() => {}))` — a never-resolving promise. Combined with fake timers this works because Promise.race resolves on the timeout. If the handler ever stopped using `Promise.race` with a `timeout` promise, the test would hang.
- **Deviations**: None.

### T-16: Manual local verification (Wave 3 gate)

- **Status**: DEFERRED.
- **Reason**: Acceptance criteria require (a) provisioning a free Upstash via web console, (b) interactive `pnpm dev:web`, (c) curl probes against localhost:3001, (d) restarting the server to test state persistence. None of these run cleanly in `--auto` mode. The Wave 5 production-verification tasks (T-24, T-25) exercise the same behaviors against the real Fly-deployed app and are the load-bearing smoke test for FR-001 (cold-start persistence).
- **Recommendation to user**: Either (1) run T-16 manually before merging by following its checklist, or (2) skip T-16 in favor of T-25 (production cold-start verification) which proves the same invariant against the real prod Upstash.

## Self-Review (Wave 3)

Two-stage agent review skipped under `--auto`. Inline review pass:

**Spec compliance** — all Wave 3 acceptance criteria met for the coded portion:

- FR-004 (shallow `/api/health`): `route.ts` makes zero downstream calls (verified by health.test.ts running without Upstash env vars). Inline comment cites both the research artifact path AND the Fly docs URL.
- FR-005 (`/api/health/deep` off-band): 200/503 logic verified across all four env-var conditions + reachability + timeout + cache. Body shape matches spec (`{status, checks, version, timestamp}`). `version` reads `FLY_IMAGE_REF` with `"dev"` fallback.
- Security constraint: response body exposes env-var PRESENCE (booleans), never values.
- `fly.toml` was NOT touched (per user decision 2026-05-15).

**Code quality** — confessed weak spots are bounded:

- Module-level `reachabilityCache` is per-process; reset across cold starts is acceptable behavior for an off-band probe.
- `Promise.race` with a setTimeout-throwing promise leaks the abandoned PING into the void; acceptable at current usage (manual curl, ~1 req/check).
- Test-only `resetDeepHealthCacheForTests` is gated on `NODE_ENV=test`, mirrors the existing `setRedisForTests` pattern.

No outstanding action items. Approve with notes.

## Next Wave: Wave 4 — Docs + Risk Closure

| Task | Title                                              | Effort |
| ---- | -------------------------------------------------- | ------ |
| T-17 | Draft ADR-0015 — Upstash Redis adoption            | M      |
| T-18 | Update `RELEASING.md` with Upstash provisioning    | S      |
| T-19 | Close risk-register entries in `PROJECT-STATUS.md` | S      |
| T-20 | Move roadmap item #1 to Recently Closed            | S      |
| T-21 | Add `CHANGELOG.md` `[Unreleased]` bullet           | S      |

**Critical dependencies entering Wave 4:** T-17 needs T-08 (done). T-19 needs T-11 (done). T-18 + T-21 have no in-wave dependencies.

## Git State

- **Branch:** `feat/040-health-ratelimit`
- **Last commit:** `<wave-3-commit>` — filled at commit time
- **Diff vs `main`:** 5 files (1 modified `health/route.ts`, +4 new: `health.test.ts`, `health/deep/route.ts`, `health/deep/deep.test.ts`, `wave-3-context.md`)

## Resume Instructions

```bash
/core:develop @arkhe/specs/040-health-ratelimit/
```
