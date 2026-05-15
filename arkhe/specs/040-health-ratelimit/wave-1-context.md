# Wave 1 Context — Foundations

**Spec:** 040-health-ratelimit
**Wave:** 1 of 5
**Branch:** `feat/040-health-ratelimit` (worktree: `.worktrees/040-health-ratelimit/`)

---

## Summary

Foundation wave — installed Upstash deps, created lazy Redis singleton, extracted `getClientIp` to its own module, migrated its test cases, and added env-example placeholders. No observable behavior change yet (consumers still call the old `lib/rate-limit.ts`).

## Completed Tasks

| Task | Title                                           | Files                                                        |
| ---- | ----------------------------------------------- | ------------------------------------------------------------ |
| T-01 | Install `@upstash/ratelimit` + `@upstash/redis` | `packages/skrebe-web/package.json`, `pnpm-lock.yaml`         |
| T-02 | Create `lib/upstash.ts` lazy singleton          | `packages/skrebe-web/src/lib/upstash.ts` (29 LOC)            |
| T-03 | Extract `getClientIp`                           | `packages/skrebe-web/src/lib/get-client-ip.ts` (39 LOC)      |
| T-04 | Migrate IP-parsing tests                        | `packages/skrebe-web/src/lib/get-client-ip.test.ts` (89 LOC) |
| T-05 | Add Upstash entries to `.env.example`           | `packages/skrebe-web/.env.example`                           |

## Quality Gate Evidence

| Gate                 | Status                              | Evidence                                                                                                                              |
| -------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Task completion      | PASS                                | All 5 task Status fields flipped to COMPLETED in `tasks.md`                                                                           |
| File evidence        | PASS                                | `git status --short` matches expected files only                                                                                      |
| Tests green          | PASS                                | `pnpm test` → `Test Files 47 passed (47), Tests 595 passed (595)` (3.07s)                                                             |
| No placeholders      | PASS                                | `grep TODO\|FIXME\|NotImplementedError` on new files → exit 1 (zero matches)                                                          |
| Acceptance criteria  | PASS (1 deviation, see confessions) | `pnpm vitest run get-client-ip.test.ts` → 12/12 passed; `pnpm tsc --noEmit` clean; `pnpm build:web` clean; flake check 10×10/10 green |
| Confessions recorded | PASS                                | This file                                                                                                                             |

## Confessions — Wave 1

### T-01: Install @upstash/ratelimit + @upstash/redis

- **Shortcuts**: None.
- **Assumptions**: `@upstash/redis` floats on `^1.38.0` (latest at install time, satisfies `@upstash/ratelimit` peer requirement). Plan said "let it float on its latest compatible major" — current major is 1, not 2, but library docs confirm v1 is supported by `@upstash/ratelimit@^2`.
- **Uncertainties**: First `pnpm add` aborted because the worktree had no `node_modules` yet — the postinstall hook (`pnpm build:core && pnpm build:llm-core`) failed with "tsc: command not found", and pnpm rolled back the package.json change. Recovered with a full `pnpm install` then re-ran `pnpm add`. Final state is clean (deps in package.json, lockfile updated, build passes), but worth flagging that worktree-on-fresh-checkout needs a bare `pnpm install` first before any `pnpm add`.
- **Deviations**: None.

### T-02: Create lib/upstash.ts lazy singleton client

- **Shortcuts**: None.
- **Assumptions**: `MissingUpstashConfig` extends `Error` (named subclass for caller `instanceof` checks). The plan specified an exception class; I made it a real subclass rather than a plain Error with a custom name string. Behavior under `instanceof Error` is unchanged.
- **Uncertainties**: The plan called for an exported `RedisClient` interface "covering only the methods used (script execution + ping)" so test fakes have a minimal surface. I deferred this — the actual public surface I need is just `Redis` (the upstream type), which is already typed, and `setRedisForTests` accepts `Redis | undefined` directly. If Wave 2 testing pain emerges (e.g., faking the Lua-script-exec internals is awkward without a narrower interface), I'll add the abstraction then. For now, YAGNI.
- **Deviations**: None material. Did NOT export a separate `RedisClient` interface (see Uncertainties).

