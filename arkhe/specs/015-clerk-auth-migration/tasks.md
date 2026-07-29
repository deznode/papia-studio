# Clerk Auth Migration Tasks

**Spec:** 015-clerk-auth-migration
**Total Tasks:** 7
**Estimated Effort:** ~4-5 hours

---

## Wave 1 (Foundation — No Dependencies)

### T-01: Install Clerk, remove Supabase packages

**Type**: task
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/package.json`, `pnpm-lock.yaml`

#### Description

Add `@clerk/nextjs` (^6), remove `@supabase/ssr` and `@supabase/supabase-js`. Run `pnpm install`.

#### Acceptance Criteria

- [x] `@clerk/nextjs` ^6 in dependencies
- [x] `@supabase/ssr` removed
- [x] `@supabase/supabase-js` removed
- [x] `pnpm install` succeeds

#### Technical Notes

Use `pnpm add @clerk/nextjs` then `pnpm remove @supabase/ssr @supabase/supabase-js` in `packages/skrebe-web`.

---

### T-02: Delete Supabase files, rewrite middleware and layout

**Type**: refactor
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `src/middleware.ts`, `src/app/layout.tsx`, `src/lib/supabase/*`, `src/context/AuthContext.tsx`, `src/context/AuthContext.test.ts`, `src/app/auth/callback/route.ts`

#### Description

1. Delete all Supabase client files (`src/lib/supabase/client.ts`, `server.ts`, `middleware.ts`)
2. Delete `src/context/AuthContext.tsx` and `src/context/AuthContext.test.ts`
3. Delete `src/app/auth/callback/route.ts`
4. Rewrite `src/middleware.ts` with `clerkMiddleware()`
5. Replace `<AuthProvider>` with `<ClerkProvider>` in `src/app/layout.tsx`

#### Acceptance Criteria

- [x] All 6 Supabase/AuthContext files deleted
- [x] `middleware.ts` uses `clerkMiddleware()` from `@clerk/nextjs/server`
- [x] `layout.tsx` uses `<ClerkProvider>` from `@clerk/nextjs`
- [x] No remaining imports from `@supabase/*` or `@/context/AuthContext`

#### Technical Notes

- `clerkMiddleware()` needs no route protection (all routes public)
- Use Clerk standard matcher pattern (skip static, run for API)
- `<ClerkProvider>` wraps inside `<ThemeProvider>`, replacing `<AuthProvider>`
- No `dynamic` prop needed on ClerkProvider

---

## Wave 2 (Core Logic — Depends on Wave 1)

### T-03: Rewrite api-auth.ts for Clerk

**Type**: refactor
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-02]
**Wave**: 2
**Files**: `src/lib/api-auth.ts`

#### Description

Replace Supabase `createClient()` + `getUser()` with Clerk `auth()` (async in v6). Change interface from `user: User | null` to `userId: string | null`.

#### Acceptance Criteria

- [x] Imports `auth` from `@clerk/nextjs/server`
- [x] Uses `await auth()` to get `userId`
- [x] Rate limit key: `user:${userId}` for authenticated, `ip:${ip}` for anonymous
- [x] Interface returns `userId: string | null` instead of `user: User | null`
- [x] No Supabase imports remain

#### Technical Notes

- `auth()` is async in Clerk v6 — must `await`
- The `AuthResult` interface changes: `user: User | null` → `userId: string | null`
- Rate limiting logic, IP extraction, and error formatting stay identical

---

### T-04: Update API routes and rewrite UserMenu

**Type**: refactor
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-03]
**Wave**: 2
**Files**: `src/app/api/translate/route.ts`, `src/app/api/suggest/route.ts`, `src/components/UserMenu.tsx`

#### Description

1. Update translate/suggest routes: `authResult.user` → `authResult.userId`
2. Rewrite UserMenu to use Clerk hooks (`useUser()`, `useClerk()`) instead of custom `useAuth()`

#### Acceptance Criteria

- [x] translate/suggest routes use `authResult.userId` (no `.user` references)
- [x] UserMenu uses `useUser()` for profile data (`fullName`, `imageUrl`, `primaryEmailAddress`)
- [x] UserMenu uses `useClerk()` for `signOut()` and `redirectToSignIn()`
- [x] Sign out calls `removeGeminiApiKey()` before `clerk.signOut()`
- [x] QuotaBadge unchanged

#### Technical Notes

- Clerk user data mapping: `user.fullName`, `user.imageUrl`, `user.primaryEmailAddress?.emailAddress`
- `isLoaded` replaces `loading`, `isSignedIn` replaces `!!user`
- Neither API route reads user properties — they only care about rate limit results

---

## Wave 3 (Config + Tests — Depends on Wave 2)

### T-05: Update CSP headers

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 3
**Files**: `src/next.config.ts`

#### Description

Replace Supabase domains with Clerk domains in CSP directives.

#### Acceptance Criteria

- [x] `*.supabase.co` removed from `connect-src`
- [x] `*.clerk.accounts.dev`, `*.clerk.com` added to `connect-src`
- [x] `img.clerk.com` added to `img-src`
- [x] `*.clerk.accounts.dev` added to `script-src`
- [x] `worker-src 'self' blob:` added
- [x] `frame-src https://challenges.cloudflare.com` added

#### Technical Notes

- Keep `https://*.modal.run` in connect-src (for Papia ASR)
- Keep dev-mode exceptions (`ws://localhost:*`, `'unsafe-eval'`)
- Keep `https://lh3.googleusercontent.com` in img-src (Google avatars)

---

### T-06: Update deployment config

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 3
**Files**: `.env.example`, `fly.toml`, `Dockerfile`, `scripts/deploy-skrebe.sh`

#### Description

Replace Supabase env vars with Clerk equivalents in all deployment files.

#### Acceptance Criteria

- [x] `.env.example` has `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`
- [x] `fly.toml` build args: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- [x] `fly.toml` comment: `fly secrets set CLERK_SECRET_KEY=...`
- [x] Dockerfile ARG/ENV for `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- [x] `deploy-skrebe.sh` checks for `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`
- [x] No Supabase references remain in any deployment file

#### Technical Notes

- `CLERK_SECRET_KEY` is runtime-only (not a build arg) — set via `fly secrets`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` must be a build arg (inlined by Next.js at build time)

---

### T-07: Rewrite tests

**Type**: test
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-03, T-04]
**Wave**: 3
**Files**: `src/lib/api-auth.test.ts`

#### Description

Rewrite api-auth tests to mock Clerk `auth()` instead of Supabase `createClient()`. Same test cases, different mocks.

#### Acceptance Criteria

- [x] Mocks `@clerk/nextjs/server` with `auth()` returning `{ userId }` or `{ userId: null }`
- [x] All 7 existing test cases preserved (auth rate limit, anon rate limit, 429 responses, headers)
- [x] `AuthContext.test.ts` already deleted in T-02
- [x] `pnpm test` passes (all tests)
- [x] `pnpm build:web` succeeds

#### Technical Notes

- Mock pattern: `vi.mock('@clerk/nextjs/server', () => ({ auth: vi.fn() }))`
- `auth()` returns `Promise<{ userId: string | null }>` in v6
- Other test files (translate/suggest routes, suggestService, etc.) don't mock Supabase directly

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - Foundation]
        T-01[T-01: Install Clerk packages]
        T-02[T-02: Delete Supabase + middleware + layout]
    end

    subgraph Wave2[Wave 2 - Core Logic]
        T-03[T-03: Rewrite api-auth.ts]
        T-04[T-04: Update routes + UserMenu]
    end

    subgraph Wave3[Wave 3 - Config + Tests]
        T-05[T-05: Update CSP]
        T-06[T-06: Update deploy config]
        T-07[T-07: Rewrite tests]
    end

    T-01 --> T-03
    T-02 --> T-03
    T-02 --> T-05
    T-02 --> T-06
    T-03 --> T-04
    T-03 --> T-07
    T-04 --> T-07
```

---

## Summary

| Wave      | Tasks            | Effort     | Dependencies |
| --------- | ---------------- | ---------- | ------------ |
| 1         | T-01, T-02       | S, S       | none         |
| 2         | T-03, T-04       | S, M       | Wave 1       |
| 3         | T-05, T-06, T-07 | S, S, S    | Wave 2       |
| **Total** | 7                | ~4-5 hours |              |
