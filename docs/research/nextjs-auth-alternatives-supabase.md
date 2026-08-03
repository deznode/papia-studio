---
slug: nextjs-auth-alternatives-supabase
title: Next.js Authentication Alternatives to Supabase Auth (2025/2026)
aliases:
  [
    "nextjs authentication comparison",
    "auth alternatives nextjs",
    "clerk vs nextauth vs supabase",
    "nextjs auth 2026",
  ]
tags:
  [
    "authentication",
    "nextjs",
    "auth",
    "clerk",
    "nextauth",
    "better-auth",
    "supabase",
    "firebase",
    "auth0",
    "workos",
    "supertokens",
  ]
promoted_at: 2026-02-23T04:18:51.672835Z
last_refreshed: 2026-02-23T03:00:34.510734+00:00
sources: []
---

## <!-- AUTO-GENERATED: Start -->

slug: nextjs-auth-alternatives-supabase
title: Next.js Authentication Alternatives to Supabase Auth (2025/2026)
aliases:

- nextjs authentication comparison
- auth alternatives nextjs
- clerk vs nextauth vs supabase
- nextjs auth 2025
  tags:
- authentication
- nextjs
- auth
- clerk
- nextauth
- better-auth
- supabase
- firebase
- auth0
- workos
- supertokens
  researched_at: 2026-02-22T00:00:00.000Z
  expires_at: 2026-03-24T00:00:00.000Z
  sources:
- url: https://workos.com/blog/top-authentication-solutions-nextjs-2026
  title: "Top 5 authentication solutions for secure Next.js apps in 2026 — WorkOS"
- url: https://www.reddit.com/r/nextjs/comments/1r6ak7z/whats_your_preferred_auth_setup_in_2026_for_nextjs/
  title: "What's your preferred auth setup in 2026 for Next.js? (Reddit)"
- url: https://designrevision.com/blog/auth-providers-compared
  title: "Best Auth Provider Comparison: Clerk vs Auth0 vs Supabase vs Firebase (2026)"
- url: https://betterstack.com/community/guides/scaling-nodejs/better-auth-vs-nextauth-authjs-vs-autho
  title: "Better Auth vs NextAuth (Auth.js) vs Auth0 — Better Stack"
- url: https://www.wisp.blog/blog/authjs-vs-betterauth-for-nextjs-a-comprehensive-comparison
  title: "Auth.js vs BetterAuth for Next.js: A Comprehensive Comparison"
- url: https://clerk.com/changelog/2026-02-05-new-plans-more-value
  title: "Clerk: New plans, more value (Feb 2026)"
- url: https://supertokens.com/blog/clerk-pricing-the-complete-guide
  title: "Clerk Pricing - The Complete Guide — SuperTokens"
- url: https://workos.com/compare/auth0
  title: "WorkOS vs Auth0 pricing comparison"
- url: https://www.better-auth.com/
  title: "Better Auth — official site"
- url: https://supertokens.com/blog/supertokens-on-vercel
  title: "Deploying SuperTokens on Vercel with Next.js"
- url: https://authjs.dev/getting-started/migrating-to-v5
  title: "Auth.js v5 Migration Guide"

---

# Next.js Authentication Alternatives to Supabase Auth (2025/2026)

## Overview

The Next.js authentication landscape in 2025–2026 is more mature and competitive than ever, driven by three major forces: the wide adoption of the App Router (React Server Components, Edge Middleware), a critical CVE (CVE-2025-29927) that exposed middleware-only auth as insufficient, and growing cost sensitivity around per-MAU SaaS pricing models.

There are two fundamental tiers of alternatives to Supabase Auth:

1. **Self-hosted / open-source libraries** — you own the auth logic, session storage, and user data. These run inside your Next.js app or as a sidecar. Examples: Auth.js (NextAuth v5), Better Auth, SuperTokens OSS.
2. **Managed auth services (SaaS)** — a third-party cloud handles identity. Examples: Clerk, Auth0, WorkOS, Firebase Auth.

The community trend as of early 2026 is notably shifting toward **Better Auth** for OSS self-hosted and **Clerk** for managed. Reddit's `/r/nextjs` discussions from February 2026 show Better Auth dominating OSS recommendations, while Clerk leads managed.

---

## Key Concepts

