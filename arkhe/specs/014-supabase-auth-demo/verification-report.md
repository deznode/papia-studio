# Verification Report: 014-supabase-auth-demo

**Generated:** 2026-02-22
**Mode:** FULL (VERIFY_ARCH + VERIFY_IMPL)
**Spec Path:** `arkhe/specs/014-supabase-auth-demo/`

---

## Summary

| Dimension                   | Score   | Status   |
| --------------------------- | ------- | -------- |
| Architecture Alignment      | 95%     | PASS     |
| Implementation Completeness | 80%     | REVIEW   |
| **Overall Confidence**      | **87%** | **PASS** |

**Status Legend:**

- **PASS** (>=85%): Verification complete, no action needed
- **REVIEW** (65-84%): Items flagged for manual review
- **FAIL** (<65%): Significant issues found

---

## Architecture Alignment

### Key Files

| File                             | Expected                 | Found | Status |
| -------------------------------- | ------------------------ | ----- | ------ |
| `src/lib/supabase/client.ts`     | Browser Supabase client  | Yes   | OK     |
| `src/lib/supabase/server.ts`     | Server Supabase client   | Yes   | OK     |
| `src/lib/supabase/middleware.ts` | Session refresh logic    | Yes   | OK     |
| `src/middleware.ts`              | Next.js middleware entry | Yes   | OK     |
| `src/app/auth/callback/route.ts` | OAuth PKCE callback      | Yes   | OK     |
| `src/lib/rate-limit.ts`          | In-memory rate limiter   | Yes   | OK     |
| `src/lib/api-auth.ts`            | Auth + rate limit helper | Yes   | OK     |
| `src/context/AuthContext.tsx`    | React auth provider      | Yes   | OK     |
| `src/components/UserMenu.tsx`    | Login/profile UI         | Yes   | OK     |

**Result: 9/9 OK**

### Component Structure

| Component                       | Expected Location             | Found                            | Status |
| ------------------------------- | ----------------------------- | -------------------------------- | ------ |
| `supabase/` directory (3 files) | `src/lib/supabase/`           | All 3 present                    | OK     |
| `AuthProvider` + `useAuth`      | `src/context/AuthContext.tsx` | `AuthContext.tsx:28,78`          | OK     |
| `UserMenu`                      | `src/components/UserMenu.tsx` | Named export (`UserMenu.tsx:48`) | OK     |
| `rateLimit` + `getClientIp`     | `src/lib/rate-limit.ts`       | `rate-limit.ts:42,109`           | OK     |
| `checkAuthAndRateLimit`         | `src/lib/api-auth.ts`         | `api-auth.ts:19`                 | OK     |

**Result: 5/5 OK** (UserMenu uses named export instead of default — correct pattern for codebase)

### API Contract Accuracy

| Endpoint              | Contract            | Implementation                     | Status |
| --------------------- | ------------------- | ---------------------------------- | ------ |
| POST `/api/translate` | auth guard + 5K cap | `translate/route.ts:6,20-22,34-38` | MATCH  |
| POST `/api/suggest`   | auth guard          | `suggest/route.ts:6,57-59`         | MATCH  |
| GET `/auth/callback`  | PKCE code exchange  | `callback/route.ts:13`             | MATCH  |

**Result: 3/3 MATCH**

### Pattern Consistency

| Pattern                                     | Expected                    | Found                                             | Status     |
| ------------------------------------------- | --------------------------- | ------------------------------------------------- | ---------- |
| `@supabase/ssr` (not `auth-helpers-nextjs`) | Modern SSR package          | `client.ts:1`, `server.ts:1`, `middleware.ts:1`   | CONSISTENT |
| `getUser()` (not `getSession()`)            | Server-side auth validation | `middleware.ts:33`, `api-auth.ts:25`              | CONSISTENT |
| `MAX_STORE_SIZE` cap                        | 10K entries                 | `rate-limit.ts:3` `= 10_000`                      | CONSISTENT |
| `fly-client-ip` header                      | Primary IP source           | `rate-limit.ts:110-112`                           | CONSISTENT |
| `getAll`/`setAll` cookie API                | Modern cookie pattern       | `server.ts:12-25`, `supabase/middleware.ts:12-28` | CONSISTENT |

