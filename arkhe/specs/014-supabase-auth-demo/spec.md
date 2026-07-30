# Supabase Auth with Rate-Limited Demo Access

**Spec ID:** 014-supabase-auth-demo
**Status:** Complete
**Created:** 2026-02-22

---

## Summary

Add Supabase Auth (Google OAuth) with tiered rate limiting so the deployed Skrebe app can safely expose the Gemini API key. Authenticated users get 50 translations/day; anonymous demo users get 5/hour per IP. Documents remain local (IndexedDB).

---

## Functional Requirements

### FR-001: Google OAuth Sign-In

Users can sign in via Google OAuth through Supabase Auth.

- [x] "Sign in" button visible in sidebar footer
- [x] Clicking triggers Google OAuth flow via Supabase PKCE
- [x] After success, user is redirected back to app with active session
- [x] Session persists across page refreshes (cookie-based)

### FR-002: Anonymous Demo Access

All pages remain accessible without login. API routes are rate-limited.

- [x] Home, editor, settings, papia routes load without authentication
- [x] Documents (IndexedDB) work identically without login
- [x] Only `/api/translate` and `/api/suggest` are rate-limited

### FR-003: Authenticated Rate Limiting

Authenticated users get 50 translations per rolling 24-hour window.

- [x] Rate limit keyed by Supabase user ID
- [x] 429 response when limit exceeded with retry info
- [x] Clear error message: "Daily limit reached (50/day). Resets in X hours."

### FR-004: Anonymous Rate Limiting

Anonymous users get 5 translations per rolling 1-hour window.

- [x] Rate limit keyed by client IP (`fly-client-ip` header)
- [x] 429 response when limit exceeded
- [x] Error message prompts sign-in: "Sign in for higher limits (50/day)"

### FR-005: Input Size Validation

Translation requests capped at 5,000 characters.

- [x] Requests exceeding 5,000 chars return 400 error
- [x] Error message: "Text exceeds 5,000 character limit"
- [x] Applies to both authenticated and anonymous users

### FR-006: User Identity Display

Authenticated user's identity shown in sidebar footer.

- [x] Google avatar (or initial fallback) replaces "TU" mock
- [x] User name displayed (expanded sidebar)
- [x] "Sign out" action available

### FR-007: Sign Out

Users can sign out, reverting to anonymous mode.

- [x] Clicking "Sign out" clears Supabase session
- [x] UI reverts to "Sign in" button
- [x] Rate limiting switches to IP-based (anonymous tier)

### FR-008: Rate Limit Error Feedback

Clear, actionable error messages when limits are hit.

- [x] Translation service surfaces 429 errors via toast
- [x] Suggest service degrades silently (existing behavior)
- [x] Error messages differentiate by tier (anonymous vs authenticated)

### FR-009: Usage Quota Display

Show remaining translation quota in the UI.

- [x] API responses include `X-RateLimit-Remaining` and `X-RateLimit-Limit` headers
- [x] Client reads headers and displays quota (e.g., "3/50 translations today")
- [x] Display updates after each translation request
- [x] Placement: subtle indicator near translate button or sidebar footer

---

## Constraints

- Documents stay local (IndexedDB) — no data migration
- Supabase for Auth only (no custom DB tables for MVP)
- In-memory rate limiting (single Fly.io instance)
- `NEXT_PUBLIC_*` vars safe to expose (anon key is public by design)
- `NEXT_PUBLIC_*` must be build-time injected via Dockerfile ARG+ENV