- **MAU (Monthly Active User)**: Unit most SaaS providers bill by — a unique user who authenticates at least once per month.
- **App Router compatibility**: Next.js 13+ App Router uses React Server Components and Edge Middleware; auth solutions must work in RSC and Edge contexts.
- **CVE-2025-29927**: A critical (CVSS 9.1) Next.js middleware bypass vulnerability (March 2025) that affected versions 11.1.4–15.2.2. It highlighted that middleware-only auth guards are insufficient — session validation must also happen at the data/action layer.
- **Auth.js (NextAuth v5)**: The rebrand of NextAuth. The project is now maintained under "Better Auth Inc." as of 2026 per authjs.dev docs.

---

## Candidates Compared

### 1. Auth.js / NextAuth v5 (formerly NextAuth.js)

**Type:** Open-source library, self-hosted
**Pricing:** Free forever (MIT license)
**Hosting:** Self-hosted (runs inside your Next.js app)
**Social login:** 80+ OAuth providers (Google, GitHub, Discord, etc.)
**Community:** Very large — the most popular OSS auth for Next.js historically

**What's new in v5:**

- Single universal `auth()` function works in Server Components, Route Handlers, Middleware (now `proxy.ts` in Next.js 16), and Server Actions — replacing the fragmented `getServerSession`, `useSession`, `getToken` API surface.
- Edge-compatible by default.
- App Router-first (Pages Router still supported).
- Configuration centralised in `auth.ts` at project root.
- `next-auth@beta` / `next-auth@5` on npm; the v5 branch is beta but considered stable enough for production by many developers as of late 2025.

**Setup example (auth.ts):**

```typescript
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
  ],
  pages: { signIn: "/login" },
});
```

**Pros:**

- Completely free, no per-user costs ever
- 80+ built-in OAuth providers
- Full App Router / RSC / Edge support in v5
- Bring your own database via adapters (Prisma, Drizzle, Kysely, etc.)
- Large community and long track record

**Cons:**

- No built-in UI components — you build your own login forms
- Email/password requires custom implementation (Credentials provider is verbose)
- v5 still technically in beta; migration from v4 has some breaking changes
- Documentation has historically been criticized as confusing (improving in v5)
- No built-in MFA — requires custom implementation
- You manage your own session database/table
- Still v4-era code examples dominate search results, causing confusion

**Best for:** Projects that want full control, zero cost at any scale, and are comfortable building their own auth UI.

---

### 2. Better Auth

**Type:** Open-source library, self-hosted
**Pricing:** Free (MIT) — "Better Auth Infrastructure" (cloud/managed) is in waitlist as of early 2026
**Hosting:** Self-hosted (runs in your Next.js app)
**Social login:** Google, GitHub, Discord, and others via OAuth plugins
**Community:** Growing rapidly — ~300K weekly npm downloads as of early 2026; the top Reddit recommendation for OSS auth as of February 2026

**Overview:**
Better Auth emerged in 2024 as a TypeScript-first alternative to Auth.js, designed to fix its pain points. It has a plugin architecture, type-safe APIs, and built-in support for advanced flows from day one.

**Notable features:**

- TypeScript-first with full type inference
- Plugin architecture: passkeys, magic links, TOTP MFA, API keys, organizations/multi-tenancy, phone OTP
- Database-agnostic adapters (Prisma, Drizzle, Mongoose, etc.)
- Session management with JWT or database sessions
- Works in Next.js App Router, Edge, and Server Actions
- Migration path from Auth.js without schema changes

**Note on security:** CVE-2025-61928 (Feb 2026) — a flaw in the API keys plugin that allowed unauthenticated attackers to generate privileged API keys. This was specific to the API Keys plugin and has been patched. It's a sign of the library's rapid growth potentially outpacing security review, though the core auth flow was not affected.

**Setup example:**

```typescript
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export const auth = betterAuth({
  database: new Pool({ connectionString: process.env.DATABASE_URL }),
  emailAndPassword: { enabled: true },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    },
  },
});
```

**Pros:**

- Free, self-hosted, no per-user costs
- TypeScript-first with excellent DX — better type safety than Auth.js
- Email/password built in (unlike Auth.js which requires custom setup)
- MFA, passkeys, magic links, API keys via plugins
- Cleaner, more intuitive API than Auth.js v4/v5
- Active development with strong community momentum

**Cons:**

- Younger library (2024) — less battle-tested at scale than Auth.js
- One significant CVE already (API Keys plugin, Feb 2026) — indicates rapid growth can introduce risk
- Smaller ecosystem of community resources vs. Auth.js
- No built-in UI components
- Cloud/managed offering not yet available (waitlist only as of Feb 2026)

