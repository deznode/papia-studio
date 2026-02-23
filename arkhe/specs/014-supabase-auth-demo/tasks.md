# Tasks — 014-supabase-auth-demo

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1["Wave 1 — Foundation"]
        T-01["T-01: Install deps"]
        T-02["T-02: Supabase clients"]
        T-03["T-03: Rate limiter"]
        T-04["T-04: Env config"]
    end

    subgraph Wave2["Wave 2 — Auth Infrastructure"]
        T-05["T-05: Next.js middleware"]
        T-06["T-06: OAuth callback"]
        T-07["T-07: API auth helper"]
        T-08["T-08: AuthContext"]
    end

    subgraph Wave3["Wave 3 — Integration"]
        T-09["T-09: Guard API routes"]
        T-10["T-10: UserMenu component"]
        T-11["T-11: Root layout"]
    end

    subgraph Wave4["Wave 4 — UI Polish"]
        T-12["T-12: Sidebar integration"]
        T-13["T-13: Client error handling"]
        T-14["T-14: Quota display"]
    end

    T-01 --> T-02
    T-02 --> T-05
    T-02 --> T-06
    T-02 --> T-07
    T-02 --> T-08
    T-03 --> T-07
    T-07 --> T-09
    T-08 --> T-10
    T-08 --> T-11
    T-10 --> T-12
    T-09 --> T-13
    T-09 --> T-14
    T-10 --> T-14
```

## Summary

| Wave | Tasks | Effort |
|------|-------|--------|
| 1 | T-01, T-02, T-03, T-04 | S+M+M+S = ~6h |
| 2 | T-05, T-06, T-07, T-08 | S+S+M+M = ~6h |
| 3 | T-09, T-10, T-11 | S+M+S = ~4h |
| 4 | T-12, T-13, T-14 | S+S+M = ~4h |
| **Total** | **14 tasks** | **~20h** |

---

## T-01: Install Supabase dependencies

**Type**: task
**Priority**: P1
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Status**: SELECTED
**Files**: `packages/skrebe-web/package.json`

### Description
Add `@supabase/supabase-js` and `@supabase/ssr` to skrebe-web.

### Acceptance Criteria
- [ ] Both packages appear in package.json dependencies
- [ ] `pnpm install` succeeds without errors

---

## T-02: Create Supabase client utilities

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-01
**Wave**: 1
**Status**: SELECTED
**Files**: `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`

### Description
Create three Supabase client files following `@supabase/ssr` best practices:
- `client.ts` — Browser client using `createBrowserClient()`
- `server.ts` — Server client using `createServerClient()` with `getAll`/`setAll` cookie API
- `middleware.ts` — Session refresh logic for Next.js middleware

### Acceptance Criteria
- [ ] Browser client reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Server client uses `cookies()` from `next/headers` with `getAll`/`setAll` (NOT `get`/`set`/`remove`)
- [ ] Middleware helper sets cookies on both `request.cookies` AND `supabaseResponse.cookies`
- [ ] `getUser()` called in middleware to trigger token refresh

### Technical Notes
- Follow exact pattern from Supabase SSR docs (2025-2026)
- Server client `setAll` wraps in try/catch for Server Component safety

---

## T-03: Implement rate limiter

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: none
**Wave**: 1
**Status**: SELECTED
**Files**: `src/lib/rate-limit.ts`

### Description
Create in-memory IP/user-based rate limiter with two tiers:
- Anonymous: 5 requests / 1 hour (keyed by IP)
- Authenticated: 50 requests / 24 hours (keyed by user ID)

### Acceptance Criteria
- [ ] `rateLimit(key, limit, windowMs)` returns `{ allowed, remaining, limit, resetAt, retryAfterSeconds }`
- [ ] `getClientIp(request)` extracts IP from `fly-client-ip` > rightmost non-private XFF > `'unknown'`
- [ ] `MAX_STORE_SIZE = 10_000` cap prevents memory exhaustion
- [ ] Periodic cleanup (60s interval) evicts expired entries
- [ ] Size-based eviction when over MAX_STORE_SIZE

### Technical Notes
- Use `fly-client-ip` as primary (set by Fly.io, not client-controllable)
- For XFF, use rightmost non-private IP (leftmost is client-spoofable)
- Private IP ranges: 10.x, 172.16-31.x, 192.168.x

---

## T-04: Update env configuration

**Type**: task
**Priority**: P1
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Status**: SELECTED
**Files**: `.env.example`, `Dockerfile`, `fly.toml`

### Description
Add Supabase environment variables to .env.example, Dockerfile (build args), and fly.toml (build.args section).

### Acceptance Criteria
- [ ] `.env.example` documents `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Dockerfile has `ARG` + `ENV` for both variables in the builder stage
- [ ] `fly.toml` has `[build.args]` section with placeholder values
- [ ] No secrets or real keys in any committed file

