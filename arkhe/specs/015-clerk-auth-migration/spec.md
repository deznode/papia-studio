# Clerk Auth Migration Specification

**ID:** 015-clerk-auth-migration
**Created:** 2026-02-23
**Status:** Complete

---

## Overview

Replace Supabase Auth with Clerk (`@clerk/nextjs@6`) for identity management. Supabase free tier is maxed at 2 projects; Skrebe uses no Supabase database (local-first with Dexie). Clerk provides 10K MAU free tier with no project limits.

---

## Requirements

### FR-001: Replace Supabase identity with Clerk

**Description:** All authentication (sign in, sign out, session management) uses Clerk instead of Supabase.
**Acceptance Criteria:**

- [ ] `@supabase/ssr` and `@supabase/supabase-js` removed from dependencies
- [ ] `@clerk/nextjs` (^6) installed
- [ ] All Supabase client files deleted (`src/lib/supabase/*`)
- [ ] OAuth callback route deleted (Clerk handles internally)

### FR-002: Google OAuth sign-in preserved

**Description:** Users can sign in with Google, same as before.
**Acceptance Criteria:**

- [ ] Google sign-in works via Clerk (configured in Clerk dashboard)
- [ ] UserMenu shows sign-in button for anonymous users
- [ ] UserMenu shows avatar, name, and sign-out for authenticated users

### FR-003: Rate limiting unchanged

**Description:** Authenticated users get 50 req/day, anonymous get 5 req/hr. BYOK users bypass limits.
**Acceptance Criteria:**

- [ ] Rate limit key uses Clerk `userId` for authenticated users
- [ ] Rate limit key uses IP for anonymous users
- [ ] BYOK users bypass rate limiting entirely
- [ ] 429 responses include correct messages and headers

### FR-004: Middleware session management

**Description:** Clerk middleware handles session refresh on every request.
**Acceptance Criteria:**

- [ ] `clerkMiddleware()` replaces Supabase `updateSession()`
- [ ] All routes remain public (no route protection — auth is opt-in for rate limits)

### FR-005: CSP headers updated

**Description:** Content Security Policy allows Clerk domains and blocks Supabase domains.
**Acceptance Criteria:**

- [ ] `*.supabase.co` removed from CSP
- [ ] Clerk domains added (`*.clerk.accounts.dev`, `*.clerk.com`, `img.clerk.com`)
- [ ] No CSP violations in browser console

### FR-006: Deployment config updated

**Description:** Dockerfile, fly.toml, and deploy script reference Clerk env vars.
**Acceptance Criteria:**

- [ ] `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` as build arg (inlined at build time)
- [ ] `CLERK_SECRET_KEY` as Fly.io runtime secret
- [ ] Deploy script checks for both vars

### FR-007: Tests pass

**Description:** All existing test cases continue to pass with Clerk mocks.
**Acceptance Criteria:**

- [ ] `api-auth.test.ts` mocks Clerk `auth()` instead of Supabase
- [ ] AuthContext.test.ts deleted (AuthContext removed)
- [ ] `pnpm test` passes (all 289+ tests)
- [ ] `pnpm build:web` succeeds

---

## Constraints

### Security

- No secrets exposed in client-side code
- `CLERK_SECRET_KEY` is server-only (never in `NEXT_PUBLIC_*`)
- CSP prevents unauthorized script/connection sources

### Compatibility

- No changes to rate limiting behavior or BYOK flow
- API response format unchanged for translate/suggest routes
- QuotaBadge continues to display usage correctly

### Dependencies

- Clerk dashboard account (free tier)
- Google OAuth configured in Clerk dashboard
- `@clerk/nextjs` ^6 (latest stable: 6.36.x)