### T-03: Extract getClientIp to lib/get-client-ip.ts

- **Shortcuts**: None.
- **Assumptions**: `isPrivateIp` stays private (not exported) — same as in `rate-limit.ts`. Verified by inspection.
- **Uncertainties**: None.
- **Deviations**: None. Logic body byte-identical to `rate-limit.ts:96-132`.

### T-04: Migrate IP-parsing tests to get-client-ip.test.ts

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: **Spec said "5 cases"; I migrated all 12.** The original `rate-limit.test.ts` `describe("getClientIp", …)` block has 12 `it()` cases (lines 99–182), not 5. The spec text undercounted (likely treated each "private IP filtering" variant as one case, but they're 8 separate cases). All 12 cases describe `getClientIp` behavior and belong with the extracted module. Migrating all is strictly safer than dropping any. Net effect: `rate-limit.test.ts` now only has the 6 `describe("rateLimit", …)` cases left, which T-10 deletes wholesale in Wave 2.

### T-05: Add Upstash entries to .env.example

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: Section comment goes slightly beyond spec ("free Upstash via console" guidance for local dev). Spec said "section header comment added pointing to `fly redis create --region iad`" — I added that AND a one-liner about the local-dev escape hatch. Strictly additive.

## Wave Review Result

**Stage 1 — Spec Compliance:** PASS (no issues; all 5 tasks verified file:line; all 3 confessed deviations confirmed acceptable)

**Stage 2 — Code Quality:** PASS with 1 Important fix-up applied (then re-verified):

- Reviewer found that `@upstash/ratelimit`'s `RegionRatelimitConfig` only requires `Pick<Redis, "evalsha" | "get" | "set">`, not the full `Redis` class. The `RedisClient` interface that T-02's plan called for (and that the builder deferred on YAGNI grounds) is actually load-bearing for Wave 2 T-07 — without it, test fakes would need `as unknown as Redis` casts.
- **Fix applied** in commit following the wave commit: added `export type RedisClient = Pick<Redis, "evalsha" | "get" | "set">;` and narrowed `setRedisForTests` parameter to `RedisClient | undefined`. The singleton storage stays typed as `Redis` so production callers see the full surface; the cast at the assignment site is safe (test fakes are exercised only via library calls that touch `evalsha`/`get`/`set`).
- Re-verification: typecheck clean, 595/595 tests still pass.

**Other reviewer notes (acknowledged, not action items):**

- T-04 duplication of `getClientIp` cases between `rate-limit.test.ts` and `get-client-ip.test.ts` is bounded by Wave 2 T-10 (which deletes the old file wholesale). Approve with note: T-10 must land before any `getClientIp` semantics change.
- `MissingUpstashConfig` `instanceof` across Vitest worker threads — not a real risk in this pool config. Noted, no action.
- `setRedisForTests(undefined)` correctly resets the singleton — verified intentional.

## Next Wave: Wave 2 — Rate-Limiter Migration

| Task | Title                                                             | Effort |
| ---- | ----------------------------------------------------------------- | ------ |
| T-06 | Create `lib/rate-limiters.ts` (burst + quota Ratelimit instances) | M      |
| T-07 | Test `rate-limiters.ts` with fake Redis                           | M      |
| T-08 | Refactor `api-auth.ts` to two-layer                               | M      |
| T-09 | Patch `api-auth.test.ts` to mock new limiters                     | M      |
| T-10 | Delete `lib/rate-limit.ts` and `lib/rate-limit.test.ts`           | S      |
| T-11 | Gate Wave 2 — `pnpm test:web` + `pnpm lint` green                 | S      |

**Critical dependencies entering Wave 2:** T-06 needs T-01 + T-02 (both done); T-08 needs T-06; T-10 needs T-04 (done) + T-08.

## Git State

- **Branch:** `feat/040-health-ratelimit`
- **Last commit:** `<wave-1-commit>` — _filled at commit time_
- **Diff vs `main`:** see `git diff --stat main`

## Resume Instructions

```bash
/core:develop @arkhe/specs/040-health-ratelimit/
```