**Result: 5/5 CONSISTENT**

### Data Flow

| Flow Step                                | Expected                              | Actual                                       | Status  |
| ---------------------------------------- | ------------------------------------- | -------------------------------------------- | ------- |
| 1. `middleware.ts` -> `updateSession`    | Import from `lib/supabase/middleware` | `middleware.ts:2,5`                          | CORRECT |
| 2. API routes -> `checkAuthAndRateLimit` | Import from `lib/api-auth`            | `translate/route.ts:6`, `suggest/route.ts:6` | CORRECT |
| 3. `api-auth.ts` -> server + rate-limit  | Imports both                          | `api-auth.ts:3,4`                            | CORRECT |
| 4. `AuthContext.tsx` -> browser client   | Import from `lib/supabase/client`     | `AuthContext.tsx:13`                         | CORRECT |
| 5. `layout.tsx` -> `AuthProvider`        | Wraps children                        | `layout.tsx:4,40-41`                         | CORRECT |
| 6. `UserMenu.tsx` -> `useAuth`           | Uses auth hook                        | `UserMenu.tsx:3,49`                          | CORRECT |
| 7. `Sidebar.tsx` -> `UserMenu`           | Renders in footer                     | `Sidebar.tsx:7,237`                          | CORRECT |

**Result: 7/7 CORRECT**

### Modified Files

| File                                 | Expected Change                          | Evidence                                | Status |
| ------------------------------------ | ---------------------------------------- | --------------------------------------- | ------ |
| `package.json`                       | `@supabase/supabase-js`, `@supabase/ssr` | `package.json:23-24`                    | OK     |
| `src/app/layout.tsx`                 | Wrap with `AuthProvider`                 | `layout.tsx:39-43`                      | OK     |
| `src/app/api/translate/route.ts`     | Auth guard + 5K cap                      | `route.ts:8,20-22,34-38`                | OK     |
| `src/app/api/suggest/route.ts`       | Auth guard                               | `route.ts:57-59`                        | OK     |
| `src/components/Sidebar.tsx`         | `UserMenu` replaces mock                 | `Sidebar.tsx:7,237`                     | OK     |
| `src/services/translationService.ts` | Handle 429/400                           | `translationService.ts:14-20,37-40`     | OK     |
| `src/services/suggestService.ts`     | Handle 429                               | `suggestService.ts:27-29` (silent `[]`) | OK     |
| `.env.example`                       | Supabase vars                            | `.env.example:10-11`                    | OK     |
| `Dockerfile`                         | ARG+ENV for `NEXT_PUBLIC_*`              | `Dockerfile:29-32`                      | OK     |
| `fly.toml`                           | `[build.args]` section                   | `fly.toml:7-9`                          | OK     |

**Result: 10/10 OK**

---

## Implementation Completeness

### Requirements Coverage

| ID     | Requirement                 | Code Evidence                                                                                                               | Test Evidence | Status  |
| ------ | --------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------- | ------- |
| FR-001 | Google OAuth Sign-In        | `AuthContext.tsx:52-60` (`signInWithOAuth`), `auth/callback/route.ts:13`, `UserMenu.tsx:69-81`                              | none          | COVERED |
| FR-002 | Anonymous Demo Access       | `middleware.ts` (no blocking), `supabase/middleware.ts` (refresh only)                                                      | none          | COVERED |
| FR-003 | Authenticated Rate Limiting | `api-auth.ts:9-10` (50/day), `api-auth.ts:31-34` (user ID key), `api-auth.ts:45` (message)                                  | none          | COVERED |
| FR-004 | Anonymous Rate Limiting     | `api-auth.ts:6-7` (5/hr), `api-auth.ts:36` (IP key), `rate-limit.ts:111` (`fly-client-ip`)                                  | none          | COVERED |
| FR-005 | Input Size Validation       | `translate/route.ts:8,34-38` (5K cap, 400 error)                                                                            | none          | COVERED |
| FR-006 | User Identity Display       | `UserMenu.tsx:85-86` (avatar_url, full_name), initials fallback (lines 10-33)                                               | none          | COVERED |
| FR-007 | Sign Out                    | `AuthContext.tsx:62-66` (`signOut`), `UserMenu.tsx:91,108`                                                                  | none          | COVERED |
| FR-008 | Rate Limit Error Feedback   | `EditorView.tsx:49-52` (toast.error), `suggestService.ts:27-29` (silent `[]`)                                               | none          | COVERED |
| FR-009 | Usage Quota Display         | `api-auth.ts:72-73` (headers), `translationService.ts:14-21` (extract), `quota-store.ts`, `UserMenu.tsx:36-46` (QuotaBadge) | none          | COVERED |