---

## T-05: Add Next.js middleware

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: T-02
**Wave**: 2
**Status**: SELECTED
**Files**: `src/middleware.ts`

### Description
Create Next.js middleware that refreshes Supabase auth tokens on every navigation. Does NOT block any routes (demo mode).

### Acceptance Criteria
- [ ] Calls `updateSession()` from Supabase middleware util
- [ ] Matcher excludes `_next/static`, `_next/image`, favicon, images
- [ ] Does NOT redirect or block any routes
- [ ] Token refresh works (expired sessions re-validated)

---

## T-06: Add OAuth callback route

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: T-02
**Wave**: 2
**Status**: SELECTED
**Files**: `src/app/auth/callback/route.ts`

### Description
Create GET route handler at `/auth/callback` that exchanges OAuth authorization code for a session (PKCE flow).

### Acceptance Criteria
- [ ] Calls `supabase.auth.exchangeCodeForSession(code)` on valid code
- [ ] Redirects to `/` on success
- [ ] Redirects to `/` on error (graceful degradation)
- [ ] Supports `?next=` parameter for redirect after login

---

## T-07: Create API auth helper

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-02, T-03
**Wave**: 2
**Status**: SELECTED
**Files**: `src/lib/api-auth.ts`

### Description
Create shared `checkAuthAndRateLimit(request)` helper for API routes. Uses `getUser()` to check auth, applies appropriate rate limit tier.

### Acceptance Criteria
- [ ] Uses `supabase.auth.getUser()` (NOT `getSession()`)
- [ ] Authenticated users: rate limited at 50/day by user ID
- [ ] Anonymous users: rate limited at 5/hr by IP
- [ ] Returns `{ user, remaining, limit, errorResponse? }`
- [ ] 429 response includes `Retry-After`, `X-RateLimit-Remaining`, `X-RateLimit-Limit`, `X-RateLimit-Reset` headers
- [ ] Different error messages for anonymous vs authenticated

---

## T-08: Create AuthContext

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-02
**Wave**: 2
**Status**: SELECTED
**Files**: `src/context/AuthContext.tsx`

### Description
Create React context for auth state following existing ThemeContext/SettingsContext pattern.

### Acceptance Criteria
- [ ] `'use client'` directive
- [ ] Provides `user`, `loading`, `signInWithGoogle()`, `signOut()`
- [ ] Listens to `onAuthStateChange` for session updates
- [ ] `useAuth()` hook throws if used outside provider
- [ ] `loading` state prevents flash (like `isHydrated` in SettingsContext)

### Technical Notes
- Follow exact structural pattern from `ThemeContext.tsx`: createContext null, named provider, typed hook with guard
- Use `useMemo` for stable context value

---

## T-09: Guard API routes

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: T-07
**Wave**: 3
**Status**: SELECTED
**Files**: `src/app/api/translate/route.ts`, `src/app/api/suggest/route.ts`

