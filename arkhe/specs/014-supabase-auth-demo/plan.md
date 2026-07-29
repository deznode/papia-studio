# Supabase Auth — Implementation Plan

**Spec:** 014-supabase-auth-demo
**Status:** Complete
**Created:** 2026-02-22
**Approach:** Pragmatic — Supabase Auth + in-memory rate limiting + minimal UI

---

## Architecture

### Auth Flow

```
Browser → "Sign in" button → Supabase OAuth (Google) → PKCE callback → Session cookie set
```

### API Request Flow

```
Client request → Next.js middleware (refresh token) → API route → checkAuthAndRateLimit()
  ├─ Authenticated user → rate limit by user ID (50/day) → Gemini API
  └─ Anonymous user → rate limit by IP (5/hr) → Gemini API
```

### Key Design Decisions

1. **`@supabase/ssr`** (not deprecated `auth-helpers-nextjs`) with `getAll`/`setAll` cookie API
2. **`getUser()` for server-side auth** (not `getSession()` — validates against Supabase server)
3. **In-memory rate limiter** with `MAX_STORE_SIZE` cap (10K entries) — sufficient for single Fly.io instance
4. **IP extraction** via `fly-client-ip` header (set by Fly.io, not spoofable)
5. **`NEXT_PUBLIC_*` as Docker build ARG+ENV** (Next.js inlines at build time, runtime injection doesn't work)

### Security

- Supabase anon key is safe to expose (public by design, protected by RLS)
- No `service_role` key used or exposed
- Rate limiter uses rightmost non-private IP from XFF (leftmost is client-spoofable)

---

## New Files

| File                             | Purpose                                 |
| -------------------------------- | --------------------------------------- |
| `src/lib/supabase/client.ts`     | Browser Supabase client                 |
| `src/lib/supabase/server.ts`     | Server Supabase client (Route Handlers) |
| `src/lib/supabase/middleware.ts` | Session refresh logic                   |
| `src/middleware.ts`              | Next.js middleware entry point          |
| `src/app/auth/callback/route.ts` | OAuth PKCE callback                     |
| `src/lib/rate-limit.ts`          | In-memory IP/user rate limiter          |
| `src/lib/api-auth.ts`            | Shared auth + rate limit helper         |
| `src/context/AuthContext.tsx`    | React auth state provider               |
| `src/components/UserMenu.tsx`    | Login/profile UI component              |

## Modified Files

| File                                 | Change                                       |
| ------------------------------------ | -------------------------------------------- |
| `package.json`                       | Add `@supabase/supabase-js`, `@supabase/ssr` |
| `src/app/layout.tsx`                 | Wrap with `AuthProvider`                     |
| `src/app/api/translate/route.ts`     | Add auth/rate-limit guard + 5K char cap      |
| `src/app/api/suggest/route.ts`       | Add auth/rate-limit guard                    |
| `src/components/Sidebar.tsx`         | Replace mock avatar with `UserMenu`          |
| `src/services/translationService.ts` | Handle 429/400 responses                     |
| `src/services/suggestService.ts`     | Handle 429 responses                         |
| `.env.example`                       | Add Supabase env vars                        |
| `Dockerfile`                         | Add ARG+ENV for NEXT*PUBLIC_SUPABASE*\*      |
| `fly.toml`                           | Add [build.args] section                     |

## External Setup (Manual)

1. Create Supabase project (us-east-1)
2. Enable Google OAuth provider
3. Set redirect URLs in Supabase dashboard
4. Create Google Cloud OAuth 2.0 Client ID
5. Set Fly.io secrets (`fly secrets set ...`)