**Best for:** New TypeScript-first projects wanting modern OSS auth with batteries-included features (MFA, passkeys) without per-user costs. Strong choice for Papia Studio given it's a small TypeScript/Next.js app.

---

### 3. Clerk

**Type:** Managed SaaS
**Pricing (as of Feb 2026 update):**

- Free: 10,000 MAUs, 100 MAOs (monthly active organizations)
- Pro: $20/mo base + $0.02/MAU beyond 10K, $1/MAO beyond 100
- Business: $250/mo (required for 4+ dashboard seats)
- MFA, simultaneous sessions, satellite domains included in Pro (previously add-ons)

**Hosting:** Fully managed (Clerk Cloud)
**Social login:** 15+ providers (Google, GitHub, Microsoft, Apple, etc.)
**Community:** Large, very active — the most popular managed auth for Next.js

**Next.js integration highlights:**

- Native React Server Component support — the only provider with true RSC-native components
- `<SignIn>`, `<UserButton>`, `<OrganizationSwitcher>` prebuilt components
- Edge Middleware via `clerkMiddleware()`
- Average latency: ~12.5ms at edge
- `currentUser()` and `auth()` helpers for Server Components

**Pros:**

- Fastest time to production (~15–30 min)
- Pre-built, polished UI components (no need to build login flows)
- Full MFA (TOTP, SMS), passkeys, magic links out of the box
- Organization/team management for B2B apps
- Native RSC component support (unique among managed providers)
- Good DX and documentation
- 10K MAU free tier is generous for small projects

**Cons:**

- User data managed by Clerk (vendor lock-in)
- Cost escalation beyond 10K MAUs at $0.02/user/month
- At 50K MAUs: ~$800/mo. At 100K MAUs: ~$1,800/mo
- B2B org costs (MAOs) can surprise teams
- Business plan ($250/mo) needed for team dashboard access (4+ seats)
- Closed source core

**Best for:** Startups and product teams who want auth done quickly with no UI work. Excellent for B2C SaaS with < 10K MAUs or willingness to pay MAU-based pricing.

---

### 4. Auth0 (by Okta)

**Type:** Managed SaaS (enterprise-grade)
**Pricing:**

- Free: 25,000 MAUs (B2C), 5 organizations (B2B)
- Essentials: ~$1,725/mo for 7,500 MAUs with SSO (B2B) — pricing is complex
- Custom enterprise pricing for SAML SSO, SCIM
- $0.07/MAU beyond free tier

**Hosting:** Managed (Auth0 Cloud) or self-hosted (Okta On-Premises)
**Social login:** 50+ providers
**Community:** Very large, mature — been around since 2013

**Pros:**

- Enterprise-grade compliance (SOC 2, HIPAA BAA, GDPR)
- Comprehensive feature set: SAML SSO, SCIM directory sync, advanced RBAC, anomaly detection
- Massive documentation and community
- Actions/Rules pipeline for custom auth logic

**Cons:**

- Expensive at scale and for B2B (SSO starting $150/mo for 3 customers)
- Opaque and complex pricing — frequently criticized
- Vendor lock-in (Actions/Rules are proprietary)
- Next.js App Router integration not as native as Clerk
- Overkill for small/indie projects

**Best for:** Enterprise products that require SAML SSO, SCIM, and compliance certifications (HIPAA, SOC 2) from day one. Not a good fit for indie/small projects due to pricing complexity.

---

### 5. WorkOS + AuthKit

**Type:** Managed SaaS (B2B-focused)
**Pricing:**

- Free: 1,000,000 MAUs (via AuthKit) — the most generous free MAU tier
- $125/connection/month for Enterprise SSO (SAML/OIDC)
- Volume discounts on connections
- $2,500/mo per additional million MAUs

**Hosting:** Managed
**Social login:** Google, GitHub, Microsoft, Apple, and more
**Community:** Growing — positioned as a modern Auth0 alternative

**Pros:**

- Extraordinary free tier: 1M MAUs free
- No per-MAU cost for most apps ever
- Transparent, connection-based pricing vs. Auth0's opaque MAU pricing
- Built-in SSO (SAML/OIDC), SCIM, RBAC, Admin Portal
- Good Next.js SDK with App Router support
- Targeted at B2B SaaS that needs enterprise features

**Cons:**