### Description
Add auth/rate-limit guard to translate and suggest API routes. Add 5,000 character input cap to translate route.

### Acceptance Criteria
- [ ] Both routes call `checkAuthAndRateLimit(request)` at top of POST handler
- [ ] Return errorResponse immediately if rate-limited
- [ ] Translate route rejects text > 5,000 chars with 400 status
- [ ] Successful responses include `X-RateLimit-Remaining` and `X-RateLimit-Limit` headers
- [ ] `/api/health` unchanged (remains public)

---

## T-10: Create UserMenu component

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-08
**Wave**: 3
**Status**: SELECTED
**Files**: `src/components/UserMenu.tsx`

### Description
Create UserMenu component with two states: signed-out (sign-in button) and signed-in (avatar + sign-out).

### Acceptance Criteria
- [ ] Signed out: ghost-style "Sign in" button matching existing sidebar button styles
- [ ] Signed in: Google avatar (28px, rounded-lg) or initial fallback
- [ ] Signed in: user name displayed
- [ ] Signed in: "Sign out" action button
- [ ] `loading` state returns null (no flash)
- [ ] Supports `isCollapsed` prop for sidebar collapsed state

### Technical Notes
- Use `useAuth()` hook for state
- Follow Skrebe design system: oklch colors, Inter font, minimal chrome
- Avatar sizing: `w-7 h-7 rounded-lg` (matches existing "TU" block)

---

## T-11: Update root layout with AuthProvider

**Type**: task
**Priority**: P1
**Effort**: S
**Dependencies**: T-08
**Wave**: 3
**Status**: SELECTED
**Files**: `src/app/layout.tsx`

### Description
Add `AuthProvider` to the root layout, wrapping inside `ThemeProvider`.

### Acceptance Criteria
- [ ] `AuthProvider` wraps `SettingsProvider` (inside `ThemeProvider`)
- [ ] Import added for `AuthContext`
- [ ] App renders without errors
- [ ] No hydration mismatches

---

## T-12: Integrate UserMenu into Sidebar

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: T-10
**Wave**: 4
**Status**: SELECTED
**Files**: `src/components/Sidebar.tsx`

### Description
Replace the hardcoded "TU" / "Kriolu Project" / "Pro Translator" mock avatar in SidebarFooter with the UserMenu component.

### Acceptance Criteria
- [ ] Mock "TU" avatar block removed (both expanded and collapsed states)
- [ ] `UserMenu` renders in its place
- [ ] Collapsed sidebar shows compact avatar/sign-in
- [ ] ThemeToggle, Settings link, and collapse button remain unchanged

---

## T-13: Handle 429/400 errors in client services

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: T-09
**Wave**: 4
**Status**: SELECTED
**Files**: `src/services/translationService.ts`, `src/services/suggestService.ts`

### Description
Update client services to handle 429 (rate limit) and 400 (text too long) responses with descriptive error messages.

### Acceptance Criteria
- [ ] `translationService.ts`: 429 throws with server error message (contains tier-specific text)
- [ ] `translationService.ts`: 400 throws with "text too long" message
- [ ] `suggestService.ts`: 429 returns empty array (existing silent behavior)
- [ ] Toast notifications display the error messages to the user

---

## T-14: Add usage quota display

**Type**: feature
**Priority**: P2
**Effort**: M
**Dependencies**: T-09, T-10
**Wave**: 4
**Status**: SELECTED
**Files**: `src/components/UserMenu.tsx`, `src/services/translationService.ts`

### Description
Show remaining translation quota in the UI by reading rate limit headers from API responses.

### Acceptance Criteria
- [ ] Translation API responses include `X-RateLimit-Remaining` and `X-RateLimit-Limit` headers
- [ ] Client reads these headers after translation requests
- [ ] Quota displayed subtly (e.g., "3/50 today" or "2/5 this hour" in sidebar footer)
- [ ] Display updates after each translation request
- [ ] Graceful degradation if headers are missing
