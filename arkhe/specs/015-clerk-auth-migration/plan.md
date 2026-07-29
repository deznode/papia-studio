# Clerk Auth Migration Implementation Plan

**Spec:** 015-clerk-auth-migration
**Created:** 2026-02-23
**Architecture:** Direct replacement (Supabase → Clerk v6)

---

## Overview

1:1 migration of the auth identity layer from Supabase to Clerk. The auth boundary is well-isolated — only 6 Supabase-specific files need replacement. All business logic (rate limiting, BYOK, translation) is provider-agnostic and stays unchanged.

---

## Technical Architecture

### Auth Flow (After Migration)

```
Browser ──> ClerkProvider (session state)
         ├──> useUser() / useClerk() (client components)
         └──> clerkMiddleware() (session refresh on every request)

API Route ──> auth() from @clerk/nextjs/server
          ├──> userId present → rate limit at 50/day
          ├──> userId null    → rate limit at 5/hr by IP
          └──> BYOK header   → skip rate limiting
```

### Key Files

| File                                                         | Action  | Purpose                                           |
| ------------------------------------------------------------ | ------- | ------------------------------------------------- |
| `src/middleware.ts`                                          | REWRITE | `clerkMiddleware()` replaces `updateSession()`    |
| `src/app/layout.tsx`                                         | EDIT    | `<ClerkProvider>` replaces `<AuthProvider>`       |
| `src/lib/api-auth.ts`                                        | REWRITE | `auth()` from Clerk replaces Supabase `getUser()` |
| `src/components/UserMenu.tsx`                                | REWRITE | Clerk hooks replace custom AuthContext            |
| `src/next.config.ts`                                         | EDIT    | CSP domains: Supabase → Clerk                     |
| `.env.example`, `fly.toml`, `Dockerfile`, `deploy-skrebe.sh` | EDIT    | Env var names                                     |
| `src/lib/api-auth.test.ts`                                   | REWRITE | Mock Clerk instead of Supabase                    |
| `src/lib/supabase/*`                                         | DELETE  | 3 files                                           |
| `src/context/AuthContext.tsx`                                | DELETE  | Replaced by ClerkProvider                         |
| `src/context/AuthContext.test.ts`                            | DELETE  | No longer needed                                  |
| `src/app/auth/callback/route.ts`                             | DELETE  | Clerk handles OAuth internally                    |

### Clerk v6 API Surface Used

| API                 | Import                 | Purpose                                   |
| ------------------- | ---------------------- | ----------------------------------------- |
| `clerkMiddleware()` | `@clerk/nextjs/server` | Middleware session refresh                |
| `auth()`            | `@clerk/nextjs/server` | Server-side userId (async in v6)          |
| `useUser()`         | `@clerk/nextjs`        | Client: `isLoaded`, `isSignedIn`, `user`  |
| `useClerk()`        | `@clerk/nextjs`        | Client: `signOut()`, `redirectToSignIn()` |
| `<ClerkProvider>`   | `@clerk/nextjs`        | Root provider (static rendering default)  |

---

## Implementation Phases

### Wave 1: Foundation (packages + middleware + layout)

- Install `@clerk/nextjs`, remove Supabase packages
- Rewrite `middleware.ts` with `clerkMiddleware()`
- Replace `<AuthProvider>` with `<ClerkProvider>` in layout
- Delete Supabase client files and AuthContext

### Wave 2: Core (API auth + routes + UserMenu)

- Rewrite `api-auth.ts` to use Clerk `auth()`
- Update translate/suggest routes for new interface
- Rewrite UserMenu with Clerk hooks

### Wave 3: Config + Tests

- Update CSP headers in `next.config.ts`
- Update `.env.example`, `fly.toml`, `Dockerfile`, `deploy-skrebe.sh`
- Rewrite `api-auth.test.ts` with Clerk mocks
- Delete `AuthContext.test.ts`
- Verify: `pnpm test` + `pnpm build:web`

---

## Dependencies & Risks

### Dependencies

- Clerk free-tier account (10K MAU)
- Google OAuth configured in Clerk dashboard
- `@clerk/nextjs` ^6 (stable: 6.36.x)

### Risks

| Risk                         | Mitigation                                               |
| ---------------------------- | -------------------------------------------------------- |
| Clerk free tier limits       | 10K MAU generous for early stage; BYOK users don't count |
| CSP blocking Clerk domains   | Tested in dev before deploy                              |
| `auth()` async behavior (v6) | All call sites properly `await`ed                        |

---

## Decision Rationale

**Selected Approach:** Direct replacement

**Alternatives Considered:**

1. Auth.js v5 — Free, no external dependency, but requires own database adapter and more setup
2. Better Auth — Growing fast, TypeScript-first, but younger library with recent CVE

**Key Factors:**

- Fastest to ship (pre-built components, no database needed)
- 10K MAU free tier covers early-stage needs
- Clerk v6 has excellent Next.js 15 App Router support
- Google OAuth is a dashboard checkbox, not code