**FR Coverage: 9/9 COVERED** (no test evidence for any requirement)

### Acceptance Criteria

| Task | Criterion                                                             | Test Evidence                      | Status              |
| ---- | --------------------------------------------------------------------- | ---------------------------------- | ------------------- |
| T-02 | Browser/server/middleware clients with `@supabase/ssr`                | none                               | MET (code verified) |
| T-03 | `rateLimit()` returns correct shape, `MAX_STORE_SIZE`, cleanup        | none                               | MET (code verified) |
| T-05 | Middleware calls `updateSession`, excludes static, no blocking        | none                               | MET (code verified) |
| T-06 | Callback exchanges code, supports `?next=`, validates redirect        | none                               | MET (code verified) |
| T-07 | `checkAuthAndRateLimit` uses `getUser()`, 429 headers                 | none                               | MET (code verified) |
| T-08 | AuthContext provides `user`, `loading`, `signInWithGoogle`, `signOut` | none                               | MET (code verified) |
| T-09 | Both routes call guard, translate has 5K cap, rate-limit headers      | none                               | MET (code verified) |
| T-10 | UserMenu: avatar, name, sign-in/sign-out, `isCollapsed`               | none                               | MET (code verified) |
| T-12 | Sidebar: mock removed, UserMenu in place                              | none                               | MET (code verified) |
| T-13 | translationService: 429 throws, suggestService: returns `[]`          | `suggestService.test.ts` (partial) | MET                 |
| T-14 | Quota badge shows used/limit, updates after translation               | none                               | MET (code verified) |

**All criteria met in code, but most lack dedicated test coverage.**

### Placeholder Code

No placeholder code detected in any auth-related files:

- 0 `TODO`/`FIXME`/`XXX`/`HACK` in new files
- 0 `throw new Error("Not implemented")` stubs
- 0 empty function bodies

### Test Results

| Test Suite               | Total  | Passed | Failed | Skipped |
| ------------------------ | ------ | ------ | ------ | ------- |
| `suggestService.test.ts` | 4      | 4      | 0      | 0       |
| `suggest/route.test.ts`  | 4      | 0      | **4**  | 0       |
| `useSuggestions.test.ts` | 20     | 20     | 0      | 0       |
| `useReviewLog.test.ts`   | 10     | 10     | 0      | 0       |
| **Total**                | **38** | **34** | **4**  | **0**   |

**Failed Tests:**

- `route.test.ts > returns 400 when required fields are missing`: Expected 400, got 500
- `route.test.ts > returns 500 when API key is not configured`: Error message mismatch
- `route.test.ts > returns candidates on valid request`: Expected 200, got 500
- `route.test.ts > returns empty candidates when LLM response is not valid JSON`: Expected 200, got 500

**Root Cause:** All 4 failures in `suggest/route.test.ts` are caused by the same issue — the test does NOT mock `@/lib/api-auth` (or `@/lib/supabase/server`). The `checkAuthAndRateLimit` function calls `cookies()` from `next/headers`, which throws `"cookies was called outside a request scope"` in Vitest. This causes every request to 500 before reaching the test's intended code path.

**Missing Test Files (0 coverage):**

| Module                               | Type                                                   |
| ------------------------------------ | ------------------------------------------------------ |
| `src/lib/rate-limit.ts`              | Unit tests for sliding window, IP extraction, eviction |
| `src/lib/api-auth.ts`                | Unit tests for auth check, rate limit tiers, headers   |
| `src/app/api/translate/route.ts`     | Route handler tests with mocked auth                   |
| `src/services/translationService.ts` | Service tests for header extraction, error handling    |
| `src/context/AuthContext.tsx`        | Component tests for OAuth flow, state management       |

### RULE ZERO Compliance