- Enterprise SSO is not free ($125/connection/month)
- Less polished pre-built UI components vs. Clerk
- Younger product than Auth0
- Less suited to pure B2C apps (oriented toward B2B/enterprise)
- Smaller developer community than Clerk or Auth0

**Best for:** B2B SaaS products expecting rapid user growth where per-MAU costs would be prohibitive, or that need enterprise SSO without Auth0's pricing complexity.

---

### 6. Firebase Authentication

**Type:** Managed SaaS (Google Cloud)
**Pricing:**

- Free: 50,000 MAUs (Spark plan) — among the highest free MAU tiers
- Paid: ~$0.0055/MAU after 50K (Blaze plan)
- SMS/phone auth: $0.006/SMS (not free)
- Requires upgrading to Google Cloud Identity Platform for SAML, OIDC, blocking functions

**Hosting:** Managed (Google Cloud)
**Social login:** Google, Facebook, Twitter, GitHub, Apple, Microsoft, etc.
**Community:** Very large (Google ecosystem)

**Pros:**

- Generous free tier (50K MAUs)
- Very cheap at scale ($0.0055/MAU vs Clerk's $0.02/MAU)
- Google integration is seamless
- Real-time database/Firestore pair well with it
- Long track record, very stable

**Cons:**

- Google ecosystem dependency
- Weakest DX for modern React/Next.js stacks among major players
- App Router integration requires more manual work (no native RSC components)
- Admin SDK is server-only, client SDK adds bundle weight
- SAML/OIDC requires Cloud Identity Platform (additional costs, complexity)
- Firebase has history of product deprecation concerns
- No pre-built UI components (FirebaseUI is dated)

**Best for:** Apps already using Firebase/Google Cloud ecosystem (Firestore, Cloud Functions). Not recommended for pure Next.js-first stacks due to DX friction.

---

### 7. SuperTokens

**Type:** Open-source (self-hosted) or managed cloud
**Pricing:**

- Self-hosted: Free (Apache 2.0 license)
- Managed cloud: Free up to 5,000 MAUs; $0.02/MAU after that
- Advanced features (MFA, account linking): Free in self-hosted, paid on cloud

**Hosting:** Self-hosted (Docker/container) or SuperTokens Cloud
**Social login:** Google, GitHub, Apple, Facebook, and more
**Community:** Moderate — active but smaller than Auth.js or Clerk

**Architecture note:** SuperTokens runs as a separate microservice (your backend calls SuperTokens Core via HTTP). Next.js API routes act as the middleware between your frontend and SuperTokens Core.

**Pros:**

- Fully open-source — self-host for free at any scale
- Recipe-based system: email/password, passwordless, social login, session management as composable recipes
- MFA, multi-tenancy, RBAC included in self-hosted
- Good Vercel/Next.js guide available
- No vendor lock-in (runs on your infra)
- Fine-grained control over auth flows

**Cons:**

- Requires running a separate SuperTokens Core service (Docker container) — operational overhead vs. library-only approaches
- More complex setup than Auth.js or Better Auth for a Next.js-only stack
- Managed cloud free tier is only 5K MAUs (lower than competitors)
- Smaller community than Auth.js or Clerk
- Pre-built UI is less polished than Clerk

**Best for:** Teams that want self-hosted, full-control auth with a battle-tested backend service. Works well for teams comfortable running Docker/containers and wanting strict data residency control.

---

### 8. Ory (Kratos + Hydra)

**Type:** Open-source, self-hosted or Ory Network cloud
**Pricing:**

- Self-hosted: Free (Apache 2.0)
- Ory Network: Free developer tier; paid plans for production

**Hosting:** Self-hosted or Ory Network
**Social login:** Via Ory Kratos identity schemas (any OAuth2/OIDC provider)
**Community:** Smaller but dedicated (enterprise/infra-focused)

**Pros:**

- Full identity infrastructure (Kratos for identities, Hydra for OAuth2/OIDC server, Oathkeeper for access control)
- Bring your own UI — complete UI freedom
- Runs on Docker, Kubernetes; enterprise-grade
- FIDO2/WebAuthn support built in

**Cons:**

- Steep learning curve — requires understanding distributed identity architecture
- Significant operational overhead (multiple services to manage)
- Not a library you drop into Next.js — it's an identity platform
- Much more complex than needed for most Next.js projects

**Best for:** Teams building identity infrastructure products or large platforms that need an IdP. Overkill for typical Next.js web apps.

---

## Patterns & Best Practices

### Security Patterns for Next.js App Router (post-CVE-2025-29927)

The CVE-2025-29927 middleware bypass taught an important lesson: **do not rely solely on Next.js middleware for auth enforcement**. The recommended pattern is defense in depth:

1. **Middleware (proxy.ts / middleware.ts):** Lightweight edge guard — redirect unauthenticated users before the route renders. Fast, but cannot be the sole protection.
2. **Server Component layer:** Call `auth()` or equivalent in layouts/pages that serve sensitive data.
3. **API Route / Server Action layer:** Re-verify the session before any data mutation or sensitive read.

### Choosing Based on App Scale

| Scale                               | Recommended Option                                                      |
| ----------------------------------- | ----------------------------------------------------------------------- |
| Prototype / personal project        | Auth.js v5 or Better Auth (free, self-hosted)                           |
| < 10K MAUs, wants fast shipping     | Clerk (free tier covers it)                                             |
| 10K–100K MAUs, cost-sensitive       | Better Auth (OSS, no per-user cost) or WorkOS (1M MAU free)             |
| > 100K MAUs, B2C                    | Firebase Auth (cheapest at scale) or Better Auth                        |
| B2B SaaS needing SSO/SCIM           | WorkOS (transparent pricing) or Auth0 (if enterprise compliance needed) |
| Strict data residency / self-hosted | SuperTokens or Better Auth                                              |

---

## Implementation Guidance

### Auth.js v5 Quick Setup (App Router)

```bash
npm install next-auth@beta
```

```typescript
// auth.ts (root of project)
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
});

// app/api/auth/[...nextauth]/route.ts
import { handlers } from "@/auth";
export const { GET, POST } = handlers;

// In any Server Component:
import { auth } from "@/auth";
const session = await auth(); // works in RSC, Server Actions, Route Handlers

// middleware.ts (or proxy.ts in Next.js 16)
import { auth } from "@/auth";
export default auth((req) => {
  if (!req.auth) return Response.redirect(new URL("/login", req.url));
});
export const config = { matcher: ["/dashboard/:path*"] };
```

### Better Auth Quick Setup

```bash
npm install better-auth
```

```typescript
// auth.ts
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export const auth = betterAuth({
  database: new Pool({ connectionString: process.env.DATABASE_URL }),
  emailAndPassword: { enabled: true },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
});

// app/api/auth/[...all]/route.ts
import { auth } from "@/auth";
import { toNextJsHandler } from "better-auth/next-js";
export const { GET, POST } = toNextJsHandler(auth);
```

### Clerk Quick Setup

```bash
npm install @clerk/nextjs
```

```typescript
// middleware.ts
import { clerkMiddleware } from "@clerk/nextjs/server";
export default clerkMiddleware();
export const config = { matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)", "/(api|trpc)(.*)"] };

// app/layout.tsx
import { ClerkProvider } from "@clerk/nextjs";
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <ClerkProvider>{children}</ClerkProvider>;
}

// In Server Components:
import { currentUser } from "@clerk/nextjs/server";
const user = await currentUser();
```

---

## Trade-offs & Considerations

### Cost Analysis at Scale

| Users | Auth.js/Better Auth | Clerk      | Firebase   | Supabase Auth |
| ----- | ------------------- | ---------- | ---------- | ------------- |
| 1K    | $0                  | $0         | $0         | $0            |
| 10K   | $0                  | $0         | $0         | $0            |
| 50K   | $0                  | ~$800/mo   | $0         | ~$163/mo      |
| 100K  | $0                  | ~$1,800/mo | ~$275/mo   | ~$325/mo      |
| 500K  | $0                  | ~$9,800/mo | ~$2,475/mo | ~$1,625/mo    |

**Note:** Auth.js and Better Auth incur only database hosting costs (part of your existing DB), not per-user auth costs.

### When to Use Supabase Auth vs. These Alternatives

Supabase Auth makes most sense when you are already using Supabase for your database. Its auth is tightly integrated with Supabase's Row Level Security (RLS) policies, allowing direct database-level access control. If you are **not** using Supabase's database, Supabase Auth loses its primary advantage.

For Papia Studio / Skrebe specifically:

- The app uses **no Supabase database** (local-first with IndexedDB/Dexie)
- Auth is needed primarily to guard API routes (translation, rate limiting) and to provide quota tracking
- Low user count expected initially
- This profile strongly favors **Auth.js v5** or **Better Auth** (free, no external dependency) or **Clerk** (fast to ship, generous free tier)

### Vendor Lock-in Risk

| Solution      | Lock-in Level | Migration Difficulty                      |
| ------------- | ------------- | ----------------------------------------- |
| Auth.js v5    | Low           | Easy — your DB schema                     |
| Better Auth   | Low           | Easy — your DB schema                     |
| Clerk         | Medium        | Moderate — user data in Clerk cloud       |
| Auth0         | High          | Hard — proprietary Actions/Rules pipeline |
| Firebase Auth | Medium-High   | Moderate — UID/token format differences   |
| WorkOS        | Medium        | Moderate                                  |
| SuperTokens   | Low           | Easy — self-hosted, standard schema       |

### App Router Compatibility (Feb 2026)

| Solution      | RSC Support               | Edge Middleware | Server Actions |
| ------------- | ------------------------- | --------------- | -------------- |
| Auth.js v5    | Full (via `auth()`)       | Full            | Full           |
| Better Auth   | Full                      | Full            | Full           |
| Clerk         | Native RSC components     | Full            | Full           |
| Auth0         | Via SDK (client wrappers) | Partial         | Partial        |
| Firebase Auth | Manual (Admin SDK)        | Limited         | Manual         |
| WorkOS        | Via SDK                   | Full            | Partial        |
| SuperTokens   | Via API routes            | Via middleware  | Via API routes |

---

## Summary Recommendation Matrix

| Criteria                                   | Best Choice                 |
| ------------------------------------------ | --------------------------- |
| Zero cost, full control, TypeScript DX     | **Better Auth**             |
| Zero cost, proven, most providers          | **Auth.js v5**              |
| Fastest to ship, best DX, < 10K MAUs       | **Clerk**                   |
| B2B SaaS, need SSO, cost-sensitive         | **WorkOS**                  |
| Enterprise compliance (HIPAA/SOC2)         | **Auth0**                   |
| Google ecosystem, high user count          | **Firebase Auth**           |
| Strict data residency, self-hosted backend | **SuperTokens**             |
| Already using Supabase DB                  | **Supabase Auth** (keep it) |

### Community Signals (Feb 2026)

- Reddit `/r/nextjs` (Feb 2026): Better Auth is the dominant OSS recommendation; Clerk dominates managed.
- npm weekly downloads: Auth.js ~500K/wk; Better Auth ~300K/wk and growing rapidly.
- Auth.js project note: The authjs.dev site footer says "Auth.js © Better Auth Inc. — 2026", suggesting organizational merger/relationship.

---

## References

- [Top 5 auth solutions for Next.js in 2026 — WorkOS](https://workos.com/blog/top-authentication-solutions-nextjs-2026)
- [Best Auth Provider Comparison: Clerk vs Auth0 vs Supabase vs Firebase (2026)](https://designrevision.com/blog/auth-providers-compared)
- [Better Auth vs NextAuth vs Auth0 — Better Stack (Sep 2025)](https://betterstack.com/community/guides/scaling-nodejs/better-auth-vs-nextauth-authjs-vs-autho)
- [Auth.js vs Better Auth — Wisp CMS (Mar 2025)](https://www.wisp.blog/blog/authjs-vs-betterauth-for-nextjs-a-comprehensive-comparison)
- [Auth.js v5 Migration Guide](https://authjs.dev/getting-started/migrating-to-v5)
- [Clerk New Plans (Feb 2026)](https://clerk.com/changelog/2026-02-05-new-plans-more-value)
- [Clerk Pricing Complete Guide — SuperTokens](https://supertokens.com/blog/clerk-pricing-the-complete-guide)
- [WorkOS vs Auth0 Pricing](https://workos.com/compare/auth0)
- [SuperTokens on Vercel with Next.js](https://supertokens.com/blog/supertokens-on-vercel)
- [CVE-2025-29927: Next.js Middleware Bypass](https://projectdiscovery.io/blog/nextjs-middleware-authorization-bypass)
- [CVE-2025-61928: Better Auth API Keys Flaw](https://www.cysecurity.news/2026/02/critical-better-auth-flaw-enables-api.html)
- [r/nextjs: What's your preferred auth setup in 2026?](https://www.reddit.com/r/nextjs/comments/1r6ak7z/)

<!-- AUTO-GENERATED: End -->

<!-- TEAM-NOTES: Start -->

## Team Context

_Add project-specific notes, implementation references, and team knowledge here._

<!-- TEAM-NOTES: End -->