- [x] Files modified: All 19 files match plan scope (9 new + 10 modified)
- [x] No placeholder code: PASS — zero TODOs/FIXMEs/stubs
- [ ] Tests passing: **FAIL** — 34/38 (4 failures in `suggest/route.test.ts`)
- [x] Phase 4 recommendations addressed: N/A (no prior Phase 4 review)

---

## Items Requiring Manual Review

| #   | Item                                            | Reason                                                                                           | Confidence | Suggested Action                                                            |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------- | --------------------------------------------------------------------------- |
| 1   | **4 broken tests in `suggest/route.test.ts`**   | `checkAuthAndRateLimit` calls `cookies()` which throws outside Next.js request scope             | 98%        | Add `vi.mock('@/lib/api-auth')` to mock the auth guard in test              |
| 2   | **5 core auth modules have zero test coverage** | `rate-limit.ts`, `api-auth.ts`, `translate/route.ts`, `translationService.ts`, `AuthContext.tsx` | 90%        | Write unit tests for rate limiter and auth helper at minimum                |
| 3   | **Anonymous users see no quota indicator**      | `QuotaBadge` only renders for authenticated users                                                | 75%        | Consider showing "2/5 this hour" for anonymous users in sign-in prompt area |

---

## Evidence Log

### Architecture Evidence

```
Key Files:
  - src/lib/supabase/client.ts: OK
  - src/lib/supabase/server.ts: OK
  - src/lib/supabase/middleware.ts: OK
  - src/middleware.ts: OK
  - src/app/auth/callback/route.ts: OK
  - src/lib/rate-limit.ts: OK
  - src/lib/api-auth.ts: OK
  - src/context/AuthContext.tsx: OK
  - src/components/UserMenu.tsx: OK

Component Structure:
  - AuthProvider: exported at AuthContext.tsx:28
  - useAuth: exported at AuthContext.tsx:78
  - UserMenu: named export at UserMenu.tsx:48
  - rateLimit: exported at rate-limit.ts:42
  - getClientIp: exported at rate-limit.ts:109
  - checkAuthAndRateLimit: exported at api-auth.ts:19

API Contracts:
  - POST /api/translate: guarded at translate/route.ts:20-22, 5K cap at :34-38
  - POST /api/suggest: guarded at suggest/route.ts:57-59
  - GET /auth/callback: PKCE exchange at callback/route.ts:13

Data Flow:
  - middleware.ts:2 -> lib/supabase/middleware.ts (updateSession)
  - translate/route.ts:6, suggest/route.ts:6 -> lib/api-auth.ts
  - api-auth.ts:3 -> lib/supabase/server.ts, api-auth.ts:4 -> lib/rate-limit.ts
  - AuthContext.tsx:13 -> lib/supabase/client.ts
  - layout.tsx:4,40-41 -> AuthProvider
  - UserMenu.tsx:3,49 -> useAuth
  - Sidebar.tsx:7,237 -> UserMenu
```

### Implementation Evidence

```
Requirements:
  - FR-001: AuthContext.tsx:52-60, auth/callback/route.ts:13, UserMenu.tsx:69-81
  - FR-002: middleware.ts (no blocking), supabase/middleware.ts (refresh only)
  - FR-003: api-auth.ts:9-10,31-34,45
  - FR-004: api-auth.ts:6-7,36, rate-limit.ts:111
  - FR-005: translate/route.ts:8,34-38
  - FR-006: UserMenu.tsx:85-86 (avatar_url, full_name)
  - FR-007: AuthContext.tsx:62-66, UserMenu.tsx:91,108
  - FR-008: EditorView.tsx:49-52, suggestService.ts:27-29
  - FR-009: api-auth.ts:72-73, translationService.ts:14-21, quota-store.ts, UserMenu.tsx:36-46

Test Failures:
  - suggest/route.test.ts:50 — expects 400, gets 500 (cookies() outside scope)
  - suggest/route.test.ts:60 — error message mismatch (generic wrapper)
  - suggest/route.test.ts:69 — expects 200, gets 500 (cookies() outside scope)
  - suggest/route.test.ts:82 — expects 200, gets 500 (cookies() outside scope)
```

---

**Report generated by:** `/core:develop --verify-arch --verify-impl`
**Artifacts analyzed:** spec.md, plan.md, tasks.md
